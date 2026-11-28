import type { SelectedElement } from "../player/visual.js";

export interface Moment {
  time: number;
  pointIndex: number;
  beatIndex: number;
  snapshotId: number | null;
  url: string | null;
  selected?: SelectedElement;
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
}

export interface AnswerDelta {
  id: string;
  delta: string;
}

export interface SpeechEvent extends SpokenPart {
  id: string;
  index: number;
}

export interface PlayerSeek {
  seek: number;
}

export interface StreamClosed {
  reason: "replaced";
}

export type AskEvent =
  | { event: "question"; data: Question }
  | { event: "answer"; data: AnswerDelta }
  | { event: "player"; data: PlayerSeek }
  | { event: "speech"; data: SpeechEvent }
  | { event: "closed"; data: StreamClosed };
