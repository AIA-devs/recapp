import type { ActivityKind, Moment } from "../../ask/types.js";
import type { CurrentChange } from "../../changes/current.js";
import type { SpokenWord } from "../../voice/types.js";

export const ASK_TEXT_LIMIT = 2000;
export const ASK_ANSWER_LIMIT = 4000;
export const ASK_HISTORY = 6;

const KINDS: readonly ActivityKind[] = ["change", "edit", "remove", "page", "visual", "code", "thinking"];

export interface AskedQuestion {
  text: string;
  at: Moment;
  spoken: boolean;
}

export interface AnsweredQuestion {
  text: string;
  at: Moment;
  answer: string;
}

export interface AskRequest {
  recapId: string;
  question: AskedQuestion;
  history: AnsweredQuestion[];
  changes: CurrentChange[];
}

export type ChangeCall =
  | { kind: "record"; request: string; understood: string }
  | { kind: "edit"; id: string; request: string | null; understood: string | null }
  | { kind: "remove"; id: string };

export function changeEventOf(call: ChangeCall): Record<string, unknown> {
  if (call.kind === "record") return { request: call.request, understood: call.understood };
  if (call.kind === "remove") return { id: call.id, removed: true };
  return { id: call.id, ...(call.request === null ? {} : { request: call.request }), ...(call.understood === null ? {} : { understood: call.understood }) };
}

function changeCallOf(data: Record<string, unknown>): ChangeCall | null {
  const text = (name: string): string | null => (typeof data[name] === "string" ? (data[name] as string) : null);
  if (data.id === undefined) {
    const request = text("request");
    return request === null ? null : { kind: "record", request, understood: text("understood") ?? "" };
  }
  if (typeof data.id !== "string" || data.id === "") return null;
  if (data.removed === true) return { kind: "remove", id: data.id };
  const request = text("request");
  const understood = text("understood");
  return request === null && understood === null ? null : { kind: "edit", id: data.id, request, understood };
}

export interface SpeechPart {
  index: number;
  text: string;
  durationMs: number;
  words: SpokenWord[];
  audio: string;
}

export type AnswerEvent =
  | { event: "answer"; data: { delta: string } }
  | { event: "activity"; data: { kind: ActivityKind } }
  | { event: "player"; data: { seek: number } }
  | { event: "visual"; data: { call: number; pointIndex: number; ids: string[]; text: string; time: number | null } }
  | { event: "change"; data: ChangeCall }
  | { event: "speech"; data: SpeechPart }
  | { event: "done"; data: { answer: string } }
  | { event: "error"; data: { error: string } };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWhole(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function wordsOf(value: unknown): SpokenWord[] {
  if (!Array.isArray(value)) return [];
  return value.filter((word): word is SpokenWord => isObject(word) && typeof word.text === "string" && isNumber(word.startMs) && isNumber(word.endMs)).map(({ text, startMs, endMs }) => ({ text, startMs, endMs }));
}

export function answerEvent(event: string, raw: string): AnswerEvent | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data)) return null;
  if (event === "answer") return typeof data.delta === "string" ? { event, data: { delta: data.delta } } : null;
  if (event === "activity") return KINDS.includes(data.kind as ActivityKind) ? { event, data: { kind: data.kind as ActivityKind } } : null;
  if (event === "player") return isNumber(data.seek) ? { event, data: { seek: data.seek } } : null;
  if (event === "visual") {
    const { call, pointIndex, ids, text, time } = data;
    if (!isWhole(call) || !isWhole(pointIndex) || !Array.isArray(ids) || ids.length === 0 || !ids.every((id) => typeof id === "string")) return null;
    if (time !== null && !isNumber(time)) return null;
    return { event, data: { call, pointIndex, ids: ids as string[], text: typeof text === "string" ? text : "", time } };
  }
  if (event === "change") {
    const call = changeCallOf(data);
    return call ? { event, data: call } : null;
  }
  if (event === "speech") {
    const { index, text, durationMs, audio } = data;
    if (!isWhole(index) || typeof text !== "string" || typeof audio !== "string" || audio === "") return null;
    return { event, data: { index, text, durationMs: isNumber(durationMs) ? durationMs : 0, words: wordsOf(data.words), audio } };
  }
  if (event === "done") return typeof data.answer === "string" ? { event, data: { answer: data.answer } } : null;
  if (event === "error") return { event: "error", data: { error: typeof data.error === "string" ? data.error : "" } };
  return null;
}
