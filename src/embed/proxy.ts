import { createServer, request, type IncomingHttpHeaders, type IncomingMessage, type OutgoingHttpHeaders, type Server, type ServerResponse } from "node:http";
import { connect, type AddressInfo, type Socket } from "node:net";
import type { Duplex } from "node:stream";
import { DRIVER_PATH } from "./protocol.js";

const HOP_HEADERS = new Set(["connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade", "te", "trailer", "proxy-authorization", "proxy-authenticate"]);
const RECAPP_COOKIE = /^recapp_key_/;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);
const MAX_PAGE_BYTES = 16 * 1024 * 1024;

export type Admission = { allowed: true } | { allowed: false; status: number; message: string };

export interface EmbedProxyOptions {
  target: string;
  host: string;
  recappPort: number;
  admit(req: IncomingMessage): Admission;
  driver(stageOrigin: string): string;
  onUse?: () => void;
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

export function stageOriginOf(hostHeader: string | undefined, recappPort: number): string | null {
  if (!hostHeader || /[\s/?#@\\]/.test(hostHeader) || !URL.canParse(`http://${hostHeader}`)) return null;
  return `http://${new URL(`http://${hostHeader}`).hostname}:${recappPort}`;
}

export function nonceOf(policy: string): string | null {
  return /'nonce-([^']+)'/.exec(policy)?.[1] ?? null;
}

export function framedBy(policy: string, stageOrigin: string): string {
  const nonce = nonceOf(policy);
  const kept = policy
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part !== "" && !/^frame-ancestors(\s|$)/i.test(part))
    .map((part) => (!nonce && /^script-src(-elem)?\s/i.test(part) && !/'self'/.test(part) ? `${part} 'self'` : part));
  kept.push(`frame-ancestors ${stageOrigin}`);
  return kept.join("; ");
}

export function withDriver(html: string, nonce: string | null): string {
  const tag = `<script src="${DRIVER_PATH}"${nonce ? ` nonce="${nonce.replace(/"/g, "&quot;")}"` : ""}></script>`;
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

function hostOf(target: URL): string {
  return target.host;
}

function upstreamHeaders(req: IncomingMessage, target: URL): IncomingHttpHeaders {
  const headers: IncomingHttpHeaders = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (!HOP_HEADERS.has(name)) headers[name] = value;
  }
  headers.host = hostOf(target);
  headers["accept-encoding"] = "identity";
  const cookie = withoutRecappCookies(req.headers.cookie);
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

function downstreamHeaders(answer: IncomingMessage, target: URL, stageOrigin: string): OutgoingHttpHeaders {
  const headers: OutgoingHttpHeaders = {};
  for (const [name, value] of Object.entries(answer.headers)) {
    if (!HOP_HEADERS.has(name)) headers[name] = value;
  }
  delete headers["x-frame-options"];
  delete headers["content-security-policy-report-only"];
  const policy = answer.headers["content-security-policy"];
  headers["content-security-policy"] = policy === undefined ? `frame-ancestors ${stageOrigin}` : framedBy(String(policy), stageOrigin);
  if (answer.headers.location !== undefined) headers.location = insideProxy(answer.headers.location, target);
  const cookies = answer.headers["set-cookie"];
  if (cookies !== undefined) headers["set-cookie"] = cookies.map(cookieForProxy);
  return headers;
}

function refuse(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  res.end(message);
}

export async function startEmbedProxy(options: EmbedProxyOptions): Promise<EmbedProxy> {
  let target = new URL(options.target);
  const sockets = new Set<Socket | Duplex>();

  function serve(req: IncomingMessage, res: ServerResponse): void {
    const admission = options.admit(req);
    if (!admission.allowed) return refuse(res, admission.status, admission.message);
    const stageOrigin = stageOriginOf(req.headers.host, options.recappPort);
    if (stageOrigin === null) return refuse(res, 400, "The request does not say which address it was sent to");
    const path = req.url ?? "/";
    if (path.split("?")[0] === DRIVER_PATH) {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
      res.end(options.driver(stageOrigin));
      return;
    }
    if (!SAFE_METHODS.has(req.method ?? "GET")) options.onUse?.();
    const product = target;
    const upstream = request({ hostname: product.hostname.replace(/^\[|\]$/g, ""), port: product.port || 80, method: req.method, path, headers: upstreamHeaders(req, product) }, (answer) => {
      const headers = downstreamHeaders(answer, product, stageOrigin);
      const isPage = String(answer.headers["content-type"] ?? "").toLowerCase().startsWith("text/html") && req.method !== "HEAD";
      if (!isPage) {
        res.writeHead(answer.statusCode ?? 502, headers);
        res.flushHeaders();
        answer.pipe(res);
        return;
      }
      options.onUse?.();
      const chunks: Buffer[] = [];
      let size = 0;
      let passing = false;
      answer.on("data", (chunk: Buffer) => {
        if (passing) return void res.write(chunk);
        chunks.push(chunk);
        size += chunk.length;
        if (size > MAX_PAGE_BYTES) {
          passing = true;
          delete headers["content-length"];
          res.writeHead(answer.statusCode ?? 502, headers);
          res.write(Buffer.concat(chunks));
        }
      });
      answer.on("end", () => {
        if (passing) return void res.end();
        const body = Buffer.from(withDriver(Buffer.concat(chunks).toString("utf8"), nonceOf(String(answer.headers["content-security-policy"] ?? ""))));
        delete headers.etag;
        headers["content-length"] = String(body.length);
        res.writeHead(answer.statusCode ?? 502, headers);
        res.end(body);
      });
      answer.on("error", () => res.destroy());
    });
    upstream.on("error", (error) => {
      if (res.headersSent) res.destroy();
      else refuse(res, 502, `The product did not answer: ${error.message}`);
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  }

  function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    const admission = options.admit(req);
    if (!admission.allowed) {
      socket.end(`HTTP/1.1 ${admission.status} Refused\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    const product = target;
    const upstream = connect(Number(product.port || 80), product.hostname.replace(/^\[|\]$/g, ""), () => {
      const headers = upstreamHeaders(req, product);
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
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, options.host, resolve);
  });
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
