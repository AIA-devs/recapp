import { readFile, stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { isAbsolute, join } from "node:path";
import { Access } from "./access.js";
import { embedProxies } from "./embed/index.js";
import { adapterFor, agentNames } from "./agents/index.js";
import { keepProductRegistry, killAllAppsNow, stopAllApps, stopLeftProducts } from "./app.js";
import { askRoutes } from "./ask/index.js";
import { cachedSpeech } from "./voice/cache.js";
import { CONTENT_TYPES, RECORDING_PATH, refersTo } from "./voice/route.js";
import { choiceRoutes } from "./voice/choice-route.js";
import { voiceRoutes } from "./voice/routes.js";
import { changeRoutes, REMOTE_VARIABLE } from "./changes/index.js";
import type { SessionRef } from "./agents/types.js";
import { appendLog, LOG_FILE, logLines } from "./debug/narration-log.js";
import { daemonHost, daemonPort, embedOrigins, pageFramers, publicBaseUrl, recappHome, resolvePublicUrl, VERSION } from "./config.js";
import { closeAllLive, findLivePage, registerLiveRoutes, sleepLive } from "./live/index.js";
import { ChoiceRefused, choose, earlierRecap, viewed } from "./pipeline/choice.js";
import { RECORDING_STAGES, runPipeline, stages, startOver } from "./pipeline/index.js";
import { LINKS_STAGE } from "./pipeline/links.js";
import { CACHE_DAYS, PR_CACHE_DIR, pruneCache } from "./forge/tools.js";
import { narrationRoutes } from "./pipeline/narration-route.js";
import { DiveStarter, type Inherited } from "./dive/start.js";
import { diveRoutes } from "./dive/routes.js";
import { diveAsked, diveOf, RECAP_LENGTHS, recapLength, scopeLinks, type Recap, type RecapLength, type RecapOptions, type RecapScope, type RecapStatus, type RecapSummary, type RecapView } from "./recap.js";
import { focusScopeFrom, scopeLabel } from "./pr.js";
import { closeAllRecorders } from "./recorder.js";
import { RecapStore } from "./store.js";
import { LIBRARY_URL } from "./player/visual.js";
import { PICTURE_PATH, pictureType } from "./pictures.js";
import { PICTURES_FOLDER } from "./landing/static/paths.js";
import { NARRATION_LOG_ROUTE } from "./player/narrationLog.js";
import { bundlePath } from "./visuals/library.js";
import { libraryFile, WEB_ROOT, WebAppMissing, webFile } from "./webapp.js";
import { buildId, ROOT_DIR } from "./update.js";

const MAX_BODY_BYTES = 64 * 1024;
export const MAX_START_BODY_BYTES = 1024 * 1024;
const SHUTDOWN_LIMIT_MS = 15_000;
const SESSION_ID = /^[A-Za-z0-9_-]{8,80}$/;

class HttpError extends Error {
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

function requireLocal(req: IncomingMessage, access: Access): void {
  const verdict = access.localOnly(req);
  if (!verdict.allowed) throw new HttpError(verdict.status, verdict.message);
}

async function readJson(req: IncomingMessage, limit = MAX_BODY_BYTES): Promise<unknown> {
  if (!(req.headers["content-type"] ?? "").startsWith("application/json")) {
    throw new HttpError(415, "Send the request as application/json");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > limit) throw new HttpError(413, "The request is too large");
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "The request is not valid JSON");
  }
}

function optionalString(value: unknown, name: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 200) throw new HttpError(400, `"${name}" must be a short string`);
  return value;
}

export function optionsFrom(body: unknown): RecapOptions {
  const asked = (body ?? {}) as { model?: unknown; language?: unknown; reset?: unknown; length?: unknown };
  const length = optionalLength(asked.length);
  return {
    model: optionalString(asked.model, "model"),
    language: optionalString(asked.language, "language"),
    reset: optionalFlag(asked.reset, "reset"),
    ...(length ? { length } : {}),
  };
}

export function optionalLength(value: unknown): RecapLength | null {
  if (value === undefined || value === null || value === "") return null;
  const length = recapLength(value);
  if (!length) throw new HttpError(400, `"length" must be ${RECAP_LENGTHS.join(" or ")}`);
  return length;
}

export function optionalFlag(value: unknown, name: string): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value !== "boolean") throw new HttpError(400, `"${name}" must be true or false`);
  return value;
}

export function scopeFrom(body: unknown): RecapScope | null {
  try {
    return focusScopeFrom((body as { scope?: unknown } | null)?.scope);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : String(error));
  }
}

export async function sessionFrom(body: unknown): Promise<SessionRef> {
  const raw = (body as { session?: Record<string, unknown> } | null)?.session;
  if (typeof raw !== "object" || raw === null) throw new HttpError(400, 'The request needs a "session"');
  const { agent, sessionId, cwd, agentBin, agentPid, configDir } = raw;
  if (typeof agent !== "string" || !adapterFor(agent)) {
    throw new HttpError(400, `Unknown agent. Supported: ${agentNames().join(", ")}`);
  }
  if (typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) throw new HttpError(400, "The session id is not valid");
  if (typeof cwd !== "string" || !isAbsolute(cwd)) throw new HttpError(400, "The project directory must be an absolute path");
  const isDirectory = await stat(cwd).then(
    (info) => info.isDirectory(),
    () => false,
  );
  if (!isDirectory) throw new HttpError(400, `The project directory does not exist: ${cwd}`);
  if (agentBin !== undefined && (typeof agentBin !== "string" || !isAbsolute(agentBin))) {
    throw new HttpError(400, "The agent binary must be an absolute path");
  }
  if (agentPid !== undefined && (typeof agentPid !== "number" || !Number.isInteger(agentPid) || agentPid <= 0)) {
    throw new HttpError(400, "The agent process id is not valid");
  }
  if (configDir !== undefined) {
    if (typeof configDir !== "string" || !isAbsolute(configDir)) throw new HttpError(400, "The agent's config directory must be an absolute path");
    const isConfig = await stat(configDir).then(
      (info) => info.isDirectory(),
      () => false,
    );
    if (!isConfig) throw new HttpError(400, `The agent's config directory does not exist: ${configDir}`);
  }
  return { agent, sessionId, cwd, agentBin, agentPid, configDir };
}

export function overallStatus(recap: Recap, running: boolean): RecapStatus {
  if (running) return "preparing";
  if (recap.stages.some((stage) => stage.status === "failed")) return "failed";
  if (recap.stages.every((stage) => stage.status === "done")) return "ready";
  return "preparing";
}

function summary(recap: Recap, running: boolean): RecapSummary {
  const index = recap.stages.findIndex((stage) => stage.status === "running");
  const stage = recap.stages[index];
  const dive = diveOf(recap.scope);
  return {
    id: recap.id,
    createdAt: recap.createdAt,
    agent: recap.session.agent,
    cwd: recap.session.cwd,
    title: recap.brief?.title ?? null,
    focus: scopeLabel(recap.scope),
    status: overallStatus(recap, running),
    durationMs: recap.timeline?.duration ?? null,
    stage: stage ? { name: stage.name, index: index + 1, total: recap.stages.length } : null,
    parent: dive?.parent ?? null,
    anchor: dive?.anchor ?? null,
    asked: dive ? diveAsked(dive) : null,
  };
}

let shuttingDown = false;
const pipelines = new Set<AbortController>();

async function shutdown(reason: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${new Date().toISOString()} RECAPP is stopping: ${reason}`);
  for (const controller of pipelines) controller.abort();
  setTimeout(() => {
    killAllAppsNow();
    process.exit(1);
  }, SHUTDOWN_LIMIT_MS);
  await Promise.allSettled([stopAllApps(), closeAllRecorders(), closeAllLive()]);
  process.exit(0);
}

export async function serve(): Promise<void> {
  const host = daemonHost();
  const port = daemonPort();
  const publicUrl = await resolvePublicUrl(recappHome());
  const baseUrl = publicBaseUrl(host, port, publicUrl);
  const store = new RecapStore(join(recappHome(), "recaps"));
  const preparing = new Set<string>();
  const build = buildId();
  await store.load();
  const access = await Access.open(recappHome(), host, port, publicUrl);
  const ask = askRoutes({ store, host, port, local: (req) => access.local(req) });
  const voice = voiceRoutes({ store });

  async function begin(session: SessionRef, options: RecapOptions, scope: RecapScope | null = null, inherited: Inherited | null = null): Promise<Recap> {
    const adapter = adapterFor(session.agent);
    if (!adapter) throw new HttpError(400, "Unknown agent");
    const recap = store.create(
      session,
      options,
      stages.map((stage) => stage.name).filter((name) => name !== LINKS_STAGE || scopeLinks(scope).length > 0),
    );
    if (scope) recap.scope = scope;
    else recap.earlier = earlierRecap(store.list(), recap);
    if (inherited?.workdir) recap.workdir = inherited.workdir;
    if (inherited?.merge) recap.merge = inherited.merge;
    preparing.add(recap.id);
    try {
      await store.save(recap);
    } catch (error) {
      preparing.delete(recap.id);
      store.forget(recap.id);
      throw error;
    }
    const controller = new AbortController();
    pipelines.add(controller);
    void runPipeline(recap, adapter, store.dirFor(recap.id), (updated) => store.save(updated), controller.signal, null, stages, ask.service.readCopy.bind(ask.service))
      .catch((error: unknown) => console.error(`Could not prepare recap ${recap.id}:`, error))
      .finally(() => {
        pipelines.delete(controller);
        preparing.delete(recap.id);
      });
    return recap;
  }

  const starter = new DiveStarter({
    recaps: store,
    startRecap: begin,
    preparing: (id) => preparing.has(id),
    async liveUrl(id) {
      const page = findLivePage(id);
      if (page?.status().state !== "ready") return null;
      return page.look().then(({ url }) => url, () => null);
    },
    publish: (id, event) => ask.service.hub.publish(id, event),
    remote: () => process.env[REMOTE_VARIABLE] === "1",
  });
  const dives = diveRoutes({ store, starter, link: (id) => access.link(`${baseUrl}/r/${id}`), local: (req) => access.local(req) });
  ask.service.dives(starter);
  const changes = changeRoutes({ store, ask, access, baseUrl, port, startRecap: begin, preparing: (id: string) => preparing.has(id) });
  const narrations = narrationRoutes({ store, preparing: (id: string) => preparing.has(id) });
  const voiceChoice = choiceRoutes();

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://recapp.local");
    const path = url.pathname;
    const method = req.method ?? "GET";
    const verdict = access.check(req, path.startsWith("/api/"));
    if (!verdict.allowed) throw new HttpError(verdict.status, verdict.message);
    if (access.admit(req, res)) return;

    if (method === "GET" && path === "/api/health") {
      const base = { name: "recapp", version: VERSION, pid: process.pid };
      if (!access.local(req)) return sendJson(res, 200, base);
      return sendJson(res, 200, { ...base, root: ROOT_DIR, build, busy: preparing.size > 0 || changes.service.busy() });
    }
    if (method === "GET" && path === "/api/embed") return sendJson(res, 200, { origins: embedOrigins() });
    if (method === "GET" && path === "/api/recaps") return sendJson(res, 200, store.list().map((recap) => summary(recap, preparing.has(recap.id))));

    if (method === "POST" && path === "/api/recaps") {
      requireLocal(req, access);
      const body = await readJson(req, MAX_START_BODY_BYTES);
      const session = await sessionFrom(body);
      const options = optionsFrom(body);
      const recap = await begin(session, options, scopeFrom(body));
      return sendJson(res, 201, { id: recap.id, url: access.link(`${baseUrl}/r/${recap.id}`) });
    }

    if (method === "POST" && path === "/api/shutdown") {
      requireLocal(req, access);
      const asked = await readJson(req).catch(() => null);
      const onlyIdle = typeof asked === "object" && asked !== null && (asked as { ifIdle?: unknown }).ifIdle === true;
      if (onlyIdle && (preparing.size > 0 || changes.service.busy())) return sendJson(res, 409, { error: "RECAPP is busy preparing a recap or applying changes" });
      sendJson(res, 200, { ok: true });
      const agent = String(req.headers["user-agent"] ?? "").slice(0, 80);
      setImmediate(() => void shutdown(`asked by a request from ${req.socket.remoteAddress ?? "an unknown address"}${agent ? ` (${agent})` : ""}`));
      return;
    }

    const imageMatch = /^\/api\/recaps\/([a-f0-9]{8})\/snapshots\/(\d{4}(?:-before|-side[1-9])?(?:-page)?\.png)$/.exec(path);
    if (method === "GET" && imageMatch) {
      const image = await readFile(join(store.dirFor(imageMatch[1] ?? ""), "snapshots", imageMatch[2] ?? "")).catch(() => null);
      if (!image) throw new HttpError(404, "No such snapshot");
      res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" });
      res.end(image);
      return;
    }

    const pictureMatch = PICTURE_PATH.exec(path);
    if (method === "GET" && pictureMatch) {
      const file = pictureMatch[2] ?? "";
      const image = await readFile(join(store.dirFor(pictureMatch[1] ?? ""), PICTURES_FOLDER, file)).catch(() => null);
      if (!image) throw new HttpError(404, "No such picture");
      res.writeHead(200, { "content-type": pictureType(file) ?? "application/octet-stream", "cache-control": "private, max-age=31536000, immutable" });
      res.end(image);
      return;
    }

    const recording = RECORDING_PATH.exec(path);
    if (method === "GET" && recording) {
      const recap = store.get(recording[1] ?? "");
      const file = recording[2] ?? "";
      const kept = recap && refersTo(recap, await ask.service.list(recap.id), file) ? await cachedSpeech(file) : null;
      const audio = kept ? await readFile(kept.path).catch(() => null) : null;
      if (!kept || !audio) throw new HttpError(404, "No such recording");
      res.writeHead(200, { "content-type": CONTENT_TYPES[kept.format], "content-length": audio.length, "cache-control": "private, max-age=31536000, immutable" });
      res.end(audio);
      return;
    }

    if (method === "POST" && path === NARRATION_LOG_ROUTE) {
      const lines = logLines(await readJson(req), new Date().toISOString());
      if (!lines) throw new HttpError(400, "Send { page, entries } with at most 500 entries");
      return sendJson(res, 200, await appendLog(join(recappHome(), LOG_FILE), lines));
    }

    const choiceMatch = /^\/api\/recaps\/([a-f0-9]{8})\/choice$/.exec(path);
    if (method === "POST" && choiceMatch) {
      const recap = store.get(choiceMatch[1] ?? "");
      if (!recap) throw new HttpError(404, "No such recap");
      const body = await readJson(req);
      if (!preparing.has(recap.id)) throw new HttpError(409, "The recap is not waiting for a choice now");
      try {
        const choice = choose(recap, body);
        await store.save(recap);
        return sendJson(res, 200, choice);
      } catch (error) {
        if (error instanceof ChoiceRefused) throw new HttpError(error.status, error.message);
        throw error;
      }
    }

    const recapMatch = /^\/api\/recaps\/([a-f0-9]{8})$/.exec(path);
    if (method === "GET" && recapMatch) {
      const recap = store.get(recapMatch[1] ?? "");
      if (!recap) throw new HttpError(404, "No such recap");
      if (url.searchParams.has("watching")) viewed(recap.id);
      const view: RecapView = { ...recap, status: overallStatus(recap, preparing.has(recap.id)) };
      return sendJson(res, 200, view);
    }

    const recordMatch = /^\/api\/recaps\/([a-f0-9]{8})\/record$/.exec(path);
    if (method === "POST" && recordMatch) {
      await readJson(req);
      const recap = store.get(recordMatch[1] ?? "");
      if (!recap) throw new HttpError(404, "No such recap");
      const adapter = adapterFor(recap.session.agent);
      if (!adapter) throw new HttpError(400, "Unknown agent");
      if (preparing.has(recap.id)) throw new HttpError(409, "The recap is still being prepared");
      if (!recap.presentation) throw new HttpError(409, "The recap has no show to record");
      preparing.add(recap.id);
      const controller = new AbortController();
      pipelines.add(controller);
      startOver(recap, RECORDING_STAGES);
      await store.save(recap);
      void sleepLive(recap.id)
        .then(() => runPipeline(recap, adapter, store.dirFor(recap.id), (updated) => store.save(updated), controller.signal, RECORDING_STAGES))
        .finally(() => {
          pipelines.delete(controller);
          preparing.delete(recap.id);
        });
      return sendJson(res, 202, { id: recap.id });
    }

    if (await voice(req, res)) return;
    if (await ask(req, res)) return;
    if (await dives(req, res)) return;
    if (await changes(req, res)) return;
    if (await narrations(req, res)) return;
    if (await voiceChoice(req, res)) return;

    if (method === "GET" && path === LIBRARY_URL) {
      const file = await libraryFile(bundlePath());
      if (!file) throw new HttpError(404, "The visuals library is not installed");
      res.writeHead(200, { "content-type": file.type, "cache-control": file.cache, "x-content-type-options": "nosniff" });
      res.end(file.body);
      return;
    }

    if (method === "GET" && !path.startsWith("/api/")) {
      const file = await webFile(WEB_ROOT, path).catch((error: unknown) => {
        throw error instanceof WebAppMissing ? new HttpError(503, error.message) : error;
      });
      if (file) {
        const framers = file.type.startsWith("text/html") ? pageFramers(embedOrigins()) : null;
        res.writeHead(200, { "content-type": file.type, "cache-control": file.cache, "x-content-type-options": "nosniff", ...(framers ? { "content-security-policy": framers } : {}) });
        res.end(file.body);
        return;
      }
    }

    throw new HttpError(404, "Not found");
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      const status = error instanceof HttpError ? error.status : 500;
      const message = error instanceof Error ? error.message : String(error);
      if (status === 500) console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, status, { error: message });
    });
  });

  registerLiveRoutes(server, store, access, embedProxies({ gate: access, host, port }));
  keepProductRegistry(join(recappHome(), "running"));
  const pruned = await pruneCache(join(recappHome(), PR_CACHE_DIR)).catch(() => 0);
  if (pruned > 0) console.log(`${new Date().toISOString()} Removed ${pruned} kept pull request file lists not read for ${CACHE_DAYS} days`);
  const left = await stopLeftProducts();
  for (const product of left.stopped) {
    console.log(`${new Date().toISOString()} Stopped a product an earlier RECAPP process left running: ${product.pid} ${product.command}`);
  }
  if (left.skipped) console.log(`${new Date().toISOString()} ${left.skipped}`);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      if (shuttingDown) {
        killAllAppsNow();
        process.exit(1);
      }
      void shutdown(`received ${signal}`);
    });
  }
  console.log(`${new Date().toISOString()} RECAPP ${VERSION} listening on ${baseUrl}`);
}
