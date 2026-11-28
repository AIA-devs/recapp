import { type ChildProcess } from "node:child_process";
import { closeSync, openSync, readdirSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { request } from "node:http";
import { join } from "node:path";
import { WebSocket } from "ws";
import { DRIVER_PATH } from "../embed/protocol.js";
import type { LiveStatus } from "../live/status.js";
import type { Recap } from "../recap.js";
import { CLI } from "./paths.js";
import { assertRunning, childEnv, freePort, processesInFolder, signalGroup, sleep, spawnOwned, untrackGroup, type FoundProcess } from "./processes.js";

const WAKE_LIMIT_MS = 120_000;
const GONE_LIMIT_MS = 3000;
const IDLE_MS = 3000;
const KEEP_EVERY_MS = 1000;
const KEPT_MS = 2 * IDLE_MS;
const ELSEWHERE = "http://elsewhere.example";
const CHROMIUM = /chrom(e|ium)|headless_shell/i;
const PUT_IN = "An idea the live check puts in and takes back";
const VOTE_COUNT = /vote/i;
const NOT_A_COUNT = /left|remain|max|limit|per/i;

export function countVotes(value: unknown): number | null {
  let total: number | null = null;
  const add = (amount: number) => (total = (total ?? 0) + amount);
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node !== "object" || node === null) return;
    for (const [key, inner] of Object.entries(node)) {
      const counts = VOTE_COUNT.test(key) && !NOT_A_COUNT.test(key);
      if (counts && typeof inner === "number") add(inner);
      else if (counts && Array.isArray(inner)) add(inner.length);
      else walk(inner);
    }
  };
  walk(value);
  return total;
}

function descendants(root: number): FoundProcess[] {
  const parents = new Map<number, number>();
  for (const entry of readdirSync("/proc")) {
    const pid = Number(entry);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      parents.set(pid, Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]));
    } catch {}
  }
  const found: FoundProcess[] = [];
  for (const pid of parents.keys()) {
    let parent = parents.get(pid);
    for (let depth = 0; parent !== undefined && parent > 1 && depth < 64; depth++) {
      if (parent === root) {
        let command = "";
        try {
          command = readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim();
        } catch {}
        if (command !== "") found.push({ pid, command: command.slice(0, 160) });
        break;
      }
      parent = parents.get(parent);
    }
  }
  return found;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function refusedWith(url: string, headers: Record<string, string>): Promise<number | null> {
  return new Promise((resolve) => {
    const socket = new WebSocket(url, { headers });
    socket.once("unexpected-response", (_request, response) => {
      resolve(response.statusCode ?? null);
      socket.terminate();
    });
    socket.once("open", () => {
      resolve(null);
      socket.terminate();
    });
    socket.once("error", () => resolve(null));
  });
}

function send(url: string, method: "GET" | "POST", headers: Record<string, string> = {}): Promise<{ code: number; body: string }> {
  return new Promise((resolve, reject) => {
    const sent = request(url, { method, headers, timeout: 30_000 }, (response) => {
      let body = "";
      response.setEncoding("utf8").on("data", (chunk: string) => (body += chunk));
      response.on("end", () => resolve({ code: response.statusCode ?? 0, body }));
    });
    sent.on("timeout", () => sent.destroy(new Error(`${method} ${url} did not answer in time`)));
    sent.on("error", reject);
    sent.end();
  });
}

class ShortIdleProcess {
  private exited = false;

  private constructor(
    readonly port: number,
    readonly child: ChildProcess,
  ) {
    child.once("exit", () => (this.exited = true));
    child.once("error", () => (this.exited = true));
  }

  static async start(home: string, logPath: string): Promise<ShortIdleProcess> {
    const port = await freePort();
    const output = openSync(logPath, "a");
    let child: ChildProcess;
    try {
      child = spawnOwned(process.execPath, [CLI, "serve"], {
        cwd: home,
        env: childEnv({ RECAPP_HOME: home, RECAPP_PORT: String(port), RECAPP_HOST: "127.0.0.1", RECAPP_LIVE_IDLE_MS: String(IDLE_MS) }),
        stdio: ["ignore", output, output],
      });
    } finally {
      closeSync(output);
    }
    const started = new ShortIdleProcess(port, child);
    for (const deadline = Date.now() + 15_000; Date.now() < deadline; ) {
      if (started.exited) break;
      const pid = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1000) })
        .then((response) => response.json() as Promise<{ pid?: number }>)
        .then(
          (health) => health.pid,
          () => undefined,
        );
      if (pid === child.pid) return started;
      await sleep(100);
    }
    await started.stop();
    throw new Error(`A second RECAPP process with a short idle time did not start on port ${port}`);
  }

  async stop(): Promise<void> {
    if (!this.exited) {
      await fetch(`http://127.0.0.1:${this.port}/api/shutdown`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(3000) }).catch(() => null);
    }
    for (const deadline = Date.now() + 8000; !this.exited && Date.now() < deadline; ) await sleep(50);
    if (!this.exited) signalGroup(this.child.pid, "SIGKILL");
    untrackGroup(this.child.pid);
  }
}

export async function checkLive(liveUrl: string, recap: Recap, daemonPid: number | undefined, runDir: string, log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const times: Record<string, number> = {};
  const home = join(runDir, "home");
  const frameUrl = `${liveUrl.replace(/^http/, "ws")}/frame`;
  const stage = new URL(liveUrl).origin;
  let second: ShortIdleProcess | null = null;

  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(problem);
    return ok;
  };
  const call = async (path: string, method: "GET" | "POST", base = liveUrl): Promise<{ code: number; status: LiveStatus }> => {
    const answer = await send(base + path, method);
    return { code: answer.code, status: JSON.parse(answer.body) as LiveStatus };
  };
  const leftovers = (pid: number | undefined): FoundProcess[] => (pid ? descendants(pid) : []);
  const browsers = (pid: number | undefined): FoundProcess[] => leftovers(pid).filter((found) => CHROMIUM.test(found.command));
  const gone = async (pid: number | undefined): Promise<FoundProcess[]> => {
    let left = leftovers(pid);
    for (const deadline = Date.now() + GONE_LIMIT_MS; left.length > 0 && Date.now() < deadline; left = leftovers(pid)) await sleep(50);
    return left;
  };
  const list = (found: FoundProcess[]): string => found.map((process) => `${process.pid} ${process.command}`).join("\n");
  const answers = (url: string): Promise<boolean> =>
    fetch(url, { signal: AbortSignal.timeout(1500), redirect: "manual" }).then(
      () => true,
      () => false,
    );
  const ideas = async (origin: string): Promise<{ text: string; total: number | null }> => {
    const response = await fetch(`${origin}/api/ideas`, { signal: AbortSignal.timeout(5000) });
    const text = await response.text();
    return { text, total: countVotes(JSON.parse(text)) };
  };
  const wake = async (label: string, base = liveUrl): Promise<LiveStatus> => {
    const began = Date.now();
    const answer = await call("/wake", "POST", base);
    const answeredMs = Date.now() - began;
    expect(answer.code === 200 && answer.status.state === "waking", `Waking ${label} answered ${answer.code} with state "${answer.status.state}" instead of "waking"`);
    expect(answeredMs < 1000, `The wake request ${label} took ${answeredMs} ms to answer, so it waits for the product instead of returning at once`);
    let status = answer.status;
    while (status.state === "waking" && Date.now() - began < WAKE_LIMIT_MS) {
      await sleep(25);
      assertRunning();
      status = (await call("", "GET", base)).status;
    }
    times[`wake ${label}`] = Date.now() - began;
    expect(status.state === "ready", `The live session was not ready ${label} after ${Date.now() - began} ms: ${JSON.stringify(status)}`);
    log(`live: awake ${label} in ${times[`wake ${label}`]} ms, the wake request answered in ${answeredMs} ms`);
    return status;
  };
  const framed = async (status: LiveStatus, label: string, ancestor = stage): Promise<string | null> => {
    const port = status.embed?.port ?? 0;
    if (!expect(status.state === "ready" && port > 0, `The live session ${label} gives no address of the product's frame: ${JSON.stringify(status)}`)) return null;
    const origin = `http://127.0.0.1:${port}`;
    const page = await fetch(`${origin}/`, { signal: AbortSignal.timeout(10_000) });
    const body = await page.text();
    expect(page.status === 200 && /<html/i.test(body), `The product's page in the frame ${label} answered ${page.status}: ${body.slice(0, 200)}`);
    expect(body.includes(`<script src="${DRIVER_PATH}"`), `The product's page in the frame ${label} does not load RECAPP's driver script ${DRIVER_PATH}`);
    const policy = page.headers.get("content-security-policy") ?? "";
    expect(policy.includes(`frame-ancestors ${ancestor}`), `The product's page in the frame ${label} may not be framed by RECAPP's page at ${ancestor}: its policy is "${policy}"`);
    const driver = await fetch(`${origin}${DRIVER_PATH}`, { signal: AbortSignal.timeout(10_000) });
    const script = await driver.text();
    expect(driver.status === 200 && /javascript/.test(driver.headers.get("content-type") ?? "") && script.length > 0, `The driver script of the frame ${label} answered ${driver.status} with ${script.length} bytes of ${driver.headers.get("content-type")}`);
    log(`live: the frame at ${origin} ${label} serves the product's page with RECAPP's driver in it`);
    return origin;
  };
  const putBack = async (label: string, port: number): Promise<boolean> => {
    const began = Date.now();
    const answer = await send(`${liveUrl}/reset`, "POST");
    times[`put back ${label}`] = Date.now() - began;
    const body = JSON.parse(answer.body) as { note?: string | null; status?: LiveStatus };
    const done = expect(answer.code === 200 && body.note === null && body.status?.state === "ready", `Putting the product's data back ${label} answered ${answer.code}: ${answer.body}`);
    return done && expect(body.status?.embed?.port === port, `Putting the product's data back ${label} moved its frame from port ${port} to ${body.status?.embed?.port}`);
  };
  const putToSleep = async (label: string, origin: string): Promise<void> => {
    const running = leftovers(daemonPid);
    const began = Date.now();
    const slept = await call("/sleep", "POST");
    times[`sleep ${label}`] = Date.now() - began;
    expect(slept.code === 200 && slept.status.state === "asleep" && slept.status.embed === undefined, `Sleep ${label} answered ${slept.code} with ${JSON.stringify(slept.status)}`);
    const left = [...(await gone(daemonPid)), ...processesInFolder(recap.session.cwd)];
    expect(left.length === 0, `After sleep ${label} these processes of the session are still running:\n${list(left)}`);
    expect(!(await answers(origin)), `After sleep ${label} the product's frame still answers at ${origin}`);
    log(`live: asleep ${label} in ${times[`sleep ${label}`]} ms, the ${running.length} processes of the product are gone and its frame at ${origin} is closed`);
  };

  try {
    const reset = recap.brief?.run.reset ?? "";
    if (!expect(reset !== "" && recap.options.reset, `The live check needs the product's data put back, but the brief names ${reset === "" ? "no reset command" : `"${reset}"`} and the recap ${recap.options.reset ? "allows" : "does not allow"} running one`)) {
      return problems;
    }

    const initial = await call("", "GET");
    expect(initial.status.state === "asleep", `After preparation the live session is "${initial.status.state}" instead of asleep`);
    const early = [...leftovers(daemonPid), ...processesInFolder(recap.session.cwd)];
    expect(early.length === 0, `Before the first wake something of the product or a browser is running:\n${list(early)}`);

    const port = new URL(liveUrl).port;
    const strangers: [string, Record<string, string>][] = [
      ["a page of another site", { origin: ELSEWHERE }],
      ["a name that points at this machine", { host: `attacker.example:${port}`, origin: `http://attacker.example:${port}` }],
    ];
    for (const [who, headers] of strangers) {
      for (const [method, path] of [
        ["GET", ""],
        ["POST", "/wake"],
        ["POST", "/sleep"],
      ] as const) {
        const answer = await send(liveUrl + path, method, headers);
        expect(answer.code === 403, `${method} live${path} from ${who} was answered ${answer.code} instead of 403`);
      }
      const refused = await refusedWith(frameUrl, headers);
      expect(refused === 403, `A frame channel connection from ${who} was answered ${refused ?? "by opening the channel"} instead of 403`);
    }
    expect((await call("", "GET")).status.state === "asleep", "A refused request woke the live session");

    const awake = await wake("the first time");
    const origin = await framed(awake, "after the first wake");
    if (!origin) return problems;
    const embedPort = awake.embed?.port ?? 0;
    const rebound = await send(`${origin}/`, "GET", { host: `attacker.example:${embedPort}` });
    expect(rebound.code === 403, `The product's frame answered a name that points at this machine with ${rebound.code} instead of 403`);

    if (await putBack("after the first wake", embedPort)) {
      const clean = await ideas(origin);
      const added = await fetch(`${origin}/api/ideas`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: PUT_IN, details: "", author: "" }),
        signal: AbortSignal.timeout(5000),
      });
      expect(added.ok, `The product refused a new idea through its frame: ${added.status} ${await added.text()}`);
      const changed = await ideas(origin);
      expect(changed.text.includes(PUT_IN), `The idea posted through the frame is not in the product: ${changed.text.slice(0, 200)}`);
      if (await putBack("after an idea was posted", embedPort)) {
        const back = await ideas(origin);
        expect(back.text === clean.text, `Putting the data back did not take the posted idea away: the product has ${back.text.includes(PUT_IN) ? "it still" : "other data"}, ${back.total} votes where it had ${clean.total}`);
        log(`live: putting the data back with "${reset}" took ${times["put back after an idea was posted"]} ms, the posted idea is gone and the product is as it was with ${back.total} votes`);
      }
    }

    const running = leftovers(daemonPid);
    const chromium = browsers(daemonPid);
    expect(running.length > chromium.length, "While awake no product process of the session could be found, so the check after sleep proves nothing");
    expect(chromium.length === 0, `While awake and with no question asked, the RECAPP process runs a browser:\n${list(chromium)}`);
    expect(await answers(`${origin}/api/ideas`), `The product does not answer through its frame at ${origin} while the session is awake`);
    log(`live: while awake ${running.length} processes of the product run and no browser`);
    await putToSleep("the first time", origin);

    second = await ShortIdleProcess.start(home, join(runDir, "recapp-short-idle.log"));
    const idleUrl = `http://127.0.0.1:${second.port}/api/recaps/${recap.id}/live`;
    const idleAwake = await wake("in the process with a short idle time", idleUrl);
    const idleOrigin = await framed(idleAwake, "in the process with a short idle time", `http://127.0.0.1:${second.port}`);
    expect(leftovers(second.child.pid).length > 0, "The process with a short idle time has no product running while its session is awake");
    expect(browsers(second.child.pid).length === 0, `The process with a short idle time runs a browser while awake:\n${list(browsers(second.child.pid))}`);
    let lastKeep = Date.now();
    for (const until = Date.now() + KEPT_MS; Date.now() < until; ) {
      const kept = await call("/keep", "POST", idleUrl);
      lastKeep = Date.now();
      if (!expect(kept.code === 200 && kept.status.state === "ready", `Keep answered ${kept.code} with ${JSON.stringify(kept.status)} while it was being called`)) break;
      await sleep(KEEP_EVERY_MS);
      assertRunning();
    }
    const stillAwake = await call("", "GET", idleUrl);
    expect(stillAwake.status.state === "ready", `Calling keep every ${KEEP_EVERY_MS} ms for ${KEPT_MS} ms did not keep the session awake past its idle time of ${IDLE_MS} ms: ${JSON.stringify(stillAwake.status)}`);
    let idle = stillAwake.status;
    while (idle.state !== "asleep" && Date.now() - lastKeep < IDLE_MS + 10_000) {
      await sleep(25);
      assertRunning();
      idle = (await call("", "GET", idleUrl)).status;
    }
    const idleMs = Date.now() - lastKeep;
    times["idle sleep after the last keep"] = idleMs;
    expect(idle.state === "asleep", `The session with an idle time of ${IDLE_MS} ms was still ${idle.state} ${idleMs} ms after the last keep`);
    expect(idleMs >= IDLE_MS - 200, `The session fell asleep ${idleMs} ms after the last keep, sooner than the idle time of ${IDLE_MS} ms`);
    const idleLeft = await gone(second.child.pid);
    expect(idleLeft.length === 0, `After the idle time these processes are still running:\n${list(idleLeft)}`);
    if (idleOrigin) expect(!(await answers(idleOrigin)), `After the idle time the product's frame still answers at ${idleOrigin}`);
    log(`live: kept awake for ${KEPT_MS} ms by keep, then asleep ${idleMs} ms after the last keep (idle time ${IDLE_MS} ms), and its processes are gone`);
    const keptAsleep = await call("/keep", "POST", idleUrl);
    expect(keptAsleep.status.state === "asleep", `Keep woke the sleeping session: ${JSON.stringify(keptAsleep.status)}`);
    await wake("again in the process with a short idle time", idleUrl);
    const idlePid = second.child.pid;
    await second.stop();
    second = null;
    const afterStop = [...(await gone(idlePid)), ...processesInFolder(recap.session.cwd)];
    expect(afterStop.length === 0, `After the process with a short idle time was stopped while its session was awake, these are still running:\n${list(afterStop)}`);

    const again = await wake("again");
    const againOrigin = await framed(again, "after waking again");
    if (!againOrigin) return problems;
    expect(leftovers(daemonPid).length > 0, "After waking again no product process is running");
    expect(browsers(daemonPid).length === 0, `After waking again the RECAPP process runs a browser:\n${list(browsers(daemonPid))}`);
    await putToSleep("after waking again", againOrigin);
  } catch (error) {
    problems.push(`The live check stopped: ${message(error)}`);
  } finally {
    await (second as ShortIdleProcess | null)?.stop().catch(() => {});
    await send(`${liveUrl}/sleep`, "POST").catch(() => null);
    await writeFile(join(runDir, "live.json"), JSON.stringify({ ok: problems.length === 0, milliseconds: times, problems }, null, 2) + "\n").catch(() => {});
  }
  return problems;
}
