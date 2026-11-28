import { SseReader, type SseFrame } from "../../ask/events.js";
import { SerialQueues } from "../../ask/queue.js";
import type { Moment, Question, SpokenPart } from "../../ask/types.js";
import type { CurrentChange } from "../../changes/current.js";
import type { Recap } from "../../recap.js";
import { base64Bytes, randomHex, Refused } from "./http.js";
import { ASK_PATH } from "./paths.js";
import { ASK_ANSWER_LIMIT, ASK_HISTORY, ASK_TEXT_LIMIT, answerEvent, type AnsweredQuestion, type AnswerEvent, type AskRequest, type ChangeCall, type SpeechPart } from "./protocol.js";
import type { Sent } from "./stream.js";

export const MAX_WAITING = 8;
export const NO_ANSWER = "The copy of the thread gave no answer";
export const UNREACHABLE = "The answer could not be fetched. Check the connection and ask again.";
export const CUT_SHORT = "The answer stopped before it was finished. Ask again.";
const ERROR_CHARS = 300;

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface StaticQuestionsOptions {
  recap: Recap;
  fetch: Fetch;
  objectUrl(bytes: Uint8Array, type: string): string;
  publish(sent: Sent): void;
  onChange(question: Question, call: ChangeCall): void;
  changes(): CurrentChange[];
  now?(): Date;
}

type Step = { settled: false } | { settled: true; error: string | null };

const GOING: Step = { settled: false };

function short(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > ERROR_CHARS ? `${trimmed.slice(0, ERROR_CHARS - 1)}…` : trimmed;
}

async function failureOf(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
  const said = typeof body?.error === "string" ? short(body.error) : "";
  return said !== "" ? said : `The answer service answered ${response.status}.`;
}

export class StaticQuestions {
  private readonly questions: Question[] = [];
  private readonly queue = new SerialQueues((_key, error) => console.error("Answering a question failed:", error));
  private readonly silenced = new Set<string>();

  constructor(private readonly options: StaticQuestionsOptions) {}

  list(): Question[] {
    return [...this.questions];
  }

  initialEvents(): Sent[] {
    return this.questions.map((question) => ({ event: "question", data: question }));
  }

  idle(): Promise<void> {
    return this.queue.idle("answers");
  }

  ask(text: string, at: Moment, spoken: boolean): Question {
    const waiting = this.questions.filter((question) => question.status === "waiting").length;
    if (waiting >= MAX_WAITING) throw new Refused(429, `${waiting} questions are already waiting. Ask again when one of them is answered.`);
    let id = randomHex(6);
    while (this.questions.some((question) => question.id === id)) id = randomHex(6);
    const question: Question = { id, text, at, askedAt: (this.options.now?.() ?? new Date()).toISOString(), status: "waiting", answer: "", actions: [], error: null };
    if (spoken) {
      question.speech = [];
      for (const other of this.questions) if (other.status === "answering") this.silenced.add(other.id);
    }
    this.questions.push(question);
    this.publishQuestion(question);
    void this.queue.push("answers", () => this.answer(question));
    return question;
  }

  private publishQuestion(question: Question): void {
    this.options.publish({ event: "question", data: question });
  }

  private history(question: Question): AnsweredQuestion[] {
    const earlier = this.questions.slice(0, this.questions.indexOf(question)).filter((asked) => asked.status === "done" && asked.answer.trim() !== "");
    return earlier.slice(-ASK_HISTORY).map((asked) => ({ text: asked.text.slice(0, ASK_TEXT_LIMIT), at: asked.at, answer: asked.answer.slice(0, ASK_ANSWER_LIMIT) }));
  }

  private async answer(question: Question): Promise<void> {
    if (question.status !== "waiting") return;
    question.status = "answering";
    this.publishQuestion(question);
    let error: string | null;
    try {
      error = await this.stream(question);
    } catch (failure) {
      error = short(failure instanceof Error ? failure.message : String(failure)) || CUT_SHORT;
    }
    if (error === null && question.answer.trim() === "") error = NO_ANSWER;
    this.silenced.delete(question.id);
    question.status = error === null ? "done" : "failed";
    question.error = error;
    this.publishQuestion(question);
  }

  private async stream(question: Question): Promise<string | null> {
    const request: AskRequest = {
      recapId: this.options.recap.id,
      question: { text: question.text, at: question.at, spoken: question.speech !== undefined },
      history: this.history(question),
      changes: this.options.changes(),
    };
    let response: Response;
    try {
      response = await this.options.fetch(ASK_PATH, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
    } catch {
      return UNREACHABLE;
    }
    if (!response.ok || !response.body) return failureOf(response);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const sse = new SseReader();
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch {
        return CUT_SHORT;
      }
      const frames = chunk.done ? sse.push(`${decoder.decode()}\n\n`) : sse.push(decoder.decode(chunk.value, { stream: true }));
      for (const frame of frames) {
        const step = this.apply(question, frame);
        if (step.settled) {
          void reader.cancel().catch(() => {});
          return step.error;
        }
      }
      if (chunk.done) return CUT_SHORT;
    }
  }

  private apply(question: Question, frame: SseFrame): Step {
    const parsed = answerEvent(frame.event, frame.data);
    if (!parsed) return GOING;
    return this.step(question, parsed);
  }

  private step(question: Question, parsed: AnswerEvent): Step {
    const { id } = question;
    switch (parsed.event) {
      case "answer":
        if (parsed.data.delta === "") return GOING;
        question.answer += parsed.data.delta;
        this.options.publish({ event: "answer", data: { id, delta: parsed.data.delta } });
        return GOING;
      case "activity":
        this.options.publish({ event: "activity", data: { id, kind: parsed.data.kind } });
        return GOING;
      case "player": {
        const duration = this.options.recap.timeline?.duration ?? 0;
        this.options.publish({ event: "player", data: { seek: Math.min(duration, Math.max(0, Math.round(parsed.data.seek))) } });
        return GOING;
      }
      case "visual":
        this.options.publish({ event: "visual", data: { id, ...parsed.data } });
        return GOING;
      case "change":
        this.options.onChange(question, parsed.data);
        return GOING;
      case "speech":
        this.speak(question, parsed.data);
        return GOING;
      case "done":
        if (parsed.data.answer.trim() !== "") question.answer = parsed.data.answer;
        return { settled: true, error: null };
      case "error":
        return { settled: true, error: short(parsed.data.error) || "The answer failed." };
    }
  }

  private speak(question: Question, { text, durationMs, words, audio }: SpeechPart): void {
    if (!question.speech || this.silenced.has(question.id)) return;
    let bytes: Uint8Array;
    try {
      bytes = base64Bytes(audio);
    } catch {
      return;
    }
    const part: SpokenPart = { file: this.options.objectUrl(bytes, "audio/mpeg"), durationMs, text, ...(words.length > 0 ? { words } : {}) };
    const index = question.speech.length;
    question.speech.push(part);
    this.options.publish({ event: "speech", data: { id: question.id, index, ...part } });
  }
}
