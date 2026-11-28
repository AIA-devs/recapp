import { type ChildProcess } from "node:child_process";
import { closeSync, openSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { dirname, join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { WebSocket } from "ws";
import type { LiveStatus } from "../live/status.js";
import { SAME_LOOK } from "../live-stage/look.js";
import { VIEWPORT, type Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { CLI } from "./paths.js";
import { assertRunning, childEnv, freePort, processesInFolder, signalGroup, sleep, spawnOwned, untrackGroup, type FoundProcess } from "./processes.js";

const WAKE_LIMIT_MS = 120_000;
const RESTORE_LIMIT_MS = 60_000;
const FRAME_LIMIT_MS = 5000;
const EFFECT_LIMIT_MS = 5000;
const GONE_LIMIT_MS = 3000;
const SETTLE_MS = 400;
const SAME_PICTURE = 0.02;
const IDLE_MS = 3000;
const ELSEWHERE = "http://elsewhere.example";
const VOTE = /\bvot(e|es|ing)\b/i;
const NOT_A_VOTE = /\b(back|undo|remove|unvote|retract|cancel|again)\b/i;
const VOTE_COUNT = /vote/i;
const NOT_A_COUNT = /left|remain|max|limit|per/i;

export interface VoteClick {
  click: Snapshot;
  before: Snapshot;
  earlier: Snapshot;
}

export function voteClick(recap: Recap, usable: (found: VoteClick) => boolean = () => true): VoteClick | null {
  const snapshots = [...recap.snapshots].sort((a, b) => a.id - b.id);
  const candidates = snapshots.flatMap((snapshot, index) => {
    const beat = recap.presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
    const before = snapshots[index - 1];
    const earlier = snapshots[Math.max(0, index - 2)];
    if (!beat || beat.action !== "click" || !snapshot.box || !before || !earlier) return [];
    const words = `${beat.text} ${beat.query}`;
    if (!VOTE.test(words) || NOT_A_VOTE.test(words) || !usable({ click: snapshot, before, earlier })) return [];
    return [{ index, found: { click: snapshot, before, earlier } }];
  });
  return (candidates.find((candidate) => candidate.index >= 2) ?? candidates[0])?.found ?? null;
}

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

export function jpegSize(image: Buffer): { width: number; height: number } | null {
  if (image.length < 4 || image[0] !== 0xff || image[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < image.length) {
    if (image[offset] !== 0xff) return null;
    const marker = image[offset + 1] ?? 0;
    const length = image.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: image.readUInt16BE(offset + 5), width: image.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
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

function placeOf(url: string | null): string {
  if (!url || !URL.canParse(url)) return String(url);
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}

interface Refused {
  request: string;
  reason: string;
}

class Stream {
  readonly statuses: LiveStatus[] = [];
  readonly refusals: Refused[] = [];
  frame: Buffer | null = null;
  frames = 0;
  firstFrameAfterMs: number | null = null;

  private constructor(private readonly socket: WebSocket) {}

  static open(url: string): Promise<Stream> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      const stream = new Stream(socket);
      const began = Date.now();
      socket.on("message", (data, isBinary) => {
        if (isBinary) {
          stream.frame = Buffer.isBuffer(data) ? data : Buffer.concat(data as Buffer[]);
          stream.frames++;
          stream.firstFrameAfterMs ??= Date.now() - began;
          return;
        }
        const parsed = JSON.parse(data.toString()) as { type?: string } & LiveStatus & Refused;
        if (parsed.type === "status") stream.statuses.push(parsed);
        if (parsed.type === "refused") stream.refusals.push({ request: parsed.request, reason: parsed.reason });
      });
      socket.once("open", () => resolve(stream));
      socket.once("error", reject);
    });
  }

  get status(): LiveStatus | null {
    return this.statuses[this.statuses.length - 1] ?? null;
  }

  send(body: object): void {
    this.socket.send(JSON.stringify(body));
  }

  async until(what: string, limitMs: number, done: (status: LiveStatus) => boolean): Promise<LiveStatus> {
    const deadline = Date.now() + limitMs;
    while (Date.now() < deadline) {
      const status = this.status;
      if (status && done(status)) return status;
      if (status?.state === "failed") throw new Error(`The live session failed while waiting for ${what}: ${status.error}`);
      await sleep(10);
      assertRunning();
    }
    throw new Error(`Waited ${limitMs / 1000} s for ${what}. The last status was ${JSON.stringify(this.status)}`);
  }

  async firstFrame(limitMs: number): Promise<Buffer> {
    const deadline = Date.now() + limitMs;
    while (Date.now() < deadline) {
      if (this.frame) return this.frame;
      await sleep(10);
    }
    throw new Error(`No frame came through the stream within ${limitMs / 1000} s`);
  }

  close(): void {
    this.socket.terminate();
  }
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

class Eye {
  private constructor(
    private readonly browser: Browser,
    private readonly page: Page,
  ) {}

  static async open(): Promise<Eye> {
    const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
    return new Eye(browser, await browser.newPage());
  }

  difference(jpeg: Buffer, png: Buffer): Promise<number> {
    const sources = [`data:image/jpeg;base64,${jpeg.toString("base64")}`, `data:image/png;base64,${png.toString("base64")}`];
    return this.page.evaluate(async ([first, second]) => {
      const width = 320;
      const height = 200;
      const pixels = async (source: string | undefined): Promise<Uint8ClampedArray> => {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("The image could not be read"));
          image.src = source ?? "";
        });
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No canvas");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, width, height);
        return context.getImageData(0, 0, width, height).data;
      };
      const a = await pixels(first);
      const b = await pixels(second);
      let sum = 0;
      for (let index = 0; index < a.length; index += 4) {
        sum += Math.abs((a[index] ?? 0) - (b[index] ?? 0)) + Math.abs((a[index + 1] ?? 0) - (b[index + 1] ?? 0)) + Math.abs((a[index + 2] ?? 0) - (b[index + 2] ?? 0));
      }
      return sum / (width * height * 3 * 255);
    }, sources);
  }

  async close(): Promise<void> {
    await this.browser.close().catch(() => {});
  }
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

export async function checkLive(
  liveUrl: string,
  recap: Recap,
  daemonPid: number | undefined,
  screensDir: string,
  screenshots: string[],
  log: (line: string) => void,
): Promise<string[]> {
  const problems: string[] = [];
  const times: Record<string, number> = {};
  const runDir = dirname(screensDir);
  const home = join(runDir, "home");
  const snapshotsDir = join(home, "recaps", recap.id, "snapshots");
  const streamUrl = `${liveUrl.replace(/^http/, "ws")}/stream`;
  const streams: Stream[] = [];
  let eye: Eye | null = null;
  let second: ShortIdleProcess | null = null;

  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(problem);
    return ok;
  };
  const call = async (path: string, method: "GET" | "POST", headers: Record<string, string> = {}, base = liveUrl): Promise<{ code: number; status: LiveStatus }> => {
    const answer = await send(base + path, method, headers);
    return { code: answer.code, status: JSON.parse(answer.body) as LiveStatus };
  };
  const open = async (url = streamUrl): Promise<Stream> => {
    const stream = await Stream.open(url);
    streams.push(stream);
    return stream;
  };
  const save = async (name: string, frame: Buffer): Promise<void> => {
    const path = join(screensDir, name);
    await writeFile(path, frame);
    screenshots.push(path);
  };
  const leftovers = (pid: number | undefined): FoundProcess[] => (pid ? descendants(pid) : []);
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
  const votes = async (origin: string): Promise<{ text: string; total: number | null }> => {
    const response = await fetch(`${origin}/api/ideas`, { signal: AbortSignal.timeout(5000) });
    const text = await response.text();
    return { text, total: countVotes(JSON.parse(text)) };
  };
  const picture = async (frame: Buffer, snapshot: Snapshot): Promise<number> => {
    eye ??= await Eye.open();
    return eye.difference(frame, await readFile(join(snapshotsDir, snapshot.file)));
  };
  const looksLike = async (frame: Buffer, snapshot: Snapshot, what: string): Promise<void> => {
    const distances: string[] = [];
    let nearest = { id: -1, distance: Infinity };
    let own = Infinity;
    for (const other of recap.snapshots) {
      const distance = await picture(frame, other);
      distances.push(`${other.id}: ${distance.toFixed(4)}`);
      if (distance < nearest.distance) nearest = { id: other.id, distance };
      if (other.id === snapshot.id) own = distance;
    }
    log(`live: ${what} against each snapshot's picture: ${distances.join(", ")}`);
    expect(own <= SAME_PICTURE, `${what} does not look like snapshot ${snapshot.id}: the pictures differ by ${own.toFixed(4)}, more than ${SAME_PICTURE}`);
    expect(own - nearest.distance < 0.001, `${what} looks more like snapshot ${nearest.id} (${nearest.distance.toFixed(4)}) than like snapshot ${snapshot.id} (${own.toFixed(4)})`);
  };
  const exact = (status: LiveStatus, snapshot: Snapshot, what: string): void => {
    expect(status.state === "ready" && status.snapshotId === snapshot.id && !status.offScript, `${what}: the status is ${JSON.stringify(status)}`);
    expect(placeOf(status.url) === placeOf(snapshot.url), `${what}: the page is at ${status.url}, the snapshot was taken at ${snapshot.url}`);
    expect(status.warning === null, `${what}: the status warns that the page is not exact: ${status.warning}`);
    expect(status.error === null, `${what}: the status carries an error: ${status.error}`);
  };
  const wake = async (label: string): Promise<LiveStatus> => {
    const began = Date.now();
    const answer = await call("/wake", "POST");
    const answeredMs = Date.now() - began;
    expect(answer.code === 200 && answer.status.state === "waking", `Waking ${label} answered ${answer.code} with state "${answer.status.state}" instead of "waking"`);
    expect(answeredMs < 1000, `The wake request ${label} took ${answeredMs} ms to answer, so it waits for the product instead of returning at once`);
    let status = answer.status;
    while (status.state === "waking" && Date.now() - began < WAKE_LIMIT_MS) {
      await sleep(25);
      assertRunning();
      status = (await call("", "GET")).status;
    }
    times[`wake ${label}`] = Date.now() - began;
    expect(status.state === "ready", `The live session was not ready ${label} after ${Date.now() - began} ms: ${JSON.stringify(status)}`);
    log(`live: awake ${label} in ${times[`wake ${label}`]} ms, the wake request answered in ${answeredMs} ms`);
    return status;
  };

  try {
    await mkdir(screensDir, { recursive: true });
    const unscrolled = new Set<number>();
    for (const found of [...recap.snapshots].flatMap((click) => (click.before ? [click] : []))) {
      const shown = recap.snapshots.filter((snapshot) => snapshot.id < found.id).sort((a, b) => b.id - a.id)[0];
      eye ??= await Eye.open();
      if (shown && found.before && (await eye.difference(await readFile(join(snapshotsDir, found.before.file)), await readFile(join(snapshotsDir, shown.file)))) <= SAME_LOOK) {
        unscrolled.add(found.id);
      }
    }
    const plan = voteClick(recap, (found) => unscrolled.has(found.click.id)) ?? voteClick(recap);
    if (!plan?.click.box) return ["The show has no click on a vote button that the live check could repeat by hand"];
    const { click, before, earlier } = plan;
    const box = plan.click.box;
    const first = recap.snapshots.find((snapshot) => snapshot.id === 0) ?? before;
    const reset = recap.brief?.run.reset ?? "";
    if (!expect(reset !== "" && recap.options.reset, `The live check needs the product's data put back before a replay, but the brief names ${reset === "" ? "no reset command" : `"${reset}"`} and the recap ${recap.options.reset ? "allows" : "does not allow"} running one`)) {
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
      const refused = await refusedWith(streamUrl, headers);
      expect(refused === 403, `A stream connection from ${who} was answered ${refused ?? "by opening the stream"} instead of 403`);
    }
    expect((await call("", "GET")).status.state === "asleep", "A refused request woke the live session");

    if ((await wake("the first time")).state !== "ready") return problems;

    const stream = await open();
    expect(stream.status !== null || (await stream.until("the first status", FRAME_LIMIT_MS, () => true)) !== null, "The stream sent no status on connect");
    let began = Date.now();
    stream.send({ type: "restore", snapshotId: earlier.id });
    let status = await stream.until(`the restore to snapshot ${earlier.id}`, RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === earlier.id);
    times[`restore to snapshot ${earlier.id} from a clean start`] = Date.now() - began;
    log(`live: restored to snapshot ${earlier.id} in ${Date.now() - began} ms by resetting the data with "${reset}" and replaying ${earlier.id + 1} actions`);
    const votesAtEarlier = await votes(new URL(status.url ?? "").origin);
    began = Date.now();
    stream.send({ type: "restore", snapshotId: before.id });
    status = await stream.until(`the restore to snapshot ${before.id}`, RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === before.id);
    times[`restore to snapshot ${before.id} on from snapshot ${earlier.id}`] = Date.now() - began;
    log(`live: restored on to snapshot ${before.id} in ${Date.now() - began} ms by replaying the actions after snapshot ${earlier.id}, which had ${votesAtEarlier.total} votes`);
    expect(stream.statuses.some((seen) => seen.state === "restoring"), "The stream never reported the restoring state");
    exact(status, before, `After the restore to snapshot ${before.id} by way of snapshot ${earlier.id}, on data the preparation had changed`);
    await sleep(SETTLE_MS);

    const late = await open();
    const onConnect = await late.firstFrame(FRAME_LIMIT_MS);
    const size = jpegSize(onConnect);
    expect(size?.width === VIEWPORT.width && size.height === VIEWPORT.height, `The frame sent on connect is ${size ? `${size.width}x${size.height}` : "not a JPEG"}, expected a ${VIEWPORT.width}x${VIEWPORT.height} JPEG`);
    expect((late.firstFrameAfterMs ?? Infinity) < 1500, `A client that connects to a page already shown waited ${late.firstFrameAfterMs} ms for its first frame`);
    log(`live: a second client got its first frame ${late.firstFrameAfterMs} ms after connecting, ${onConnect.length} bytes`);
    await save(`07-live-restored-to-${before.id}.jpg`, onConnect);
    await looksLike(onConnect, before, `The frame a client gets on connect after the restore to snapshot ${before.id}`);
    late.close();
    const restored = stream.frame ?? onConnect;

    const origin = new URL(status.url ?? "").origin;
    const votesBefore = await votes(origin);
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    stream.send({ type: "pointer", action: "move", x, y, button: 0, deltaX: 0, deltaY: 0 });
    await sleep(100);
    expect(stream.status?.offScript === false, "Moving the pointer over the page took the session off the script");
    stream.send({ type: "pointer", action: "down", x, y, button: 0, deltaX: 0, deltaY: 0 });
    stream.send({ type: "pointer", action: "up", x, y, button: 0, deltaX: 0, deltaY: 0 });
    status = await stream.until("the click to take the session off the script", EFFECT_LIMIT_MS, (seen) => seen.offScript);
    expect(status.state === "ready" && status.snapshotId === before.id, `After the click the status is ${JSON.stringify(status)}`);
    let votesAfter = await votes(origin);
    for (const deadline = Date.now() + EFFECT_LIMIT_MS; votesAfter.text === votesBefore.text && Date.now() < deadline; ) {
      await sleep(100);
      votesAfter = await votes(origin);
    }
    const voted = votesBefore.total !== null && votesAfter.total !== null ? votesAfter.total === votesBefore.total + 1 : votesAfter.text !== votesBefore.text;
    expect(voted, `The click at ${x},${y} through the stream did not add a vote in the product: ${votesBefore.total} votes before, ${votesAfter.total} after`);
    log(`live: a click at ${x},${y} sent through the stream added a vote in the product (${votesBefore.total} then ${votesAfter.total}) and set offScript`);
    await sleep(SETTLE_MS);
    const afterVote = stream.frame ?? restored;
    await save("08-live-after-vote.jpg", afterVote);
    await looksLike(afterVote, click, `The page after the click, which the show's snapshot ${click.id} recorded after the same click,`);
    expect(!restored.equals(afterVote), "The stream sent no new frame after the vote");

    stream.send({ type: "restore", snapshotId: 9999 });
    for (const deadline = Date.now() + EFFECT_LIMIT_MS; stream.refusals.length === 0 && Date.now() < deadline; ) await sleep(20);
    expect(stream.refusals.some((refusal) => refusal.request === "restore" && /9999/.test(refusal.reason)), `A restore to a snapshot that does not exist was not refused with a reason: ${JSON.stringify(stream.refusals)}`);

    began = Date.now();
    stream.send({ type: "restore", snapshotId: earlier.id });
    status = await stream.until(`the restore to snapshot ${earlier.id}`, RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === earlier.id && !seen.offScript);
    times[`restore to snapshot ${earlier.id} after the viewer acted`] = Date.now() - began;
    log(`live: restored to the earlier snapshot ${earlier.id} in ${Date.now() - began} ms`);
    exact(status, earlier, `After the restore to the earlier snapshot ${earlier.id}, with the viewer's vote put back by the reset`);
    const votesBack = await votes(origin);
    expect(
      votesBack.total === null || votesAtEarlier.total === null || votesBack.total === votesAtEarlier.total,
      `The viewer's vote is still in the product after the restore: ${votesBack.total} votes at snapshot ${earlier.id}, which had ${votesAtEarlier.total} when it was restored from a clean start`,
    );
    await sleep(SETTLE_MS);
    const back = stream.frame ?? afterVote;
    await save(`09-live-restored-to-${earlier.id}.jpg`, back);
    await looksLike(back, earlier, `The page restored to the earlier snapshot ${earlier.id}`);

    const running = [...leftovers(daemonPid), ...processesInFolder(recap.session.cwd)];
    expect(leftovers(daemonPid).length > 0, "While awake no product or browser process of the session could be found, so the check after sleep proves nothing");
    expect(await answers(origin), `The product does not answer at ${origin} while the session is awake`);
    began = Date.now();
    const slept = await call("/sleep", "POST");
    times.sleep = Date.now() - began;
    expect(slept.code === 200 && slept.status.state === "asleep", `Sleep answered ${slept.code} with ${JSON.stringify(slept.status)}`);
    const left = [...(await gone(daemonPid)), ...processesInFolder(recap.session.cwd)];
    expect(left.length === 0, `After sleep these processes of the session are still running:\n${list(left)}`);
    expect(!(await answers(origin)), `After sleep something still answers at ${origin}`);
    expect(stream.status?.state === "asleep", `The stream did not report the sleep: ${JSON.stringify(stream.status)}`);
    log(`live: asleep in ${times.sleep} ms, ${running.length} processes of the product and the browser are gone`);
    stream.close();

    second = await ShortIdleProcess.start(home, join(runDir, "recapp-short-idle.log"));
    const idleUrl = `http://127.0.0.1:${second.port}/api/recaps/${recap.id}/live`;
    const watcher = await open(`${idleUrl.replace(/^http/, "ws")}/stream`);
    watcher.send({ type: "restore", snapshotId: first.id });
    await watcher.until("the restore in the process with a short idle time", RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === first.id);
    const idleSince = Date.now();
    expect(leftovers(second.child.pid).length > 0, "The process with a short idle time has no product or browser running while its session is awake");
    await watcher.until("the idle session to fall asleep with its client still connected", IDLE_MS + 10_000, (seen) => seen.state === "asleep");
    times["idle sleep, with a client connected"] = Date.now() - idleSince;
    expect(Date.now() - idleSince >= IDLE_MS - 200, `The session fell asleep ${Date.now() - idleSince} ms after its last action, sooner than the idle time of ${IDLE_MS} ms`);
    const idleLeft = await gone(second.child.pid);
    expect(idleLeft.length === 0, `After the idle time these processes are still running:\n${list(idleLeft)}`);
    log(`live: with a client still connected, the idle session fell asleep ${Date.now() - idleSince} ms after its last action (idle time ${IDLE_MS} ms) and its processes are gone`);
    watcher.send({ type: "pointer", action: "down", x: 10, y: 10, button: 0, deltaX: 0, deltaY: 0 });
    for (const deadline = Date.now() + EFFECT_LIMIT_MS; watcher.refusals.length === 0 && Date.now() < deadline; ) await sleep(20);
    expect(watcher.refusals.some((refusal) => refusal.request === "pointer" && /asleep/.test(refusal.reason)), `Input sent to the sleeping session was not refused with a reason: ${JSON.stringify(watcher.refusals)}`);
    expect((await call("", "GET", {}, idleUrl)).status.state === "asleep", "Input woke the sleeping session");
    watcher.send({ type: "restore", snapshotId: first.id });
    await watcher.until("a restore to wake the idle session again", RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === first.id);
    watcher.close();
    const idlePid = second.child.pid;
    await second.stop();
    second = null;
    const afterStop = await gone(idlePid);
    expect(afterStop.length === 0, `After the process with a short idle time was stopped while its session was awake, these are still running:\n${list(afterStop)}`);

    if ((await wake("again")).state !== "ready") return problems;
    const again = await open();
    began = Date.now();
    again.send({ type: "restore", snapshotId: first.id });
    status = await again.until("the restore to the first snapshot after waking again", RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === first.id);
    times[`restore to snapshot ${first.id} after waking again`] = Date.now() - began;
    exact(status, first, `After waking again and restoring to snapshot ${first.id}`);
    await sleep(SETTLE_MS);
    const awake = await again.firstFrame(FRAME_LIMIT_MS);
    await save(`10-live-awake-again-at-${first.id}.jpg`, awake);
    await looksLike(awake, first, `The page after waking again and restoring to snapshot ${first.id}`);
    expect(leftovers(daemonPid).length > 0, "After waking again no product or browser process is running");
  } catch (error) {
    problems.push(`The live check stopped: ${message(error)}`);
  } finally {
    for (const stream of streams) stream.close();
    await (eye as Eye | null)?.close();
    await (second as ShortIdleProcess | null)?.stop().catch(() => {});
    await writeFile(join(runDir, "live.json"), JSON.stringify({ ok: problems.length === 0, milliseconds: times, problems }, null, 2) + "\n").catch(() => {});
  }
  return problems;
}
