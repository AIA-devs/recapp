import type { ServerResponse } from "node:http";
import type { AskEvent } from "./types.js";

export type HubEvent = AskEvent | { event: string; data: unknown };

const HEARTBEAT_MS = 15_000;
const RETRY_MS = 2000;
export const STREAMS_PER_RECAP = 12;
export const MAX_STREAMS = 64;
export const MAX_BUFFERED_BYTES = 1024 * 1024;
const KEEPALIVE_MS = 30_000;

export function sseMessage(event: HubEvent): string {
  return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
}

export interface SseFrame {
  event: string;
  data: string;
}

export class SseReader {
  private buffer = "";
  private event = "";
  private data: string[] = [];

  push(chunk: string): SseFrame[] {
    this.buffer += chunk;
    const frames: SseFrame[] = [];
    let end = this.buffer.search(/\r\n|\r|\n/);
    while (end !== -1) {
      if (end === this.buffer.length - 1 && this.buffer[end] === "\r") break;
      const line = this.buffer.slice(0, end);
      const breakLength = this.buffer.startsWith("\r\n", end) ? 2 : 1;
      this.buffer = this.buffer.slice(end + breakLength);
      const frame = this.line(line);
      if (frame) frames.push(frame);
      end = this.buffer.search(/\r\n|\r|\n/);
    }
    return frames;
  }

  private line(line: string): SseFrame | null {
    if (line === "") {
      const frame = this.data.length > 0 ? { event: this.event || "message", data: this.data.join("\n") } : null;
      this.event = "";
      this.data = [];
      return frame;
    }
    if (line.startsWith(":")) return null;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") this.event = value;
    else if (field === "data") this.data.push(value);
    return null;
  }
}

export interface StreamTarget {
  writeHead(status: number, headers: Record<string, string>): unknown;
  write(chunk: string): boolean;
  end(): unknown;
  destroy(): unknown;
  readonly writableLength: number;
  readonly socket?: { setKeepAlive(enable: boolean, delay: number): unknown } | null;
  on(event: "close", listener: () => void): unknown;
}

export class EventHub {
  private readonly clients = new Map<string, Set<StreamTarget>>();
  private total = 0;

  constructor(
    private readonly perKey = STREAMS_PER_RECAP,
    private readonly maxStreams = MAX_STREAMS,
    private readonly maxBuffered = MAX_BUFFERED_BYTES,
  ) {}

  open(key: string, res: StreamTarget | ServerResponse, initial: HubEvent[]): boolean {
    const target = res as StreamTarget;
    const own = this.clients.get(key);
    if (own && own.size >= this.perKey) {
      const oldest = own.values().next().value;
      if (oldest) {
        own.delete(oldest);
        this.total--;
        oldest.write(sseMessage({ event: "closed", data: { reason: "replaced" } }));
        oldest.end();
      }
    }
    if (this.total >= this.maxStreams) return false;
    target.socket?.setKeepAlive(true, KEEPALIVE_MS);
    target.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    });
    let set = this.clients.get(key);
    if (!set) {
      set = new Set();
      this.clients.set(key, set);
    }
    set.add(target);
    this.total++;
    const heartbeat = setInterval(() => this.send(target, ": keep-alive\n\n"), HEARTBEAT_MS);
    heartbeat.unref();
    target.on("close", () => {
      clearInterval(heartbeat);
      const current = this.clients.get(key);
      if (current?.delete(target)) this.total--;
      if (current?.size === 0) this.clients.delete(key);
    });
    this.send(target, `retry: ${RETRY_MS}\n\n`);
    for (const event of initial) this.send(target, sseMessage(event));
    return true;
  }

  publish(key: string, event: HubEvent): void {
    const set = this.clients.get(key);
    if (!set) return;
    const message = sseMessage(event);
    for (const target of [...set]) this.send(target, message);
  }

  private send(target: StreamTarget, message: string): void {
    if (target.writableLength > this.maxBuffered) {
      target.destroy();
      return;
    }
    target.write(message);
  }

  count(key?: string): number {
    return key === undefined ? this.total : (this.clients.get(key)?.size ?? 0);
  }

  closeAll(): void {
    const all = [...this.clients.values()].flatMap((set) => [...set]);
    this.clients.clear();
    this.total = 0;
    for (const target of all) target.end();
  }
}
