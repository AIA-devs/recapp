import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

export const MARK_VARIABLE = "RECAPP_WORK";
const STOP_GRACE_MS = 3000;
const POLL_MS = 100;

export interface Group {
  group: number;
  startTime: string;
}

export interface Owner {
  pid: number;
  startTime: string | null;
}

export interface MarkedProcess {
  pid: number;
  group: number | null;
  startTime: string | null;
}

function procFields(pid: number): string[] | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  } catch {
    return null;
  }
}

function ps(args: string[]): string | null {
  try {
    return execFileSync("ps", args, { encoding: "utf8", timeout: 3000, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

function hasProc(): boolean {
  return procFields(process.pid) !== null;
}

export function startTimeOf(pid: number): string | null {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  const fields = procFields(pid);
  if (fields) return fields[0] === "Z" || fields[0] === "X" ? null : (fields[19] ?? null);
  if (hasProc()) return null;
  const [state, ...started] = (ps(["-o", "stat=,lstart=", "-p", String(pid)]) ?? "").trim().split(/\s+/);
  if (!state || state.startsWith("Z") || started.length === 0) return null;
  return started.join(" ");
}

export function groupOf(pid: number): number | null {
  const text = hasProc() ? procFields(pid)?.[2] : ps(["-o", "pgid=", "-p", String(pid)])?.trim();
  const group = text === undefined || text === "" ? NaN : Number(text);
  return Number.isInteger(group) && group > 0 ? group : null;
}

export function owner(): Owner {
  return { pid: process.pid, startTime: startTimeOf(process.pid) };
}

export function ownerRuns(recorded: Owner | null): boolean {
  if (!recorded || recorded.pid === process.pid || recorded.startTime === null) return false;
  return startTimeOf(recorded.pid) === recorded.startTime;
}

export function markOf(recapId: string, runId: string): string {
  return `${recapId}.${runId}`;
}

export function markedProcesses(mark: string): MarkedProcess[] {
  const needle = `${MARK_VARIABLE}=${mark}`;
  const found: number[] = [];
  if (hasProc()) {
    let pids: number[];
    try {
      pids = readdirSync("/proc").map(Number).filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);
    } catch {
      pids = [];
    }
    for (const pid of pids) {
      let environ: string;
      try {
        environ = readFileSync(`/proc/${pid}/environ`, "latin1");
      } catch {
        continue;
      }
      if (environ.split("\0").includes(needle)) found.push(pid);
    }
  } else {
    for (const line of (ps(["eww", "-A", "-o", "pid=,command="]) ?? "").split("\n")) {
      const match = /^\s*(\d+)\s(.*)$/.exec(line);
      if (match && Number(match[1]) !== process.pid && (match[2] ?? "").split(/\s+/).includes(needle)) found.push(Number(match[1]));
    }
  }
  return found.map((pid) => ({ pid, group: groupOf(pid), startTime: startTimeOf(pid) }));
}

export function groupsOf(processes: MarkedProcess[]): Group[] {
  const groups = new Map<number, string>();
  for (const found of processes) {
    if (found.group === null || found.group <= 1 || groups.has(found.group)) continue;
    const leader = startTimeOf(found.group);
    if (leader !== null) groups.set(found.group, leader);
  }
  return [...groups].map(([group, startTime]) => ({ group, startTime }));
}

function signal(target: number, name: NodeJS.Signals): void {
  try {
    process.kill(target, name);
  } catch {}
}

function same(found: { pid: number; startTime: string | null }): boolean {
  return found.startTime !== null && startTimeOf(found.pid) === found.startTime;
}

export function signalMarked(mark: string, groups: Group[], name: NodeJS.Signals): MarkedProcess[] {
  const marked = markedProcesses(mark);
  for (const group of groups) if (group.group > 1 && startTimeOf(group.group) === group.startTime) signal(-group.group, name);
  for (const found of marked) if (same(found)) signal(found.pid, name);
  return marked;
}

export async function stopMarked(mark: string, groups: Group[] = [], graceMs = STOP_GRACE_MS): Promise<number> {
  const first = signalMarked(mark, groups, "SIGTERM");
  const living = () => [...first.filter(same), ...groups.filter((group) => startTimeOf(group.group) === group.startTime).map((group) => ({ pid: group.group, startTime: group.startTime }))];
  const deadline = Date.now() + graceMs;
  while (living().length > 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  if (living().length > 0) signalMarked(mark, groups, "SIGKILL");
  return first.length;
}
