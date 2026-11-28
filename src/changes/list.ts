import { isChange, isObject } from "./shape.js";
import type { ChangeRequest, ChangeUpdate, WorkDelta, WorkDone } from "./types.js";

export const CHANGE_EVENTS = ["change", "work", "workdone"] as const;

export type ChangeMessage = { event: "change"; data: ChangeUpdate } | { event: "work"; data: WorkDelta } | { event: "workdone"; data: WorkDone };

export interface RunView {
  id: string;
  text: string;
  done: WorkDone | null;
}

export interface ChangesState {
  changes: readonly ChangeRequest[];
  run: RunView | null;
}

export function parseChangeMessage(event: string, data: string): ChangeMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (event === "change") {
    if (!isChange(parsed)) return null;
    return { event, data: (parsed as ChangeUpdate).removed === true ? { ...parsed, removed: true } : stripRemoved(parsed) };
  }
  if (!isObject(parsed) || typeof parsed.runId !== "string" || parsed.runId === "") return null;
  if (event === "work") return typeof parsed.delta === "string" ? { event, data: { runId: parsed.runId, delta: parsed.delta } } : null;
  if (event === "workdone") {
    return typeof parsed.ok === "boolean" && typeof parsed.summary === "string" ? { event, data: { runId: parsed.runId, ok: parsed.ok, summary: parsed.summary } } : null;
  }
  return null;
}

function stripRemoved(change: ChangeRequest): ChangeRequest {
  const { id, text, at, picture, questionId, notedAt, status, result } = change;
  return { id, text, at, picture, questionId, notedAt, status, result };
}

export function waitingCount(changes: readonly ChangeRequest[]): number {
  return changes.filter((change) => change.status === "noted").length;
}

export function isSendable(change: ChangeRequest): boolean {
  return change.status === "noted" || change.status === "failed";
}

export function inProgress(changes: readonly ChangeRequest[]): ChangeRequest[] {
  return changes.filter((change) => change.status === "sent" || change.status === "working");
}

export function chosenChanges(changes: readonly ChangeRequest[], left: ReadonlySet<string>): ChangeRequest[] {
  return changes.filter((change) => isSendable(change) && !left.has(change.id));
}

export type WorkPhase = "idle" | "waiting" | "working" | "finished";

export function workPhase(state: ChangesState): WorkPhase {
  const busy = inProgress(state.changes);
  if (busy.some((change) => change.status === "working")) return "working";
  if (busy.length > 0) return "waiting";
  if (state.run?.done) return "finished";
  return "idle";
}

export function hasDone(state: ChangesState): boolean {
  return state.changes.some((change) => change.status === "done");
}

export class ChangeList {
  private state: ChangesState = { changes: [], run: null };
  private readonly listeners = new Set<() => void>();
  private stale: Set<string> | null = null;
  private readonly removed = new Set<string>();

  readonly getState = (): ChangesState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  find(id: string): ChangeRequest | null {
    return this.state.changes.find((change) => change.id === id) ?? null;
  }

  receive(message: ChangeMessage): void {
    if (message.event === "change") {
      this.stale?.delete(message.data.id);
      if (message.data.removed) {
        this.removed.add(message.data.id);
        this.set({ ...this.state, changes: this.state.changes.filter((change) => change.id !== message.data.id) });
      } else {
        this.removed.delete(message.data.id);
        this.set({ ...this.state, changes: placed(this.state.changes, stripRemoved(message.data)) });
      }
      return;
    }
    const run = this.state.run;
    if (message.event === "work") {
      if (message.data.delta === "") return;
      const next = run && run.id === message.data.runId ? { ...run, text: run.text + message.data.delta } : { id: message.data.runId, text: message.data.delta, done: null };
      this.set({ ...this.state, run: next });
      return;
    }
    this.set({ ...this.state, run: run && run.id === message.data.runId ? { ...run, done: message.data } : { id: message.data.runId, text: "", done: message.data } });
  }

  opened(): void {
    this.stale = new Set(this.state.changes.map((change) => change.id));
    if (this.state.run) this.set({ ...this.state, run: null });
  }

  reconcile(listed: readonly ChangeRequest[]): void {
    const present = new Set(listed.map((change) => change.id));
    const gone = this.stale ?? new Set<string>();
    this.stale = null;
    let changes = this.state.changes.filter((change) => !gone.has(change.id) || present.has(change.id));
    for (const change of listed) {
      if (this.removed.has(change.id) || changes.some((known) => known.id === change.id)) continue;
      changes = placed(changes, change);
    }
    if (changes.length !== this.state.changes.length || changes.some((change, index) => change !== this.state.changes[index])) this.set({ ...this.state, changes });
  }

  private set(state: ChangesState): void {
    this.state = state;
    for (const listener of [...this.listeners]) listener();
  }
}

function placed(changes: readonly ChangeRequest[], change: ChangeRequest): ChangeRequest[] {
  const index = changes.findIndex((candidate) => candidate.id === change.id);
  if (index !== -1) {
    const next = [...changes];
    next[index] = change;
    return next;
  }
  const next = [...changes];
  let at = next.length;
  while (at > 0 && (next[at - 1]?.notedAt ?? "") > change.notedAt) at--;
  next.splice(at, 0, change);
  return next;
}
