import { spawn, type ChildProcess, type StdioOptions } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, readlinkSync } from "node:fs";
import { createServer } from "node:net";
import { sep } from "node:path";
import { withoutSessionVars } from "../env.js";
import { USER_RECAPP_PORT } from "./paths.js";

export const RUN_MARKER = "RECAPP_E2E_RUN";
export const RUN_ID = `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${process.pid}-${randomBytes(3).toString("hex")}`;

const STOP_GRACE_MS = 3000;
const FORCE_EXIT_MS = 15_000;
const KEPT_RECAPP_VARIABLES = new Set(["RECAPP_CLAUDE_BIN"]);
const EXIT_CODES: Record<string, number> = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };

export class Interrupted extends Error {}

let stoppingFor: NodeJS.Signals | null = null;
const groups = new Set<number>();
const exitHooks: (() => void)[] = [];

export function childEnv(extra: Record<string, string> = {}, base: NodeJS.ProcessEnv = process.env, runId = RUN_ID): NodeJS.ProcessEnv {
  const env = withoutSessionVars(base);
  for (const key of Object.keys(env)) {
    if (key.startsWith("RECAPP_") && !KEPT_RECAPP_VARIABLES.has(key)) delete env[key];
  }
  return { ...env, LANG: env.LANG ?? "C.UTF-8", TERM: "dumb", ...extra, [RUN_MARKER]: runId };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function stoppingSignal(): NodeJS.Signals | null {
  return stoppingFor;
}

export function assertRunning(): void {
  if (stoppingFor) throw new Interrupted(`Stopped by ${stoppingFor}`);
}

export function signalGroup(pid: number | undefined, signal: NodeJS.Signals): boolean {
  if (pid === undefined) return false;
  try {
    process.kill(-pid, signal);
    return true;
  } catch {
    return false;
  }
}

export function trackGroup(pid: number | undefined): void {
  if (pid !== undefined) groups.add(pid);
}

export function untrackGroup(pid: number | undefined): void {
  if (pid !== undefined) groups.delete(pid);
}

export function onExit(hook: () => void): void {
  exitHooks.push(hook);
}

export interface OwnedSpawn {
  cwd: string;
  env: NodeJS.ProcessEnv;
  stdio: StdioOptions;
}

export function spawnOwned(bin: string, args: string[], options: OwnedSpawn): ChildProcess {
  assertRunning();
  const child = spawn(bin, args, { cwd: options.cwd, env: options.env, stdio: options.stdio, detached: true });
  trackGroup(child.pid);
  return child;
}

export interface Finished {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
}

export interface RunOptions {
  cwd: string;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
}

export function runProcess(bin: string, args: string[], options: RunOptions): Promise<Finished> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    let child: ChildProcess;
    try {
      child = spawnOwned(bin, args, { cwd: options.cwd, env: options.env, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      reject(error);
      return;
    }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let killTimer: NodeJS.Timeout | null = null;
    const timer = setTimeout(() => {
      timedOut = true;
      signalGroup(child.pid, "SIGTERM");
      killTimer = setTimeout(() => signalGroup(child.pid, "SIGKILL"), STOP_GRACE_MS);
    }, options.timeoutMs);
    const clearTimers = () => {
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
    };
    child.stdout?.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
    child.stderr?.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimers();
      untrackGroup(child.pid);
      reject(new Error(`Could not run ${bin}: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimers();
      signalGroup(child.pid, "SIGTERM");
      untrackGroup(child.pid);
      resolve({ code, stdout, stderr, timedOut, durationMs: Date.now() - started });
    });
  });
}

export function environHas(environ: Buffer | string, name: string, value: string): boolean {
  const text = typeof environ === "string" ? environ : environ.toString("utf8");
  return text.split("\0").includes(`${name}=${value}`);
}

export interface FoundProcess {
  pid: number;
  command: string;
}

function processIds(): number[] {
  try {
    return readdirSync("/proc")
      .map(Number)
      .filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);
  } catch {
    return [];
  }
}

function describe(pid: number): FoundProcess {
  try {
    return { pid, command: readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim() };
  } catch {
    return { pid, command: "" };
  }
}

function carriesMarker(pid: number, runId: string): boolean {
  try {
    return environHas(readFileSync(`/proc/${pid}/environ`), RUN_MARKER, runId);
  } catch {
    return false;
  }
}

export function ownedProcesses(runId = RUN_ID): FoundProcess[] {
  return processIds()
    .filter((pid) => carriesMarker(pid, runId))
    .map(describe);
}

export function processesInFolder(dir: string): FoundProcess[] {
  const found: FoundProcess[] = [];
  for (const pid of processIds()) {
    let cwd: string;
    try {
      cwd = readlinkSync(`/proc/${pid}/cwd`);
    } catch {
      continue;
    }
    if (cwd === dir || cwd.startsWith(dir + sep)) found.push(describe(pid));
  }
  return found;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function signalAll(found: FoundProcess[], signal: NodeJS.Signals): void {
  for (const { pid } of found) {
    try {
      process.kill(pid, signal);
    } catch {}
  }
}

export async function stopOwnedProcesses(runId = RUN_ID): Promise<FoundProcess[]> {
  const found = ownedProcesses(runId);
  signalAll(found, "SIGTERM");
  const deadline = Date.now() + STOP_GRACE_MS;
  while (found.some(({ pid }) => alive(pid)) && Date.now() < deadline) await sleep(100);
  signalAll(
    found.filter(({ pid }) => alive(pid) && carriesMarker(pid, runId)),
    "SIGKILL",
  );
  return found;
}

export function killEverythingSync(signal: NodeJS.Signals): void {
  for (const pid of groups) signalGroup(pid, signal);
  signalAll(ownedProcesses(), signal);
}

export function installShutdown(): void {
  const handle = (signal: NodeJS.Signals) => {
    const code = EXIT_CODES[signal] ?? 1;
    if (stoppingFor) {
      killEverythingSync("SIGKILL");
      process.exit(code);
    }
    stoppingFor = signal;
    process.stderr.write(`\n${signal}: stopping everything this run started. Send it again to stop at once.\n`);
    killEverythingSync("SIGTERM");
    setTimeout(() => {
      killEverythingSync("SIGKILL");
      process.exit(code);
    }, FORCE_EXIT_MS);
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, handle);
  process.on("exit", () => {
    killEverythingSync("SIGTERM");
    for (const hook of exitHooks) {
      try {
        hook();
      } catch {}
    }
  });
}

export function exitCode(ok: boolean): number {
  if (stoppingFor) return EXIT_CODES[stoppingFor] ?? 1;
  return ok ? 0 : 1;
}

export function portFree(port: number, host = "0.0.0.0"): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, host, () => server.close(() => resolve(true)));
  });
}

export async function freePort(): Promise<number> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const port = await new Promise<number>((resolve, reject) => {
      const server = createServer();
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => {
        const address = server.address();
        const chosen = typeof address === "object" && address ? address.port : 0;
        server.close(() => resolve(chosen));
      });
    });
    if (port !== 0 && port !== USER_RECAPP_PORT && (await portFree(port))) return port;
  }
  throw new Error("Could not find a free port");
}
