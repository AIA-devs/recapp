import type { ActivityKind, Moment } from "../../ask/types.js";
import type { SpokenWord } from "../../voice/types.js";

export const ASK_TEXT_LIMIT = 2000;
export const ASK_ANSWER_LIMIT = 4000;
export const ASK_HISTORY = 6;
export const ASK_ROUNDS = 6;
export const ASK_RESULT_LIMIT = 20_000;

const KINDS: readonly ActivityKind[] = ["change", "page", "visual", "code", "thinking"];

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

export interface ToolResult {
  type: "tool_result";
  tool_use_id: string;
  content: string;
  is_error?: true;
}

export interface PageCall {
  id: string;
  name: string;
  input: unknown;
}

export interface PageRequest {
  content: Record<string, unknown>[];
  calls: PageCall[];
  results: ToolResult[];
}

export type AnswerTurn = { role: "assistant"; content: Record<string, unknown>[] } | { role: "user"; content: ToolResult[] };

export interface AskRequest {
  recapId: string;
  question: AskedQuestion;
  history: AnsweredQuestion[];
  live?: true;
  turns?: AnswerTurn[];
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
  | { event: "change"; data: { request: string; understood: string } }
  | { event: "speech"; data: SpeechPart }
  | { event: "page"; data: PageRequest }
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

function resultOf(value: unknown): ToolResult | null {
  if (!isObject(value) || value.type !== "tool_result" || typeof value.tool_use_id !== "string" || typeof value.content !== "string") return null;
  return { type: "tool_result", tool_use_id: value.tool_use_id, content: value.content, ...(value.is_error === true ? { is_error: true as const } : {}) };
}

function pageRequestOf(data: Record<string, unknown>): PageRequest | null {
  const { content, calls, results } = data;
  if (!Array.isArray(content) || content.length === 0 || !content.every(isObject)) return null;
  if (!Array.isArray(calls) || calls.length === 0 || !calls.every((call) => isObject(call) && typeof call.id === "string" && typeof call.name === "string")) return null;
  const read = Array.isArray(results) ? results.map(resultOf) : [];
  if (read.some((result) => result === null)) return null;
  return {
    content: content as Record<string, unknown>[],
    calls: (calls as Record<string, unknown>[]).map((call) => ({ id: call.id as string, name: call.name as string, input: call.input })),
    results: read as ToolResult[],
  };
}

export function toolUseIds(content: Record<string, unknown>[]): string[] {
  return content.filter((block) => block.type === "tool_use" && typeof block.id === "string").map((block) => block.id as string);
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
    if (typeof data.request !== "string") return null;
    return { event, data: { request: data.request, understood: typeof data.understood === "string" ? data.understood : "" } };
  }
  if (event === "speech") {
    const { index, text, durationMs, audio } = data;
    if (!isWhole(index) || typeof text !== "string" || typeof audio !== "string" || audio === "") return null;
    return { event, data: { index, text, durationMs: isNumber(durationMs) ? durationMs : 0, words: wordsOf(data.words), audio } };
  }
  if (event === "page") {
    const request = pageRequestOf(data);
    return request ? { event, data: request } : null;
  }
  if (event === "done") return typeof data.answer === "string" ? { event, data: { answer: data.answer } } : null;
  if (event === "error") return { event: "error", data: { error: typeof data.error === "string" ? data.error : "" } };
  return null;
}
