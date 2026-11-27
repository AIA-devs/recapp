import { spawn, type ChildProcess } from "node:child_process";
import { openSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { withoutSessionVars } from "./env.js";

const READY_TIMEOUT_MS = 90_000;
const POLL_MS = 500;
const STOP_GRACE_MS = 3000;

export interface RunningApp {
  url: string;
  startedHere: boolean;
  stop(): Promise<void>;
}

const started = new Set<ChildProcess>();

function killGroup(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid === undefined) return;
  try {
    process.kill(-child.pid, signal);
  } catch {}
}

export function stopAllApps(): void {
  for (const child of started) killGroup(child, "SIGTERM");
}

async function reachable(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000), redirect: "manual" });
    return true;
  } catch {
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function logTail(logPath: string): Promise<string> {
  const log = await readFile(logPath, "utf8").catch(() => "");
  return log.trim().split("\n").slice(-12).join("\n");
}

export async function startApp(command: string, url: string, cwd: string, logPath: string): Promise<RunningApp> {
  if (await reachable(url)) return { url, startedHere: false, stop: async () => {} };
  if (command.trim() === "") throw new Error(`Nothing answers at ${url} and the recap has no command to start the app`);

  const log = openSync(logPath, "a");
  const child = spawn("bash", ["-lc", command], {
    cwd,
    detached: true,
    stdio: ["ignore", log, log],
    env: withoutSessionVars(process.env),
  });
  started.add(child);
  let exited = false;
  child.once("exit", () => {
    exited = true;
    started.delete(child);
  });
  child.once("error", () => {
    exited = true;
    started.delete(child);
  });

  const stop = async (): Promise<void> => {
    if (exited) return;
    killGroup(child, "SIGTERM");
    const deadline = Date.now() + STOP_GRACE_MS;
    while (!exited && Date.now() < deadline) await sleep(100);
    if (!exited) killGroup(child, "SIGKILL");
  };

  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await reachable(url)) return { url, startedHere: true, stop };
    if (exited) throw new Error(`The app stopped before it answered at ${url}.\n${await logTail(logPath)}`);
    await sleep(POLL_MS);
  }
  await stop();
  throw new Error(`The app did not answer at ${url} within ${READY_TIMEOUT_MS / 1000} s.\n${await logTail(logPath)}`);
}
