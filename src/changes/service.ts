import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentAdapter, SessionRef } from "../agents/types.js";
import type { HubEvent } from "../ask/events.js";
import type { LivePage } from "../ask/live.js";
import { PICTURES, type AskService, type LivePageSource, type RecapSource } from "../ask/service.js";
import { stopSurvivor } from "../ask/survivor.js";
import type { ToolResult } from "../ask/tools.js";
import type { Moment, Question } from "../ask/types.js";
import type { Recap, RecapOptions } from "../recap.js";
import { ChangeBook, MAX_REPORT_CHARS } from "./book.js";
import { OUTCOME_SCHEMA, outcomePrompt, readOutcomes, workPrompt } from "./prompt.js";
import { recordArguments } from "./tool.js";
import type { ChangeRequest, ChangeUpdate, WorkRun } from "./types.js";

export const WORK_TIMEOUT_MS = 20 * 60 * 1000;
export const MAX_CHANGES = 50;
export const MAX_SEND = 20;
const SCREENSHOT_TIMEOUT_MS = 10_000;
const UNKNOWN_OUTCOME = "RECAPP could not tell whether this one was carried out. Read the report of the work, and send it again if it was not.";

export class ChangeRefusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface ChangeServiceOptions {
  recaps: RecapSource & { list?(): Recap[] };
  ask: Pick<AskService, "hub" | "withCopy">;
  adapterFor(name: string): AgentAdapter | null;
  livePage?: LivePageSource;
  startRecap(session: SessionRef, options: RecapOptions): Promise<Recap>;
  timeoutMs?: number;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function pictureName(changeId: string): string {
  return `${changeId}-00.png`;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

export class ChangeService {
  private readonly books = new Map<string, Promise<ChangeBook>>();
  private readonly aborts = new Set<AbortController>();

  constructor(private readonly options: ChangeServiceOptions) {}

  book(recapId: string): Promise<ChangeBook> {
    let opening = this.books.get(recapId);
    if (!opening) {
      opening = ChangeBook.open(this.options.recaps.dirFor(recapId)).then(async ({ book, problem, survivor }) => {
        if (problem) console.error(`Change requests of recap ${recapId}: ${problem}`);
        if (survivor) {
          const outcome = await stopSurvivor(survivor);
          if (outcome === "stopped") console.error(`Stopped the work on changes of recap ${recapId} left running by an earlier RECAPP process (pid ${survivor.pid})`);
          if (outcome === "owner runs") console.error(`The work on changes of recap ${recapId} in pid ${survivor.pid} belongs to RECAPP process ${survivor.owner}, which still runs, so it was left alone`);
        }
        return book;
      });
      opening.catch(() => this.books.delete(recapId));
      this.books.set(recapId, opening);
    }
    return opening;
  }

  async recover(): Promise<void> {
    for (const recap of this.options.recaps.list?.() ?? []) {
      const raw = await readFile(join(this.options.recaps.dirFor(recap.id), "changes.json"), "utf8").catch(() => null);
      if (raw !== null && /"status": "(sent|working)"|"running": \{/.test(raw)) await this.book(recap.id).catch(() => null);
    }
  }

  async list(recapId: string): Promise<ChangeRequest[]> {
    return (await this.book(recapId)).list();
  }

  async initialEvents(recapId: string): Promise<HubEvent[]> {
    const book = await this.book(recapId);
    const events: HubEvent[] = book.list().map((change) => ({ event: "change", data: change }));
    const run = book.lastRun();
    if (run && run.text !== "") events.push({ event: "work", data: { runId: run.id, delta: run.text } });
    if (run?.finishedAt) events.push({ event: "workdone", data: { runId: run.id, ok: run.ok === true, summary: run.summary ?? "" } });
    return events;
  }

  async picture(recapId: string, file: string): Promise<Buffer | null> {
    return readFile(join(this.options.recaps.dirFor(recapId), PICTURES, file)).catch(() => null);
  }

  async record(recapId: string, question: Question, live: LivePage | null, args: Record<string, unknown>): Promise<ToolResult> {
    if (question.status !== "answering") return { text: "This answer is over, so nothing can be noted from it.", isError: true };
    let text: string;
    try {
      text = recordArguments(args);
    } catch (error) {
      return { text: message(error), isError: true };
    }
    const book = await this.book(recapId);
    const same = book.list().find((change) => change.questionId === question.id && change.text === text);
    if (same) return { text: `This change is already noted. Tell them you noted it.`, isError: false };
    try {
      await this.note(recapId, book, text, question.at, question.id, live);
    } catch (error) {
      return { text: message(error), isError: true };
    }
    return {
      text: "Noted in their list of changes. Nothing is changed now: it is carried out only after they review the list and send it. Tell them in your answer that you noted it.",
      isError: false,
    };
  }

  async add(recapId: string, text: string, at: Moment): Promise<ChangeRequest> {
    const book = await this.book(recapId);
    return this.note(recapId, book, text, at, null, this.liveFor(recapId));
  }

  async edit(recapId: string, id: string, text: string): Promise<ChangeRequest> {
    const book = await this.book(recapId);
    const change = book.get(id);
    if (!change) throw new ChangeRefusal(404, "No such change request");
    if (change.status !== "noted") throw new ChangeRefusal(409, "Only a change request that is still noted can be edited.");
    change.text = text;
    await this.changed(recapId, book, change);
    return change;
  }

  async remove(recapId: string, id: string): Promise<ChangeRequest> {
    const book = await this.book(recapId);
    const change = book.get(id);
    if (!change) throw new ChangeRefusal(404, "No such change request");
    if (change.status !== "noted" && change.status !== "failed") throw new ChangeRefusal(409, "A change request that was sent to the copy of the thread stays in the list.");
    book.remove(id);
    this.publish(recapId, { ...change, removed: true });
    await this.persist(recapId, book);
    return change;
  }

  async send(recapId: string, ids: string[]): Promise<string> {
    const book = await this.book(recapId);
    const recap = this.options.recaps.get(recapId);
    if (!recap?.copyId) throw new ChangeRefusal(409, "This recap has no copy of the thread to carry out changes.");
    if (book.active()) throw new ChangeRefusal(409, "The copy of the thread is already carrying out changes. Send these once it has finished.");
    const unique = [...new Set(ids)];
    if (unique.length === 0) throw new ChangeRefusal(400, "Choose at least one change request to send.");
    if (unique.length > MAX_SEND) throw new ChangeRefusal(400, `At most ${MAX_SEND} change requests can be sent at once.`);
    const changes = unique.map((id) => {
      const change = book.get(id);
      if (!change) throw new ChangeRefusal(409, "One of these change requests is no longer in the list. Review the list again.");
      if (change.status !== "noted" && change.status !== "failed") throw new ChangeRefusal(409, "One of these change requests was already carried out or is on its way. Review the list again.");
      return change;
    });
    const run = book.startRun(unique);
    for (const change of changes) {
      change.status = "sent";
      change.result = null;
      this.publish(recapId, change);
    }
    await this.persist(recapId, book);
    void this.options.ask.withCopy(recapId, (copyId) => this.work(recapId, book, run, copyId));
    return run.id;
  }

  async newRecap(recapId: string): Promise<{ recap: Recap; created: boolean }> {
    const book = await this.book(recapId);
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    if (book.active()) throw new ChangeRefusal(409, "The copy of the thread is still carrying out changes. Start the new recap once it has finished.");
    const run = book.lastRun();
    if (!run?.finishedAt) throw new ChangeRefusal(409, "No change has been carried out yet, so there is nothing new to watch.");
    if (!run.ids.some((id) => book.get(id)?.status === "done")) throw new ChangeRefusal(409, "None of the changes was carried out, so there is nothing new to watch.");
    const existing = run.recapId ? this.options.recaps.get(run.recapId) : null;
    if (existing) return { recap: existing, created: false };
    if (!recap.copyId) throw new ChangeRefusal(409, "This recap has no copy of the thread to recap.");
    const session: SessionRef = { agent: recap.session.agent, sessionId: recap.copyId, cwd: recap.session.cwd };
    if (recap.session.agentBin) session.agentBin = recap.session.agentBin;
    const created = await this.options.startRecap(session, { ...recap.options });
    run.recapId = created.id;
    await this.persist(recapId, book);
    return { recap: created, created: true };
  }

  stopAll(): void {
    for (const abort of this.aborts) abort.abort();
  }

  private liveFor(recapId: string): LivePage | null {
    try {
      return this.options.livePage?.(recapId) ?? null;
    } catch {
      return null;
    }
  }

  private async note(recapId: string, book: ChangeBook, text: string, at: Moment, questionId: string | null, live: LivePage | null): Promise<ChangeRequest> {
    if (book.list().length >= MAX_CHANGES) throw new ChangeRefusal(429, `The list already holds ${MAX_CHANGES} change requests. Send or remove some first.`);
    const change = book.add(text, at, questionId);
    change.picture = await this.takePicture(recapId, change.id, at, live);
    await this.changed(recapId, book, change);
    return change;
  }

  private async takePicture(recapId: string, changeId: string, at: Moment, live: LivePage | null): Promise<string | null> {
    const dir = this.options.recaps.dirFor(recapId);
    let image: Buffer | null = null;
    if (live) {
      let ready = false;
      try {
        ready = live.status().state === "ready";
      } catch {
        ready = false;
      }
      if (ready) image = await withTimeout(live.screenshot(), SCREENSHOT_TIMEOUT_MS);
    }
    if (!image && at.snapshotId !== null) {
      const snapshot = this.options.recaps.get(recapId)?.snapshots.find((candidate) => candidate.id === at.snapshotId);
      if (snapshot) image = await readFile(join(dir, "snapshots", snapshot.file)).catch(() => null);
    }
    if (!image || image.length === 0) return null;
    const file = pictureName(changeId);
    const pictures = join(dir, PICTURES);
    return mkdir(pictures, { recursive: true })
      .then(() => writeFile(join(pictures, file), image))
      .then(
        () => file,
        () => null,
      );
  }

  private publish(recapId: string, change: ChangeUpdate): void {
    this.options.ask.hub.publish(recapId, { event: "change", data: change });
  }

  private async persist(recapId: string, book: ChangeBook): Promise<void> {
    await book.save().catch((error: unknown) => console.error(`Could not save the change requests of recap ${recapId}:`, error));
  }

  private async changed(recapId: string, book: ChangeBook, change: ChangeRequest): Promise<void> {
    this.publish(recapId, change);
    await this.persist(recapId, book);
  }

  private async work(recapId: string, book: ChangeBook, run: WorkRun, copyId: string | null): Promise<string | null> {
    const changes = run.ids.map((id) => book.get(id)).filter((change): change is ChangeRequest => change !== null);
    const abort = new AbortController();
    this.aborts.add(abort);
    let next: string | null = null;
    let after: SessionRef | null = null;
    let error: string | null = null;
    let summary: string | null = null;
    try {
      const recap = this.options.recaps.get(recapId);
      if (!recap || !copyId) throw new Error("There is no copy of the thread to carry out the changes");
      const adapter = this.options.adapterFor(recap.session.agent);
      if (!adapter) throw new Error(`No adapter for the agent ${recap.session.agent}`);
      for (const change of changes) {
        change.status = "working";
        this.publish(recapId, change);
      }
      await this.persist(recapId, book);
      try {
        const done = await adapter.stream(recap.session, workPrompt(recap, changes), {
          copyId,
          model: recap.options.model ?? undefined,
          work: true,
          toolServers: {},
          signal: abort.signal,
          timeoutMs: this.options.timeoutMs ?? WORK_TIMEOUT_MS,
          onSpawn: (pid) => {
            run.running = { pid, copyId, owner: process.pid };
            void this.persist(recapId, book);
          },
          onText: (delta) => {
            if (run.text.length < MAX_REPORT_CHARS) run.text += delta.slice(0, MAX_REPORT_CHARS - run.text.length);
            this.options.ask.hub.publish(recapId, { event: "work", data: { runId: run.id, delta } });
          },
        });
        next = done.copyId;
        after = { agent: recap.session.agent, sessionId: done.copyId, cwd: recap.session.cwd, agentBin: recap.session.agentBin };
      } finally {
        run.running = null;
      }
      if (run.text.trim() === "") throw new Error("The copy of the thread stopped without a report of its work");
      const answer = await adapter.ask(after, outcomePrompt(changes.length), OUTCOME_SCHEMA, { model: recap.options.model ?? undefined }).catch(() => null);
      const outcomes = readOutcomes(changes.length, answer?.data ?? null);
      summary = outcomes.summary;
      changes.forEach((change, index) => {
        const outcome = outcomes.results[index] ?? null;
        change.status = outcome?.done ? "done" : "failed";
        change.result = outcome === null ? UNKNOWN_OUTCOME : outcome.result || (outcome.done ? "The copy of the thread says it is done." : "The copy of the thread says it is not done.");
      });
    } catch (failure) {
      error = message(failure);
      for (const change of changes) {
        if (change.status !== "sent" && change.status !== "working") continue;
        change.status = "failed";
        change.result = error;
      }
    } finally {
      this.aborts.delete(abort);
    }
    run.finishedAt = new Date().toISOString();
    run.ok = error === null && changes.every((change) => change.status === "done");
    run.summary = error ?? summary ?? (run.ok ? "The changes were carried out." : "Not every change was carried out.");
    for (const change of changes) this.publish(recapId, change);
    await this.persist(recapId, book);
    this.options.ask.hub.publish(recapId, { event: "workdone", data: { runId: run.id, ok: run.ok, summary: run.summary } });
    return next;
  }
}
