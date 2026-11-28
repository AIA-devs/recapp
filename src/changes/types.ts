import type { Moment } from "../ask/types.js";

export type ChangeStatus = "noted" | "sent" | "working" | "done" | "failed";

export interface ChangeRequest {
  id: string;
  text: string;
  at: Moment;
  picture: string | null;
  questionId: string | null;
  notedAt: string;
  status: ChangeStatus;
  result: string | null;
}

export type ChangeUpdate = ChangeRequest & { removed?: true };

export interface WorkDelta {
  runId: string;
  delta: string;
}

export interface WorkDone {
  runId: string;
  ok: boolean;
  summary: string;
}

export type ChangeEvent = { event: "change"; data: ChangeUpdate } | { event: "work"; data: WorkDelta } | { event: "workdone"; data: WorkDone };

export interface RunningWork {
  pid: number;
  copyId: string;
  owner: number | null;
}

export interface WorkRun {
  id: string;
  ids: string[];
  startedAt: string;
  finishedAt: string | null;
  text: string;
  ok: boolean | null;
  summary: string | null;
  recapId: string | null;
  running: RunningWork | null;
}
