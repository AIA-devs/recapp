import type { LibraryStep, MountedVisual } from "../product/library";

export interface TransportOptions {
  hold: number;
  autoplay: boolean;
  loop: boolean;
}

export const DEFAULT_HOLD_MS = 900;

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export class Transport {
  hold: number;
  autoplay: boolean;
  loop: boolean;
  private base = 0;
  private since: number | null;
  private rateValue = 1;
  private versionValue = 0;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly mounted: MountedVisual,
    private readonly now: () => number,
    options: Partial<TransportOptions> = {},
  ) {
    this.hold = options.hold ?? DEFAULT_HOLD_MS;
    this.autoplay = options.autoplay ?? true;
    this.loop = options.loop ?? false;
    this.since = mounted.viz.paused ? null : now();
  }

  get steps(): readonly LibraryStep[] {
    return this.mounted.viz.steps;
  }

  get step(): number {
    return this.mounted.viz.step;
  }

  get last(): number {
    return this.steps.length - 1;
  }

  get playing(): boolean {
    return !this.mounted.viz.paused;
  }

  get rate(): number {
    return this.rateValue;
  }

  runOf(step: number = this.step): number {
    return step < 0 ? 0 : (this.steps[step]?.minMs ?? 0);
  }

  time(): number {
    return this.step < 0 ? 0 : this.mirror();
  }

  private drawn(): number {
    const viz = this.mounted.viz;
    const at = typeof viz.clock === "function" ? viz.clock() : null;
    return at !== null && at < this.runOf() ? at : this.mirror();
  }

  private mirror(): number {
    return this.base + (this.since === null ? 0 : (this.now() - this.since) * this.rateValue);
  }

  private restart(base: number, running: boolean): void {
    this.base = base;
    this.since = running ? this.now() : null;
  }

  get version(): number {
    return this.versionValue;
  }

  private changed(): void {
    this.versionValue += 1;
    for (const listener of [...this.listeners]) listener();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  playStep(step: number): void {
    if (this.last < 0) return;
    const viz = this.mounted.viz;
    const target = clamp(step, 0, this.last);
    if (viz.step === target) this.mounted.goTo(target - 1, { animate: false });
    this.mounted.goTo(target, { animate: true });
    if (viz.paused) viz.resume();
    this.restart(0, true);
    this.changed();
  }

  settle(step: number): void {
    const target = clamp(step, -1, this.last);
    const end = this.runOf(target);
    this.mounted.viz.seek(target, end);
    this.restart(end, false);
    this.changed();
  }

  seek(ms: number): void {
    if (this.step < 0) return;
    const at = Math.max(0, ms);
    this.mounted.viz.seek(this.step, at);
    this.restart(at, false);
    this.changed();
  }

  pause(): void {
    if (!this.playing) return;
    this.mounted.viz.pause();
    const at = this.step < 0 ? 0 : this.drawn();
    this.restart(at, false);
    this.changed();
  }

  play(): void {
    if (this.last < 0) return;
    if (this.step < 0) return this.playStep(0);
    const done = this.time() >= this.runOf();
    if (done && this.autoplay) return this.playStep(this.step < this.last ? this.step + 1 : 0);
    if (this.playing) return;
    const at = this.time();
    this.mounted.viz.resume();
    this.restart(at, true);
    this.changed();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  next(): void {
    if (this.step < this.last) this.playStep(this.step + 1);
  }

  back(): void {
    if (this.step >= 0) this.settle(this.step - 1);
  }

  replay(): void {
    this.playStep(Math.max(this.step, 0));
  }

  setRate(rate: number): void {
    const at = this.mirror();
    this.mounted.viz.setRate(rate);
    this.rateValue = rate;
    this.restart(at, this.since !== null);
    this.changed();
  }

  tick(): boolean {
    if (!this.playing || !this.autoplay || this.last < 0) return false;
    if (this.step < 0) {
      if (this.mirror() < this.hold) return false;
      this.playStep(0);
      return true;
    }
    if (this.time() < this.runOf() + this.hold) return false;
    if (this.step < this.last) {
      this.playStep(this.step + 1);
      return true;
    }
    if (!this.loop) return false;
    this.mounted.goTo(-1, { animate: false });
    if (this.mounted.viz.paused) this.mounted.viz.resume();
    this.restart(0, true);
    this.changed();
    return true;
  }
}
