import { notReady, parseQuestion } from "../../ask/question.js";
import { changeTextFrom, reviewedFrom } from "../../changes/request.js";
import type { LiveStatus } from "../../live/status.js";
import type { Recap } from "../../recap.js";
import type { SpokenPart } from "../../ask/types.js";
import { COLLECT_SETTINGS, StaticChanges } from "./changes.js";
import { empty, json, readJson, readObject, Refused, refusal } from "./http.js";
import { visualElement } from "../../ask/element.js";
import { guideTargetOf, guideTextOf, pickedLine, spokenLabel } from "../../voice/guide.js";
import { StaticFrame } from "./page.js";
import { ASK_PATH, BRIDGE_FILE, demoDataUrl, LINES_FILE, RECAP_FILE, TRANSCRIBE_PATH, transcribeUrl } from "./paths.js";
import { ASK_TEXT_LIMIT } from "./protocol.js";
import { StaticQuestions, type Fetch, type StagedScript } from "./questions.js";
import { findStaged, STAGED_FILE } from "../../staged.js";
import { LocalHub, localEventSourceClass, type LocalEventSource, type LocalEventSourceClass } from "./stream.js";

const MAX_BODY_BYTES = 64 * 1024;
const MAX_SEND_BYTES = 512 * 1024;
const RECAP = /^\/api\/recaps\/([a-f0-9]{8})(\/.*)?$/;
const CHANGE = /^\/changes\/([a-f0-9]{12})$/;

function cannedTurn(body: unknown): { answer: string; change: boolean } | null {
  const turn = (body as { turn?: unknown } | null)?.turn as { answer?: unknown; change?: unknown } | null | undefined;
  if (!turn || typeof turn.answer !== "string" || turn.answer.trim() === "") return null;
  return { answer: turn.answer, change: turn.change === true };
}
const POINTED = /^\/questions\/[a-f0-9]{12}\/pointed$/;
const SILENCE = /^\/questions\/([a-f0-9]{12})\/silence$/;
const LIVE_ACTIONS = new Set(["/wake", "/keep", "/sleep", "/reset"]);
const NO_NEW_RECAP = "This demo keeps change requests for the recapp team and carries none of them out, so there is no new recap to watch.";

export interface StaticBackendOptions {
  base: string;
  product?: string | null;
  fetch: Fetch;
  objectUrl(bytes: Uint8Array, type: string): string;
  now?(): Date;
}

interface Kept {
  recap: Recap;
  raw: string;
  hub: LocalHub;
  questions: StaticQuestions;
  changes: StaticChanges;
}

export class StaticBackend {
  readonly EventSource: LocalEventSourceClass;
  readonly frame = new StaticFrame();
  private readonly kept = new Map<string, Promise<Kept | null>>();

  constructor(private readonly options: StaticBackendOptions) {
    this.EventSource = localEventSourceClass((source) => this.connect(source));
  }

  serves(url: URL): boolean {
    return url.pathname.startsWith("/api/") && url.pathname !== ASK_PATH && url.pathname !== TRANSCRIBE_PATH;
  }

  async handle(request: Request): Promise<Response> {
    try {
      return await this.route(request);
    } catch (error) {
      return refusal(error);
    }
  }

  recap(id: string): Promise<Kept | null> {
    let loading = this.kept.get(id);
    if (!loading) {
      loading = this.load(id);
      this.kept.set(id, loading);
      loading.then(
        (kept) => {
          if (!kept) this.kept.delete(id);
        },
        () => this.kept.delete(id),
      );
    }
    return loading;
  }

  private async load(id: string): Promise<Kept | null> {
    const response = await this.options.fetch(demoDataUrl(this.options.base, id, RECAP_FILE), { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Refused(502, `The recap could not be loaded (${response.status})`);
    const raw = await response.text();
    const recap = JSON.parse(raw) as Recap;
    if (recap.id !== id) return null;
    const hub = new LocalHub();
    const changes = new StaticChanges({ publish: (sent) => hub.publish(sent), now: this.options.now });
    const offline = recap.presentation?.hands?.offline;
    const questions = new StaticQuestions({
      ...(offline ? { offline: { text: offline, line: () => this.ownLine(recap.id, offline) } } : {}),
      recap,
      fetch: this.options.fetch,
      objectUrl: this.options.objectUrl,
      publish: (sent) => hub.publish(sent),
      onChange: (question, call) => changes.answered(recap, question, call),
      changes: () => changes.current(),
      ...(this.options.product ? { frame: () => this.frame.current(), product: this.options.product } : {}),
      now: this.options.now,
      staged: (text) => this.staged(id, recap, text),
      progress: (question, status, result) => changes.progress(question.id, status, result),
    });
    return { recap, raw, hub, questions, changes };
  }

  private readonly stagedLines = new Map<string, Promise<Map<string, SpokenPart>>>();

  private async staged(id: string, recap: Recap, text: string): Promise<StagedScript | null> {
    const question = findStaged(recap.presentation, text);
    if (!question) return null;
    let loading = this.stagedLines.get(id);
    if (!loading) {
      loading = this.loadStaged(id);
      this.stagedLines.set(id, loading);
    }
    return { question, lines: await loading };
  }

  private async loadStaged(id: string): Promise<Map<string, SpokenPart>> {
    const lines = new Map<string, SpokenPart>();
    const response = await this.options.fetch(demoDataUrl(this.options.base, id, STAGED_FILE), { cache: "no-store" }).catch(() => null);
    const body = response?.ok ? ((await response.json().catch(() => null)) as { agent?: unknown } | null) : null;
    for (const line of Array.isArray(body?.agent) ? (body.agent as Partial<SpokenPart>[]) : []) {
      if (typeof line?.text === "string" && typeof line.file === "string") lines.set(line.text, { file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text: line.text, ...(Array.isArray(line.words) ? { words: line.words } : {}) });
    }
    return lines;
  }

  private async connect(source: LocalEventSource): Promise<boolean> {
    const url = new URL(source.url, "http://recapp.local");
    const match = /^\/api\/recaps\/([a-f0-9]{8})\/events$/.exec(url.pathname);
    const kept = match ? await this.recap(match[1] ?? "") : null;
    if (!kept) return false;
    kept.hub.open(source, [...kept.questions.initialEvents(), ...kept.changes.initialEvents()]);
    return true;
  }

  private async found(id: string): Promise<Kept> {
    const kept = await this.recap(id);
    if (!kept) throw new Refused(404, "No such recap");
    return kept;
  }

  private async route(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    if (path === "/api/embed" && method === "GET") return json(200, { origins: [] });
    const match = RECAP.exec(path);
    if (!match) throw new Refused(404, "Not found");
    const kept = await this.found(match[1] ?? "");
    const rest = match[2] ?? "";
    if (rest === "") {
      if (method !== "GET") throw new Refused(404, "Not found");
      return new Response(kept.raw, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    if (rest === "/questions") return this.questions(request, kept);
    const silence = SILENCE.exec(rest);
    if (silence) {
      if (method !== "POST") throw new Refused(404, "Not found");
      return json(200, { stopped: kept.questions.silence(silence[1] ?? "") });
    }
    if (POINTED.test(rest)) {
      if (method !== "POST") throw new Refused(404, "Not found");
      await readJson(request, MAX_BODY_BYTES);
      return json(200, { ok: true });
    }
    if (rest === "/voice" || rest.startsWith("/voice/")) return this.voice(request, kept, rest);
    if (rest === "/changes" || rest.startsWith("/changes/")) return this.changes(request, kept, rest);
    if (rest === "/live" || rest.startsWith("/live/")) return this.live(request, rest.slice("/live".length));
    throw new Refused(404, "Not found");
  }

  private live(request: Request, action: string): Response {
    const product = this.options.product ?? null;
    if (product === null) throw new Refused(404, "This demo has no live product");
    const status: LiveStatus = { state: "ready", error: null, embed: { path: product } };
    if (action === "") {
      if (request.method !== "GET") throw new Refused(405, "The live status is read with GET");
      return json(200, status);
    }
    if (!LIVE_ACTIONS.has(action)) throw new Refused(404, "Not found");
    if (request.method !== "POST") throw new Refused(405, `Send ${action.slice(1)} as a POST`);
    return json(200, action === "/reset" ? { note: null, status } : status);
  }

  private async questions(request: Request, kept: Kept): Promise<Response> {
    if (request.method === "GET") return json(200, kept.questions.list());
    if (request.method !== "POST") throw new Refused(405, "Use GET or POST");
    const body = await readJson(request, MAX_BODY_BYTES);
    const reason = notReady(kept.recap);
    if (reason) throw new Refused(409, reason);
    const { text, at, spoken } = parseQuestion(body, kept.recap, ASK_TEXT_LIMIT);
    const turn = cannedTurn(body);
    if (turn) {
      const speech = spoken === true ? await this.ownLine(kept.recap.id, turn.answer) : null;
      const question = kept.questions.answerNow(text, at, spoken === true, turn.answer, speech, turn.change);
      return json(201, { id: question.id });
    }
    const question = kept.questions.ask(text, at, spoken === true);
    return json(201, { id: question.id });
  }

  private async ownLine(recapId: string, text: string): Promise<SpokenPart | null> {
    const response = await this.options.fetch(demoDataUrl(this.options.base, recapId, LINES_FILE), { cache: "no-store" }).catch(() => null);
    const body = response?.ok ? ((await response.json().catch(() => null)) as { guide?: unknown } | null) : null;
    const lines = Array.isArray(body?.guide) ? (body.guide as Partial<SpokenPart>[]) : [];
    const line = lines.find((candidate) => candidate.text === text);
    return line && typeof line.file === "string" ? { file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text, ...(Array.isArray(line.words) ? { words: line.words } : {}) } : null;
  }

  private async voice(request: Request, kept: Kept, rest: string): Promise<Response> {
    const method = request.method;
    if (rest === "/voice") {
      if (method !== "GET") throw new Refused(405, "Use GET");
      return json(200, { provider: "elevenlabs", speak: true, transcribe: true });
    }
    if (rest === "/voice/bridge") {
      if (method !== "GET") throw new Refused(405, "Use GET");
      const response = await this.options.fetch(demoDataUrl(this.options.base, kept.recap.id, BRIDGE_FILE), { cache: "no-store" }).catch(() => null);
      const body = response?.ok ? ((await response.json().catch(() => null)) as { lines?: unknown } | null) : null;
      return json(200, { lines: Array.isArray(body?.lines) ? body.lines : [] });
    }
    if (rest === "/voice/guide") {
      if (method !== "GET") throw new Refused(405, "Use GET");
      const response = await this.options.fetch(demoDataUrl(this.options.base, kept.recap.id, LINES_FILE), { cache: "no-store" }).catch(() => null);
      const body = response?.ok ? ((await response.json().catch(() => null)) as { guide?: unknown } | null) : null;
      const list = (value: unknown): { text?: unknown }[] => (Array.isArray(value) ? value : []);
      const query = new URL(request.url).searchParams;
      if (!query.has("point")) return json(200, { lines: list(body?.guide) });
      const asked = guideTargetOf(query);
      if (!asked) throw new Refused(400, 'Name a "point" and either the "open" nodes or the "pick"ed element');
      const visual = kept.recap.presentation?.points[asked.pointIndex]?.scene?.visual;
      const picked = asked.target.kind === "picked" ? visualElement(visual, asked.target.id) : null;
      const text = asked.target.kind === "picked" ? (picked ? pickedLine(spokenLabel(picked.label)) : null) : guideTextOf(visual?.data, asked.target);
      if (text === null) throw new Refused(400, "That is not in the visual of that point");
      return json(200, { line: list(body?.guide).find((line) => line.text === text) ?? null });
    }
    if (rest === "/voice/transcribe") {
      if (method !== "POST") throw new Refused(405, "Use POST");
      const headers: Record<string, string> = {};
      const type = request.headers.get("content-type");
      if (type !== null) headers["content-type"] = type;
      const body = await request.arrayBuffer();
      const response = await this.options.fetch(transcribeUrl(kept.recap.id), { method: "POST", headers, body }).catch(() => null);
      if (!response) throw new Refused(502, "The voice service could not be reached");
      return response;
    }
    throw new Refused(404, "Not found");
  }

  private async changes(request: Request, kept: Kept, rest: string): Promise<Response> {
    const method = request.method;
    const { recap, changes } = kept;
    if (rest === "/changes") {
      if (method === "GET") return json(200, changes.list());
      if (method !== "POST") throw new Refused(405, "Use GET or POST");
      const body = await readObject(request, MAX_BODY_BYTES);
      if (notReady(recap)) throw new Refused(409, "Change requests can be noted once the show of this recap is ready.");
      const text = changeTextFrom(body);
      const { at } = parseQuestion({ text, at: body.at }, recap);
      return json(201, changes.add(recap, text, at));
    }
    if (rest === "/changes/send") {
      if (method !== "POST") throw new Refused(405, "Use POST");
      const { reviewed, mode, prompt } = reviewedFrom(await readObject(request, MAX_SEND_BYTES));
      return json(202, { runId: changes.send(recap, reviewed, mode, prompt) });
    }
    if (rest === "/changes/permissions") {
      if (method !== "GET") throw new Refused(405, "Use GET");
      return json(200, COLLECT_SETTINGS);
    }
    if (rest === "/changes/recap") {
      if (method !== "POST") throw new Refused(405, "Use POST");
      throw new Refused(409, NO_NEW_RECAP);
    }
    const one = CHANGE.exec(rest);
    if (!one) throw new Refused(404, "Not found");
    const id = one[1] ?? "";
    if (method === "PATCH") {
      const text = changeTextFrom(await readObject(request, MAX_BODY_BYTES));
      return json(200, changes.edit(id, text));
    }
    if (method === "DELETE") {
      changes.remove(id);
      return empty(204);
    }
    throw new Refused(405, "Use PATCH or DELETE");
  }
}
