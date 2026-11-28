export const DEBUG_PARAMETER = "debug";
export const DEBUG_NARRATION = "narration";
export const NARRATION_LOG_ROUTE = "/api/debug/narration";
export const BATCH_SIZE = 50;
export const MAX_BATCH = 200;
export const FLUSH_EVERY_MS = 2000;
export const MAX_WAITING = 2000;

export type LogValue = string | number | boolean | null;
export type LogEntry = { t: number; kind: string } & Record<string, LogValue>;

export function narrationDebugAsked(search: string, remembered: string | null): boolean {
  return new URLSearchParams(search).get(DEBUG_PARAMETER) === DEBUG_NARRATION || remembered === DEBUG_NARRATION;
}

export class LogBatch {
  private entries: LogEntry[] = [];
  private dropped = 0;
  private closed = false;
  private flushed: number;

  constructor(now: number) {
    this.flushed = now;
  }

  get waiting(): number {
    return this.entries.length;
  }

  add(entry: LogEntry): void {
    if (this.closed) return;
    if (this.entries.length >= MAX_WAITING) {
      this.entries.shift();
      this.dropped++;
    }
    this.entries.push(entry);
  }

  take(now: number, force = false): LogEntry[] | null {
    if (this.closed || this.entries.length === 0) return null;
    if (!force && this.entries.length < BATCH_SIZE && now - this.flushed < FLUSH_EVERY_MS) return null;
    this.flushed = now;
    const batch = this.entries.splice(0, MAX_BATCH);
    if (this.dropped > 0) {
      batch.unshift({ t: batch[0]?.t ?? 0, kind: "dropped", count: this.dropped });
      this.dropped = 0;
    }
    return batch;
  }

  close(): void {
    this.closed = true;
    this.entries = [];
  }
}
