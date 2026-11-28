import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Moment } from "../ask/types.js";
import type { Group, Owner } from "./processes.js";
import { changeOf, isChange, isChangeAgent, isObject } from "./shape.js";
import type { ChangeRequest, Handoff, HandoffState, RunningWork, WorkRun } from "./types.js";

export const CHANGES_FILE = "changes.json";
export const STOPPED_QUEUED = "RECAPP stopped before this was handed to an agent, so nothing was done. Send it again.";
export const STOPPED_WORKING = "RECAPP stopped while the agent was working on this, so it may be done in whole or in part. Look at the project before you send it again.";
export const STOPPED_RUN = "RECAPP stopped while the changes were being carried out.";
const HANDOFF_STATES = new Set<HandoffState>(["queued", "handed", "done", "failed"]);
export const MAX_REPORT_CHARS = 40_000;
const KEEP_RUNS = 20;

interface Stored {
  changes: ChangeRequest[];
  runs: WorkRun[];
}

export interface OpenedBook {
  book: ChangeBook;
  problem: string | null;
  survivor: RunningWork | null;
}

function groupsFrom(value: unknown): Group[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is Group => isObject(entry) && Number.isInteger(entry.group) && (entry.group as number) > 1 && typeof entry.startTime === "string");
}

function ownerFrom(value: unknown): Owner | null {
  if (!isObject(value) || !Number.isInteger(value.pid)) return null;
  return { pid: value.pid as number, startTime: typeof value.startTime === "string" ? value.startTime : null };
}

function runningFrom(value: unknown): RunningWork | null {
  if (!isObject(value) || !Number.isInteger(value.pid) || typeof value.copyId !== "string" || typeof value.mark !== "string") return null;
  return {
    pid: value.pid as number,
    startTime: typeof value.startTime === "string" ? value.startTime : null,
    copyId: value.copyId,
    mark: value.mark,
    owner: ownerFrom(value.owner),
    groups: groupsFrom(value.groups),
  };
}

function handoffFrom(value: unknown): Handoff | null {
  if (!isObject(value) || !isChangeAgent(value.agent) || !Array.isArray(value.ids) || typeof value.text !== "string") return null;
  return {
    agent: { id: value.agent.id, name: value.agent.name, kind: value.agent.kind },
    ids: value.ids.filter((id): id is string => typeof id === "string"),
    text: value.text,
    holds: value.holds === true,
    state: HANDOFF_STATES.has(value.state as HandoffState) ? (value.state as HandoffState) : "failed",
    msgId: typeof value.msgId === "string" ? value.msgId : null,
    seen: value.seen === true,
    until: typeof value.until === "string" ? value.until : null,
  };
}

function runFrom(value: unknown): WorkRun | null {
  if (!isObject(value) || typeof value.id !== "string" || !Array.isArray(value.ids) || typeof value.startedAt !== "string") return null;
  return {
    id: value.id,
    ids: value.ids.filter((id): id is string => typeof id === "string"),
    startedAt: value.startedAt,
    finishedAt: typeof value.finishedAt === "string" ? value.finishedAt : null,
    text: typeof value.text === "string" ? value.text : "",
    cut: value.cut === true,
    ok: typeof value.ok === "boolean" ? value.ok : null,
    summary: typeof value.summary === "string" ? value.summary : null,
    mode: typeof value.mode === "string" ? value.mode : null,
    prompt: typeof value.prompt === "string" ? value.prompt : null,
    recapId: typeof value.recapId === "string" ? value.recapId : null,
    running: runningFrom(value.running),
    handoffs: Array.isArray(value.handoffs) ? value.handoffs.map(handoffFrom).filter((handoff): handoff is Handoff => handoff !== null) : [],
  };
}

export function parseStoredChanges(raw: string): { stored: Stored; complete: boolean } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(parsed) || !Array.isArray(parsed.changes)) return null;
  const changes = parsed.changes.filter(isChange).map(changeOf);
  const rawRuns = Array.isArray(parsed.runs) ? parsed.runs : [];
  const runs = rawRuns.map(runFrom).filter((run): run is WorkRun => run !== null);
  return { stored: { changes, runs }, complete: changes.length === parsed.changes.length && runs.length === rawRuns.length };
}

function newId(bytes: number, taken: (id: string) => boolean): string {
  let id = randomBytes(bytes).toString("hex");
  while (taken(id)) id = randomBytes(bytes).toString("hex");
  return id;
}

export function stoppedEarlier(change: ChangeRequest): boolean {
  if (change.status === "sent") {
    change.status = "failed";
    change.uncertain = false;
    change.result = STOPPED_QUEUED;
    return true;
  }
  if (change.status === "working") {
    change.status = "failed";
    change.uncertain = true;
    change.result = STOPPED_WORKING;
    return true;
  }
  return false;
}

export class ChangeBook {
  private chain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly dir: string,
    private changes: ChangeRequest[],
    private readonly runs: WorkRun[],
    readonly saving: boolean,
  ) {}

  static async open(dir: string, now: Date = new Date()): Promise<OpenedBook> {
    const path = join(dir, CHANGES_FILE);
    let raw: string | null = null;
    let problem: string | null = null;
    let saving = true;
    try {
      raw = await readFile(path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        problem = `${path} could not be read (${(error as Error).message}), so change requests are kept in memory only and not saved over it`;
        saving = false;
      }
    }
    let stored: Stored = { changes: [], runs: [] };
    if (raw !== null) {
      const parsed = parseStoredChanges(raw);
      if (parsed) stored = parsed.stored;
      if (!parsed || !parsed.complete) {
        const aside = `${path}.unreadable-${now.toISOString().replace(/[:.]/g, "-")}`;
        try {
          await rename(path, aside);
          problem = `${path} held change requests that could not be read, so it was moved to ${aside}`;
        } catch (error) {
          problem = `${path} held change requests that could not be read and could not be moved aside (${(error as Error).message}), so they are kept in memory only`;
          saving = false;
        }
      }
    }
    let changed = saving && problem !== null;
    for (const change of stored.changes) if (stoppedEarlier(change)) changed = true;
    let survivor: RunningWork | null = null;
    for (const run of stored.runs) {
      if (run.running) {
        survivor = run.running;
        run.running = null;
        changed = true;
      }
      for (const handoff of run.handoffs) {
        if (handoff.state !== "queued") continue;
        handoff.state = "failed";
        changed = true;
      }
      if (run.finishedAt === null) {
        run.finishedAt = now.toISOString();
        run.ok = false;
        run.summary = STOPPED_RUN;
        changed = true;
      }
    }
    const book = new ChangeBook(dir, stored.changes, stored.runs, saving);
    if (changed) await book.save();
    return { book, problem, survivor };
  }

  list(): ChangeRequest[] {
    return [...this.changes];
  }

  get(id: string): ChangeRequest | null {
    return this.changes.find((change) => change.id === id) ?? null;
  }

  active(): boolean {
    return this.changes.some((change) => change.status === "sent" || change.status === "working") || this.runs.some((run) => run.finishedAt === null);
  }

  add(text: string, at: Moment, questionId: string | null, now: Date = new Date()): ChangeRequest {
    const change: ChangeRequest = {
      id: newId(6, (id) => this.get(id) !== null),
      text,
      at,
      picture: null,
      questionId,
      notedAt: now.toISOString(),
      status: "noted",
      result: null,
      attempts: 0,
      uncertain: false,
      agent: null,
    };
    this.changes.push(change);
    return change;
  }

  remove(id: string): ChangeRequest | null {
    const change = this.get(id);
    if (!change) return null;
    this.changes = this.changes.filter((candidate) => candidate.id !== id);
    return change;
  }

  startRun(ids: string[], now: Date = new Date()): WorkRun {
    const run: WorkRun = {
      id: newId(4, (id) => this.runs.some((candidate) => candidate.id === id)),
      ids,
      startedAt: now.toISOString(),
      finishedAt: null,
      text: "",
      cut: false,
      ok: null,
      summary: null,
      mode: null,
      prompt: null,
      recapId: null,
      running: null,
      handoffs: [],
    };
    this.runs.push(run);
    while (this.runs.length > KEEP_RUNS) this.runs.shift();
    return run;
  }

  run(id: string): WorkRun | null {
    return this.runs.find((run) => run.id === id) ?? null;
  }

  lastRun(): WorkRun | null {
    return this.runs[this.runs.length - 1] ?? null;
  }

  allRuns(): WorkRun[] {
    return [...this.runs];
  }

  save(): Promise<void> {
    if (!this.saving) return Promise.resolve();
    const snapshot = JSON.stringify({ changes: this.changes, runs: this.runs } satisfies Stored, null, 2);
    const next = this.chain.then(async () => {
      await mkdir(this.dir, { recursive: true });
      const target = join(this.dir, CHANGES_FILE);
      const temporary = `${target}.${process.pid}.tmp`;
      await writeFile(temporary, snapshot);
      await rename(temporary, target);
    });
    this.chain = next.catch(() => {});
    return next;
  }
}
