import { SseReader, type SseFrame } from "../../ask/events.js";
import { SerialQueues } from "../../ask/queue.js";
import type { Moment, Question, SpokenPart } from "../../ask/types.js";
import type { CurrentChange } from "../../changes/current.js";
import type { Recap } from "../../recap.js";
import { base64Bytes, randomHex, Refused } from "./http.js";
import { PageTools, type LiveFrame } from "./page.js";
import { ASK_PATH } from "./paths.js";
import {
  ASK_ANSWER_LIMIT,
  ASK_HISTORY,
  ASK_ROUNDS,
  ASK_TEXT_LIMIT,
  answerEvent,
  toolUseIds,
  type AnsweredQuestion,
  type AnswerEvent,
  type AnswerTurn,
  type AskRequest,
  type ChangeCall,
  type PageRequest,
  type SpeechPart,
  type ToolResult,
} from "./protocol.js";
import type { Sent } from "./stream.js";
import { ACT_ON_PAGE } from "../../ask/page.js";
import { PART_ENDED, type StagedQuestion, type StagedStep } from "../../staged.js";

export interface StagedScript {
  question: StagedQuestion;
  lines: ReadonlyMap<string, SpokenPart>;
}

const STAGED_GAP_MS = 250;
const STAGED_THINK_MS = 1100;
const STAGED_POINT_MS = 900;
const STAGED_ACTIVITY_MS = 350;

const STAGED_LAG_MS = 6000;

function spokenOut(id: string, file: string, limitMs: number): Promise<void> {
  const target = globalThis as unknown as { addEventListener?: (type: string, listener: (event: Event) => void) => void; removeEventListener?: (type: string, listener: (event: Event) => void) => void };
  if (!target.addEventListener || !target.removeEventListener) return pause(limitMs);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      target.removeEventListener?.(PART_ENDED, listen);
      resolve();
    };
    const listen = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; file?: string }>).detail;
      if (detail?.id === id && detail.file === file) finish();
    };
    const timer = setTimeout(finish, limitMs);
    target.addEventListener?.(PART_ENDED, listen);
  });
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const MAX_WAITING = 8;
export const NO_ANSWER = "The copy of the thread gave no answer";
export const UNREACHABLE = "The answer could not be fetched. Check the connection and ask again.";
export const CUT_SHORT = "The answer stopped before it was finished. Ask again.";
export const TOO_MANY_STEPS = `The answer took more than ${ASK_ROUNDS} rounds of steps on the live page.`;
export const NO_RESULT = "This tool call got no result.";
const ERROR_CHARS = 300;

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface StaticQuestionsOptions {
  recap: Recap;
  fetch: Fetch;
  objectUrl(bytes: Uint8Array, type: string): string;
  publish(sent: Sent): void;
  onChange(question: Question, call: ChangeCall): void;
  changes(): CurrentChange[];
  frame?(): LiveFrame | null;
  product?: string;
  now?(): Date;
  staged?(text: string): Promise<StagedScript | null>;
  progress?(question: Question, status: "sent" | "working" | "done", result: string): void;
}

type Settled = { settled: true; error: string | null; page?: PageRequest };
type Step = { settled: false } | Settled;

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
  private readonly stopped = new Set<string>();

  constructor(private readonly options: StaticQuestionsOptions) {}

  list(): Question[] {
    return [...this.questions];
  }

  initialEvents(): Sent[] {
    return this.questions.map((question) => ({ event: "question", data: question }));
  }

  silence(id: string): boolean {
    const question = this.questions.find((candidate) => candidate.id === id);
    if (!question || (question.status !== "answering" && question.status !== "waiting")) return false;
    this.silenced.add(id);
    this.stopped.add(id);
    return true;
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
      const script = (await this.options.staged?.(question.text).catch(() => null)) ?? null;
      error = script ? await this.play(question, script) : await this.stream(question);
    } catch (failure) {
      error = short(failure instanceof Error ? failure.message : String(failure)) || CUT_SHORT;
    }
    if (error === null && question.answer.trim() === "") error = NO_ANSWER;
    this.silenced.delete(question.id);
    this.stopped.delete(question.id);
    question.status = error === null ? "done" : "failed";
    question.error = error;
    this.publishQuestion(question);
  }

  private async play(question: Question, script: StagedScript): Promise<string | null> {
    const { id } = question;
    let calls = 0;
    const activity = async (kind: "page" | "visual" | "change") => {
      this.options.publish({ event: "activity", data: { id, kind } });
      await pause(STAGED_ACTIVITY_MS);
    };
    const run = async (step: StagedStep): Promise<void> => {
      switch (step.kind) {
        case "say": {
          const delta = `${question.answer === "" ? "" : " "}${step.text}`;
          question.answer += delta;
          this.options.publish({ event: "answer", data: { id, delta } });
          const line = script.lines.get(step.text);
          if (!line || !question.speech || this.silenced.has(id)) return pause(STAGED_GAP_MS + step.text.length * 55);
          const index = question.speech.length;
          question.speech.push(line);
          const heard = spokenOut(id, line.file, line.durationMs + STAGED_LAG_MS);
          this.options.publish({ event: "speech", data: { id, index, ...line } });
          await heard;
          return pause(STAGED_GAP_MS);
        }
        case "do": {
          await activity("page");
          const tools = new PageTools(this.options.frame?.() ?? null, this.options.product ?? "", (text) => {
            question.actions.push({ text, snapshotFile: null });
            this.publishQuestion(question);
          });
          calls++;
          await tools.call({ id: `staged-${calls}`, name: ACT_ON_PAGE, input: { action: step.action, find: step.find, role: step.role, query: step.query, value: step.value, text: step.text } });
          return pause(STAGED_GAP_MS);
        }
        case "point": {
          await activity("visual");
          const timeline = this.options.recap.timeline;
          const first = timeline?.segments.find((segment) => segment.pointIndex === step.pointIndex);
          const time = first ? Math.min(first.end - 1, first.start + 50) : null;
          this.options.publish({ event: "visual", data: { id, call: calls++, pointIndex: step.pointIndex, ids: step.ids, text: step.text, time, ...(step.within ? { within: step.within } : {}) } });
          return pause(STAGED_POINT_MS);
        }
        case "change":
          await activity("change");
          this.options.onChange(question, { kind: "record", request: step.request, understood: step.understood });
          return pause(STAGED_GAP_MS);
        case "panel":
          this.options.publish({ event: "staged", data: { id, panel: step.tab } });
          return pause(STAGED_GAP_MS);
        case "apply":
          this.options.publish({ event: "staged", data: { id, look: step.look } });
          return pause(STAGED_GAP_MS);
        case "progress":
          this.options.progress?.(question, step.status, step.result);
          return pause(STAGED_GAP_MS);
        case "wait":
          return pause(step.ms);
      }
    };
    await pause(STAGED_THINK_MS);
    for (const step of script.question.answer) {
      if (this.stopped.has(id)) break;
      await run(step);
    }
    return null;
  }

  private async stream(question: Question): Promise<string | null> {
    const asked: AskRequest = {
      recapId: this.options.recap.id,
      question: { text: question.text, at: question.at, spoken: question.speech !== undefined },
      history: this.history(question),
      changes: [],
      ...(this.options.frame?.() ? { live: true as const } : {}),
    };
    const turns: AnswerTurn[] = [];
    for (;;) {
      const changes = this.options.changes();
      const step = await this.call(question, turns.length === 0 ? { ...asked, changes } : { ...asked, changes, turns });
      if (!step.page) return step.error;
      if (turns.length / 2 >= ASK_ROUNDS) return TOO_MANY_STEPS;
      turns.push({ role: "assistant", content: step.page.content }, { role: "user", content: await this.usePage(question, step.page) });
    }
  }

  private async usePage(question: Question, request: PageRequest): Promise<ToolResult[]> {
    const tools = new PageTools(this.options.frame?.() ?? null, this.options.product ?? "", (text) => {
      question.actions.push({ text, snapshotFile: null });
      this.publishQuestion(question);
    });
    const done = new Map(request.results.map((result) => [result.tool_use_id, result]));
    for (const call of request.calls) done.set(call.id, await tools.call(call));
    return toolUseIds(request.content).map((id) => done.get(id) ?? { type: "tool_result", tool_use_id: id, is_error: true, content: NO_RESULT });
  }

  private async call(question: Question, request: AskRequest): Promise<Settled> {
    const failed = (error: string): Settled => ({ settled: true, error });
    let response: Response;
    try {
      response = await this.options.fetch(ASK_PATH, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
    } catch {
      return failed(UNREACHABLE);
    }
    if (!response.ok || !response.body) return failed(await failureOf(response));
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const sse = new SseReader();
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch {
        return failed(CUT_SHORT);
      }
      const frames = chunk.done ? sse.push(`${decoder.decode()}\n\n`) : sse.push(decoder.decode(chunk.value, { stream: true }));
      for (const frame of frames) {
        const step = this.apply(question, frame);
        if (step.settled) {
          void reader.cancel().catch(() => {});
          return step;
        }
      }
      if (chunk.done) return failed(CUT_SHORT);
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
      case "page":
        return { settled: true, error: null, page: parsed.data };
      case "done":
        if (parsed.data.answer.trim() !== "") question.answer = parsed.data.answer;
        return { settled: true, error: null };
      case "error":
        return { settled: true, error: short(parsed.data.error) || "The answer failed." };
    }
  }

  private speak(question: Question, { text, durationMs, words, audio }: SpeechPart): void {
    if (this.stopped.has(question.id)) return;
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
