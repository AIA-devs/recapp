import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { SessionRef } from "./agents/types.js";
import type { Recap, RecapOptions } from "./recap.js";

export const RECAP_ID = /^[a-f0-9]{8}$/;
const RESTARTED = "RECAPP was restarted before this step finished";

function markStages(recap: Recap): boolean {
  const running = recap.stages.filter((stage) => stage.status === "running");
  for (const stage of running) {
    stage.status = "failed";
    stage.error = RESTARTED;
  }
  if (running.length > 0) return true;
  if (recap.stages.some((stage) => stage.status === "failed")) return false;
  const next = recap.stages.find((stage) => stage.status === "pending");
  if (!next) return false;
  next.status = "failed";
  next.error = RESTARTED;
  return true;
}

export function markInterrupted(recap: Recap): boolean {
  const interrupted = markStages(recap);
  if (interrupted && recap.timeline?.prepared !== undefined) recap.timeline = null;
  return interrupted;
}

export class RecapStore {
  private readonly recaps = new Map<string, Recap>();
  private saves = 0;

  constructor(private readonly dir: string) {}

  async load(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const entries = await readdir(this.dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const raw = await readFile(join(this.dir, entry.name, "recap.json"), "utf8").catch(() => null);
      if (raw === null) continue;
      let recap: Recap;
      try {
        recap = JSON.parse(raw) as Recap;
      } catch {
        continue;
      }
      const interrupted = markInterrupted(recap);
      this.recaps.set(recap.id, recap);
      if (interrupted) await this.save(recap);
    }
  }

  create(session: SessionRef, options: RecapOptions, stageNames: string[], wanted?: string): Recap {
    if (wanted !== undefined && (!RECAP_ID.test(wanted) || this.recaps.has(wanted))) throw new Error(`"${wanted}" cannot be the id of a new recap`);
    let id = wanted ?? randomBytes(4).toString("hex");
    while (wanted === undefined && this.recaps.has(id)) id = randomBytes(4).toString("hex");
    const recap: Recap = {
      id,
      createdAt: new Date().toISOString(),
      session,
      options,
      stages: stageNames.map((name) => ({
        name,
        status: "pending",
        note: null,
        error: null,
        startedAt: null,
        finishedAt: null,
      })),
      requests: [],
      brief: null,
      copyId: null,
      presentation: null,
      product: null,
      snapshots: [],
      failures: [],
      timeline: null,
    };
    this.recaps.set(id, recap);
    return recap;
  }

  dirFor(id: string): string {
    return join(this.dir, id);
  }

  get(id: string): Recap | null {
    return this.recaps.get(id) ?? null;
  }

  forget(id: string): void {
    this.recaps.delete(id);
  }

  list(): Recap[] {
    return [...this.recaps.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async save(recap: Recap): Promise<void> {
    const dir = this.dirFor(recap.id);
    await mkdir(dir, { recursive: true });
    const target = join(dir, "recap.json");
    const temporary = `${target}.${process.pid}.${++this.saves}.tmp`;
    await writeFile(temporary, JSON.stringify(recap, null, 2));
    await rename(temporary, target);
  }
}
