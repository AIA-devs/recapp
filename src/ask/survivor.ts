import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import type { Running } from "./book.js";

const GRACE_MS = 3000;
const POLL_MS = 100;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export async function commandLine(pid: number): Promise<string | null> {
  const proc = await readFile(`/proc/${pid}/cmdline`, "utf8").catch(() => null);
  if (proc !== null) return proc.split("\0").join(" ").trim();
  return new Promise((resolve) => {
    execFile("ps", ["-o", "args=", "-p", String(pid)], (error, stdout) => resolve(error ? null : stdout.trim() || null));
  });
}

async function ownerRuns(owner: number | null): Promise<boolean> {
  if (owner === null || owner === process.pid || !alive(owner)) return false;
  const command = await commandLine(owner);
  return command !== null && /\bserve\b/.test(command);
}

export async function stopSurvivor(running: Running): Promise<"stopped" | "gone" | "not ours" | "owner runs"> {
  if (!alive(running.pid)) return "gone";
  if (await ownerRuns(running.owner)) return "owner runs";
  const command = await commandLine(running.pid);
  if (command === null) return "gone";
  if (!command.includes(running.copyId) || !command.includes("--resume")) return "not ours";
  try {
    process.kill(running.pid, "SIGTERM");
  } catch {
    return "gone";
  }
  const deadline = Date.now() + GRACE_MS;
  while (alive(running.pid) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  if (alive(running.pid)) {
    try {
      process.kill(running.pid, "SIGKILL");
    } catch {}
  }
  return "stopped";
}
