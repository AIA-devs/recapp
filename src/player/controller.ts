import type { Timeline } from "../presentation.js";
import type { Clock, Leader } from "./clock.js";
import { clampTime, nextBeatTime, nextPointTime, previousBeatTime, previousPointTime } from "./timeline.js";

export type PlayerStatus = "loading" | "paused" | "playing" | "ended";

export interface PlayerState {
  time: number;
  status: PlayerStatus;
}

export interface PlayerOptions {
  time?: number;
  loading?: boolean;
}

export class PlayerController {
  private state: PlayerState;
  private loading: boolean;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribe: (() => void)[];

  constructor(
    readonly timeline: Timeline,
    private readonly clock: Clock,
    options: PlayerOptions = {},
  ) {
    this.loading = options.loading ?? false;
    clock.pause();
    clock.seek(clampTime(timeline, options.time ?? 0));
    this.unsubscribe = [clock.tick((time) => this.onTick(time)), clock.stopped(() => this.onStopped())];
    this.state = this.compute();
  }

  readonly getState = (): PlayerState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setLoading(loading: boolean): void {
    this.loading = loading;
    if (loading) this.clock.pause();
    this.update();
  }

  play(): void {
    if (this.loading || this.clock.playing()) return;
    if (this.clock.now() >= this.timeline.duration) this.clock.seek(0);
    this.clock.play();
    this.update();
  }

  pause(): void {
    this.clock.pause();
    this.update();
  }

  follow(leader: Leader | null): void {
    this.clock.follow(leader);
  }

  toggle(): void {
    if (this.clock.playing()) this.pause();
    else this.play();
  }

  seek(time: number): void {
    this.clock.seek(clampTime(this.timeline, time));
    this.update();
  }

  playFrom(time: number): void {
    this.seek(time);
    this.play();
  }

  playPoint(pointIndex: number): void {
    const range = this.timeline.points[pointIndex];
    if (range && range.end > range.start) this.playFrom(range.start);
  }

  nextBeat(): void {
    const time = nextBeatTime(this.timeline, this.clock.now());
    if (time !== null) this.seek(time);
  }

  previousBeat(): void {
    this.seek(previousBeatTime(this.timeline, this.clock.now()));
  }

  nextPoint(): void {
    const time = nextPointTime(this.timeline, this.clock.now());
    if (time !== null) this.playFrom(time);
  }

  previousPoint(): void {
    this.seek(previousPointTime(this.timeline, this.clock.now()));
  }

  destroy(): void {
    this.clock.pause();
    for (const stop of this.unsubscribe) stop();
    this.listeners.clear();
  }

  private onStopped(): void {
    this.update();
  }

  private onTick(time: number): void {
    if (!this.clock.playing()) return;
    if (time >= this.timeline.duration) {
      this.clock.seek(this.timeline.duration);
      this.clock.pause();
    }
    this.update();
  }

  private compute(): PlayerState {
    const time = this.clock.now();
    let status: PlayerStatus = "paused";
    if (this.clock.playing()) status = "playing";
    else if (this.loading) status = "loading";
    else if (time >= this.timeline.duration) status = "ended";
    return { time, status };
  }

  private update(): void {
    const next = this.compute();
    if (next.time === this.state.time && next.status === this.state.status) return;
    this.state = next;
    for (const listener of [...this.listeners]) listener();
  }
}
