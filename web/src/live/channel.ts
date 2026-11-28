import type { PageCommand } from "../../../src/live/frames.js";

const RETRY_MS = [500, 1000, 2000, 4000, 8000];
const STREAM_LIMIT = 48 * 1024;

export type PageRunner = (command: PageCommand) => Promise<object>;

function failureOf(error: unknown): { code: string; error: string } {
  const code = typeof (error as { code?: unknown })?.code === "string" ? (error as { code: string }).code : "failed";
  return { code, error: error instanceof Error ? error.message : String(error) };
}

function readCommand(raw: string): PageCommand | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.type !== "page" || typeof message.id !== "number" || !Number.isInteger(message.id)) return null;
  if (message.command === "look" || message.command === "serialize") return { type: "page", id: message.id, command: message.command };
  if (message.command !== "act" || typeof message.step !== "object" || message.step === null) return null;
  return { type: "page", id: message.id, command: "act", step: message.step as Extract<PageCommand, { command: "act" }>["step"], pace: message.pace === "fast" ? "fast" : "show" };
}

export class FrameChannel {
  private socket: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private closed = false;
  private ready = false;

  constructor(
    private readonly streamUrl: string,
    private readonly pagedUrl: string,
    private readonly run: PageRunner,
  ) {
    this.connect();
  }

  setReady(ready: boolean): void {
    if (ready === this.ready) return;
    this.ready = ready;
    this.say({ type: "frame", ready });
  }

  close(): void {
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const socket = this.socket;
    this.socket = null;
    if (!socket) return;
    socket.onopen = socket.onclose = socket.onerror = socket.onmessage = null;
    socket.close();
  }

  private say(message: object): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  private async answer(command: PageCommand): Promise<void> {
    let reply: object;
    try {
      reply = { type: "paged", id: command.id, ok: true, result: await this.run(command) };
    } catch (error) {
      reply = { type: "paged", id: command.id, ok: false, ...failureOf(error) };
    }
    const body = JSON.stringify(reply);
    if (body.length < STREAM_LIMIT && this.say(reply)) return;
    await fetch(this.pagedUrl, { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body }).catch(() => null);
  }

  private connect(): void {
    if (this.closed) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.streamUrl);
    } catch {
      this.later();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      this.attempts = 0;
      if (this.ready) this.say({ type: "frame", ready: true });
    };
    socket.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== "string") return;
      const command = readCommand(event.data);
      if (command) void this.answer(command);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.later();
    };
    socket.onerror = () => {};
  }

  private later(): void {
    if (this.closed || this.timer) return;
    const wait = RETRY_MS[Math.min(this.attempts, RETRY_MS.length - 1)] ?? 8000;
    this.attempts++;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.connect();
    }, wait);
  }
}
