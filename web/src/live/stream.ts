import type { LiveStatus } from "../../../src/live/status.js";
import { parseServerMessage, type ClientMessage } from "../../../src/live-stage/messages.js";

export interface StreamHandlers {
  open(): void;
  close(): void;
  status(status: LiveStatus): void;
  refused(request: string, reason: string): void;
  frame(frame: Blob): void;
}

const RETRY_MS = [500, 1000, 2000, 4000, 8000];

export function streamUrl(recapId: string): string {
  const scheme = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${window.location.host}/api/recaps/${encodeURIComponent(recapId)}/live/stream`;
}

export class LiveStream {
  private socket: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private closed = false;

  constructor(
    private readonly url: string,
    private readonly handlers: StreamHandlers,
  ) {
    this.connect();
  }

  send(message: ClientMessage): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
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

  private connect(): void {
    if (this.closed) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.later();
      return;
    }
    socket.binaryType = "blob";
    this.socket = socket;
    let opened = false;
    socket.onopen = () => {
      opened = true;
      this.attempts = 0;
      this.handlers.open();
    };
    socket.onmessage = (event: MessageEvent) => {
      if (event.data instanceof Blob) return this.handlers.frame(event.data);
      if (typeof event.data !== "string") return;
      const message = parseServerMessage(event.data);
      if (message?.type === "status") this.handlers.status(message.status);
      else if (message?.type === "refused") this.handlers.refused(message.request, message.reason);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (opened) this.handlers.close();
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
