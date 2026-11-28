import { readFile, stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const PREVIEW_PORT = 4880;
export const PREVIEW_HOST = "0.0.0.0";
export const MAX_FUNCTION_BODY_BYTES = Math.floor(4.5 * 1024 * 1024);
const FUNCTION_NAME = /^[A-Za-z0-9_-]+$/;
const FUNCTION_FILES = [".mjs", ".js"];
const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as const;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".yml": "text/yaml; charset=utf-8",
};

export interface Rewrite {
  source: string;
  destination: string;
}

type Handler = (request: Request) => Response | Promise<Response>;

interface FunctionModule {
  default?: unknown;
  [name: string]: unknown;
}

function send(res: ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8"): void {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(body);
}

function trimmed(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

export function rewriteOf(rewrites: readonly Rewrite[], path: string): string | null {
  const got = trimmed(path).split("/");
  for (const rewrite of rewrites) {
    const want = trimmed(rewrite.source).split("/");
    if (want.length !== got.length) continue;
    const params = new Map<string, string>();
    const matched = want.every((part, index) => {
      const value = got[index] ?? "";
      if (!part.startsWith(":")) return part === value;
      if (value === "") return false;
      params.set(part.slice(1), value);
      return true;
    });
    if (matched) return rewrite.destination.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (whole, name: string) => params.get(name) ?? whole);
  }
  return null;
}

async function readRewrites(root: string): Promise<Rewrite[]> {
  const raw = await readFile(join(root, "vercel.json"), "utf8").catch(() => null);
  if (raw === null) return [];
  const parsed = JSON.parse(raw) as { rewrites?: unknown };
  if (!Array.isArray(parsed.rewrites)) return [];
  return parsed.rewrites.filter((rewrite): rewrite is Rewrite => typeof rewrite?.source === "string" && typeof rewrite?.destination === "string");
}

async function fileAt(root: string, path: string): Promise<string | null> {
  const file = normalize(join(root, path));
  if (file !== root && !file.startsWith(`${root}${sep}`)) return null;
  const info = await stat(file).catch(() => null);
  if (info?.isFile()) return file;
  if (!info?.isDirectory()) return null;
  const index = join(file, "index.html");
  return (await stat(index).catch(() => null))?.isFile() ? index : null;
}

async function handlerOf(root: string, name: string, method: string): Promise<Handler | null | "missing"> {
  if (!FUNCTION_NAME.test(name)) return "missing";
  for (const extension of FUNCTION_FILES) {
    const file = join(root, "api", `${name}${extension}`);
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) continue;
    const module = (await import(`${pathToFileURL(file).href}?v=${info.mtimeMs}`)) as FunctionModule;
    const named = module[method];
    if (typeof named === "function") return named as Handler;
    const fallback = module.default;
    if (typeof fallback === "object" && fallback !== null && typeof (fallback as { fetch?: unknown }).fetch === "function") {
      const target = fallback as { fetch: Handler };
      return (request) => target.fetch(request);
    }
    if (typeof fallback === "function") return fallback as Handler;
    return null;
  }
  return "missing";
}

async function bodyOf(req: IncomingMessage): Promise<Buffer | "too large"> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_FUNCTION_BODY_BYTES) return "too large";
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function requestOf(req: IncomingMessage, body: Buffer | null, signal: AbortSignal): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    for (const one of Array.isArray(value) ? value : [value]) headers.append(name, one);
  }
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  return new Request(url, { method: req.method, headers, body: body && body.length > 0 ? new Uint8Array(body) : null, signal });
}

async function respond(res: ServerResponse, response: Response, head: boolean, signal: AbortSignal): Promise<void> {
  const headers: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") headers[name] = value;
  });
  res.writeHead(response.status, { ...headers, ...(response.headers.has("set-cookie") ? { "set-cookie": response.headers.getSetCookie() } : {}) });
  if (!response.body || head) {
    res.end();
    return;
  }
  const reader = response.body.getReader();
  signal.addEventListener("abort", () => void reader.cancel().catch(() => {}), { once: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
  } finally {
    res.end();
  }
}

async function runFunction(root: string, name: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method ?? "GET").toUpperCase();
  const handler = (METHODS as readonly string[]).includes(method) ? await handlerOf(root, name, method) : null;
  if (handler === "missing") return send(res, 404, "The page could not be found.\n\nNOT_FOUND\n");
  if (handler === null) return send(res, 405, JSON.stringify({ error: `The function ${name} does not answer ${method}` }), "application/json; charset=utf-8");
  const body = method === "GET" || method === "HEAD" ? null : await bodyOf(req);
  if (body === "too large") return send(res, 413, "Request Entity Too Large\n\nFUNCTION_PAYLOAD_TOO_LARGE\n");
  const abort = new AbortController();
  res.once("close", () => {
    if (!res.writableFinished) abort.abort();
  });
  let response: Response;
  try {
    response = await handler(requestOf(req, body, abort.signal));
  } catch (error) {
    console.error(`The function ${name} failed:`, error);
    return send(res, 500, "A server error has occurred\n\nFUNCTION_INVOCATION_FAILED\n");
  }
  await respond(res, response, method === "HEAD", abort.signal);
}

async function serveFile(res: ServerResponse, file: string, head: boolean, status = 200): Promise<void> {
  const body = await readFile(file);
  res.writeHead(status, { "content-type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream", "content-length": body.length, "cache-control": "no-store" });
  res.end(head ? undefined : body);
}

export async function previewServer(root: string): Promise<Server> {
  const rewrites = await readRewrites(root);
  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    let path: string;
    try {
      path = decodeURIComponent(new URL(req.url ?? "/", "http://preview.local").pathname);
    } catch {
      return send(res, 400, "Bad address");
    }
    if (path.split("/").includes("..")) return send(res, 400, "Bad address");
    if (path.startsWith("/api/")) return runFunction(root, path.slice("/api/".length), req, res);
    const method = (req.method ?? "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") return send(res, 405, "Method Not Allowed");
    const head = method === "HEAD";
    const direct = path === "/api" ? null : await fileAt(root, path);
    if (direct) return serveFile(res, direct, head);
    const rewritten = rewriteOf(rewrites, path);
    const target = rewritten === null ? null : await fileAt(root, rewritten);
    if (target) return serveFile(res, target, head);
    const missing = await fileAt(root, "/404.html");
    if (missing) return serveFile(res, missing, head, 404);
    send(res, 404, "The page could not be found.\n\nNOT_FOUND\n");
  };
  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error(error);
      if (res.headersSent) res.end();
      else send(res, 500, "A server error has occurred");
    });
  });
}
