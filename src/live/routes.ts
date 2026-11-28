import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { accessProblem, type Gate } from "./access.js";
import { Budget, parseMessage, requestOf, type Input } from "./input.js";
import { readPageAnswer, type FrameHost, type FrameRoom } from "./frames.js";
import type { LiveStatus } from "./status.js";

const ROUTE = /^\/api\/recaps\/([a-f0-9]{8})\/live(?:\/(wake|sleep|stream|follow|keep|reset|paged))?$/;
const MAX_MESSAGE_BYTES = 64 * 1024;
const MAX_PAGED_BYTES = 8 * 1024 * 1024;
const MAX_BYTES_PER_SECOND = 256 * 1024;
const MAX_BUFFERED_BYTES = 2 * 1024 * 1024;
const RESEND_MS = 100;
const HEARTBEAT_MS = 30_000;
const REASONS: Record<number, string> = { 403: "Forbidden", 404: "Not Found" };

export interface Watcher {
  status(status: LiveStatus): void;
  frame(frame: Buffer): void;
}

export interface Watched {
  status(): LiveStatus;
  wake(): LiveStatus;
  sleep(): Promise<LiveStatus>;
  watch(watcher: Watcher): () => void;
  restore(snapshotId: number, fromViewer: boolean): Promise<void>;
  follow(snapshotId: number): LiveStatus;
  keep(): LiveStatus;
  putBack(): Promise<string | null>;
  readonly frames?: FrameRoom;
  input(input: Input): string | null;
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
  if (action === "stream") return sendJson(res, 426, { error: "The live stream is a WebSocket" });
  if (method !== "POST") return sendJson(res, 405, { error: `Send ${action} as a POST` });
  if (action === "follow") {
    const snapshotId = followed(req);
    if (snapshotId === null) return sendJson(res, 400, { error: "Say which snapshot to follow as ?snapshot=<id>" });
    return sendJson(res, 200, session.follow(snapshotId));
  }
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
    return sendJson(res, 200, { taken: session.frames?.answer(paged) ?? false });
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

export function followed(req: IncomingMessage): number | null {
  const raw = new URL(req.url ?? "/", "http://recapp.local").searchParams.get("snapshot");
  if (raw === null || !/^\d{1,6}$/.test(raw)) return null;
  return Number(raw);
}

export interface FrameSocket {
  readonly open: boolean;
  readonly bufferedAmount: number;
  send(frame: Buffer): void;
}

export class FrameSender {
  private waiting: Buffer | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly socket: FrameSocket,
    private readonly maxBuffered: number = MAX_BUFFERED_BYTES,
    private readonly resendMs: number = RESEND_MS,
  ) {}

  send(frame: Buffer): void {
    if (!this.socket.open) return;
    if (this.socket.bufferedAmount > this.maxBuffered) {
      this.waiting = frame;
      this.timer ??= setTimeout(() => {
        this.timer = null;
        const latest = this.waiting;
        this.waiting = null;
        if (latest) this.send(latest);
      }, this.resendMs);
      return;
    }
    this.waiting = null;
    this.socket.send(frame);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.waiting = null;
  }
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

function connect(socket: WebSocket, session: Watched): void {
  const frames = new FrameSender({
    get open() {
      return socket.readyState === WebSocket.OPEN;
    },
    get bufferedAmount() {
      return socket.bufferedAmount;
    },
    send: (frame) => socket.send(frame, { binary: true }),
  });
  const budget = new Budget(MAX_BYTES_PER_SECOND);
  let floodedAt = 0;
  const say = (body: object): void => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(body));
  };
  const refused = (request: string, reason: string): void => say({ type: "refused", request, reason });
  const leave = session.watch({
    status: (status) => say({ type: "status", ...status }),
    frame: (frame) => frames.send(frame),
  });
  socket.on("message", (data, isBinary) => {
    const size = Array.isArray(data) ? data.reduce((sum, part) => sum + part.length, 0) : data.byteLength;
    if (!budget.take(size)) {
      if (Date.now() - floodedAt >= 1000) refused("unknown", "Too much is being sent to the live page at once, so some of it was dropped");
      floodedAt = Date.now();
      return;
    }
    if (isBinary) return refused("unknown", "The live stream takes text messages only");
    const raw = data.toString();
    const message = parseMessage(raw);
    if (!message) return refused(requestOf(raw), "This is not a request the live stream understands");
    if (message.type === "restore") {
      session.restore(message.snapshotId, true).catch((error: unknown) => refused("restore", error instanceof Error ? error.message : String(error)));
      return;
    }
    const reason = session.input(message);
    if (reason !== null && !(message.type === "pointer" && message.action === "move")) refused(message.type, reason);
  });
  socket.on("error", () => socket.terminate());
  socket.on("close", () => {
    frames.stop();
    leave();
  });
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
    if (!match || match[2] !== "stream") {
      if (server.listenerCount("upgrade") === 1) refuse(socket, 404, "Not found");
      return;
    }
    const problem = accessProblem(req, gate);
    if (problem) return refuse(socket, 403, problem);
    const session = sessions.find(match[1] ?? "");
    if (!session) return refuse(socket, 404, "No such recap");
    const frames = new URL(req.url ?? "/", "http://recapp.local").searchParams.get("role") === "frame" ? (session.frames ?? null) : null;
    sockets.handleUpgrade(req, socket, head, (client) => {
      alive.add(client);
      client.on("pong", () => alive.add(client));
      if (frames) connectFrame(client, frames);
      else connect(client, session);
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
