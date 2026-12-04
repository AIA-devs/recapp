import { createServer, request, type IncomingHttpHeaders, type IncomingMessage, type OutgoingHttpHeaders, type Server, type ServerResponse } from "node:http";
import { connect, type AddressInfo, type Socket } from "node:net";
import type { Duplex } from "node:stream";
import { MAX_SESSION_BYTES, postedSession, SESSION_PATH, type PostedSession } from "../signin.js";
import { ALIVE_PATH, AWAY_COOKIE, DRIVER_PATH, OUTSIDE_MARK, STALLED_MARK } from "./protocol.js";

const HOP_HEADERS = new Set(["connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade", "te", "trailer", "proxy-authorization", "proxy-authenticate"]);
const FORWARDED_ADDRESS = ["forwarded", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-port", "x-forwarded-server", "x-forwarded-ssl", "x-forwarded-scheme", "x-original-host"];
const RECAPP_COOKIE = /^recapp_(key_|away$)/;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);
const MAX_PAGE_BYTES = 16 * 1024 * 1024;
const MAX_REPLAYED_BYTES = 4 * 1024 * 1024;
const MAX_WRAPPED_BYTES = 512 * 1024;
const HOLD_MS = 8000;
const SLOW_PAGE_MS = 25_000;
const RETRY_GAP_MS = 150;
const ALIVE_LIMIT_MS = 1000;
const NEVER_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH", "ENETUNREACH", "EADDRNOTAVAIL"]);
const READABLE = /^(text\/(?!html)|application\/(json|xml|[a-z0-9.+-]*\+(json|xml))\b)/i;

export type Admission = { allowed: true } | { allowed: false; status: number; message: string };

export interface EmbedProxyOptions {
  target: string;
  host: string;
  recappPort: number;
  admit(req: IncomingMessage): Admission;
  driver(stageOrigin: string): string;
  ancestors?: readonly string[];
  onUse?: () => void;
  onSession?: (posted: PostedSession) => void;
  cookies?: () => Record<string, string> | null;
  holdMs?: number;
  slowPageMs?: number;
  port?: number;
  exactPort?: number;
}

export interface EmbedProxy {
  readonly port: number;
  retarget(target: string): void;
  close(): Promise<void>;
}

export function withoutRecappCookies(header: string | undefined): string | undefined {
  if (header === undefined) return undefined;
  const kept = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part !== "" && !RECAPP_COOKIE.test(part.split("=")[0] ?? ""));
  return kept.length > 0 ? kept.join("; ") : undefined;
}

export function withKeptCookies(header: string | undefined, kept: Record<string, string> | null | undefined): string | undefined {
  const names = new Set((header ?? "").split(";").map((part) => part.split("=")[0]?.trim() ?? ""));
  const added = Object.entries(kept ?? {})
    .filter(([name]) => name !== "" && !names.has(name) && !RECAPP_COOKIE.test(name))
    .map(([name, value]) => `${name}=${value}`);
  if (added.length === 0) return header;
  return [header, ...added].filter((part) => part !== undefined && part !== "").join("; ");
}

function schemeOf(forwardedProto: string | string[] | undefined): "http" | "https" {
  return (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto)?.split(",")[0]?.trim().toLowerCase() === "https" ? "https" : "http";
}

export function stageOriginOf(hostHeader: string | undefined, recappPort: number, forwardedProto?: string | string[]): string | null {
  if (!hostHeader || /[\s/?#@\\]/.test(hostHeader) || !URL.canParse(`http://${hostHeader}`)) return null;
  return `${schemeOf(forwardedProto)}://${new URL(`http://${hostHeader}`).hostname}:${recappPort}`;
}

export function nonceOf(policy: string): string | null {
  return /'nonce-([^']+)'/.exec(policy)?.[1] ?? null;
}

export function ancestorsFor(stageOrigin: string, extra: readonly string[] = []): string {
  return [stageOrigin, ...extra.filter((origin) => origin !== stageOrigin)].join(" ");
}

export function framedBy(policy: string, ancestors: string): string {
  const nonce = nonceOf(policy);
  const kept = policy
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part !== "" && !/^frame-ancestors(\s|$)/i.test(part))
    .map((part) => (!nonce && /^script-src(-elem)?\s/i.test(part) && !/'self'/.test(part) ? `${part} 'self'` : part));
  kept.push(`frame-ancestors ${ancestors}`);
  return kept.join("; ");
}

export function withDriver(html: string, nonce: string | null, src: string = DRIVER_PATH): string {
  const tag = `<script src="${src}"${nonce ? ` nonce="${nonce.replace(/"/g, "&quot;")}"` : ""}></script>`;
  const head = /<head(\s[^>]*)?>/i.exec(html);
  if (head) return html.slice(0, head.index + head[0].length) + tag + html.slice(head.index + head[0].length);
  const start = /^(\s*<!doctype[^>]*>)?(\s*<html(\s[^>]*)?>)?/i.exec(html)?.[0] ?? "";
  return start + tag + html.slice(start.length);
}

export function insideProxy(location: string, target: URL): string {
  if (!URL.canParse(location, target)) return location;
  const to = new URL(location, target);
  const sameProduct = to.origin === target.origin || (to.protocol === target.protocol && to.port === target.port && LOCAL_NAMES.has(to.hostname) && LOCAL_NAMES.has(target.hostname));
  return sameProduct ? to.pathname + to.search + to.hash : location;
}

export function cookieForProxy(cookie: string): string {
  return cookie
    .replace(/;\s*domain=[^;]*/gi, "")
    .replace(/;\s*secure(?=\s*(;|$))/gi, "")
    .replace(/;\s*samesite=none/gi, "; SameSite=Lax");
}

function escaped(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function isNavigation(req: Pick<IncomingMessage, "headers">): boolean {
  const mode = req.headers["sec-fetch-mode"];
  if (mode !== undefined) return mode === "navigate";
  return req.headers["upgrade-insecure-requests"] === "1";
}

export function stalledPage(reason: string): string {
  const tag = `<script src="${DRIVER_PATH}"></script>`;
  const style = "html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;font:16px/1.5 system-ui,sans-serif;color:#555;background:#f6f6f4}p{max-width:32em;padding:0 24px;text-align:center}";
  return `<!doctype html><html ${STALLED_MARK}="${escaped(reason)}"><head><meta charset="utf-8">${tag}<title>The product is not answering</title><style>${style}</style></head><body><p>The product is not answering yet. This page opens it by itself as soon as it does.</p></body></html>`;
}

export function leadsOutside(status: number | undefined, location: string | undefined, target: URL): string | null {
  if (status === undefined || status < 300 || status > 399 || location === undefined || !URL.canParse(location, target)) return null;
  const to = new URL(location, target);
  if ((to.protocol !== "http:" && to.protocol !== "https:") || insideProxy(to.href, target) !== to.href) return null;
  return to.href;
}

export function outsidePage(url: string): string {
  const tag = `<script src="${DRIVER_PATH}"></script>`;
  const style = "html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;font:16px/1.5 system-ui,sans-serif;color:#555;background:#f6f6f4}p{max-width:32em;padding:0 24px;text-align:center}";
  return `<!doctype html><html ${OUTSIDE_MARK}="${escaped(url)}"><head><meta charset="utf-8">${tag}<title>Outside the product</title><style>${style}</style></head><body><p>The product went to ${escaped(new URL(url).origin)}, which cannot be shown inside the recap.</p></body></html>`;
}

export function readablePage(text: string, type: string, address: string): string {
  const tag = `<script src="${DRIVER_PATH}"></script>`;
  return `<!doctype html><html><head><meta charset="utf-8">${tag}<title>${escaped(address)}</title></head><body><pre data-recapp-content-type="${escaped(type)}" style="white-space:pre-wrap;word-break:break-word;font:13px/1.5 ui-monospace,monospace;margin:12px">${escaped(text)}</pre></body></html>`;
}

function hostOf(target: URL): string {
  return target.host;
}

function upstreamHeaders(req: IncomingMessage, target: URL, kept: Record<string, string> | null = null): IncomingHttpHeaders {
  const headers: IncomingHttpHeaders = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (!HOP_HEADERS.has(name)) headers[name] = value;
  }
  for (const name of FORWARDED_ADDRESS) delete headers[name];
  headers.host = hostOf(target);
  headers["accept-encoding"] = "identity";
  const cookie = withKeptCookies(withoutRecappCookies(req.headers.cookie), kept);
  if (cookie === undefined) delete headers.cookie;
  else headers.cookie = cookie;
  if (headers.origin !== undefined) headers.origin = target.origin;
  if (headers.referer !== undefined) {
    if (URL.canParse(headers.referer)) {
      const referer = new URL(headers.referer);
      headers.referer = target.origin + referer.pathname + referer.search;
    } else {
      delete headers.referer;
    }
  }
  return headers;
}

function downstreamHeaders(answer: IncomingMessage, target: URL, ancestors: string): OutgoingHttpHeaders {
  const headers: OutgoingHttpHeaders = {};
  for (const [name, value] of Object.entries(answer.headers)) {
    if (!HOP_HEADERS.has(name)) headers[name] = value;
  }
  delete headers["x-frame-options"];
  delete headers["content-security-policy-report-only"];
  const policy = answer.headers["content-security-policy"];
  headers["content-security-policy"] = policy === undefined ? `frame-ancestors ${ancestors}` : framedBy(String(policy), ancestors);
  if (answer.headers.location !== undefined) headers.location = insideProxy(answer.headers.location, target);
  const cookies = answer.headers["set-cookie"];
  if (cookies !== undefined) headers["set-cookie"] = cookies.map(cookieForProxy);
  return headers;
}

function refuse(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  res.end(message);
}

export const EMBED_PORT_SPAN = 10;

export async function startEmbedProxy(options: EmbedProxyOptions): Promise<EmbedProxy> {
  let target = new URL(options.target);
  const sockets = new Set<Socket | Duplex>();

  const holdMs = options.holdMs ?? HOLD_MS;
  const slowPageMs = options.slowPageMs ?? SLOW_PAGE_MS;

  function alive(): Promise<boolean> {
    const product = target;
    return new Promise((resolve) => {
      const probe = connect(Number(product.port || 80), product.hostname.replace(/^\[|\]$/g, ""));
      const done = (answer: boolean): void => {
        probe.destroy();
        resolve(answer);
      };
      probe.setTimeout(ALIVE_LIMIT_MS, () => done(false));
      probe.once("connect", () => done(true));
      probe.once("error", () => done(false));
    });
  }

  function unanswered(req: IncomingMessage, res: ServerResponse, ancestors: string, reason: string): void {
    if (res.headersSent || res.destroyed) return void res.destroy();
    if (!isNavigation(req)) return refuse(res, 503, `The product is not answering: ${reason}`);
    const body = Buffer.from(stalledPage(reason));
    res.writeHead(503, {
      "content-type": "text/html; charset=utf-8",
      "content-length": String(body.length),
      "cache-control": "no-store",
      "content-security-policy": `frame-ancestors ${ancestors}`,
    });
    res.end(req.method === "HEAD" ? undefined : body);
  }

  function pass(req: IncomingMessage, res: ServerResponse, answer: IncomingMessage, product: URL, ancestors: string): void {
    const headers = downstreamHeaders(answer, product, ancestors);
    const away = isNavigation(req) ? leadsOutside(answer.statusCode, answer.headers.location, product) : null;
    if (away !== null && req.headers["sec-fetch-dest"] === "iframe") {
      answer.resume();
      const body = Buffer.from(outsidePage(away));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": String(body.length), "cache-control": "no-store", "content-security-policy": `frame-ancestors ${ancestors}` });
      res.end(req.method === "HEAD" ? undefined : body);
      return;
    }
    if (away !== null) headers["set-cookie"] = [...((headers["set-cookie"] as string[] | undefined) ?? []), `${AWAY_COOKIE}=1; Path=/; SameSite=Lax`];
    const type = String(answer.headers["content-type"] ?? "").toLowerCase();
    const isPage = type.startsWith("text/html") && req.method !== "HEAD";
    const wrapped = !isPage && req.method === "GET" && isNavigation(req) && READABLE.test(type) && !/attachment/i.test(String(answer.headers["content-disposition"] ?? "")) && Number(answer.headers["content-length"] ?? 0) <= MAX_WRAPPED_BYTES;
    if (!isPage && !wrapped) {
      res.writeHead(answer.statusCode ?? 502, headers);
      res.flushHeaders();
      answer.pipe(res);
      return;
    }
    if (isPage) options.onUse?.();
    const limit = wrapped ? MAX_WRAPPED_BYTES : MAX_PAGE_BYTES;
    const chunks: Buffer[] = [];
    let size = 0;
    let passing = false;
    answer.on("data", (chunk: Buffer) => {
      if (passing) return void res.write(chunk);
      chunks.push(chunk);
      size += chunk.length;
      if (size > limit) {
        passing = true;
        delete headers["content-length"];
        res.writeHead(answer.statusCode ?? 502, headers);
        res.write(Buffer.concat(chunks));
      }
    });
    answer.on("end", () => {
      if (passing) return void res.end();
      const text = Buffer.concat(chunks).toString("utf8");
      const body = Buffer.from(wrapped ? readablePage(text, type, req.url ?? "/") : withDriver(text, nonceOf(String(answer.headers["content-security-policy"] ?? ""))));
      delete headers.etag;
      if (wrapped) {
        headers["content-type"] = "text/html; charset=utf-8";
        headers["content-security-policy"] = `frame-ancestors ${ancestors}`;
        delete headers["content-encoding"];
      }
      headers["content-length"] = String(body.length);
      res.writeHead(answer.statusCode ?? 502, headers);
      res.end(body);
    });
    answer.on("error", () => res.destroy());
  }

  function forward(req: IncomingMessage, res: ServerResponse, ancestors: string, body: Buffer | null): void {
    const began = Date.now();
    const path = req.url ?? "/";
    const safe = SAFE_METHODS.has(req.method ?? "GET");
    let current: ReturnType<typeof request> | null = null;
    let retry: NodeJS.Timeout | null = null;
    let slow: NodeJS.Timeout | null = null;
    let over = false;
    const stop = (): void => {
      over = true;
      if (retry) clearTimeout(retry);
      if (slow) clearTimeout(slow);
    };
    res.on("close", () => {
      stop();
      current?.destroy();
    });
    if (isNavigation(req)) {
      slow = setTimeout(() => {
        if (over || res.headersSent) return;
        stop();
        current?.destroy();
        unanswered(req, res, ancestors, `it took more than ${Math.round(slowPageMs / 1000)} s to answer`);
      }, slowPageMs);
    }
    const attempt = (): void => {
      const product = target;
      const upstream = request({ hostname: product.hostname.replace(/^\[|\]$/g, ""), port: product.port || 80, method: req.method, path, headers: upstreamHeaders(req, product, options.cookies?.() ?? null) }, (answer) => {
        if (over) return void answer.destroy();
        if (slow) clearTimeout(slow);
        pass(req, res, answer, product, ancestors);
      });
      current = upstream;
      upstream.on("error", (error: NodeJS.ErrnoException) => {
        if (over || upstream !== current) return;
        if (res.headersSent) return void res.destroy();
        const replayable = body !== null && (NEVER_SENT.has(error.code ?? "") || safe);
        if (replayable && Date.now() - began < holdMs) {
          retry = setTimeout(attempt, RETRY_GAP_MS);
          return;
        }
        stop();
        unanswered(req, res, ancestors, error.code === "ECONNREFUSED" ? "nothing listens at its address" : error.message);
      });
      if (body !== null) upstream.end(body);
      else req.pipe(upstream);
    };
    attempt();
  }

  function serve(req: IncomingMessage, res: ServerResponse): void {
    const admission = options.admit(req);
    if (!admission.allowed) return refuse(res, admission.status, admission.message);
    const stageOrigin = stageOriginOf(req.headers.host, options.recappPort, req.headers["x-forwarded-proto"]);
    if (stageOrigin === null) return refuse(res, 400, "The request does not say which address it was sent to");
    const path = (req.url ?? "/").split("?")[0];
    if (path === DRIVER_PATH) {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
      res.end(options.driver(stageOrigin));
      return;
    }
    if (path === SESSION_PATH) return void takeSession(req, res);
    if (path === ALIVE_PATH) {
      void alive().then((up) => {
        res.writeHead(up ? 204 : 503, { "cache-control": "no-store" });
        res.end();
      });
      return;
    }
    const ancestors = ancestorsFor(stageOrigin, options.ancestors);
    const safe = SAFE_METHODS.has(req.method ?? "GET");
    if (!safe) options.onUse?.();
    const declared = Number(req.headers["content-length"] ?? 0);
    if (safe && declared === 0 && req.headers["transfer-encoding"] === undefined) {
      req.resume();
      return forward(req, res, ancestors, Buffer.alloc(0));
    }
    if (declared > MAX_REPLAYED_BYTES || req.headers["transfer-encoding"] !== undefined) return forward(req, res, ancestors, null);
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => forward(req, res, ancestors, Buffer.concat(chunks)));
    req.on("error", () => res.destroy());
  }

  function takeSession(req: IncomingMessage, res: ServerResponse): void {
    const site = req.headers["sec-fetch-site"];
    const origin = req.headers.origin;
    const own = (site === undefined || site === "same-origin") && (origin === undefined || (URL.canParse(origin) && new URL(origin).host === req.headers.host));
    if (req.method !== "POST" || !own || !String(req.headers["content-type"] ?? "").startsWith("application/json")) {
      req.resume();
      return refuse(res, 400, "The product's session is sent by its own page, as JSON");
    }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_SESSION_BYTES) chunks.push(chunk);
    });
    req.on("error", () => res.destroy());
    req.on("end", () => {
      if (size > MAX_SESSION_BYTES) return refuse(res, 413, "The product's session is too large to keep");
      let body: unknown = null;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {}
      const posted = postedSession(body, `${schemeOf(req.headers["x-forwarded-proto"])}://${req.headers.host ?? ""}`, req.headers.cookie, RECAPP_COOKIE);
      if (!posted) return refuse(res, 400, "This is not a session of the product");
      options.onSession?.(posted);
      res.writeHead(204, { "cache-control": "no-store" });
      res.end();
    });
  }

  function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    const admission = options.admit(req);
    if (!admission.allowed) {
      socket.end(`HTTP/1.1 ${admission.status} Refused\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    const product = target;
    const upstream = connect(Number(product.port || 80), product.hostname.replace(/^\[|\]$/g, ""), () => {
      const headers = upstreamHeaders(req, product, options.cookies?.() ?? null);
      headers.connection = "Upgrade";
      headers.upgrade = req.headers.upgrade ?? "websocket";
      const lines = [`${req.method ?? "GET"} ${req.url ?? "/"} HTTP/1.1`];
      for (const [name, value] of Object.entries(headers)) {
        for (const one of Array.isArray(value) ? value : [value]) {
          if (one !== undefined) lines.push(`${name}: ${one}`);
        }
      }
      upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
      if (head.length > 0) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    sockets.add(upstream);
    const end = (): void => {
      sockets.delete(upstream);
      upstream.destroy();
      socket.destroy();
    };
    upstream.on("error", end);
    upstream.on("close", end);
    socket.on("error", end);
    socket.on("close", end);
  }

  const server: Server = createServer(serve);
  server.on("upgrade", upgrade);
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  const listenOn = (wanted: number) =>
    new Promise<void>((resolve, reject) => {
      const failed = (error: Error) => reject(error);
      server.once("error", failed);
      server.listen(wanted, options.host, () => {
        server.off("error", failed);
        resolve();
      });
    });
  let listening = options.exactPort
    ? await listenOn(options.exactPort).then(
        () => true,
        () => false,
      )
    : false;
  if (options.port && !listening) {
    for (let offset = 0; offset < EMBED_PORT_SPAN && !listening; offset++) {
      listening = await listenOn(options.port + offset).then(
        () => true,
        () => false,
      );
    }
  }
  if (!listening) await listenOn(0);
  const port = (server.address() as AddressInfo).port;

  return {
    port,
    retarget(next: string) {
      target = new URL(next);
    },
    close() {
      return new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      });
    },
  };
}
