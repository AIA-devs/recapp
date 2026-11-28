import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { forwarded, fromThisMachine } from "../access.js";
import { adapterFor as defaultAdapterFor } from "../agents/index.js";
import type { AgentAdapter } from "../agents/types.js";
import type { SelectedElement } from "../player/visual.js";
import type { Recap } from "../recap.js";
import { livePage } from "./live.js";
import { AskService, TooMany, type LivePageSource, type RecapSource } from "./service.js";
import type { Moment, PointingReport, PointingState } from "./types.js";
import type { VoiceProvider } from "../voice/types.js";

const MAX_BODY_BYTES = 64 * 1024;
const MAX_QUESTION_CHARS = 4000;
const MAX_DESCRIPTION_CHARS = 4000;
const QUESTIONS = /^\/api\/recaps\/([a-f0-9]{8})\/questions$/;
const EVENTS = /^\/api\/recaps\/([a-f0-9]{8})\/events$/;
const POINTED = /^\/api\/recaps\/([a-f0-9]{8})\/questions\/([a-f0-9]{12})\/pointed$/;
const POINTING_STATES: PointingState[] = ["pointed", "playing", "failed"];
const MAX_REPORTED = 32;
const TOOLS = /^\/internal\/recaps\/([a-f0-9]{8})\/questions\/([a-f0-9]{12})\/tools$/;
const PICTURE = /^\/api\/recaps\/([a-f0-9]{8})\/answers\/([a-f0-9]{12}-\d{2}\.png)$/;
const BEARER = /^Bearer ([a-f0-9]{64})$/;

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  if (!(req.headers["content-type"] ?? "").startsWith("application/json")) throw new RequestError(415, "Send the request as application/json");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new RequestError(413, "The request is too large");
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "The request is not valid JSON");
  }
}

function requireSameOrigin(req: IncomingMessage): void {
  const origin = req.headers.origin;
  if (origin === undefined) return;
  const sameHost = URL.canParse(origin) && new URL(origin).host === req.headers.host;
  if (!sameHost) throw new RequestError(403, "Cross-site requests are not accepted");
}

function isIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

type Entry = Record<string, unknown>;

function entries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter((item): item is Entry => typeof item === "object" && item !== null && !Array.isArray(item)) : [];
}

function levelsOf(level: Entry): Entry[] {
  const nested = entries(level.nodes).flatMap((node) => (typeof node.inside === "object" && node.inside !== null && !Array.isArray(node.inside) ? levelsOf(node.inside as Entry) : []));
  return [level, ...nested];
}

function words(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function sceneElement(data: Entry, id: string): { label: string; type: "node" | "edge" | "group" } | null {
  const levels = levelsOf(data);
  const labels = new Map<string, string>();
  for (const node of levels.flatMap((level) => entries(level.nodes))) {
    if (typeof node.id === "string" && !labels.has(node.id)) labels.set(node.id, words(node.label) ?? node.id);
  }
  const node = labels.get(id);
  if (node !== undefined) return { label: node, type: "node" };
  for (const edge of levels.flatMap((level) => entries(level.edges))) {
    if (typeof edge.from !== "string" || typeof edge.to !== "string") continue;
    const edgeId = typeof edge.id === "string" ? edge.id : `${edge.from}->${edge.to}`;
    if (edgeId !== id) continue;
    return { label: words(edge.label) ?? `${labels.get(edge.from) ?? edge.from} → ${labels.get(edge.to) ?? edge.to}`, type: "edge" };
  }
  for (const group of levels.flatMap((level) => entries(level.groups))) {
    if (group.id === id) return { label: words(group.label) ?? id, type: "group" };
  }
  return null;
}

function selectedOf(raw: unknown, data: Entry | null): SelectedElement {
  const value = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (typeof value.id !== "string" || value.id === "" || (value.text !== undefined && typeof value.text !== "string")) {
    throw new RequestError(400, '"at.selected" must be an element of the visual of that point, with its "id" and "text"');
  }
  if (!data) throw new RequestError(400, '"at.selected" was sent, but that point has no visual');
  const found = sceneElement(data, value.id);
  if (!found) throw new RequestError(400, '"at.selected" is not an element of the visual of that point');
  const text = typeof value.text === "string" ? value.text.slice(0, MAX_DESCRIPTION_CHARS) : "";
  return { id: value.id, label: found.label, type: found.type, text };
}

export function parseQuestion(body: unknown, recap: Recap): { text: string; at: Moment; spoken?: true } {
  const raw = (typeof body === "object" && body !== null ? body : {}) as { text?: unknown; at?: unknown; spoken?: unknown };
  if (raw.spoken !== undefined && typeof raw.spoken !== "boolean") throw new RequestError(400, '"spoken" must be true or false');
  if (typeof raw.text !== "string" || raw.text.trim() === "") throw new RequestError(400, 'The question needs a "text"');
  const text = raw.text.trim();
  if (text.length > MAX_QUESTION_CHARS) throw new RequestError(400, `The question is longer than ${MAX_QUESTION_CHARS} characters`);
  if (typeof raw.at !== "object" || raw.at === null) throw new RequestError(400, 'The question needs "at", the moment it was asked at');
  const at = raw.at as Record<string, unknown>;
  const duration = recap.timeline?.duration ?? 0;
  if (typeof at.time !== "number" || !Number.isFinite(at.time)) throw new RequestError(400, '"at.time" must be a moment of the show in milliseconds');
  const points = recap.presentation?.points ?? [];
  if (!isIndex(at.pointIndex) || at.pointIndex >= points.length) throw new RequestError(400, '"at.pointIndex" is not a point of the show');
  if (!isIndex(at.beatIndex) || at.beatIndex >= (points[at.pointIndex]?.beats.length ?? 0)) {
    throw new RequestError(400, '"at.beatIndex" is not a beat of that point');
  }
  if (at.snapshotId !== null && (!isIndex(at.snapshotId) || !recap.snapshots.some((snapshot) => snapshot.id === at.snapshotId))) {
    throw new RequestError(400, '"at.snapshotId" must be a snapshot of the recap or null');
  }
  const url = at.snapshotId === null ? null : (recap.snapshots.find((snapshot) => snapshot.id === at.snapshotId)?.url ?? null);
  const data = points[at.pointIndex]?.scene?.visual.data ?? null;
  const selected = at.selected === undefined || at.selected === null ? null : selectedOf(at.selected, data);
  return {
    text,
    at: { time: Math.min(duration, Math.max(0, Math.round(at.time))), pointIndex: at.pointIndex, beatIndex: at.beatIndex, snapshotId: at.snapshotId, url, ...(selected ? { selected } : {}) },
    ...(raw.spoken === true ? { spoken: true as const } : {}),
  };
}

export function parsePointed(body: unknown): PointingReport {
  const raw = (typeof body === "object" && body !== null ? body : {}) as { call?: unknown; state?: unknown; applied?: unknown; skipped?: unknown };
  if (!isIndex(raw.call)) throw new RequestError(400, '"call" must be the number of the pointing being reported');
  if (!POINTING_STATES.includes(raw.state as PointingState)) throw new RequestError(400, `"state" must be one of ${POINTING_STATES.join(", ")}`);
  const applied = Array.isArray(raw.applied) ? raw.applied.filter((id): id is string => typeof id === "string").slice(0, MAX_REPORTED) : [];
  const skipped = entries(raw.skipped)
    .filter((entry) => typeof entry.id === "string")
    .slice(0, MAX_REPORTED)
    .map((entry) => ({ id: entry.id as string, reason: typeof entry.reason === "string" ? entry.reason.slice(0, 40) : "" }));
  return { call: raw.call, state: raw.state as PointingState, applied, skipped };
}

export function loopbackHost(host: string): string {
  if (host === "0.0.0.0" || host === "") return "127.0.0.1";
  if (host === "::") return "[::1]";
  return host.includes(":") ? `[${host}]` : host;
}

export function notReady(recap: Recap): string | null {
  if (recap.copyId && recap.presentation && recap.timeline) return null;
  const failed = recap.stages.find((stage) => stage.status === "failed");
  if (failed) return `This recap stopped at the ${failed.name} step${failed.error ? ` (${failed.error})` : ""}, so there is no show to ask about.`;
  if (recap.stages.some((stage) => stage.status === "pending" || stage.status === "running")) return "The recap is still being prepared. Ask once the show is ready.";
  return "This recap has no recorded show to ask about.";
}

export interface AskRoutesOptions {
  store: RecapSource;
  host: string;
  port: number;
  livePage?: LivePageSource;
  adapterFor?: (name: string) => AgentAdapter | null;
  cli?: string;
  maxWaiting?: number;
  streamsPerRecap?: number;
  maxStreams?: number;
  voice?: () => Promise<VoiceProvider | null>;
  voiceHome?: string;
  pointedWaitMs?: number;
}

export type AskRoutes = ((req: IncomingMessage, res: ServerResponse) => Promise<boolean>) & { service: AskService };

export function askRoutes(options: AskRoutesOptions): AskRoutes {
  const base = `http://${loopbackHost(options.host)}:${options.port}`;
  const cli = options.cli ?? fileURLToPath(new URL("../cli.js", import.meta.url));
  const service = new AskService({
    recaps: options.store,
    adapterFor: options.adapterFor ?? defaultAdapterFor,
    livePage: options.livePage ?? livePage,
    maxWaiting: options.maxWaiting,
    streamsPerRecap: options.streamsPerRecap,
    maxStreams: options.maxStreams,
    voice: options.voice,
    voiceHome: options.voiceHome,
    pointedWaitMs: options.pointedWaitMs,
    toolServer: { command: process.execPath, args: [cli, "mcp"] },
    toolEndpoint: (recapId, questionId) => `${base}/internal/recaps/${recapId}/questions/${questionId}/tools`,
  });
  process.once("exit", () => service.stopAll());

  function recapFor(id: string): Recap {
    const recap = options.store.get(id);
    if (!recap) throw new RequestError(404, "No such recap");
    return recap;
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const path = new URL(req.url ?? "/", "http://recapp.local").pathname;
    const method = req.method ?? "GET";

    const questions = QUESTIONS.exec(path);
    if (questions) {
      const recap = recapFor(questions[1] ?? "");
      if (method === "GET") {
        sendJson(res, 200, await service.list(recap.id));
        return true;
      }
      if (method === "POST") {
        requireSameOrigin(req);
        const body = await readJson(req);
        const reason = notReady(recap);
        if (reason) throw new RequestError(409, reason);
        const { text, at, spoken } = parseQuestion(body, recap);
        const question = await service.ask(recap.id, text, at, { spoken }).catch((error: unknown) => {
          throw error instanceof TooMany ? new RequestError(429, error.message) : error;
        });
        sendJson(res, 201, { id: question.id });
        return true;
      }
      throw new RequestError(405, "Use GET or POST");
    }

    const pointed = POINTED.exec(path);
    if (pointed && method === "POST") {
      requireSameOrigin(req);
      const recap = recapFor(pointed[1] ?? "");
      const report = parsePointed(await readJson(req));
      if (!service.pointed(recap.id, pointed[2] ?? "", report)) throw new RequestError(409, "No pointing of that answer is waiting for a report");
      sendJson(res, 200, { ok: true });
      return true;
    }

    const events = EVENTS.exec(path);
    if (events && method === "GET") {
      const recap = recapFor(events[1] ?? "");
      if (!(await service.open(recap.id, res))) throw new RequestError(429, "Too many event streams are open. Close another tab of RECAPP and try again.");
      return true;
    }

    const picture = PICTURE.exec(path);
    if (picture && method === "GET") {
      const recap = recapFor(picture[1] ?? "");
      const image = await service.picture(recap.id, picture[2] ?? "");
      if (!image) throw new RequestError(404, "No such picture");
      res.writeHead(200, { "content-type": "image/png", "cache-control": "private, max-age=31536000, immutable" });
      res.end(image);
      return true;
    }

    const tools = TOOLS.exec(path);
    if (tools && method === "POST") {
      if (!fromThisMachine(req.socket) || forwarded(req)) throw new RequestError(403, "This is only for the answer in progress");
      const token = BEARER.exec(req.headers.authorization ?? "")?.[1];
      if (!token) throw new RequestError(401, "This is only for the answer in progress");
      const body = (await readJson(req)) as { name?: unknown; arguments?: unknown } | null;
      const name = typeof body?.name === "string" ? body.name : "";
      const args = typeof body?.arguments === "object" && body.arguments !== null ? (body.arguments as Record<string, unknown>) : {};
      const result = await service.callTool(tools[1] ?? "", tools[2] ?? "", token, name, args);
      if (!result) throw new RequestError(401, "This is only for the answer in progress");
      sendJson(res, 200, result);
      return true;
    }

    return false;
  }

  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    try {
      return await route(req, res);
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500;
      if (status === 500) console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, status, { error: error instanceof Error ? error.message : String(error) });
      return true;
    }
  };
  return Object.assign(handler, { service });
}
