import { readFileSync, unlinkSync } from "node:fs";
import { link, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { onExit, RUN_ID, sleep, stopOwnedProcesses, type FoundProcess } from "./processes.js";

export interface LockHolder {
  pid: number;
  runId: string;
  startTicks: string | null;
  startedAt: string;
  command: string;
}

export class HarnessBusy extends Error {}

function startTicks(pid: number): string | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? null;
  } catch {
    return null;
  }
}

export function holderAlive(holder: LockHolder, ticksOf: (pid: number) => string | null = startTicks): boolean {
  try {
    process.kill(holder.pid, 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EPERM") return false;
  }
  const now = ticksOf(holder.pid);
  return holder.startTicks === null || now === null || now === holder.startTicks;
}

function parse(raw: string | null): LockHolder | null {
  if (!raw) return null;
  try {
    const holder = JSON.parse(raw) as LockHolder;
    return Number.isInteger(holder.pid) && typeof holder.runId === "string" ? holder : null;
  } catch {
    return null;
  }
}

export interface Acquired {
  path: string;
  staleRun: string | null;
  stopped: FoundProcess[];
}

export async function acquireLock(path: string, command: string): Promise<Acquired> {
  await mkdir(dirname(path), { recursive: true });
  const me: LockHolder = { pid: process.pid, runId: RUN_ID, startTicks: startTicks(process.pid), startedAt: new Date().toISOString(), command };
  let staleRun: string | null = null;
  const stopped: FoundProcess[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await writeFile(path, JSON.stringify(me) + "\n", { flag: "wx" });
      onExit(() => releaseLockSync(path));
      return { path, staleRun, stopped };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    let raw = await readFile(path, "utf8").catch(() => null);
    if (parse(raw) === null) {
      await sleep(300);
      raw = await readFile(path, "utf8").catch(() => null);
    }
    const holder = parse(raw);
    if (holder && holderAlive(holder)) {
      throw new HarnessBusy(
        `Another run holds ${path}: pid ${holder.pid}, started ${holder.startedAt} (${holder.command}). Wait for it to finish. If no such run is going any more, delete ${path}.`,
      );
    }
    const aside = `${path}.stale-${RUN_ID}`;
    try {
      await rename(path, aside);
    } catch {
      continue;
    }
    const moved = await readFile(aside, "utf8").catch(() => null);
    if (moved !== raw) {
      await link(aside, path).catch(() => {});
      await rm(aside, { force: true });
      continue;
    }
    await rm(aside, { force: true });
    if (holder) {
      staleRun = holder.runId;
      stopped.push(...(await stopOwnedProcesses(holder.runId)));
    }
  }
  throw new HarnessBusy(`Could not take ${path}: another run keeps taking it`);
}

export function releaseLockSync(path: string): void {
  try {
    if (parse(readFileSync(path, "utf8"))?.runId === RUN_ID) unlinkSync(path);
  } catch {}
}
