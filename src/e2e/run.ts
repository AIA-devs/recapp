import { type ChildProcess } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { lstat, mkdir, readdir, readFile, rm, stat, symlink, unlink, writeFile } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import type { Recap } from "../recap.js";
import { checkAccess } from "./access.js";
import { automaticProblems, withAutomaticTurns } from "./automatic.js";
import { checkAsk } from "./ask.js";
import { checkAskUi } from "./ask-ui.js";
import { checkChanges } from "./changes.js";
import { checkEmbeddedStage } from "./embedded.js";
import { recapProblems, recapWarnings } from "./checks.js";
import { checkLive } from "./live.js";
import { checkLiveAsk, checkLiveUi } from "./live-ui.js";
import { acquireLock, HarnessBusy } from "./lock.js";
import { CLI, DEMO_APP, E2E_RUNS, LOCK, ROOT } from "./paths.js";
import { openLibrary } from "../visuals/library.js";
import { checkNarration } from "./narration.js";
import { checkPlayer } from "./player.js";
import { checkRealVoice, REAL_SENTENCE } from "./voice-real.js";
import { checkRealConversation, REAL_ANSWER_CHARACTERS } from "./voice-real-conversation.js";
import { elevenLabsKey } from "../voice/config.js";
import {
  assertRunning,
  childEnv,
  exitCode,
  freePort,
  installShutdown,
  Interrupted,
  portFree,
  RUN_ID,
  runProcess,
  signalGroup,
  sleep,
  spawnOwned,
  stopOwnedProcesses,
  stoppingSignal,
  untrackGroup,
} from "./processes.js";
import { ensureDemoThread, type ThreadState } from "./thread.js";
import { checkFieldVisuals } from "./visual-fields-check.js";
import { checkVisuals, visualProblems } from "./visuals.js";
import { checkVoice } from "./voice.js";

const KEEP_RUNS = 5;
const POLL_MS = 2000;
const START_TIMEOUT_MS = 15_000;
const STOP_TIMEOUT_MS = 5000;

type LiveRecap = Recap & { status: string };

const { values } = parseArgs({
  options: {
    model: { type: "string", default: "sonnet" },
    "fresh-thread": { type: "boolean", default: false },
    timeout: { type: "string", default: "15" },
    language: { type: "string" },
    "new-recap": { type: "boolean", default: false },
    voice: { type: "string", default: "fake" },
  },
});

if (values.voice !== "fake" && values.voice !== "real") {
  console.error(`--voice takes fake or real, got "${values.voice}"`);
  process.exit(2);
}

const timeoutMinutes = Number(values.timeout);
if (!Number.isFinite(timeoutMinutes) || timeoutMinutes <= 0) {
  console.error(`--timeout takes a number of minutes, got "${values.timeout}"`);
  process.exit(2);
}

installShutdown();

const began = Date.now();
const runDir = join(E2E_RUNS, RUN_ID);
const home = join(runDir, "home");
const screensDir = join(runDir, "screens");

function elapsed(): string {
  return `${Math.round((Date.now() - began) / 1000)} s`;
}

function log(line: string): void {
  const stamp = `[${elapsed().padStart(5)}]`;
  console.log(line.split("\n").map((part, index) => (index === 0 ? `${stamp} ${part}` : `        ${part}`)).join("\n"));
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function pruneRuns(): Promise<void> {
  const entries = await readdir(E2E_RUNS, { withFileTypes: true }).catch(() => []);
  const runs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  for (const old of runs.slice(0, Math.max(0, runs.length - (KEEP_RUNS - 1)))) {
    await rm(join(E2E_RUNS, old), { recursive: true, force: true });
  }
}

async function pointLatest(warnings: string[]): Promise<void> {
  const latest = join(E2E_RUNS, "latest");
  const existing = await lstat(latest).catch(() => null);
  if (existing && !existing.isSymbolicLink()) {
    warnings.push(`${latest} is not a link, so it was left alone`);
    return;
  }
  if (existing) await unlink(latest);
  await symlink(RUN_ID, latest);
}

async function tail(path: string, lines = 20): Promise<string> {
  const text = await readFile(path, "utf8").catch(() => "");
  return text.trim().split("\n").slice(-lines).join("\n");
}

async function git(args: string[]): Promise<string> {
  const output = await runProcess("git", args, { cwd: ROOT, env: childEnv(), timeoutMs: 30_000 });
  if (output.code !== 0) throw new Error(`git ${args.join(" ")} failed: ${(output.stderr || output.stdout).trim()}`);
  return output.stdout;
}

async function demoAppState(): Promise<{ status: string; contents: string }> {
  const path = relative(ROOT, DEMO_APP);
  const status = (await git(["status", "--porcelain", "--untracked-files=all", "--", path])).trim();
  const files = (await git(["ls-files", "--cached", "--others", "--exclude-standard", "--", path])).split("\n").filter(Boolean);
  const contents: string[] = [];
  for (const file of files.sort()) contents.push(`${file}\0${await readFile(join(ROOT, file), "utf8").catch(() => "(missing)")}`);
  return { status, contents: contents.join("\0") };
}

async function healthPid(port: number): Promise<number | null> {
  const answer = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1000) })
    .then((response) => response.json() as Promise<{ name?: string; pid?: unknown }>)
    .catch(() => null);
  return answer?.name === "recapp" && typeof answer.pid === "number" ? answer.pid : null;
}

class RecappProcess {
  private exited = false;

  private constructor(
    readonly port: number,
    readonly child: ChildProcess,
    readonly logPath: string,
  ) {
    child.once("exit", () => {
      this.exited = true;
    });
    child.once("error", () => {
      this.exited = true;
    });
  }

  static env(port: number, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
    return childEnv({ RECAPP_HOME: home, RECAPP_PORT: String(port), RECAPP_HOST: "127.0.0.1", RECAPP_VOICE: values.voice === "real" ? "off" : "fake", ...extra });
  }

  static async start(port: number, logPath: string, extra: Record<string, string> = {}): Promise<RecappProcess> {
    const output = openSync(logPath, "a");
    let child: ChildProcess;
    try {
      child = spawnOwned(process.execPath, [CLI, "serve"], { cwd: home, env: RecappProcess.env(port, extra), stdio: ["ignore", output, output] });
    } finally {
      closeSync(output);
    }
    const recapp = new RecappProcess(port, child, logPath);
    let spawnError: Error | null = null;
    child.once("error", (error) => (spawnError = error));
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (spawnError) throw new Error(`Could not start the RECAPP process: ${message(spawnError)}`);
      if (recapp.exited) throw new Error(`The RECAPP process exited at start:\n${await tail(logPath)}`);
      const pid = await healthPid(port);
      if (pid === child.pid) return recapp;
      if (pid !== null) throw new Error(`Another RECAPP process (pid ${pid}) answers on port ${port}`);
      await sleep(200);
    }
    await recapp.stop();
    throw new Error(`The RECAPP process did not answer within ${START_TIMEOUT_MS / 1000} s:\n${await tail(logPath)}`);
  }

  url(path: string): string {
    return `http://127.0.0.1:${this.port}${path}`;
  }

  async recap(id: string): Promise<LiveRecap> {
    const response = await fetch(this.url(`/api/recaps/${id}`), { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`RECAPP answered ${response.status} for recap ${id}`);
    return (await response.json()) as LiveRecap;
  }

  private async ours(): Promise<boolean> {
    return !this.exited && (await healthPid(this.port)) === this.child.pid;
  }

  async stop(): Promise<void> {
    if (await this.ours()) {
      await fetch(this.url("/api/shutdown"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(3000),
      }).catch(() => null);
      const deadline = Date.now() + STOP_TIMEOUT_MS;
      while (!this.exited && Date.now() < deadline) await sleep(100);
    }
    signalGroup(this.child.pid, "SIGTERM");
    const deadline = Date.now() + STOP_TIMEOUT_MS;
    while (!this.exited && Date.now() < deadline) await sleep(100);
    if (!this.exited) signalGroup(this.child.pid, "SIGKILL");
    untrackGroup(this.child.pid);
  }
}

async function startRecap(recapp: RecappProcess, thread: ThreadState, model: string): Promise<string> {
  const args = [CLI, "start", "--session", thread.sessionId, "--cwd", thread.cwd, "--model", model, "--reset"];
  if (values.language) args.push("--language", values.language);
  log(`recapp start --session ${thread.sessionId} --cwd ${thread.cwd} --model ${model} --reset${values.language ? ` --language ${values.language}` : ""}`);
  const output = await runProcess(process.execPath, args, { cwd: ROOT, env: RecappProcess.env(recapp.port), timeoutMs: 30_000 });
  const opened = /Open: (\S+)/.exec(output.stdout)?.[1] ?? "";
  const id = /\/r\/([a-f0-9]{8})(?:\?|$)/.exec(opened)?.[1];
  if (output.code !== 0 || !id) throw new Error(`recapp start failed (code ${output.code}):\n${(output.stderr || output.stdout).trim()}`);
  log(`Recap ${id} is being prepared: ${opened}`);
  return id;
}

function stageLine(stage: Recap["stages"][number]): string {
  const took = stage.startedAt && stage.finishedAt ? ` in ${Math.round((Date.parse(stage.finishedAt) - Date.parse(stage.startedAt)) / 1000)} s` : "";
  const detail = stage.error ? `error: ${stage.error}` : (stage.note ?? "");
  return `${stage.name.padEnd(9)} ${stage.status}${took}  ${detail}`;
}

async function waitForRecap(recapp: RecappProcess, id: string): Promise<{ recap: LiveRecap; timedOut: boolean }> {
  const deadline = Date.now() + timeoutMinutes * 60_000;
  const seen = new Map<string, string>();
  let recap = await recapp.recap(id);
  while (true) {
    for (const stage of recap.stages) {
      const line = `${stage.status}|${stage.note ?? ""}|${stage.error ?? ""}`;
      if (seen.get(stage.name) === line || stage.status === "pending") continue;
      seen.set(stage.name, line);
      log(`  ${stageLine(stage)}`);
    }
    if (recap.status !== "preparing") return { recap, timedOut: false };
    if (Date.now() > deadline) return { recap, timedOut: true };
    await sleep(POLL_MS);
    assertRunning();
    recap = await recapp.recap(id);
  }
}

async function snapshotFileProblems(recap: Recap): Promise<string[]> {
  const problems: string[] = [];
  const files = recap.snapshots.flatMap((snapshot) => (snapshot.before ? [snapshot.file, snapshot.before.file] : [snapshot.file]));
  for (const file of files) {
    const path = join(home, "recaps", recap.id, "snapshots", file);
    const size = await stat(path).then(
      (info) => info.size,
      () => 0,
    );
    if (size === 0) problems.push(`Snapshot ${file} is missing or empty at ${path}`);
  }
  return problems;
}

async function failureReport(recap: LiveRecap, recapp: RecappProcess): Promise<string> {
  const lines = ["Stages:", ...recap.stages.map((stage) => `  ${stageLine(stage)}`)];
  if (recap.failures.length > 0) {
    lines.push("Failed steps:");
    for (const failure of recap.failures) {
      const beat = recap.presentation?.points[failure.pointIndex]?.beats[failure.beatIndex];
      lines.push(`  ${failure.pointIndex + 1}.${failure.beatIndex + 1} ${JSON.stringify(beat ?? null)}\n    ${failure.message}`);
    }
  }
  const appLog = await tail(join(home, "recaps", recap.id, "app.log"), 15);
  if (appLog) lines.push("Product log:", appLog.replace(/^/gm, "  "));
  const recappLog = await tail(recapp.logPath, 15);
  if (recappLog) lines.push("RECAPP log:", recappLog.replace(/^/gm, "  "));
  return lines.join("\n");
}

interface Summary {
  ok: boolean;
  runDir: string | null;
  recapId: string | null;
  sessionId: string | null;
  cwd: string | null;
  port: number | null;
  seconds: { thread: number | null; recap: number | null; player: number | null; total: number };
  stages: string[];
  snapshots: number;
  problems: string[];
  warnings: string[];
  screenshots: string[];
}

async function main(summary: Summary): Promise<void> {
  const { problems, warnings } = summary;
  let recapp: RecappProcess | null = null;
  let demoBefore: { status: string; contents: string } | null = null;

  try {
    const lock = await acquireLock(LOCK, `npm run e2e (pid ${process.pid})`);
    await pruneRuns();
    await mkdir(home, { recursive: true });
    summary.runDir = runDir;
    await pointLatest(warnings);
    log(`Run folder: ${runDir}`);
    if (lock.staleRun) log(`Took over the lock of run ${lock.staleRun}, which is gone`);
    for (const found of lock.stopped) log(`Stopped a process that run left behind: ${found.pid} ${found.command}`);

    if (values.voice === "real") {
      problems.push(...(await checkRealVoice(home, log)));
      log(problems.length === 0 ? "The real voice spoke one sentence, the route served it, and the second time it came from the cache" : "The real voice check found problems");
      if (problems.length > 0) return;
    }

    demoBefore = await demoAppState();
    if (demoBefore.status !== "") {
      warnings.push(`demo/app has changes git does not hold yet, so only changes made during this run are checked:\n${demoBefore.status}`);
    }

    const threadStarted = Date.now();
    const thread = await ensureDemoThread({ model: values.model, fresh: values["fresh-thread"], log: (line) => log(`thread: ${line}`) });
    summary.seconds.thread = Math.round((Date.now() - threadStarted) / 1000);
    summary.sessionId = thread.sessionId;
    summary.cwd = thread.cwd;

    const automatic = await withAutomaticTurns(thread, values.model, (line) => log(`thread: ${line}`));

    const port = await freePort();
    summary.port = port;
    recapp = await RecappProcess.start(port, join(runDir, "recapp.log"));
    log(`RECAPP process ${recapp.child.pid} listening on 127.0.0.1:${port}, RECAPP_HOME=${home}`);

    const recapStarted = Date.now();
    const id = await startRecap(recapp, automatic.thread, values.model);
    summary.recapId = id;
    const { recap, timedOut } = await waitForRecap(recapp, id);
    summary.seconds.recap = Math.round((Date.now() - recapStarted) / 1000);
    summary.stages = recap.stages.map(stageLine);
    summary.snapshots = recap.snapshots.length;

    if (timedOut) problems.push(`The recap was not ready within ${timeoutMinutes} minutes`);
    const english = !values.language || /^english$/i.test(values.language);
    problems.push(...recapProblems(recap, { requests: thread.messages.length, english }), ...(await snapshotFileProblems(recap)));
    problems.push(...automaticProblems(recap, automatic.turns));
    const library = await openLibrary();
    if (!library) problems.push("The visuals library is not in visuals/");
    else if (values.voice !== "real" && recap.stages.every((stage) => stage.status === "done")) problems.push(...visualProblems(recap, library));
    warnings.push(...recapWarnings(recap));
    if (problems.length > 0) {
      log(`The recap is ${recap.status}.\n${await failureReport(recap, recapp)}`);
      return;
    }
    log(`Recap ready: ${recap.presentation?.points.length ?? 0} points, ${recap.snapshots.length} snapshots, ${Math.round((recap.timeline?.duration ?? 0) / 1000)} s of show, product at ${recap.product?.url}`);

    if (values.voice === "real") {
      const key = await elevenLabsKey(process.env, join(homedir(), ".recapp"));
      if (!key) {
        problems.push("No ElevenLabs key was found for the conversation with the real voice");
        return;
      }
      await recapp.stop();
      const realLog = join(runDir, "recapp-real-voice.log");
      recapp = await RecappProcess.start(port, realLog, { RECAPP_VOICE: "", ELEVENLABS_API_KEY: key, RECAPP_VOICE_ANSWER_CHARS: String(REAL_ANSWER_CHARACTERS) });
      const conversation = await checkRealConversation({ base: recapp.url(""), home, recapId: id, key, spent: REAL_SENTENCE.length, logs: [realLog, join(runDir, "recapp.log")], log });
      problems.push(...conversation);
      log(conversation.length === 0 ? "A question spoken by the real voice was transcribed and answered aloud, and the word times of the recordings match their text" : "The conversation with the real voice found problems");
      return;
    }

    assertRunning();
    const playerStarted = Date.now();
    const player = await checkPlayer(recapp.url(`/r/${id}`), recap, screensDir);
    summary.seconds.player = Math.round((Date.now() - playerStarted) / 1000);
    summary.screenshots = player.screenshots;
    problems.push(...player.problems);
    warnings.push(...player.warnings);
    log(player.problems.length === 0 ? "The player plays through every point without stopping and seeks back" : "The player check found problems");
    problems.push(...(await checkLive(recapp.url(`/api/recaps/${id}/live`), recap, recapp.child.pid, screensDir, summary.screenshots, log)));
    await recapp.stop();
    recapp = await RecappProcess.start(port, join(runDir, "recapp-stream.log"), { RECAPP_EMBED: "off" });
    log("RECAPP started again with embedding switched off, to check the live page as a stream");
    problems.push(...(await checkLiveUi(recapp.url(`/r/${id}`), recapp.url(`/api/recaps/${id}/live`), recap, screensDir, summary.screenshots, log)));
    await recapp.stop();
    recapp = await RecappProcess.start(port, join(runDir, "recapp.log"));
    log("RECAPP started again with embedding on");
    problems.push(...(await checkEmbeddedStage({ runDir, screensDir, screenshots: summary.screenshots, log })));
    problems.push(...(await checkAskUi(recapp.url(`/r/${id}`), recap, screensDir, summary.screenshots, log)));
    problems.push(...(await checkAsk(recapp.url(""), recap, log)));
    problems.push(...(await checkLiveAsk(recapp.url(`/r/${id}`), recapp.url(`/api/recaps/${id}/live`), recap, screensDir, summary.screenshots, log)));
    const drawn = await checkVisuals(recapp.url(`/r/${id}`), recap, screensDir);
    summary.screenshots.push(...drawn.screenshots);
    problems.push(...drawn.problems);
    warnings.push(...drawn.warnings);
    log(drawn.problems.length === 0 ? "The visual is drawn, plays its step, and seeking puts it at the right step" : "The visual check found problems");
    if (library) {
      const page = recapp.url(`/r/${id}`);
      const fields = await checkFieldVisuals({ url: () => page, id: () => id, cwd: thread.cwd, generic: false }, library, screensDir, log);
      summary.screenshots.push(...fields.screenshots);
      problems.push(...fields.problems);
      warnings.push(...fields.warnings);
    }
    const narrated = await checkNarration({ base: recapp.url(""), home, env: RecappProcess.env(recapp.port), recap, screensDir, screenshots: summary.screenshots, log });
    problems.push(...narrated);
    log(narrated.length === 0 ? "Every say beat is spoken, the sound follows the clock, and a voice switch and back makes no new recording" : "The narration check found problems");
    problems.push(...(await checkVoice({ base: recapp.url(""), recap, runDir, screensDir, screenshots: summary.screenshots, log })));
    problems.push(...(await checkAccess(recapp.port, home, id, log)));
    problems.push(...(await checkChanges({ base: recapp.url(""), home, recap, cwd: thread.cwd, screensDir, screenshots: summary.screenshots, newRecap: values["new-recap"] === true, log })));
  } catch (error) {
    const signal = stoppingSignal();
    if (signal) problems.push(`Stopped by ${signal}`);
    else if (error instanceof HarnessBusy || error instanceof Interrupted) problems.push(error.message);
    else problems.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
  } finally {
    if (recapp) {
      await recapp.stop().catch((error: unknown) => problems.push(`Could not stop the RECAPP process: ${message(error)}`));
      log("RECAPP process stopped");
    }
    for (const found of await stopOwnedProcesses()) {
      problems.push(`A process this run started was still running at the end: ${found.pid} ${found.command}`);
    }
    if (recapp && !(await portFree(recapp.port, "127.0.0.1"))) {
      problems.push(`Port ${recapp.port} of the RECAPP process is still taken after everything this run started was stopped`);
    }
    if (demoBefore && !stoppingSignal()) {
      const after = await demoAppState().catch(() => null);
      if (!after || after.status !== demoBefore.status || after.contents !== demoBefore.contents) {
        problems.push(`The tracked demo/app folder changed during the run:\n${after?.status ?? "(git could not be read)"}`);
      }
    }
  }
}

const summary: Summary = {
  ok: false,
  runDir: null,
  recapId: null,
  sessionId: null,
  cwd: null,
  port: null,
  seconds: { thread: null, recap: null, player: null, total: 0 },
  stages: [],
  snapshots: 0,
  problems: [],
  warnings: [],
  screenshots: [],
};
await main(summary);
summary.seconds.total = Math.round((Date.now() - began) / 1000);
summary.ok = summary.problems.length === 0;
if (summary.runDir) await writeFile(join(summary.runDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n").catch(() => {});

console.log("");
for (const warning of summary.warnings) console.log(`warning: ${warning.replace(/\n/g, "\n  ")}`);
if (summary.ok) {
  if (values.voice === "real") console.log(`E2E PASSED with the real voice in ${summary.seconds.total} s`);
  else console.log(`E2E PASSED in ${summary.seconds.total} s (thread ${summary.seconds.thread} s, recap ${summary.seconds.recap} s, player ${summary.seconds.player} s)`);
} else {
  console.log(`E2E FAILED in ${summary.seconds.total} s:`);
  for (const problem of summary.problems) console.log(`  - ${problem.replace(/\n/g, "\n    ")}`);
}
if (summary.runDir) console.log(`Run folder: ${summary.runDir}`);
if (summary.screenshots.length > 0) console.log(`Screenshots:\n${summary.screenshots.map((path) => `  ${path}`).join("\n")}`);
if (summary.recapId) {
  const key = (await readFile(join(home, "viewer-key"), "utf8").catch(() => "")).trim();
  console.log(`Watch this recap: RECAPP_HOME=${home} RECAPP_PORT=<free port> RECAPP_HOST=0.0.0.0 node dist/cli.js serve
  then open http://${hostname()}:<port>/r/${summary.recapId}${key ? `?k=${key}` : ""}`);
}
process.exit(exitCode(summary.ok));
