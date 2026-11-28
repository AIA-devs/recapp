import type { IncomingMessage, ServerResponse } from "node:http";
import type { Access } from "../access.js";
import { adapterFor as defaultAdapterFor } from "../agents/index.js";
import type { AgentAdapter, SessionRef } from "../agents/types.js";
import { livePage } from "../ask/live.js";
import { notReady, parseQuestion, RequestError, type AskRoutes } from "../ask/routes.js";
import type { LivePageSource, RecapSource } from "../ask/service.js";
import type { Recap, RecapOptions, RecapScope } from "../recap.js";
import type { Reviewed } from "./review.js";
import { ChangeRefusal, ChangeService, MAX_SEND } from "./service.js";
import { changeProblem, cleanText } from "./text.js";

const MAX_BODY_BYTES = 64 * 1024;
const MAX_SEND_BYTES = 512 * 1024;
const CHANGES = /^\/api\/recaps\/([a-f0-9]{8})\/changes$/;
const CHANGE = /^\/api\/recaps\/([a-f0-9]{8})\/changes\/([a-f0-9]{12})$/;
const SEND = /^\/api\/recaps\/([a-f0-9]{8})\/changes\/send$/;
const NEW_RECAP = /^\/api\/recaps\/([a-f0-9]{8})\/changes\/recap$/;
const PERMISSIONS = /^\/api\/recaps\/([a-f0-9]{8})\/changes\/permissions$/;
const CHANGE_ID = /^[a-f0-9]{12}$/;
export const REMOTE_VARIABLE = "RECAPP_REMOTE_CHANGES";
export const CONFIRM_HERE = `Changes can be sent to the copy of the thread from the machine RECAPP runs on only. To let a viewer with the key send them from another machine, start RECAPP with ${REMOTE_VARIABLE}=1.`;

export interface ChangeRoutesOptions {
  store: RecapSource & { list(): Recap[] };
  ask: AskRoutes;
  access: Pick<Access, "local" | "localOnly">;
  baseUrl: string;
  port: number;
  startRecap(session: SessionRef, options: RecapOptions, scope: RecapScope): Promise<Recap>;
  preparing?(recapId: string): boolean;
  adapterFor?: (name: string) => AgentAdapter | null;
  livePage?: LivePageSource;
  timeoutMs?: number;
  remoteChanges?: () => boolean;
  collect?: () => boolean;
  home?: string;
}

export type ChangeRoutes = ((req: IncomingMessage, res: ServerResponse) => Promise<boolean>) & { service: ChangeService };

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage, limit = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  if (!(req.headers["content-type"] ?? "").startsWith("application/json")) throw new RequestError(415, "Send the request as application/json");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > limit) throw new RequestError(413, "The request is too large");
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

export function changeTextFrom(body: Record<string, unknown>): string {
  if (typeof body.text !== "string") throw new RequestError(400, 'The change request needs a "text"');
  const problem = changeProblem(body.text);
  if (problem) throw new RequestError(400, problem);
  return cleanText(body.text);
}

export function reviewedFrom(body: Record<string, unknown>): { reviewed: Reviewed[]; mode: string; prompt: string } {
  const { ids, texts, mode, prompt } = body;
  if (!Array.isArray(ids) || ids.length === 0) throw new RequestError(400, 'Send "ids", the change requests to carry out');
  if (ids.length > MAX_SEND) throw new RequestError(400, `At most ${MAX_SEND} change requests can be sent at once`);
  if (!ids.every((id): id is string => typeof id === "string" && CHANGE_ID.test(id))) throw new RequestError(400, '"ids" must list change request ids');
  if (!Array.isArray(texts) || texts.length !== ids.length || !texts.every((text): text is string => typeof text === "string")) {
    throw new RequestError(400, 'Send "texts", the text of each listed request as it was reviewed');
  }
  if (typeof mode !== "string" || mode === "") throw new RequestError(400, 'Send "mode", the permission mode the review showed');
  if (typeof prompt !== "string" || prompt === "") throw new RequestError(400, 'Send "prompt", exactly what the review showed would go to the copy');
  return { reviewed: ids.map((id, index) => ({ id, text: texts[index] as string })), mode, prompt };
}

export function changeRoutes(options: ChangeRoutesOptions): ChangeRoutes {
  const service = new ChangeService({
    recaps: options.store,
    ask: options.ask.service,
    adapterFor: options.adapterFor ?? defaultAdapterFor,
    livePage: options.livePage ?? livePage,
    startRecap: options.startRecap,
    preparing: options.preparing,
    port: options.port,
    timeoutMs: options.timeoutMs,
    collect: options.collect,
    home: options.home,
  });
  options.ask.service.extend({
    ready: (recapId) => service.ready(recapId),
    initialEvents: (recapId) => service.initialEvents(recapId),
    recordChange: (recapId, question, live, args) => service.record(recapId, question, live, args),
  });
  process.once("exit", () => service.stopAll());
  void service.recover().catch((error: unknown) => console.error("Could not look for change requests left in progress:", error));
  const remote = options.remoteChanges ?? (() => process.env[REMOTE_VARIABLE] === "1");

  function recapFor(id: string): Recap {
    const recap = options.store.get(id);
    if (!recap) throw new RequestError(404, "No such recap");
    return recap;
  }

  function mayConfirm(req: IncomingMessage): void {
    if (remote()) return requireSameOrigin(req);
    const verdict = options.access.localOnly(req);
    if (!verdict.allowed) throw new RequestError(403, options.access.local(req) ? verdict.message : CONFIRM_HERE);
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const path = new URL(req.url ?? "/", "http://recapp.local").pathname;
    const method = req.method ?? "GET";

    const list = CHANGES.exec(path);
    if (list) {
      const recap = recapFor(list[1] ?? "");
      if (method === "GET") {
        sendJson(res, 200, await service.list(recap.id));
        return true;
      }
      if (method === "POST") {
        requireSameOrigin(req);
        const body = await readJson(req);
        if (notReady(recap)) throw new RequestError(409, "Change requests can be noted once the show of this recap is ready.");
        const text = changeTextFrom(body);
        const { at } = parseQuestion({ text, at: body.at }, recap);
        sendJson(res, 201, await service.add(recap.id, text, at, body.live === true));
        return true;
      }
      throw new RequestError(405, "Use GET or POST");
    }

    const send = SEND.exec(path);
    if (send) {
      if (method !== "POST") throw new RequestError(405, "Use POST");
      const recap = recapFor(send[1] ?? "");
      if (service.collects()) requireSameOrigin(req);
      else mayConfirm(req);
      const { reviewed, mode, prompt } = reviewedFrom(await readJson(req, MAX_SEND_BYTES));
      sendJson(res, 202, { runId: await service.send(recap.id, reviewed, mode, prompt) });
      return true;
    }

    const permissions = PERMISSIONS.exec(path);
    if (permissions) {
      if (method !== "GET") throw new RequestError(405, "Use GET");
      const recap = recapFor(permissions[1] ?? "");
      sendJson(res, 200, await service.settings(recap.id));
      return true;
    }

    const again = NEW_RECAP.exec(path);
    if (again) {
      if (method !== "POST") throw new RequestError(405, "Use POST");
      const recap = recapFor(again[1] ?? "");
      mayConfirm(req);
      const { recap: made, created } = await service.newRecap(recap.id);
      sendJson(res, created ? 201 : 200, { id: made.id, url: `${options.baseUrl}/r/${made.id}` });
      return true;
    }

    const one = CHANGE.exec(path);
    if (one) {
      const recap = recapFor(one[1] ?? "");
      const id = one[2] ?? "";
      if (method === "PATCH") {
        requireSameOrigin(req);
        const text = changeTextFrom(await readJson(req));
        sendJson(res, 200, await service.edit(recap.id, id, text));
        return true;
      }
      if (method === "DELETE") {
        requireSameOrigin(req);
        await service.remove(recap.id, id);
        res.writeHead(204, { "cache-control": "no-store" });
        res.end();
        return true;
      }
      throw new RequestError(405, "Use PATCH or DELETE");
    }

    return false;
  }

  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    try {
      return await route(req, res);
    } catch (error) {
      const status = error instanceof RequestError || error instanceof ChangeRefusal ? error.status : 500;
      if (status === 500) console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, status, { error: error instanceof Error ? error.message : String(error), ...(error instanceof ChangeRefusal ? error.details : {}) });
      return true;
    }
  };
  return Object.assign(handler, { service });
}
