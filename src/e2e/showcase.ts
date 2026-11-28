import { closeSync, existsSync, openSync, statSync } from "node:fs";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Recap } from "../recap.js";
import { acquireLock } from "./lock.js";
import { CLI, LOCK, USER_RECAPP_PORT, WORK } from "./paths.js";
import { childEnv, exitCode, freePort, installShutdown, runProcess, signalGroup, sleep, spawnOwned, stoppingSignal, untrackGroup } from "./processes.js";
import { finishedRecap, showcaseCommand } from "./showcase-command.js";
import { ensureDemoThread } from "./thread.js";

const HOME = join(WORK, "showcase");
const START_TIMEOUT_MS = 15_000;
const RECAP_TIMEOUT_MS = 20 * 60 * 1000;

const { values } = parseArgs({
  options: { model: { type: "string", default: "sonnet" }, language: { type: "string", default: "English" }, fresh: { type: "boolean", default: false } },
});

installShutdown();

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

async function recapsIn(home: string): Promise<Recap[]> {
  const dir = join(home, "recaps");
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const recaps: Recap[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const raw = await readFile(join(dir, entry.name, "recap.json"), "utf8").catch(() => null);
    if (!raw) continue;
    try {
      recaps.push(JSON.parse(raw) as Recap);
    } catch {}
  }
  return recaps;
}

async function health(port: number): Promise<{ pid: number } | null> {
  const answer = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) })
    .then((response) => response.json() as Promise<{ name?: string; pid?: unknown }>)
    .catch(() => null);
  return answer?.name === "recapp" && typeof answer.pid === "number" ? { pid: answer.pid } : null;
}

interface Started {
  pid: number | undefined;
  port: number;
  stop(): Promise<void>;
}

async function serve(bin: string, args: string[], port: number, env: NodeJS.ProcessEnv, logPath: string, expectPid: boolean): Promise<Started> {
  const log = openSync(logPath, "a");
  const child = (() => {
    try {
      return spawnOwned(bin, args, { cwd: HOME, env, stdio: ["ignore", log, log] });
    } finally {
      closeSync(log);
    }
  })();
  let exited = false;
  child.once("exit", () => (exited = true));
  const stop = async () => {
    await fetch(`http://127.0.0.1:${port}/api/shutdown`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(3000) }).catch(() => null);
    for (let waited = 0; !exited && waited < 5000; waited += 100) await sleep(100);
    if (!exited) signalGroup(child.pid, "SIGTERM");
    for (let waited = 0; !exited && waited < 3000; waited += 100) await sleep(100);
    if (!exited) signalGroup(child.pid, "SIGKILL");
    untrackGroup(child.pid);
  };
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (exited) throw new Error(`RECAPP exited at start, see ${logPath}`);
    const found = await health(port);
    if (found && (!expectPid || found.pid === child.pid)) return { pid: found.pid, port, stop };
    if (found && expectPid) throw new Error(`Another RECAPP process (pid ${found.pid}) answers on port ${port}`);
    await sleep(200);
  }
  await stop();
  throw new Error(`RECAPP did not answer on port ${port} within ${START_TIMEOUT_MS / 1000} s, see ${logPath}`);
}

async function prepare(): Promise<Recap> {
  const lock = await acquireLock(LOCK, `npm run showcase (pid ${process.pid})`);
  if (lock.staleRun) console.log(`Took over the lock of run ${lock.staleRun}, which is gone`);
  const thread = await ensureDemoThread({ model: values.model, fresh: false, log: (line) => console.log(`thread: ${line}`) });
  const reset = await runProcess("npm", ["run", "reset", "--silent"], { cwd: thread.cwd, env: childEnv(), timeoutMs: 60_000 });
  if (reset.code !== 0) throw new Error(`npm run reset failed in ${thread.cwd}: ${(reset.stderr || reset.stdout).trim()}`);
  const port = await freePort();
  const env = childEnv({ RECAPP_HOME: HOME, RECAPP_PORT: String(port), RECAPP_HOST: "127.0.0.1" });
  const recapp = await serve(process.execPath, [CLI, "serve"], port, env, join(HOME, "prepare.log"), true);
  try {
    const started = await runProcess(process.execPath, [CLI, "start", "--session", thread.sessionId, "--cwd", thread.cwd, "--model", values.model, "--language", values.language], {
      cwd: HOME,
      env,
      timeoutMs: 30_000,
    });
    const id = /\/r\/([a-f0-9]{8})/.exec(started.stdout)?.[1];
    if (started.code !== 0 || !id) throw new Error(`recapp start failed: ${(started.stderr || started.stdout).trim()}`);
    console.log(`Preparing recap ${id} of the demo thread ${thread.sessionId}`);
    const deadline = Date.now() + RECAP_TIMEOUT_MS;
    let last = "";
    while (Date.now() < deadline) {
      const recap = (await fetch(`http://127.0.0.1:${port}/api/recaps/${id}`).then((response) => response.json())) as Recap & { status: string };
      const line = recap.stages.map((stage) => `${stage.name} ${stage.status}`).join(", ");
      if (line !== last) console.log(`  ${line}`);
      last = line;
      if (recap.status === "ready") return recap;
      if (recap.status === "failed") {
        const failed = recap.stages.find((stage) => stage.status === "failed");
        throw new Error(`The recap failed at ${failed?.name}: ${failed?.error}`);
      }
      await sleep(2000);
    }
    throw new Error(`The recap was not ready within ${RECAP_TIMEOUT_MS / 60000} minutes`);
  } finally {
    await recapp.stop();
  }
}

async function check(recap: Recap, command: string): Promise<void> {
  const before = await health(USER_RECAPP_PORT);
  const port = await freePort();
  const env = { ...childEnv(), PORT: String(port), RECAPP_PUBLIC_URL: "http://elsewhere.example", RECAPP_HOME: "/nonexistent" };
  const recapp = await serve("bash", ["-c", `exec ${command}`], port, env, join(HOME, "check.log"), true);
  try {
    const page = await fetch(`http://localhost:${port}/r/${recap.id}`, { signal: AbortSignal.timeout(5000) });
    const view = (await fetch(`http://localhost:${port}/api/recaps/${recap.id}`, { signal: AbortSignal.timeout(5000) }).then((response) => response.json())) as { status?: string };
    if (page.status !== 200 || view.status !== "ready") throw new Error(`The showcase answered ${page.status} for its page and "${view.status}" for its recap`);
    const after = await health(USER_RECAPP_PORT);
    if (before && after?.pid !== before.pid) throw new Error(`The RECAPP process on port ${USER_RECAPP_PORT} changed while the showcase ran`);
    console.log(`Checked: the command serves the recap on port ${port}${before ? `, and the RECAPP process on port ${USER_RECAPP_PORT} (pid ${before.pid}) kept running` : ""}`);
  } finally {
    await recapp.stop();
  }
}

let ok = false;
try {
  if (values.fresh) await rm(HOME, { recursive: true, force: true });
  await mkdir(HOME, { recursive: true });
  const existing = values.fresh ? null : finishedRecap(await recapsIn(HOME), isDirectory);
  const recap = existing ?? (await prepare());
  if (existing) console.log(`Reusing recap ${existing.id} in ${HOME}`);
  const command = showcaseCommand(HOME, CLI);
  await check(recap, command);
  console.log(`
Showcase ready: a RECAPP home with a finished recap of the demo thread.
  home:  ${HOME}
  recap: ${recap.id} ${recap.brief?.title ?? ""}

Start RECAPP on it, on the port in PORT (${existsSync(CLI) ? "built" : "run npm run build first"}):
  ${command}

Open: /r/${recap.id}`);
  ok = true;
} catch (error) {
  const signal = stoppingSignal();
  console.error(signal ? `Stopped by ${signal}` : error instanceof Error ? error.message : String(error));
}
process.exit(exitCode(ok));
