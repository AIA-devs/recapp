import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { forwarded, fromThisMachine } from "../access.js";
import { adapterFor as defaultAdapterFor } from "../agents/index.js";
import type { AgentAdapter } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { livePage } from "./live.js";
import { isIndex, notReady, parseQuestion, RequestError } from "./question.js";
import { entries } from "./scene.js";
import { AskService, TooMany, type LivePageSource, type RecapSource } from "./service.js";
import type { PointingReport, PointingState } from "./types.js";
import type { VoiceProvider } from "../voice/types.js";

export { notReady, parseQuestion, RequestError };

const MAX_BODY_BYTES = 64 * 1024;
const QUESTIONS = /^\/api\/recaps\/([a-f0-9]{8})\/questions$/;
const EVENTS = /^\/api\/recaps\/([a-f0-9]{8})\/events$/;
const POINTED = /^\/api\/recaps\/([a-f0-9]{8})\/questions\/([a-f0-9]{12})\/pointed$/;
const SILENCE = /^\/api\/recaps\/([a-f0-9]{8})\/questions\/([a-f0-9]{12})\/silence$/;
const POINTING_STATES: PointingState[] = ["pointed", "playing", "failed"];
const MAX_REPORTED = 32;
const TOOLS = /^\/internal\/recaps\/([a-f0-9]{8})\/questions\/([a-f0-9]{12})\/tools$/;
const PICTURE = /^\/api\/recaps\/([a-f0-9]{8})\/answers\/([a-f0-9]{12}-\d{2}\.png)$/;
const BEARER = /^Bearer ([a-f0-9]{64})$/;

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

export function parsePointed(body: unknown): PointingReport {
  const raw = (typeof body === "object" && body !== null ? body : {}) as { call?: unknown; state?: unknown; applied?: unknown; skipped?: unknown; opened?: unknown };
  if (!isIndex(raw.call)) throw new RequestError(400, '"call" must be the number of the pointing being reported');
  if (!POINTING_STATES.includes(raw.state as PointingState)) throw new RequestError(400, `"state" must be one of ${POINTING_STATES.join(", ")}`);
  const applied = Array.isArray(raw.applied) ? raw.applied.filter((id): id is string => typeof id === "string").slice(0, MAX_REPORTED) : [];
  const skipped = entries(raw.skipped)
    .filter((entry) => typeof entry.id === "string")
    .slice(0, MAX_REPORTED)
    .map((entry) => ({ id: entry.id as string, reason: typeof entry.reason === "string" ? entry.reason.slice(0, 40) : "" }));
  const opened = typeof raw.opened === "string" && raw.opened !== "" ? raw.opened.slice(0, 200) : null;
  return { call: raw.call, state: raw.state as PointingState, applied, skipped, ...(opened ? { opened } : {}) };
}

export function loopbackHost(host: string): string {
  if (host === "0.0.0.0" || host === "") return "127.0.0.1";
  if (host === "::") return "[::1]";
  return host.includes(":") ? `[${host}]` : host;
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
  /** Whether a request comes from the machine RECAPP runs on. */
  local?(req: IncomingMessage): boolean;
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
        const question = await service.ask(recap.id, text, at, { spoken, fromHere: options.local?.(req) ?? false }).catch((error: unknown) => {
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

    const silence = SILENCE.exec(path);
    if (silence && method === "POST") {
      requireSameOrigin(req);
      const recap = recapFor(silence[1] ?? "");
      req.resume();
      sendJson(res, 200, { stopped: await service.silence(recap.id, silence[2] ?? "") });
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
