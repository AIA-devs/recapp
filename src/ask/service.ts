import { randomBytes, timingSafeEqual } from "node:crypto";
import type { ServerResponse } from "node:http";
import type { AgentAdapter, ToolServer } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { QuestionBook } from "./book.js";
import { questionPrompt } from "./context.js";
import { EventHub } from "./events.js";
import type { LivePage, LivePageSource, LiveStatus } from "./live.js";
import { ENDPOINT_VARIABLE, TOKEN_VARIABLE } from "./mcp.js";
import { SerialQueues } from "./queue.js";
import { allowedToolNames, AnswerTools, TOOL_SERVER, type ToolResult } from "./tools.js";
import type { Moment, Question } from "./types.js";

const ANSWER_TIMEOUT_MS = 5 * 60 * 1000;

export interface RecapSource {
  get(id: string): Recap | null;
  dirFor(id: string): string;
}

export interface AskServiceOptions {
  recaps: RecapSource;
  adapterFor(name: string): AgentAdapter | null;
  livePage?: LivePageSource;
  toolServer: ToolServer;
  toolEndpoint(recapId: string, questionId: string): string;
  timeoutMs?: number;
}

interface Active {
  recapId: string;
  token: string;
  tools: AnswerTools;
  abort: AbortController;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sameToken(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function statusOf(live: LivePage): LiveStatus {
  try {
    return live.status();
  } catch (error) {
    return { state: "failed", snapshotId: null, offScript: false, url: null, error: message(error) };
  }
}

export class AskService {
  readonly hub = new EventHub();
  private readonly books = new Map<string, Promise<QuestionBook>>();
  private readonly queues = new SerialQueues((key, error) => console.error(`Answering a question of recap ${key} failed:`, error));
  private readonly active = new Map<string, Active>();

  constructor(private readonly options: AskServiceOptions) {}

  book(recapId: string): Promise<QuestionBook> {
    let opening = this.books.get(recapId);
    if (!opening) {
      opening = QuestionBook.open(this.options.recaps.dirFor(recapId)).then(({ book }) => {
        for (const question of book.waiting()) this.enqueue(recapId, question.id);
        return book;
      });
      opening.catch(() => this.books.delete(recapId));
      this.books.set(recapId, opening);
    }
    return opening;
  }

  async list(recapId: string): Promise<Question[]> {
    return (await this.book(recapId)).list();
  }

  async ask(recapId: string, text: string, at: Moment): Promise<Question> {
    const book = await this.book(recapId);
    const question = book.add(text, at);
    await book.save();
    this.publishQuestion(recapId, question);
    this.enqueue(recapId, question.id);
    return question;
  }

  async open(recapId: string, res: ServerResponse): Promise<void> {
    const questions = await this.list(recapId);
    this.hub.open(
      recapId,
      res,
      questions.map((question) => ({ event: "question", data: question })),
    );
  }

  async callTool(recapId: string, questionId: string, token: string, name: string, args: Record<string, unknown>): Promise<ToolResult | null> {
    const active = this.active.get(questionId);
    if (!active || active.recapId !== recapId || !sameToken(active.token, token)) return null;
    return active.tools.call(name, args);
  }

  idle(recapId: string): Promise<void> {
    return this.queues.idle(recapId);
  }

  stopAll(): void {
    for (const active of this.active.values()) active.abort.abort();
    this.hub.closeAll();
  }

  private enqueue(recapId: string, questionId: string): void {
    void this.queues.push(recapId, () => this.answer(recapId, questionId));
  }

  private publishQuestion(recapId: string, question: Question): void {
    this.hub.publish(recapId, { event: "question", data: question });
  }

  private async finish(recapId: string, book: QuestionBook, question: Question, error: string | null): Promise<void> {
    question.status = error === null ? "done" : "failed";
    question.error = error;
    await book.save();
    this.publishQuestion(recapId, question);
  }

  private async answer(recapId: string, questionId: string): Promise<void> {
    const book = await this.book(recapId);
    const question = book.get(questionId);
    if (!question || question.status !== "waiting") return;
    const recap = this.options.recaps.get(recapId);
    if (!recap?.copyId) return this.finish(recapId, book, question, "There is no copy of the thread to answer the question");
    const adapter = this.options.adapterFor(recap.session.agent);
    if (!adapter) return this.finish(recapId, book, question, `No adapter for the agent ${recap.session.agent}`);

    question.status = "answering";
    await book.save();
    this.publishQuestion(recapId, question);

    let live: LivePage | null = null;
    try {
      live = this.options.livePage?.(recapId) ?? null;
    } catch {
      live = null;
    }
    const tools = new AnswerTools({
      live,
      at: question.at,
      duration: recap.timeline?.duration ?? 0,
      onAction: async (action) => {
        question.actions.push(action);
        await book.save();
        this.publishQuestion(recapId, question);
      },
      onSeek: (ms) => this.hub.publish(recapId, { event: "player", data: { seek: ms } }),
    });
    const token = randomBytes(32).toString("hex");
    const abort = new AbortController();
    this.active.set(questionId, { recapId, token, tools, abort });
    let error: string | null = null;
    try {
      await adapter.stream(recap.session, questionPrompt(recap, question.text, question.at, live ? statusOf(live) : null), {
        copyId: recap.copyId,
        model: recap.options.model ?? undefined,
        toolServers: { [TOOL_SERVER]: this.options.toolServer },
        allowedTools: allowedToolNames(),
        env: { [ENDPOINT_VARIABLE]: this.options.toolEndpoint(recapId, questionId), [TOKEN_VARIABLE]: token },
        signal: abort.signal,
        timeoutMs: this.options.timeoutMs ?? ANSWER_TIMEOUT_MS,
        onText: (delta) => {
          question.answer += delta;
          this.hub.publish(recapId, { event: "answer", data: { id: questionId, delta } });
        },
      });
      if (question.answer.trim() === "") error = "The copy of the thread gave no answer";
    } catch (failure) {
      error = message(failure);
    } finally {
      this.active.delete(questionId);
    }
    await this.finish(recapId, book, question, error);
  }
}
