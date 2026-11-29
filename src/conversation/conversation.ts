import type { AnswerDelta, PlayerSeek, Question, QuestionStatus, StreamClosed, VisualPointing } from "../ask/types.js";
import type { PlayerStatus } from "../player/controller.js";

export type StreamMessage =
  | { event: "question"; data: Question }
  | { event: "answer"; data: AnswerDelta }
  | { event: "player"; data: PlayerSeek }
  | { event: "visual"; data: VisualPointing }
  | { event: "closed"; data: StreamClosed };

export type AnswerChange =
  | { kind: "text"; id: string; added: string; answer: string }
  | { kind: "settled"; id: string; status: "done" | "failed"; answer: string; error: string | null };

export type Received = "applied" | "unknown" | "ignored";

const STATUSES: QuestionStatus[] = ["waiting", "answering", "done", "failed"];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMoment(value: unknown): boolean {
  if (!isObject(value)) return false;
  const { time, pointIndex, beatIndex, snapshotId, url } = value;
  return (
    typeof time === "number" &&
    typeof pointIndex === "number" &&
    typeof beatIndex === "number" &&
    (snapshotId === null || typeof snapshotId === "number") &&
    (url === null || typeof url === "string")
  );
}

function isAction(value: unknown): boolean {
  return isObject(value) && typeof value.text === "string" && (value.snapshotFile === null || typeof value.snapshotFile === "string");
}

export function isQuestion(value: unknown): value is Question {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id !== "" &&
    typeof value.text === "string" &&
    isMoment(value.at) &&
    typeof value.askedAt === "string" &&
    STATUSES.includes(value.status as QuestionStatus) &&
    typeof value.answer === "string" &&
    Array.isArray(value.actions) &&
    value.actions.every(isAction) &&
    (value.error === null || typeof value.error === "string")
  );
}

export function parseStreamMessage(event: string, data: string): StreamMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (event === "question") return isQuestion(parsed) ? { event, data: parsed } : null;
  if (event === "answer") {
    return isObject(parsed) && typeof parsed.id === "string" && typeof parsed.delta === "string" ? { event, data: { id: parsed.id, delta: parsed.delta } } : null;
  }
  if (event === "player") {
    return isObject(parsed) && typeof parsed.seek === "number" && Number.isFinite(parsed.seek) ? { event, data: { seek: parsed.seek } } : null;
  }
  if (event === "visual") {
    if (!isObject(parsed)) return null;
    const { id, call, pointIndex, ids, text, time } = parsed;
    const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
    if (typeof id !== "string" || !whole(call) || !whole(pointIndex) || !Array.isArray(ids) || ids.length === 0 || !ids.every((item) => typeof item === "string")) return null;
    if (time !== null && (typeof time !== "number" || !Number.isFinite(time))) return null;
    return { event, data: { id, call, pointIndex, ids: ids as string[], text: typeof text === "string" ? text : "", time, ...(parsed.close === true ? { close: true as const } : {}) } };
  }
  if (event === "closed") return isObject(parsed) && parsed.reason === "replaced" ? { event, data: { reason: "replaced" } } : null;
  return null;
}

export function isOpen(question: Question): boolean {
  return question.status === "waiting" || question.status === "answering";
}

export function answering(questions: readonly Question[]): Question | null {
  return questions.find((question) => question.status === "answering") ?? null;
}

export function followsPointer(questions: readonly Question[], asked: ReadonlySet<string>, status: PlayerStatus): boolean {
  const current = answering(questions);
  return current !== null && asked.has(current.id) && status !== "playing";
}

export function aheadOf(questions: readonly Question[], id: string): number {
  const index = questions.findIndex((question) => question.id === id);
  if (index === -1) return 0;
  return questions.slice(0, index).filter(isOpen).length;
}

function changesBetween(before: Question | undefined, after: Question): AnswerChange[] {
  const changes: AnswerChange[] = [];
  const wasOpen = before !== undefined && isOpen(before);
  const known = before?.answer ?? "";
  if (after.answer !== known && (before === undefined ? isOpen(after) : wasOpen || isOpen(after))) {
    const added = after.answer.startsWith(known) ? after.answer.slice(known.length) : after.answer;
    if (added !== "") changes.push({ kind: "text", id: after.id, added, answer: after.answer });
  }
  if (wasOpen && (after.status === "done" || after.status === "failed")) {
    changes.push({ kind: "settled", id: after.id, status: after.status, answer: after.answer, error: after.error });
  }
  return changes;
}

export class Conversation {
  private questions: readonly Question[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly watchers = new Set<(change: AnswerChange) => void>();

  readonly getQuestions = (): readonly Question[] => this.questions;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  onAnswer(watcher: (change: AnswerChange) => void): () => void {
    this.watchers.add(watcher);
    return () => {
      this.watchers.delete(watcher);
    };
  }

  find(id: string): Question | null {
    return this.questions.find((question) => question.id === id) ?? null;
  }

  receive(message: StreamMessage): Received {
    if (message.event === "question") {
      this.put(message.data);
      return "applied";
    }
    if (message.event === "answer") {
      const current = this.find(message.data.id);
      if (!current) return "unknown";
      if (message.data.delta === "" || !isOpen(current)) return "ignored";
      this.put({ ...current, answer: current.answer + message.data.delta });
      return "applied";
    }
    return "ignored";
  }

  private put(question: Question): void {
    const index = this.questions.findIndex((candidate) => candidate.id === question.id);
    const before = index === -1 ? undefined : this.questions[index];
    const next = [...this.questions];
    if (index === -1) {
      let at = next.length;
      while (at > 0 && (next[at - 1]?.askedAt ?? "") > question.askedAt) at--;
      next.splice(at, 0, question);
    } else {
      next[index] = question;
    }
    this.questions = next;
    const changes = changesBetween(before, question);
    for (const listener of [...this.listeners]) listener();
    for (const change of changes) for (const watcher of [...this.watchers]) watcher(change);
  }
}
