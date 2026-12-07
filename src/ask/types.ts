import type { SelectedElement } from "../player/visual.js";
import type { SpokenWord } from "../voice/types.js";

export interface Moment {
  time: number;
  pointIndex: number;
  beatIndex: number;
  snapshotId: number | null;
  url: string | null;
  openPath?: string[];
  selected?: SelectedElement;
  onPage?: true;
}

export type QuestionStatus = "waiting" | "answering" | "done" | "failed";

export interface QuestionAction {
  text: string;
  snapshotFile: string | null;
}

export interface SpokenPart {
  file: string;
  durationMs: number;
  text: string;
  words?: SpokenWord[];
}

export interface Question {
  id: string;
  text: string;
  at: Moment;
  askedAt: string;
  status: QuestionStatus;
  answer: string;
  actions: QuestionAction[];
  error: string | null;
  speech?: SpokenPart[];
  goOn?: boolean;
  who?: string;
  /** Asked on the machine RECAPP runs on, so what only a local viewer may do can be done for it. */
  fromHere?: true;
}

export interface AnswerDelta {
  id: string;
  delta: string;
}

export interface SpeechEvent extends SpokenPart {
  id: string;
  index: number;
}

export type { ActivityKind } from "../voice/view.js";
import type { ActivityKind } from "../voice/view.js";

export interface Activity {
  id: string;
  kind: ActivityKind;
}

export interface PlayerSeek {
  seek: number;
}

export interface VisualPointing {
  id: string;
  call: number;
  pointIndex: number;
  ids: string[];
  text: string;
  time: number | null;
  within?: string;
  close?: true;
}

export interface SkippedElement {
  id: string;
  reason: string;
}

export type PointingState = "pointed" | "playing" | "failed";

export interface PointingReport {
  call: number;
  state: PointingState;
  applied: string[];
  skipped: SkippedElement[];
  opened?: string;
}

export interface StreamClosed {
  reason: "replaced";
}

export type AskEvent =
  | { event: "question"; data: Question }
  | { event: "answer"; data: AnswerDelta }
  | { event: "player"; data: PlayerSeek }
  | { event: "visual"; data: VisualPointing }
  | { event: "speech"; data: SpeechEvent }
  | { event: "activity"; data: Activity }
  | { event: "closed"; data: StreamClosed };
