import type { IncomingMessage, ServerResponse } from "node:http";
import { parseQuestion, RequestError } from "../ask/question.js";
import type { Recap } from "../recap.js";
import { MAX_DIVE_TEXT } from "./scope.js";
import { DiveRefusal, NO_SHOW, START_HERE, type DiveStarter } from "./start.js";

const MAX_BODY_BYTES = 64 * 1024;
const DIVES = /^\/api\/recaps\/([a-f0-9]{8})\/recaps$/;

export interface DiveRoutesOptions {
  store: { get(id: string): Recap | null };
  starter: DiveStarter;
  link(id: string): string;
  local(req: IncomingMessage): boolean;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!(req.headers["content-type"] ?? "").startsWith("application/json")) throw new RequestError(415, "Send the request as application/json");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new RequestError(413, "The request is too large");
    chunks.push(buffer);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "The request is not valid JSON");
  }
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
}

function requireSameOrigin(req: IncomingMessage): void {
  const origin = req.headers.origin;
  if (origin === undefined) return;
  if (!(URL.canParse(origin) && new URL(origin).host === req.headers.host)) throw new RequestError(403, "Cross-site requests are not accepted");
}

/** What to explain, which may be empty when they only picked the part, and the moment of the show they picked it at. */
export function parseDive(body: Record<string, unknown>, recap: Recap): { text: string; at: ReturnType<typeof parseQuestion>["at"] } {
  if (body.text !== undefined && typeof body.text !== "string") throw new RequestError(400, '"text" must be a string');
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length > MAX_DIVE_TEXT) throw new RequestError(400, `Say what to explain in at most ${MAX_DIVE_TEXT} characters`);
  const { at } = parseQuestion({ text: "-", at: body.at }, recap);
  return { text, at };
}

export function diveRoutes(options: DiveRoutesOptions) {
  async function route(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const path = new URL(req.url ?? "/", "http://recapp.local").pathname;
    const match = DIVES.exec(path);
    if (!match) return false;
    if (req.method !== "POST") throw new RequestError(405, "Use POST");
    requireSameOrigin(req);
    const fromHere = options.local(req);
    if (!options.starter.canStart(fromHere)) throw new RequestError(403, START_HERE);
    const recap = options.store.get(match[1] ?? "");
    if (!recap) throw new RequestError(404, "No such recap");
    if (!recap.presentation || !recap.timeline) throw new RequestError(409, NO_SHOW);
    const { text, at } = parseDive(await readJson(req), recap);
    const started = await options.starter.start(recap.id, text, at, null, fromHere);
    const { id, scope } = started.recap;
    sendJson(res, started.created ? 201 : 200, { id, url: options.link(id), created: started.created, asked: started.asked, anchor: scope?.kind === "dive" ? scope.anchor : null });
    return true;
  }

  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    try {
      return await route(req, res);
    } catch (error) {
      const given = (error as { status?: unknown } | null)?.status;
      const status = error instanceof RequestError || error instanceof DiveRefusal ? error.status : typeof given === "number" && given >= 400 && given < 500 ? given : 500;
      if (status === 500) console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, status, { error: error instanceof Error ? error.message : String(error) });
      return true;
    }
  };
}
