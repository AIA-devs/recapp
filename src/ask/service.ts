import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import type { AgentAdapter, ToolServer } from "../agents/types.js";
import type { CurrentChange } from "../changes/current.js";
import type { DiveStarter } from "../dive/start.js";
import { withCopyAccess } from "../forge/copy.js";
import type { Recap } from "../recap.js";
import { activityOf } from "./activity.js";
import { QuestionBook } from "./book.js";
import { questionPrompt } from "./context.js";
import { EventHub, type HubEvent } from "./events.js";
import type { LivePage, LiveStatus } from "./live.js";
import { ENDPOINT_VARIABLE, TOKEN_VARIABLE } from "./mcp.js";
import { SerialQueues } from "./queue.js";
import { stopSurvivor } from "./survivor.js";
import { containerOf, type Entry } from "./scene.js";
import { allowedToolNames, AnswerTools, TOOL_SERVER, type PointedVisual, type PointingOutcome, type TakenAction, type ToolResult } from "./tools.js";
import type { Moment, PointingReport, Question, SpokenPart } from "./types.js";
import { libraryDescribe, showVisuals, type Describe } from "./visual.js";
import { AnswerSpeech } from "../voice/answer.js";
import { voiceProvider } from "../voice/config.js";
import { spokenLimit } from "../voice/speech.js";
import type { VoiceProvider } from "../voice/types.js";

const ANSWER_TIMEOUT_MS = 15 * 60 * 1000;
const SPEECH_TAIL_MS = 20_000;
export const POINTED_WAIT_MS = 4000;
export const MAX_WAITING = 8;
export const PICTURES = "answers";
export const PICTURE_FILE = /^[a-f0-9]{12}-\d{2}\.png$/;

export type LivePageSource = (recapId: string) => LivePage;

export interface RecapSource {
  get(id: string): Recap | null;
  dirFor(id: string): string;
  save(recap: Recap): Promise<void>;
}

export interface AskServiceOptions {
  recaps: RecapSource;
  adapterFor(name: string): AgentAdapter | null;
  livePage?: LivePageSource;
  toolServer: ToolServer;
  toolEndpoint(recapId: string, questionId: string): string;
  timeoutMs?: number;
  maxWaiting?: number;
  streamsPerRecap?: number;
  maxStreams?: number;
  voice?: () => Promise<VoiceProvider | null>;
  voiceHome?: string;
  describe?: () => Promise<Describe | null>;
  pointedWaitMs?: number;
}

export interface AskOptions {
  spoken?: boolean;
  fromHere?: boolean;
}

export class TooMany extends Error {}

export interface AskExtension {
  ready(recapId: string): Promise<void>;
  initialEvents(recapId: string): HubEvent[];
  recordChange(recapId: string, question: Question, live: LivePage | null, args: Record<string, unknown>): Promise<ToolResult>;
  editChange(recapId: string, question: Question, args: Record<string, unknown>): Promise<ToolResult>;
  removeChange(recapId: string, question: Question, args: Record<string, unknown>): Promise<ToolResult>;
  currentChanges(recapId: string): Promise<CurrentChange[]>;
}

interface Active {
  recapId: string;
  token: string;
  tools: AnswerTools;
  abort: AbortController;
  speech: AbortController | null;
  calls: number;
  pointing: { call: number; ids: string[]; within?: string; settle(outcome: PointingOutcome): void } | null;
}

function withContainer(recap: Recap, pointing: PointedVisual): PointedVisual {
  const data = recap.presentation?.points[pointing.pointIndex]?.scene?.visual.data;
  const only = pointing.ids.length === 1 ? pointing.ids[0] : undefined;
  const within = only !== undefined && typeof data === "object" && data !== null ? containerOf(data as Entry, only) : null;
  return within ? { ...pointing, within } : pointing;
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
    return { state: "failed", error: message(error) };
  }
}

export class AskService {
  readonly hub: EventHub;
  private readonly books = new Map<string, Promise<QuestionBook>>();
  private readonly queues = new SerialQueues((key, error) => console.error(`Answering a question of recap ${key} failed:`, error));
  private readonly active = new Map<string, Active>();
  private readonly silenced = new Set<string>();
  private extension: AskExtension | null = null;
  private diveStarter: DiveStarter | null = null;
  private readonly toldChanges = new Map<string, string>();

  constructor(private readonly options: AskServiceOptions) {
    this.hub = new EventHub(options.streamsPerRecap, options.maxStreams);
  }

  extend(extension: AskExtension): void {
    this.extension = extension;
  }

  dives(starter: DiveStarter): void {
    this.diveStarter = starter;
  }

  private async startDive(recapId: string, question: Question, what: string, originatingQuestion: Question | null): Promise<ToolResult> {
    if (!this.diveStarter) return { text: "A recap of a part cannot be started here.", isError: true };
    if (question.status !== "answering") return { text: "The question is no longer being answered, so no recap was started.", isError: true };
    try {
      const { recap, created, asked } = await this.diveStarter.start(recapId, what, originatingQuestion?.at ?? question.at, question.id, question.fromHere === true);
      if (!created) return { text: `A recap of that part, "${asked}", was already asked for (${recap.id}): it is in their Recaps tab under this recap, where they can open it. Tell them so in one short sentence.`, isError: false };
      return { text: `The recap of "${asked}" is being prepared now (${recap.id}). It appears in their Recaps tab under this recap and can be opened there once its first point is ready. Tell them so in one short sentence, and do not explain the part yourself now.`, isError: false };
    } catch (error) {
      return { text: `No recap was started: ${message(error)}`, isError: true };
    }
  }

  async withCopy(recapId: string, job: (copyId: string | null) => Promise<string | null>): Promise<void> {
    let failure: unknown = null;
    await this.queues.push(recapId, async () => {
      let book: QuestionBook;
      try {
        book = await this.book(recapId);
      } catch (error) {
        failure = error;
        return;
      }
      const recap = this.options.recaps.get(recapId);
      const next = await job(book.session.copyId ?? recap?.copyId ?? null);
      if (!next) return;
      book.session.copyId = next;
      await this.persist(recapId, book);
      if (recap && recap.copyId !== next) {
        recap.copyId = next;
        await this.options.recaps.save(recap).catch((error: unknown) => console.error(`Could not save the new copy session of recap ${recapId}:`, error));
      }
    });
    if (failure !== null) throw failure;
  }

  /** Read the current copy while no answer or other queued job is writing to it. */
  readCopy<T>(recapId: string, read: (copyId: string | null) => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      void this.withCopy(recapId, async (copyId) => {
        try {
          resolve(await read(copyId));
        } catch (error) {
          reject(error);
        }
        return null;
      }).catch(reject);
    });
  }

  book(recapId: string): Promise<QuestionBook> {
    let opening = this.books.get(recapId);
    if (!opening) {
      opening = QuestionBook.open(this.options.recaps.dirFor(recapId)).then(async ({ book, problem, survivor }) => {
        if (problem) console.error(`Questions of recap ${recapId}: ${problem}`);
        if (survivor) {
          const outcome = await stopSurvivor(survivor);
          if (outcome === "stopped") console.error(`Stopped the answer of recap ${recapId} left running by an earlier RECAPP process (pid ${survivor.pid})`);
          if (outcome === "owner runs") console.error(`The answer of recap ${recapId} in pid ${survivor.pid} belongs to RECAPP process ${survivor.owner}, which still runs, so it was left alone`);
        }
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

  async ask(recapId: string, text: string, at: Moment, options: AskOptions = {}): Promise<Question> {
    const book = await this.book(recapId);
    if (book.waiting().length >= (this.options.maxWaiting ?? MAX_WAITING)) {
      throw new TooMany(`${book.waiting().length} questions are already waiting. Ask again when one of them is answered.`);
    }
    const question = book.add(text, at);
    if (options.fromHere) question.fromHere = true;
    if (options.spoken) {
      question.speech = [];
      this.stopSpeech(recapId);
    }
    this.publishQuestion(recapId, question);
    await this.persist(recapId, book);
    this.enqueue(recapId, question.id);
    return question;
  }

  async open(recapId: string, res: ServerResponse): Promise<boolean> {
    const book = await this.book(recapId);
    await this.extension?.ready(recapId);
    const initial: HubEvent[] = [...book.list().map((question): HubEvent => ({ event: "question", data: question })), ...(this.extension?.initialEvents(recapId) ?? [])];
    return this.hub.open(recapId, res, initial);
  }

  async callTool(recapId: string, questionId: string, token: string, name: string, args: Record<string, unknown>): Promise<ToolResult | null> {
    const active = this.active.get(questionId);
    if (!active || active.recapId !== recapId || !sameToken(active.token, token)) return null;
    return active.tools.call(name, args);
  }

  pointed(recapId: string, questionId: string, report: PointingReport): boolean {
    const active = this.active.get(questionId);
    const waiting = active?.pointing;
    if (!active || active.recapId !== recapId || !waiting || waiting.call !== report.call) return false;
    const known = (id: string) => waiting.ids.includes(id);
    const opened = report.opened !== undefined && (known(report.opened) || report.opened === waiting.within) ? { opened: report.opened } : {};
    waiting.settle({ call: report.call, state: report.state, applied: report.applied.filter(known), skipped: report.skipped.filter((entry) => known(entry.id)), ...opened });
    return true;
  }

  private pointVisual(recapId: string, question: Question, pointing: PointedVisual): Promise<PointingOutcome> {
    const active = this.active.get(question.id);
    if (!active || question.status !== "answering") return Promise.resolve("no answer");
    active.pointing?.settle("unconfirmed");
    if (this.hub.count(recapId) === 0) return Promise.resolve("no page");
    const call = ++active.calls;
    return new Promise<PointingOutcome>((resolve) => {
      const done = (outcome: PointingOutcome) => {
        if (active.pointing?.call !== call) return;
        active.pointing = null;
        clearTimeout(timer);
        active.abort.signal.removeEventListener("abort", stopped);
        resolve(outcome);
      };
      const stopped = () => done("no answer");
      const timer = setTimeout(() => done("unconfirmed"), this.options.pointedWaitMs ?? POINTED_WAIT_MS);
      timer.unref();
      active.abort.signal.addEventListener("abort", stopped, { once: true });
      active.pointing = { call, ids: pointing.ids, within: pointing.within, settle: done };
      this.hub.publish(recapId, { event: "visual", data: { id: question.id, call, ...pointing } });
    });
  }

  async picture(recapId: string, file: string): Promise<Buffer | null> {
    if (!PICTURE_FILE.test(file)) return null;
    return readFile(join(this.options.recaps.dirFor(recapId), PICTURES, file)).catch(() => null);
  }

  idle(recapId: string): Promise<void> {
    return this.queues.idle(recapId);
  }

  stopAll(): void {
    for (const active of this.active.values()) active.abort.abort();
    this.hub.closeAll();
  }

  async silence(recapId: string, questionId: string): Promise<boolean> {
    const active = this.active.get(questionId);
    if (active) {
      if (active.recapId !== recapId || !active.speech) return false;
      active.speech.abort();
      return true;
    }
    const question = (await this.book(recapId)).get(questionId);
    if (!question || question.status !== "waiting" || !question.speech) return false;
    this.silenced.add(questionId);
    return true;
  }

  stopSpeech(recapId: string): void {
    for (const active of this.active.values()) if (active.recapId === recapId) active.speech?.abort();
  }

  private async speechFor(recapId: string, question: Question, duration: number, signal: AbortSignal): Promise<AnswerSpeech | null> {
    if (!question.speech) return null;
    const provider = await (this.options.voice ?? (() => voiceProvider()))().catch(() => null);
    if (!provider) return null;
    const parts = question.speech;
    return new AnswerSpeech({
      provider,
      signal,
      duration,
      limit: spokenLimit(),
      home: this.options.voiceHome,
      onPart: (part: SpokenPart, index: number) => {
        parts.push(part);
        this.hub.publish(recapId, { event: "speech", data: { id: question.id, index, ...part } });
      },
      onFailure: (error) => console.error(`Speaking the answer to a question of recap ${recapId} failed:`, message(error)),
    });
  }

  private enqueue(recapId: string, questionId: string): void {
    void this.queues.push(recapId, () => this.answer(recapId, questionId));
  }

  private publishQuestion(recapId: string, question: Question): void {
    this.hub.publish(recapId, { event: "question", data: question });
  }

  private async persist(recapId: string, book: QuestionBook): Promise<void> {
    await book.save().catch((error: unknown) => console.error(`Could not save the questions of recap ${recapId}:`, error));
  }

  private async record(recapId: string, book: QuestionBook, question: Question, action: TakenAction): Promise<void> {
    if (question.status !== "answering") return;
    const number = question.actions.length + 1;
    let snapshotFile: string | null = null;
    if (action.picture) {
      const file = `${question.id}-${String(number).padStart(2, "0")}.png`;
      const dir = join(this.options.recaps.dirFor(recapId), PICTURES);
      snapshotFile = await mkdir(dir, { recursive: true })
        .then(() => writeFile(join(dir, file), action.picture as Buffer))
        .then(
          () => file,
          () => null,
        );
    }
    if (question.status !== "answering") return;
    question.actions.push({ text: action.text, snapshotFile });
    this.publishQuestion(recapId, question);
    await this.persist(recapId, book);
  }

  private async finish(recapId: string, book: QuestionBook, question: Question, error: string | null): Promise<void> {
    question.status = error === null ? "done" : "failed";
    question.error = error;
    this.publishQuestion(recapId, question);
    await this.persist(recapId, book);
  }

  private liveFor(recapId: string): LivePage | null {
    try {
      return this.options.livePage?.(recapId) ?? null;
    } catch {
      return null;
    }
  }

  private async answer(recapId: string, questionId: string): Promise<void> {
    const book = await this.book(recapId);
    const question = book.get(questionId);
    if (!question || question.status !== "waiting") return;
    let error: string | null = null;
    try {
      const recap = this.options.recaps.get(recapId);
      const copyId = book.session.copyId ?? recap?.copyId ?? null;
      if (!recap || !copyId) throw new Error("There is no copy of the thread to answer the question");
      const own = this.options.adapterFor(recap.session.agent);
      if (!own) throw new Error(`No adapter for the agent ${recap.session.agent}`);
      const adapter = withCopyAccess(own, recap);

      question.status = "answering";
      this.publishQuestion(recapId, question);
      await this.persist(recapId, book);

      const live = this.liveFor(recapId);
      const visuals = showVisuals(recap.presentation, await (this.options.describe ?? libraryDescribe)().catch(() => null));
      const extension = this.extension;
      const diveAvailable = this.diveStarter?.canStart(question.fromHere === true) ?? false;
      const tools = new AnswerTools({
        live,
        at: question.at,
        duration: recap.timeline?.duration ?? 0,
        productUrl: recap.product?.url ?? recap.brief?.run.url ?? null,
        onAction: (action) => this.record(recapId, book, question, action),
        onSeek: (ms) => {
          if (question.status === "answering") this.hub.publish(recapId, { event: "player", data: { seek: ms } });
        },
        visuals,
        timeline: recap.timeline,
        onPointVisual: (pointing) => this.pointVisual(recapId, question, withContainer(recap, pointing)),
        onGoOn: () => {
          if (question.status === "answering") question.goOn = true;
        },
        onStartRecap: diveAvailable ? (what, fromQuestion) => {
          const earlier = book.get(fromQuestion);
          return this.startDive(recapId, question, what, earlier?.status === "done" ? earlier : null);
        } : undefined,
        onRecordChange: extension ? (args) => extension.recordChange(recapId, question, live, args) : undefined,
        onEditChange: extension ? (args) => extension.editChange(recapId, question, args) : undefined,
        onRemoveChange: extension ? (args) => extension.removeChange(recapId, question, args) : undefined,
      });
      const listed = extension ? await extension.currentChanges(recapId).catch(() => null) : null;
      const told = listed === null ? null : `${copyId}\n${JSON.stringify(listed)}`;
      const changes = told !== null && this.toldChanges.get(recapId) !== told ? listed : null;
      const token = randomBytes(32).toString("hex");
      const abort = new AbortController();
      const speechStop = question.speech && !this.silenced.delete(questionId) ? new AbortController() : null;
      const speech = speechStop ? await this.speechFor(recapId, question, recap.timeline?.duration ?? 0, AbortSignal.any([abort.signal, speechStop.signal])) : null;
      this.active.set(questionId, { recapId, token, tools, abort, speech: speechStop, calls: 0, pointing: null });
      const outline = !book.session.outlined;
      let streamed = false;
      try {
        const result = await adapter.stream(recap.session, questionPrompt(recap, question.text, question.at, live ? statusOf(live) : null, { outline, visuals, changes, diveAvailable, questionId }), {
          copyId,
          model: recap.options.model ?? undefined,
          toolServers: { [TOOL_SERVER]: this.options.toolServer },
          allowedTools: allowedToolNames(diveAvailable),
          env: { [ENDPOINT_VARIABLE]: this.options.toolEndpoint(recapId, questionId), [TOKEN_VARIABLE]: token },
          signal: abort.signal,
          timeoutMs: this.options.timeoutMs ?? ANSWER_TIMEOUT_MS,
          onSpawn: (pid) => {
            book.session.running = { pid, copyId, owner: process.pid };
            void this.persist(recapId, book);
          },
          onTool: (name) => {
            if (question.status === "answering") this.hub.publish(recapId, { event: "activity", data: { id: questionId, kind: activityOf(name) } });
          },
          onText: (delta) => {
            question.answer += delta;
            this.hub.publish(recapId, { event: "answer", data: { id: questionId, delta } });
            speech?.push(delta);
          },
        });
        streamed = true;
        if (listed !== null) this.toldChanges.set(recapId, `${result.copyId}\n${JSON.stringify(listed)}`);
        if (speech) await Promise.race([speech.end(), new Promise((resolve) => setTimeout(resolve, SPEECH_TAIL_MS).unref())]).catch(() => {});
        book.session.copyId = result.copyId;
        if (outline) book.session.outlined = true;
        if (recap.copyId !== result.copyId) {
          recap.copyId = result.copyId;
          await this.options.recaps.save(recap).catch((error: unknown) => console.error(`Could not save the new copy session of recap ${recapId}:`, error));
        }
      } finally {
        if (!streamed) speechStop?.abort();
        this.active.get(questionId)?.pointing?.settle("no answer");
        this.active.delete(questionId);
        book.session.running = null;
      }
      if (question.answer.trim() === "" && question.goOn !== true) error = "The copy of the thread gave no answer";
    } catch (failure) {
      error = message(failure);
    }
    await this.finish(recapId, book, question, error);
  }
}
