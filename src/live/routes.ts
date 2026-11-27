import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { parseMessage } from "./input.js";
import type { LiveSession } from "./session.js";

const ROUTE = /^\/api\/recaps\/([a-f0-9]{8})\/live(?:\/(wake|sleep|stream))?$/;
const MAX_MESSAGE_BYTES = 256 * 1024;
const MAX_BUFFERED_BYTES = 2 * 1024 * 1024;
const RESEND_MS = 100;
const HEARTBEAT_MS = 30_000;
const REASONS: Record<number, string> = { 403: "Forbidden", 404: "Not Found" };

export interface SessionSource {
  find(recapId: string): LiveSession | null;
}

type Listener = (req: IncomingMessage, res: ServerResponse) => void;

function pathOf(req: IncomingMessage): string {
  return new URL(req.url ?? "/", "http://recapp.local").pathname;
}

function sameSite(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  return URL.canParse(origin) && new URL(origin).host === req.headers.host;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function refuse(socket: Duplex, status: number, message: string): void {
  const body = JSON.stringify({ error: message });
  socket.end(
    `HTTP/1.1 ${status} ${REASONS[status] ?? "Error"}\r\nConnection: close\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`,
  );
}

async function answer(req: IncomingMessage, res: ServerResponse, sessions: SessionSource, recapId: string, action: string | undefined): Promise<void> {
  const session = sessions.find(recapId);
  if (!session) return sendJson(res, 404, { error: "No such recap" });
  const method = req.method ?? "GET";
  if (action === undefined) {
    if (method !== "GET") return sendJson(res, 405, { error: "The live status is read with GET" });
    return sendJson(res, 200, session.status());
  }
  if (action === "stream") return sendJson(res, 426, { error: "The live stream is a WebSocket" });
  if (method !== "POST") return sendJson(res, 405, { error: `Send ${action} as a POST` });
  if (!sameSite(req)) return sendJson(res, 403, { error: "Cross-site requests are not accepted" });
  req.resume();
  return sendJson(res, 200, action === "wake" ? session.wake() : await session.sleep());
}

function connect(socket: WebSocket, session: LiveSession): void {
  let waiting: Buffer | null = null;
  let resend: NodeJS.Timeout | null = null;
  const sendFrame = (frame: Buffer): void => {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      waiting = frame;
      resend ??= setTimeout(() => {
        resend = null;
        const latest = waiting;
        waiting = null;
        if (latest) sendFrame(latest);
      }, RESEND_MS);
      return;
    }
    waiting = null;
    socket.send(frame, { binary: true });
  };
  const leave = session.watch({
    status(status) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "status", ...status }));
    },
    frame: sendFrame,
  });
  socket.on("message", (data, isBinary) => {
    if (isBinary) return;
    const message = parseMessage(data.toString());
    if (!message) return;
    if (message.type === "restore") session.restore(message.snapshotId, true).catch(() => {});
    else session.input(message);
  });
  socket.on("error", () => socket.terminate());
  socket.on("close", () => {
    if (resend) clearTimeout(resend);
    leave();
  });
}

export function attachLive(server: Server, sessions: SessionSource): () => void {
  const others = server.listeners("request") as Listener[];
  server.removeAllListeners("request");
  server.on("request", (req: IncomingMessage, res: ServerResponse) => {
    const match = ROUTE.exec(pathOf(req));
    if (!match) {
      for (const listener of others) listener.call(server, req, res);
      return;
    }
    answer(req, res, sessions, match[1] ?? "", match[2]).catch((error: unknown) => {
      console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
    });
  });

  const sockets = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: MAX_MESSAGE_BYTES });
  const alive = new WeakSet<WebSocket>();
  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const match = ROUTE.exec(pathOf(req));
    if (!match || match[2] !== "stream") {
      if (server.listenerCount("upgrade") === 1) refuse(socket, 404, "Not found");
      return;
    }
    if (!sameSite(req)) return refuse(socket, 403, "Cross-site connections are not accepted");
    const session = sessions.find(match[1] ?? "");
    if (!session) return refuse(socket, 404, "No such recap");
    sockets.handleUpgrade(req, socket, head, (client) => {
      alive.add(client);
      client.on("pong", () => alive.add(client));
      connect(client, session);
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of sockets.clients) {
      if (!alive.has(client)) {
        client.terminate();
        continue;
      }
      alive.delete(client);
      client.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  return () => {
    clearInterval(heartbeat);
    for (const client of sockets.clients) client.terminate();
  };
}
