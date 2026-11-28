import type { ServerResponse } from "node:http";
import type { AskEvent } from "./types.js";

const HEARTBEAT_MS = 15_000;
const RETRY_MS = 2000;
export const MAX_STREAMS = 32;
export const MAX_BUFFERED_BYTES = 1024 * 1024;

export function sseMessage(event: AskEvent): string {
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
  on(event: "close", listener: () => void): unknown;
}

export class EventHub {
  private readonly clients = new Map<string, Set<StreamTarget>>();
  private total = 0;

  constructor(
    private readonly maxStreams = MAX_STREAMS,
    private readonly maxBuffered = MAX_BUFFERED_BYTES,
  ) {}

  open(key: string, res: StreamTarget | ServerResponse, initial: AskEvent[]): boolean {
    const target = res as StreamTarget;
    if (this.total >= this.maxStreams) return false;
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
    let closed = false;
    target.on("close", () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      this.total--;
      const current = this.clients.get(key);
      current?.delete(target);
      if (current?.size === 0) this.clients.delete(key);
    });
    this.send(target, `retry: ${RETRY_MS}\n\n`);
    for (const event of initial) this.send(target, sseMessage(event));
    return true;
  }

  publish(key: string, event: AskEvent): void {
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
    for (const set of this.clients.values()) for (const target of set) target.end();
    this.clients.clear();
  }
}
