export interface Sent {
  event: string;
  data: unknown;
}

export type Connect = (source: LocalEventSource) => Promise<boolean>;

const CONNECTING = 0;
const OPEN = 1;
const CLOSED = 2;

function later(run: () => void): void {
  setTimeout(run, 0);
}

export class LocalEventSource extends EventTarget {
  static readonly CONNECTING = CONNECTING;
  static readonly OPEN = OPEN;
  static readonly CLOSED = CLOSED;
  readonly CONNECTING = CONNECTING;
  readonly OPEN = OPEN;
  readonly CLOSED = CLOSED;
  readonly url: string;
  readonly withCredentials = false;
  readyState: number = CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  private readonly closers = new Set<() => void>();

  constructor(url: string | URL, connect: Connect) {
    super();
    this.url = String(url);
    later(() => {
      if (this.readyState === CLOSED) return;
      connect(this).then(
        (connected) => {
          if (!connected) this.fail();
        },
        () => this.fail(),
      );
    });
  }

  opened(): void {
    if (this.readyState !== CONNECTING) return;
    this.readyState = OPEN;
    const event = new Event("open");
    this.dispatchEvent(event);
    this.onopen?.(event);
  }

  deliver(sent: Sent): void {
    if (this.readyState === CLOSED) return;
    const data = JSON.stringify(sent.data);
    later(() => {
      if (this.readyState !== OPEN) return;
      const message = new MessageEvent<string>(sent.event, { data });
      this.dispatchEvent(message);
      if (sent.event === "message") this.onmessage?.(message);
    });
  }

  onClose(closer: () => void): void {
    this.closers.add(closer);
  }

  close(): void {
    if (this.readyState === CLOSED) return;
    this.readyState = CLOSED;
    for (const closer of [...this.closers]) closer();
    this.closers.clear();
  }

  private fail(): void {
    if (this.readyState === CLOSED) return;
    this.close();
    const event = new Event("error");
    this.dispatchEvent(event);
    this.onerror?.(event);
  }
}

export interface LocalEventSourceClass {
  new (url: string | URL): LocalEventSource;
  readonly CONNECTING: number;
  readonly OPEN: number;
  readonly CLOSED: number;
}

export function localEventSourceClass(connect: Connect): LocalEventSourceClass {
  return class extends LocalEventSource {
    constructor(url: string | URL) {
      super(url, connect);
    }
  };
}

export class LocalHub {
  private readonly sources = new Set<LocalEventSource>();

  open(source: LocalEventSource, initial: readonly Sent[]): void {
    if (source.readyState !== LocalEventSource.CONNECTING) return;
    this.sources.add(source);
    source.onClose(() => this.sources.delete(source));
    source.opened();
    for (const sent of initial) source.deliver(sent);
  }

  publish(sent: Sent): void {
    for (const source of [...this.sources]) source.deliver(sent);
  }

  count(): number {
    return this.sources.size;
  }
}
