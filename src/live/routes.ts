import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { accessProblem, type Gate } from "./access.js";
import { readPageAnswer, type FrameHost, type FrameRoom } from "./frames.js";
import type { LiveStatus } from "./status.js";

const ROUTE = /^\/api\/recaps\/([a-f0-9]{8})\/live(?:\/(wake|sleep|frame|keep|reset|paged|signin))?$/;
const MAX_MESSAGE_BYTES = 64 * 1024;
const MAX_PAGED_BYTES = 8 * 1024 * 1024;
const HEARTBEAT_MS = 30_000;
const REASONS: Record<number, string> = { 403: "Forbidden", 404: "Not Found" };

export interface Watched {
  status(): LiveStatus;
  wake(): LiveStatus;
  sleep(): Promise<LiveStatus>;
  keep(): LiveStatus;
  putBack(): Promise<string | null>;
  signIn(): Promise<{ status: LiveStatus; declared: string | null }>;
  readonly frames: FrameRoom;
}

export interface SessionSource {
  find(recapId: string): Watched | null;
}

type Listener = (req: IncomingMessage, res: ServerResponse) => void;

function pathOf(req: IncomingMessage): string {
  return new URL(req.url ?? "/", "http://recapp.local").pathname;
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

function bodyOf(req: IncomingMessage, limit: number): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        resolve(null);
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(size > limit ? null : Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => resolve(null));
  });
}

async function answer(req: IncomingMessage, res: ServerResponse, sessions: SessionSource, gate: Gate, recapId: string, action: string | undefined): Promise<void> {
  const body = action === "paged" && req.method === "POST" ? bodyOf(req, MAX_PAGED_BYTES) : null;
  if (!body) req.resume();
  const problem = accessProblem(req, gate, action === "sleep" ? "this machine" : "key");
  if (problem) return sendJson(res, 403, { error: problem });
  const session = sessions.find(recapId);
  if (!session) return sendJson(res, 404, { error: "No such recap" });
  const method = req.method ?? "GET";
  if (action === undefined) {
    if (method !== "GET") return sendJson(res, 405, { error: "The live status is read with GET" });
    return sendJson(res, 200, session.status());
  }
  if (action === "frame") return sendJson(res, 426, { error: "The frame channel is a WebSocket" });
  if (method !== "POST") return sendJson(res, 405, { error: `Send ${action} as a POST` });
  if (action === "keep") return sendJson(res, 200, session.keep());
  if (action === "paged") {
    const raw = await body;
    if (raw === null) return sendJson(res, 413, { error: "The answer of the page is too large" });
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(raw);
    } catch {}
    const paged = readPageAnswer(parsed);
    if (!paged) return sendJson(res, 400, { error: "This is not an answer of the page" });
    return sendJson(res, 200, { taken: session.frames.answer(paged) });
  }
  if (action === "signin") {
    const address = await session.signIn().catch((error: unknown) => {
      sendJson(res, 409, { error: error instanceof Error ? error.message : String(error) });
      return undefined;
    });
    if (address !== undefined) sendJson(res, 200, address);
    return;
  }
  if (action === "reset") {
    const note = await session.putBack().catch((error: unknown) => {
      sendJson(res, 409, { error: error instanceof Error ? error.message : String(error) });
      return undefined;
    });
    if (note !== undefined) sendJson(res, 200, { note, status: session.status() });
    return;
  }
  return sendJson(res, 200, action === "wake" ? session.wake() : await session.sleep());
}

function connectFrame(socket: WebSocket, room: FrameRoom): void {
  const host: FrameHost = {
    send: (command) => {
      if (socket.readyState !== WebSocket.OPEN) throw new Error("The viewer's page is not connected");
      socket.send(JSON.stringify(command));
    },
  };
  const leave = room.join(host);
  socket.on("message", (data, isBinary) => {
    if (isBinary) return;
    let message: unknown = null;
    try {
      message = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (typeof message !== "object" || message === null) return;
    const said = message as { type?: unknown; ready?: unknown };
    if (said.type === "frame") room.setReady(host, said.ready === true);
    else if (said.type === "paged") {
      const paged = readPageAnswer(message);
      if (paged) room.answer(paged);
    }
  });
  socket.on("error", () => socket.terminate());
  socket.on("close", leave);
}

export function attachLive(server: Server, sessions: SessionSource, gate: Gate): () => void {
  const others = server.listeners("request") as Listener[];
  server.removeAllListeners("request");
  server.on("request", (req: IncomingMessage, res: ServerResponse) => {
    const match = ROUTE.exec(pathOf(req));
    if (!match) {
      for (const listener of others) listener.call(server, req, res);
      return;
    }
    answer(req, res, sessions, gate, match[1] ?? "", match[2]).catch((error: unknown) => {
      console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
    });
  });

  const sockets = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: MAX_MESSAGE_BYTES });
  const alive = new WeakSet<WebSocket>();
  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const match = ROUTE.exec(pathOf(req));
    if (!match || match[2] !== "frame") {
      if (server.listenerCount("upgrade") === 1) refuse(socket, 404, "Not found");
      return;
    }
    const problem = accessProblem(req, gate);
    if (problem) return refuse(socket, 403, problem);
    const session = sessions.find(match[1] ?? "");
    if (!session) return refuse(socket, 404, "No such recap");
    sockets.handleUpgrade(req, socket, head, (client) => {
      alive.add(client);
      client.on("pong", () => alive.add(client));
      connectFrame(client, session.frames);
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
