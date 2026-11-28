import type { AgentKind } from "../agents/types.js";
import type { Moment } from "../ask/types.js";
import type { Group, Owner } from "./processes.js";

export type ChangeStatus = "noted" | "sent" | "working" | "handed" | "done" | "failed" | "collected";

export interface ChangeAgent {
  id: string;
  name: string;
  kind: AgentKind;
}

export interface ChangeRequest {
  id: string;
  text: string;
  at: Moment;
  picture: string | null;
  questionId: string | null;
  notedAt: string;
  status: ChangeStatus;
  result: string | null;
  attempts: number;
  uncertain: boolean;
  agent?: ChangeAgent | null;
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

export interface Mismatch {
  id: string;
  reason: "removed" | "edited" | "sent";
  text: string | null;
}

export interface RunningWork {
  pid: number;
  startTime: string | null;
  copyId: string;
  mark: string;
  owner: Owner | null;
  groups: Group[];
}

export type HandoffState = "queued" | "handed" | "done" | "failed";

export interface Handoff {
  agent: ChangeAgent;
  ids: string[];
  text: string;
  holds: boolean;
  state: HandoffState;
  msgId: string | null;
  seen: boolean;
  until: string | null;
}

export interface WorkRun {
  id: string;
  ids: string[];
  startedAt: string;
  finishedAt: string | null;
  text: string;
  cut: boolean;
  ok: boolean | null;
  summary: string | null;
  mode: string | null;
  prompt: string | null;
  recapId: string | null;
  running: RunningWork | null;
  handoffs: Handoff[];
}
