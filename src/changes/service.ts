import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NEW_AGENT, NEW_AGENT_ID, NEW_AGENT_PREFIX, ORIGIN_FALLBACK_NAME } from "../agents/agent-names.js";
import { DeliveryError } from "../agents/delivery.js";
import type { AgentAdapter, LocalAgent, SessionRef } from "../agents/types.js";
import { freePort } from "../app.js";
import type { HubEvent } from "../ask/events.js";
import type { LivePage } from "../ask/live.js";
import { PICTURES, type AskService, type LivePageSource, type RecapSource } from "../ask/service.js";
import type { ToolResult } from "../ask/tools.js";
import type { Moment, Question } from "../ask/types.js";
import type { Recap, RecapOptions, RecapScope } from "../recap.js";
import { withCopyAccess } from "../forge/copy.js";
import { recappHome } from "../config.js";
import { languageOf } from "../pipeline/language.js";
import { ChangeBook, MAX_REPORT_CHARS } from "./book.js";
import { collecting, keepFeedback } from "./collect.js";
import { COLLECT_MODE, COLLECT_SUMMARY, COLLECTED_RESULT, feedbackText } from "./feedback.js";
import { projectFingerprint } from "./fingerprint.js";
import { agentPrompts, promptsOf, samePrompts, type Plan, type Route } from "./handoff.js";
import { fallbackRoutes, PLAN_SCHEMA, planPrompt, readPlan } from "./plan.js";
import { groupsOf, MARK_VARIABLE, markedProcesses, markOf, owner, ownerRuns, signalMarked, startTimeOf, stopMarked } from "./processes.js";
import { OUTCOME_SCHEMA, outcomePrompt, portVariable, readOutcomes, writtenIn } from "./prompt.js";
import { MAX_CHANGES, MAX_SEND } from "./request.js";
import { differences, type Reviewed, type WorkSettings } from "./review.js";
import { isSendable } from "./shape.js";
import { cleanText } from "./text.js";
import { ALREADY_NOTED, changeId, EDITED_RESULT, editArguments, editedText, noSuchChange, NOTED_RESULT, recordArguments, REMOVED_RESULT, SENT_CHANGE } from "./tool.js";
import type { ChangeAgent, ChangeRequest, ChangeUpdate, Handoff, RunningWork, WorkRun } from "./types.js";

export const WORK_TIMEOUT_MS = 20 * 60 * 1000;
export const OUTCOME_TIMEOUT_MS = 2 * 60 * 1000;
export const PLAN_TIMEOUT_MS = 3 * 60 * 1000;
export const PLAN_WAIT_MS = 4 * 60 * 1000;
export const HANDOFF_TIMEOUT_MS = WORK_TIMEOUT_MS;
export const FOLLOW_MS = 3000;
export { MAX_CHANGES, MAX_SEND };
export const MAX_REPLY_CHARS = 1200;
const SCREENSHOT_TIMEOUT_MS = 10_000;
const WATCH_MS = 2000;
const MAX_TITLE_CHARS = 48;
export const CUT_NOTE = "\n\n(The rest of the report is too long to keep.)";
export const NOT_KNOWN = "The work ended, but RECAPP could not learn whether this one was carried out. It may be done in whole or in part: look at the project before you send it again.";
export const NOT_STARTED = "RECAPP could not start the work, so nothing was done. Send it again.";
const MAY_BE_PART = "It may be done in whole or in part: look at the project before you send it again.";

export class ChangeRefusal extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

class NotStarted extends Error {}

export interface ChangeServiceOptions {
  recaps: RecapSource & { list?(): Recap[] };
  ask: Pick<AskService, "hub" | "withCopy">;
  adapterFor(name: string): AgentAdapter | null;
  livePage?: LivePageSource;
  startRecap(session: SessionRef, options: RecapOptions, scope: RecapScope): Promise<Recap>;
  preparing?(recapId: string): boolean;
  port: number;
  timeoutMs?: number;
  outcomeTimeoutMs?: number;
  planTimeoutMs?: number;
  planWaitMs?: number;
  handoffTimeoutMs?: number;
  followMs?: number;
  fingerprint?(cwd: string): Promise<string | null>;
  collect?(): boolean;
  home?: string;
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

export type LiveUse = "viewer" | "acted" | "snapshot";

export function livePictureFits(live: Pick<LivePage, "status">, use: LiveUse): boolean {
  if (use === "snapshot") return false;
  try {
    return live.status().state === "ready";
  } catch {
    return false;
  }
}

function failedRecap(recap: Recap): boolean {
  return recap.stages.some((stage) => stage.status === "failed");
}

function clip(text: string, limit: number): string {
  const cleaned = cleanText(text);
  return cleaned.length > limit ? `${cleaned.slice(0, limit - 1)}…` : cleaned;
}

export function newAgentName(change: Pick<ChangeRequest, "text">): string {
  const line = (change.text.split("\n")[0] ?? "").replace(/\s+/g, " ").trim();
  return `${NEW_AGENT_PREFIX}${line.length > MAX_TITLE_CHARS ? `${line.slice(0, MAX_TITLE_CHARS - 1)}…` : line || "a change request"}`;
}

export function handedText(name: string, holds: boolean): string {
  const held = holds ? ` It runs without asking for permissions, so it holds RECAPP's message until you approve it in that session.` : "";
  return `Handed to ${name}. It works on it in its own session.${held}`;
}

function who(agent: ChangeAgent): string {
  if (agent.kind === "new") return "The new agent";
  if (agent.kind === "thread") return "The thread";
  return agent.name;
}

function whom(agent: ChangeAgent): string {
  return agent.kind === "running" ? agent.name : who(agent).toLowerCase();
}

function counted(count: number): string {
  return count === 1 ? "one change" : `${count} changes`;
}

function sessionOf(recap: Recap, sessionId: string): SessionRef {
  const session: SessionRef = { agent: recap.session.agent, sessionId, cwd: recap.session.cwd };
  if (recap.session.agentBin) session.agentBin = recap.session.agentBin;
  if (recap.session.configDir) session.configDir = recap.session.configDir;
  return session;
}

export class ChangeService {
  private readonly books = new Map<string, Promise<ChangeBook>>();
  private readonly opened = new Map<string, ChangeBook>();
  private readonly aborts = new Set<AbortController>();
  private readonly working = new Map<string, RunningWork | null>();
  private readonly recapping = new Map<string, Promise<{ recap: Recap; created: boolean }>>();
  private readonly following = new Map<string, { stop: AbortController; timer: NodeJS.Timeout | null }>();

  constructor(private readonly options: ChangeServiceOptions) {}

  book(recapId: string): Promise<ChangeBook> {
    let opening = this.books.get(recapId);
    if (!opening) {
      opening = ChangeBook.open(this.options.recaps.dirFor(recapId)).then(async ({ book, problem, survivor }) => {
        if (problem) console.error(`Change requests of recap ${recapId}: ${problem}`);
        if (survivor) await this.stopLeftWork(recapId, survivor);
        this.opened.set(recapId, book);
        for (const run of book.allRuns()) for (const handoff of run.handoffs) if (handoff.state === "handed") this.follow(recapId, book, handoff);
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
      if (raw !== null && /"status": "(sent|working|handed)"|"running": \{|"state": "(queued|handed)"/.test(raw)) await this.book(recap.id).catch(() => null);
    }
  }

  async list(recapId: string): Promise<ChangeRequest[]> {
    return (await this.book(recapId)).list();
  }

  async ready(recapId: string): Promise<void> {
    await this.book(recapId);
  }

  initialEvents(recapId: string): HubEvent[] {
    const book = this.opened.get(recapId);
    if (!book) return [];
    const events: HubEvent[] = book.list().map((change) => ({ event: "change", data: change }));
    const run = book.lastRun();
    if (run && run.text !== "") events.push({ event: "work", data: { runId: run.id, delta: run.text } });
    if (run?.finishedAt) events.push({ event: "workdone", data: { runId: run.id, ok: run.ok === true, summary: run.summary ?? "" } });
    return events;
  }

  collects(): boolean {
    return this.options.collect ? this.options.collect() : collecting();
  }

  async settings(recapId: string): Promise<WorkSettings> {
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    if (this.collects()) return { mode: COLLECT_MODE, summary: COLLECT_SUMMARY, port: this.options.port };
    const adapter = this.options.adapterFor(recap.session.agent);
    if (!adapter?.workPermissions) throw new ChangeRefusal(409, `RECAPP cannot carry out changes with the agent ${recap.session.agent}.`);
    const permissions = await adapter.workPermissions(recap.session);
    return { ...permissions, port: this.options.port };
  }

  async agents(recapId: string): Promise<LocalAgent[]> {
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    return this.agentsFor(recap, this.options.adapterFor(recap.session.agent));
  }

  async plan(recapId: string, ids: string[]): Promise<Plan> {
    if (this.collects()) throw new ChangeRefusal(409, "This demo has no agents, so there is no agent to choose.");
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    const book = await this.book(recapId);
    const changes = ids.map((id) => book.get(id));
    const missing = ids.filter((id, index) => {
      const change = changes[index];
      return !change || !isSendable(change);
    });
    if (missing.length > 0) throw new ChangeRefusal(409, "The list changed after you opened it. Read it again.", { changed: missing.map((id) => ({ id, reason: book.get(id) ? "sent" : "removed", text: book.get(id)?.text ?? null })) });
    const adapter = this.options.adapterFor(recap.session.agent);
    const agents = await this.agentsFor(recap, adapter);
    let routes = fallbackRoutes(agents, ids);
    if (!adapter) return { agents, routes };
    const chosen = changes as ChangeRequest[];
    const abort = new AbortController();
    this.aborts.add(abort);
    let timer: NodeJS.Timeout | null = null;
    const deadline = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        abort.abort();
        resolve();
      }, this.options.planWaitMs ?? PLAN_WAIT_MS);
    });
    const asked = this.options.ask
      .withCopy(recapId, async (copyId) => {
        if (!copyId || abort.signal.aborted) return null;
        try {
          const answer = await withCopyAccess(adapter, recap).ask(recap.session, planPrompt(recap, agents, chosen), PLAN_SCHEMA, {
            copyId,
            model: recap.options.model ?? undefined,
            timeoutMs: this.options.planTimeoutMs ?? PLAN_TIMEOUT_MS,
            signal: abort.signal,
          });
          if (!abort.signal.aborted) routes = readPlan(answer.data, agents, ids);
          return answer.copyId;
        } catch (error) {
          console.error(`The copy of recap ${recapId} could not choose the agents for its changes: ${message(error)}`);
          return null;
        }
      })
      .catch((error: unknown) => console.error(`Could not ask the copy of recap ${recapId} to choose the agents:`, error));
    try {
      await Promise.race([asked, deadline]);
    } finally {
      if (timer) clearTimeout(timer);
      this.aborts.delete(abort);
    }
    return { agents, routes };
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
    if (same) return { text: ALREADY_NOTED, isError: false };
    try {
      await this.note(recapId, book, text, question.at, question.id, live, question.actions.length > 0 ? "acted" : "snapshot");
    } catch (error) {
      return { text: message(error), isError: true };
    }
    return { text: NOTED_RESULT, isError: false };
  }

  async amend(recapId: string, question: Question, args: Record<string, unknown>): Promise<ToolResult> {
    if (question.status !== "answering") return { text: "This answer is over, so nothing can be changed from it.", isError: true };
    try {
      const edit = editArguments(args);
      const change = await this.answerable(recapId, edit.id);
      await this.edit(recapId, change.id, editedText(change.text, edit));
    } catch (error) {
      return { text: message(error), isError: true };
    }
    return { text: EDITED_RESULT, isError: false };
  }

  async discard(recapId: string, question: Question, args: Record<string, unknown>): Promise<ToolResult> {
    if (question.status !== "answering") return { text: "This answer is over, so nothing can be removed from it.", isError: true };
    try {
      const change = await this.answerable(recapId, changeId(args));
      await this.remove(recapId, change.id);
    } catch (error) {
      return { text: message(error), isError: true };
    }
    return { text: REMOVED_RESULT, isError: false };
  }

  private async answerable(recapId: string, id: string): Promise<ChangeRequest> {
    const change = (await this.book(recapId)).get(id);
    if (!change) throw new Error(noSuchChange(id));
    if (!isSendable(change)) throw new Error(SENT_CHANGE);
    return change;
  }

  async add(recapId: string, text: string, at: Moment, onLive = false): Promise<ChangeRequest> {
    const book = await this.book(recapId);
    return this.note(recapId, book, text, at, null, this.liveFor(recapId), onLive ? "viewer" : "snapshot");
  }

  async edit(recapId: string, id: string, text: string): Promise<ChangeRequest> {
    const book = await this.book(recapId);
    const change = book.get(id);
    if (!change) throw new ChangeRefusal(404, "No such change request");
    if (!isSendable(change)) throw new ChangeRefusal(409, "A change request that was sent to an agent can no longer be edited.");
    change.text = text;
    await this.changed(recapId, book, change);
    return change;
  }

  async remove(recapId: string, id: string): Promise<ChangeRequest> {
    const book = await this.book(recapId);
    const change = book.get(id);
    if (!change) throw new ChangeRefusal(404, "No such change request");
    if (!isSendable(change)) throw new ChangeRefusal(409, "A change request that was sent to an agent stays in the list.");
    book.remove(id);
    this.publish(recapId, { ...change, removed: true });
    await this.persist(recapId, book);
    if (change.picture) await rm(join(this.options.recaps.dirFor(recapId), PICTURES, change.picture), { force: true }).catch(() => {});
    return change;
  }

  async send(recapId: string, reviewed: Reviewed[], mode: string, shown: { prompt?: string; routes?: Route[]; prompts?: Record<string, string> }): Promise<string> {
    if (this.collects()) return this.keepInDemo(recapId, reviewed, mode, shown.prompt ?? "");
    const book = await this.book(recapId);
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    const settings = await this.settings(recapId);
    if (book.active()) throw new ChangeRefusal(409, "Changes are still being handed to the agents. Send these once that has finished.");
    const ids = reviewed.map((item) => item.id);
    this.checkIds(ids);
    const changed = differences(reviewed, book.list());
    if (changed.length > 0) throw new ChangeRefusal(409, "The list changed after you reviewed it. Read it again before you send it.", { changed });
    if (settings.mode !== mode) {
      throw new ChangeRefusal(409, `An agent RECAPP starts would now work in ${settings.mode} mode, not in ${mode} mode as the review said. Read it again before you send it.`, { mode: settings.mode, summary: settings.summary });
    }
    const routes = shown.routes ?? [];
    if (routes.length !== ids.length || !ids.every((id) => routes.filter((route) => route.id === id).length === 1)) throw new ChangeRefusal(400, "Send one route for each change request.");
    const adapter = this.options.adapterFor(recap.session.agent);
    const agents = await this.agentsFor(recap, adapter);
    for (const route of routes) {
      const agent = agents.find((candidate) => candidate.id === route.agent);
      if (!agent) throw new ChangeRefusal(409, "An agent you chose is no longer running. Read it again to choose another one.", { agents });
      if (agent.problem) throw new ChangeRefusal(409, `RECAPP cannot send to ${agent.name}: ${agent.problem}`, { agents });
      if (agent.kind === "running" && !adapter?.deliver) throw new ChangeRefusal(409, `RECAPP cannot send messages to running agents of ${recap.session.agent}.`, { agents });
    }
    const changes = ids.map((id) => book.get(id) as ChangeRequest);
    const built = agentPrompts(recap, changes, routes, agents, settings);
    if (!built) throw new ChangeRefusal(409, "An agent you chose is no longer running. Read it again to choose another one.", { agents });
    const prompts = promptsOf(built);
    if (!samePrompts(shown.prompts ?? {}, prompts)) {
      throw new ChangeRefusal(409, "What the agents would receive is no longer what you reviewed: an agent may have stopped, started or been renamed. Read it again before you send it.", { prompts, agents });
    }
    const run = book.startRun(ids);
    run.mode = settings.mode;
    run.prompt = built[0]?.text ?? null;
    run.handoffs = built.map((prompt) => {
      const fresh = prompt.agent.id === NEW_AGENT_ID;
      const agent: ChangeAgent = fresh ? { id: randomUUID(), name: newAgentName(prompt.changes[0] as ChangeRequest), kind: "new" } : { id: prompt.agent.id, name: prompt.agent.name, kind: prompt.agent.kind };
      return { agent, ids: prompt.changes.map((change) => change.id), text: prompt.text, holds: prompt.agent.holds, state: "queued", msgId: null, seen: false, until: null };
    });
    for (const handoff of run.handoffs) {
      for (const id of handoff.ids) {
        const change = book.get(id) as ChangeRequest;
        change.status = "sent";
        change.result = null;
        change.agent = { ...handoff.agent };
        this.publish(recapId, change);
      }
    }
    await this.persist(recapId, book);
    let started = false;
    void this.options.ask
      .withCopy(recapId, async () => {
        started = true;
        await this.deliver(recapId, book, run);
        return null;
      })
      .catch(async (error: unknown) => {
        console.error(`The changes of recap ${recapId} could not be handed to the agents:`, error);
        if (!started) await this.finish(recapId, book, run, changes, NOT_STARTED, null);
      });
    return run.id;
  }

  private checkIds(ids: string[]): void {
    if (ids.length === 0) throw new ChangeRefusal(400, "Choose at least one change request to send.");
    if (new Set(ids).size !== ids.length) throw new ChangeRefusal(400, "A change request is listed twice.");
    if (ids.length > MAX_SEND) throw new ChangeRefusal(400, `At most ${MAX_SEND} change requests can be sent at once.`);
  }

  private async keepInDemo(recapId: string, reviewed: Reviewed[], mode: string, prompt: string): Promise<string> {
    const book = await this.book(recapId);
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    const ids = reviewed.map((item) => item.id);
    this.checkIds(ids);
    const changed = differences(reviewed, book.list());
    if (changed.length > 0) throw new ChangeRefusal(409, "The list changed after you reviewed it. Read it again before you send it.", { changed });
    if (mode !== COLLECT_MODE) throw new ChangeRefusal(409, `${COLLECT_SUMMARY} Read it again before you send it.`, { mode: COLLECT_MODE, summary: COLLECT_SUMMARY });
    const changes = ids.map((id) => book.get(id) as ChangeRequest);
    const text = feedbackText(recap, changes);
    if (text !== prompt) throw new ChangeRefusal(409, "What would be kept is no longer what you reviewed. Read it again before you send it.", { prompt: text });
    const before = changes.map((change) => ({ ...change }));
    for (const change of changes) {
      change.status = "collected";
      change.result = COLLECTED_RESULT;
      change.uncertain = false;
    }
    let feedback;
    try {
      feedback = await keepFeedback(this.options.home ?? recappHome(), recap, join(this.options.recaps.dirFor(recapId), PICTURES), changes, text);
    } catch (error) {
      changes.forEach((change, index) => Object.assign(change, before[index]));
      throw error;
    }
    for (const change of changes) this.publish(recapId, change);
    await this.persist(recapId, book);
    return feedback.id;
  }

  newRecap(recapId: string): Promise<{ recap: Recap; created: boolean }> {
    const pending = this.recapping.get(recapId);
    if (pending) return pending.then(({ recap }) => ({ recap, created: false }));
    const starting = this.startNewRecap(recapId).finally(() => this.recapping.delete(recapId));
    this.recapping.set(recapId, starting);
    return starting;
  }

  busy(): boolean {
    return this.aborts.size > 0 || this.working.size > 0 || this.recapping.size > 0;
  }

  stopAll(): void {
    for (const abort of this.aborts) abort.abort();
    for (const running of this.working.values()) if (running) signalMarked(running.mark, running.groups, "SIGTERM");
    for (const { stop, timer } of this.following.values()) {
      stop.abort();
      if (timer) clearTimeout(timer);
    }
    this.following.clear();
  }

  private recapSessions(recap: Recap): string[] {
    const ids = new Set<string>();
    for (const known of [recap, ...(this.options.recaps.list?.() ?? [])]) if (known.copyId) ids.add(known.copyId);
    ids.delete(recap.session.sessionId);
    return [...ids];
  }

  private async agentsFor(recap: Recap, adapter: AgentAdapter | null): Promise<LocalAgent[]> {
    if (adapter?.localAgents) {
      try {
        return await adapter.localAgents({ session: recap.session, exclude: this.recapSessions(recap) });
      } catch (error) {
        console.error(`Could not list the local agents for recap ${recap.id}: ${message(error)}`);
      }
    }
    const origin: LocalAgent = { id: recap.session.sessionId, kind: "thread", name: ORIGIN_FALLBACK_NAME, origin: true, status: "stopped", cwd: recap.session.cwd, where: null, requests: [], holds: false, problem: null };
    return [origin, { ...NEW_AGENT }];
  }

  private async startNewRecap(recapId: string): Promise<{ recap: Recap; created: boolean }> {
    const book = await this.book(recapId);
    const recap = this.options.recaps.get(recapId);
    if (!recap) throw new ChangeRefusal(404, "No such recap");
    if (book.active()) throw new ChangeRefusal(409, "The changes are still being carried out. Start the new recap once that has finished.");
    const run = book.lastRun();
    if (!run?.finishedAt) throw new ChangeRefusal(409, "No change has been carried out yet, so there is nothing new to watch.");
    const changes = run.ids.map((id) => book.get(id)).filter((change): change is ChangeRequest => change !== null);
    const done = changes.filter((change) => change.status === "done");
    if (done.length === 0) throw new ChangeRefusal(409, "None of the changes was carried out, so there is nothing new to watch.");
    const existing = run.recapId ? this.options.recaps.get(run.recapId) : null;
    if (existing && (this.options.preparing?.(existing.id) || !failedRecap(existing))) return { recap: existing, created: false };
    const worker = done.find((change) => change.agent !== null)?.agent ?? null;
    const sessionId = worker?.id ?? recap.copyId;
    if (!sessionId) throw new ChangeRefusal(409, "RECAPP does not know which session carried out the changes, so there is nothing to recap.");
    const requests = done.filter((change) => (worker ? change.agent?.id === worker.id : true)).map((change) => change.text);
    const created = await this.options.startRecap(sessionOf(recap, sessionId), { ...recap.options }, { kind: "changes", from: recapId, requests, language: languageOf(recap) });
    run.recapId = created.id;
    await this.persist(recapId, book);
    return { recap: created, created: true };
  }

  private async stopLeftWork(recapId: string, running: RunningWork): Promise<void> {
    if (ownerRuns(running.owner)) {
      console.error(`The work on changes of recap ${recapId} belongs to RECAPP process ${running.owner?.pid}, which still runs, so it was left alone`);
      return;
    }
    const groups = running.startTime === null ? running.groups : [{ group: running.pid, startTime: running.startTime }, ...running.groups];
    const stopped = await stopMarked(running.mark, groups);
    if (stopped > 0) console.error(`Stopped ${stopped} processes of the work on changes of recap ${recapId} that an earlier RECAPP process left running`);
  }

  private liveFor(recapId: string): LivePage | null {
    try {
      return this.options.livePage?.(recapId) ?? null;
    } catch {
      return null;
    }
  }

  private async note(recapId: string, book: ChangeBook, text: string, at: Moment, questionId: string | null, live: LivePage | null, use: LiveUse): Promise<ChangeRequest> {
    if (book.list().filter(isSendable).length >= MAX_CHANGES) throw new ChangeRefusal(429, `The list already holds ${MAX_CHANGES} change requests that wait to be sent. Send or remove some first.`);
    const change = book.add(text, at, questionId);
    change.picture = await this.takePicture(recapId, change.id, at, live, use);
    await this.changed(recapId, book, change);
    return change;
  }

  private async takePicture(recapId: string, changeId: string, at: Moment, live: LivePage | null, use: LiveUse): Promise<string | null> {
    const dir = this.options.recaps.dirFor(recapId);
    let image: Buffer | null = null;
    if (live && livePictureFits(live, use)) image = await withTimeout(live.screenshot(), SCREENSHOT_TIMEOUT_MS);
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

  private report(recapId: string, run: WorkRun, delta: string): void {
    if (run.cut || delta === "") return;
    const room = MAX_REPORT_CHARS - run.text.length;
    const piece = delta.length <= room ? delta : `${delta.slice(0, Math.max(0, room))}${CUT_NOTE}`;
    if (delta.length > room) run.cut = true;
    run.text += piece;
    this.options.ask.hub.publish(recapId, { event: "work", data: { runId: run.id, delta: piece } });
  }

  private told(recapId: string, error: unknown, agent: ChangeAgent, minutes: number): string {
    const detail = message(error);
    console.error(`The work on changes of recap ${recapId} in session ${agent.id} failed: ${detail}`);
    if (/did not finish the work within/.test(detail)) return `${who(agent)} worked for longer than ${minutes} minutes and was stopped.`;
    if (/was stopped/.test(detail)) return `RECAPP stopped ${whom(agent)} while it worked.`;
    return `${who(agent)} stopped with an error, and RECAPP's log has the details.`;
  }

  private watch(recapId: string, book: ChangeBook, running: RunningWork): () => void {
    const look = () => {
      const seen = groupsOf(markedProcesses(running.mark)).filter((group) => group.group !== running.pid && !running.groups.some((known) => known.group === group.group));
      if (seen.length === 0) return;
      running.groups.push(...seen);
      void this.persist(recapId, book);
    };
    const timer = setInterval(look, WATCH_MS);
    timer.unref();
    return () => clearInterval(timer);
  }

  private changesOf(book: ChangeBook, handoff: Handoff): ChangeRequest[] {
    return handoff.ids.map((id) => book.get(id)).filter((change): change is ChangeRequest => change !== null);
  }

  private async deliver(recapId: string, book: ChangeBook, run: WorkRun): Promise<void> {
    const all = run.ids.map((id) => book.get(id)).filter((change): change is ChangeRequest => change !== null);
    const abort = new AbortController();
    this.aborts.add(abort);
    const notes: string[] = [];
    let failure: string | null = null;
    try {
      const recap = this.options.recaps.get(recapId);
      if (!recap) throw new NotStarted("The recap is gone, so nothing was done.");
      const adapter = this.options.adapterFor(recap.session.agent);
      if (!adapter) throw new NotStarted(`RECAPP has no adapter for the agent ${recap.session.agent}, so nothing was done.`);
      const order = [...run.handoffs.filter((handoff) => handoff.agent.kind !== "running"), ...run.handoffs.filter((handoff) => handoff.agent.kind === "running")];
      for (const handoff of order) {
        if (abort.signal.aborted) break;
        const changes = this.changesOf(book, handoff);
        notes.push(handoff.agent.kind === "running" ? await this.handOver(recapId, book, recap, adapter, handoff, changes, abort.signal) : await this.carryOut(recapId, book, run, recap, adapter, handoff, changes, abort.signal));
      }
    } catch (error) {
      if (!(error instanceof NotStarted)) console.error(`The changes of recap ${recapId} could not be handed to the agents:`, error);
      failure = error instanceof NotStarted ? error.message : "RECAPP could not hand the changes to the agents, and its log has the details.";
      for (const change of all) {
        if (change.status !== "sent") continue;
        change.status = "failed";
        change.uncertain = false;
        change.result = error instanceof NotStarted ? error.message : NOT_STARTED;
      }
    } finally {
      this.aborts.delete(abort);
    }
    await this.finish(recapId, book, run, all, failure, notes.filter((note) => note !== "").join(" "));
  }

  private async handOver(recapId: string, book: ChangeBook, recap: Recap, adapter: AgentAdapter, handoff: Handoff, changes: ChangeRequest[], signal: AbortSignal): Promise<string> {
    const name = handoff.agent.name;
    const fail = (text: string, uncertain: boolean): string => {
      handoff.state = "failed";
      for (const change of changes) {
        change.status = "failed";
        change.uncertain = uncertain;
        change.result = text;
        if (uncertain) change.attempts += 1;
        this.publish(recapId, change);
      }
      return text;
    };
    if (!adapter.deliver) return fail(`RECAPP cannot send messages to running agents of ${recap.session.agent}, so nothing was sent.`, false);
    const fresh = (await this.agentsFor(recap, adapter)).find((agent) => agent.id === handoff.agent.id);
    if (!fresh || fresh.kind !== "running") return fail(`${name} is no longer running, so nothing was sent to it. Send it again to choose another agent.`, false);
    if (fresh.problem) return fail(`${fresh.problem} Nothing was sent to ${name}.`, false);
    let msgId: string;
    try {
      msgId = (await adapter.deliver(recap.session, fresh, handoff.text, { signal })).msgId;
    } catch (error) {
      const reached = error instanceof DeliveryError && error.reached;
      console.error(`Could not hand changes of recap ${recapId} to session ${handoff.agent.id}: ${message(error)}`);
      const said = error instanceof DeliveryError ? error.message : "RECAPP could not run the helper that delivers the message.";
      return fail(reached ? `${said} It may have reached ${name}: look at that session before you send it again.` : `${said} Nothing reached ${name}, so it can be sent again.`, reached);
    }
    handoff.agent.name = fresh.name;
    handoff.holds = fresh.holds;
    handoff.msgId = msgId;
    handoff.state = "handed";
    handoff.until = new Date(Date.now() + (this.options.handoffTimeoutMs ?? HANDOFF_TIMEOUT_MS)).toISOString();
    for (const change of changes) {
      change.status = "handed";
      change.attempts += 1;
      change.uncertain = false;
      change.agent = { ...handoff.agent };
      change.result = handedText(fresh.name, fresh.holds);
      this.publish(recapId, change);
    }
    await this.persist(recapId, book);
    this.follow(recapId, book, handoff);
    return `Handed ${counted(changes.length)} to ${fresh.name}.`;
  }

  private follow(recapId: string, book: ChangeBook, handoff: Handoff): void {
    const recap = this.options.recaps.get(recapId);
    const adapter = recap ? this.options.adapterFor(recap.session.agent) : null;
    const msgId = handoff.msgId;
    if (!recap || !adapter?.peerTurn || !msgId) return;
    const session = recap.session;
    const key = `${recapId}:${msgId}`;
    if (this.following.has(key)) return;
    const entry: { stop: AbortController; timer: NodeJS.Timeout | null } = { stop: new AbortController(), timer: null };
    this.following.set(key, entry);
    const end = () => {
      this.following.delete(key);
      if (entry.timer) clearTimeout(entry.timer);
    };
    const tick = async () => {
      if (entry.stop.signal.aborted) return;
      const turn = await adapter.peerTurn?.(session, handoff.agent.id, msgId).catch(() => null);
      if (entry.stop.signal.aborted) return;
      if (turn?.seen && !handoff.seen) {
        handoff.seen = true;
        await this.persist(recapId, book);
      }
      if (turn?.finished) {
        end();
        await this.replied(recapId, book, handoff, turn.reply);
        return;
      }
      if (handoff.until !== null && Date.now() >= Date.parse(handoff.until)) {
        end();
        await this.unanswered(recapId, book, handoff);
        return;
      }
      entry.timer = setTimeout(() => void tick(), this.options.followMs ?? FOLLOW_MS);
      entry.timer.unref();
    };
    void tick();
  }

  private async replied(recapId: string, book: ChangeBook, handoff: Handoff, reply: string | null): Promise<void> {
    handoff.state = "done";
    const text = reply === null || cleanText(reply) === "" ? `${handoff.agent.name} finished without a reply. Look at that session to see what it did.` : clip(reply, MAX_REPLY_CHARS);
    for (const change of this.changesOf(book, handoff)) {
      if (change.status !== "handed" || change.agent?.id !== handoff.agent.id) continue;
      change.status = "done";
      change.uncertain = false;
      change.result = text;
      this.publish(recapId, change);
    }
    await this.persist(recapId, book);
  }

  private async unanswered(recapId: string, book: ChangeBook, handoff: Handoff): Promise<void> {
    handoff.state = "failed";
    const minutes = Math.round((this.options.handoffTimeoutMs ?? HANDOFF_TIMEOUT_MS) / 60_000);
    const name = handoff.agent.name;
    const text = handoff.seen
      ? `${name} took it up, but RECAPP saw no finished reply within ${minutes} minutes and stopped waiting. ${MAY_BE_PART}`
      : `${name} had not taken it up after ${minutes} minutes${handoff.holds ? ", so it may still wait there for your approval" : ""}. Look at that session before you send it again.`;
    for (const change of this.changesOf(book, handoff)) {
      if (change.status !== "handed" || change.agent?.id !== handoff.agent.id) continue;
      change.status = "failed";
      change.uncertain = true;
      change.result = text;
      this.publish(recapId, change);
    }
    await this.persist(recapId, book);
  }

  private async carryOut(recapId: string, book: ChangeBook, run: WorkRun, recap: Recap, adapter: AgentAdapter, handoff: Handoff, changes: ChangeRequest[], signal: AbortSignal): Promise<string> {
    const mark = markOf(recapId, run.id);
    const timeoutMs = this.options.timeoutMs ?? WORK_TIMEOUT_MS;
    const agent = handoff.agent;
    const reportedBefore = run.text.length;
    let separate = run.text !== "";
    try {
      const before = await (this.options.fingerprint ?? projectFingerprint)(recap.session.cwd);
      const variable = portVariable(recap);
      const env: Record<string, string> = { [MARK_VARIABLE]: mark };
      if (variable) env[variable] = String(await freePort());
      for (const change of changes) {
        change.status = "working";
        change.attempts += 1;
        change.uncertain = false;
        this.publish(recapId, change);
      }
      await this.persist(recapId, book);
      let unwatch: () => void = () => {};
      let done;
      try {
        done = await adapter.stream(recap.session, handoff.text, {
          copyId: agent.id,
          start: agent.kind === "new" ? { name: agent.name } : undefined,
          model: recap.options.model ?? undefined,
          work: { mode: run.mode ?? "acceptEdits" },
          toolServers: {},
          env,
          signal,
          timeoutMs,
          onSpawn: (pid) => {
            const running: RunningWork = { pid, startTime: startTimeOf(pid), copyId: agent.id, mark, owner: owner(), groups: [] };
            run.running = running;
            this.working.set(mark, running);
            unwatch = this.watch(recapId, book, running);
            void this.persist(recapId, book);
          },
          onText: (delta) => {
            if (separate && delta !== "") {
              separate = false;
              this.report(recapId, run, `\n\n${delta.trimStart()}`);
              return;
            }
            this.report(recapId, run, delta);
          },
        });
      } finally {
        unwatch();
        const running = run.running;
        const groups = running && running.startTime !== null ? [{ group: running.pid, startTime: running.startTime }, ...running.groups] : (running?.groups ?? []);
        await stopMarked(mark, groups);
        run.running = null;
        this.working.delete(mark);
      }
      handoff.state = "done";
      if (run.text.trim() === "" || run.text.length === reportedBefore) return this.withoutReport(recapId, agent, changes);
      return (await this.settle(recapId, recap, adapter, agent, changes, done.copyId, before, signal)) ?? "";
    } catch (error) {
      handoff.state = "failed";
      const failure = this.told(recapId, error, agent, Math.round(timeoutMs / 60_000));
      for (const change of changes) {
        if (change.status !== "sent" && change.status !== "working") continue;
        const attempted = change.status === "working";
        change.status = "failed";
        change.uncertain = attempted;
        change.result = attempted ? `${failure} ${MAY_BE_PART}` : NOT_STARTED;
      }
      return failure;
    }
  }

  private withoutReport(recapId: string, agent: ChangeAgent, changes: ChangeRequest[]): string {
    console.error(`The work on changes of recap ${recapId} in session ${agent.id} ended without a report`);
    for (const change of changes) {
      change.status = "failed";
      change.uncertain = true;
      change.result = `${who(agent)} ended without a report of its work. ${MAY_BE_PART}`;
    }
    return `${who(agent)} ended without a report of its work.`;
  }

  private async settle(recapId: string, recap: Recap, adapter: AgentAdapter, agent: ChangeAgent, changes: ChangeRequest[], sessionId: string, before: string | null, signal: AbortSignal): Promise<string | null> {
    const fingerprint = this.options.fingerprint ?? projectFingerprint;
    const after = await fingerprint(recap.session.cwd);
    const projectChanged = before === null || after === null ? null : before !== after;
    const name = who(agent);
    const answer = await adapter
      .ask(sessionOf(recap, sessionId), outcomePrompt(changes.length, writtenIn(recap, changes)), OUTCOME_SCHEMA, {
        model: recap.options.model ?? undefined,
        timeoutMs: this.options.outcomeTimeoutMs ?? OUTCOME_TIMEOUT_MS,
        signal,
      })
      .catch((error: unknown) => {
        console.error(`Could not learn the outcome of the changes of recap ${recapId}: ${message(error)}`);
        return null;
      });
    const outcomes = readOutcomes(changes.length, answer?.data ?? null);
    changes.forEach((change, index) => {
      const outcome = outcomes.results[index] ?? null;
      if (outcome === null) {
        change.status = "failed";
        change.uncertain = true;
        change.result = NOT_KNOWN;
      } else if (outcome.done && projectChanged === false && change.attempts <= 1) {
        change.status = "failed";
        change.uncertain = true;
        change.result = `${name} says this is done, but no file in the project changed while it worked. Look at the project before you send it again. It said: ${outcome.result}`;
      } else if (outcome.done && projectChanged === false) {
        change.status = "done";
        change.uncertain = false;
        change.result = `${outcome.result || `${name} says it is done.`} No file changed in this run: ${whom(agent)} says it was already in place.`;
      } else {
        change.status = outcome.done ? "done" : "failed";
        change.uncertain = false;
        change.result = outcome.result || (outcome.done ? `${name} says it is done.` : `${name} says it is not done.`);
      }
    });
    if (projectChanged === false && changes.some((change) => change.status === "failed" && change.uncertain)) return `${name} says it is done, but no file in the project changed while it worked.`;
    return outcomes.summary;
  }

  private async finish(recapId: string, book: ChangeBook, run: WorkRun, changes: ChangeRequest[], failure: string | null, summary: string | null): Promise<void> {
    for (const change of changes) {
      if (change.status !== "sent" && change.status !== "working") continue;
      change.status = "failed";
      change.uncertain = false;
      change.result = failure ?? NOT_STARTED;
    }
    for (const handoff of run.handoffs) if (handoff.state === "queued") handoff.state = "failed";
    run.finishedAt = new Date().toISOString();
    run.ok = failure === null && changes.every((change) => change.status === "done" || change.status === "handed");
    run.summary = failure ?? (summary || null) ?? (run.ok ? "The changes were carried out." : "Not every change was carried out.");
    for (const change of changes) this.publish(recapId, change);
    await this.persist(recapId, book);
    this.options.ask.hub.publish(recapId, { event: "workdone", data: { runId: run.id, ok: run.ok, summary: run.summary } });
  }
}
