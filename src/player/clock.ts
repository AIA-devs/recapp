export interface Clock {
  now(): number;
  playing(): boolean;
  play(): void;
  pause(): void;
  seek(time: number): void;
  tick(listener: (time: number) => void): () => void;
  stopped(listener: () => void): () => void;
  follow(leader: Leader | null): void;
  speed(rate: number): void;
}

export interface Leader {
  next(time: number, step: number, now: number): number;
  stop(): void;
}

export interface FrameScheduler {
  now(): number;
  request(callback: (now: number) => void): number;
  cancel(handle: number): void;
}

export const MAX_FRAME_STEP_MS = 250;

export class FrameClock implements Clock {
  private time = 0;
  private running = false;
  private last = 0;
  private handle: number | null = null;
  private leader: Leader | null = null;
  private rate = 1;
  private readonly ticks = new Set<(time: number) => void>();
  private readonly stops = new Set<() => void>();

  constructor(
    private readonly scheduler: FrameScheduler,
    private readonly maxStepMs = MAX_FRAME_STEP_MS,
  ) {}

  now(): number {
    return this.time;
  }

  playing(): boolean {
    return this.running;
  }

  play(): void {
    if (this.running) return;
    this.running = true;
    this.last = this.scheduler.now();
    this.handle = this.scheduler.request(this.frame);
  }

  pause(): void {
    const wasRunning = this.running;
    this.running = false;
    if (this.handle !== null) this.scheduler.cancel(this.handle);
    this.handle = null;
    if (wasRunning) this.leader?.stop();
    if (wasRunning) for (const listener of [...this.stops]) listener();
  }

  seek(time: number): void {
    this.time = time;
    this.last = this.scheduler.now();
  }

  tick(listener: (time: number) => void): () => void {
    this.ticks.add(listener);
    return () => {
      this.ticks.delete(listener);
    };
  }

  stopped(listener: () => void): () => void {
    this.stops.add(listener);
    return () => {
      this.stops.delete(listener);
    };
  }

  follow(leader: Leader | null): void {
    if (this.running) this.leader?.stop();
    this.leader = leader;
  }

  speed(rate: number): void {
    this.rate = Number.isFinite(rate) && rate > 0 ? rate : 1;
  }

  private readonly frame = (now: number): void => {
    this.handle = null;
    if (!this.running) return;
    const step = Math.min(this.maxStepMs, Math.max(0, now - this.last)) * this.rate;
    this.last = now;
    this.time = this.leader ? this.leader.next(this.time, step, now) : this.time + step;
    for (const listener of [...this.ticks]) listener(this.time);
    if (this.running && this.handle === null) this.handle = this.scheduler.request(this.frame);
  };
}
