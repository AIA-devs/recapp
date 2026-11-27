import type { Timeline } from "../presentation.js";
import type { Clock } from "./clock.js";
import {
  clampTime,
  nextBeatTime,
  nextPlayablePoint,
  nextPointTime,
  pointIndexAt,
  pointWaitingAt,
  previousBeatTime,
  previousPointTime,
  restMoment,
} from "./timeline.js";

export type PlayerStatus = "loading" | "paused" | "playing" | "waiting" | "ended";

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
  private from: number;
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
    this.from = clock.now();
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
    const waiting = pointWaitingAt(this.timeline, this.clock.now());
    const next = waiting === null ? null : nextPlayablePoint(this.timeline, waiting);
    const range = next === null ? undefined : this.timeline.points[next];
    if (range) this.clock.seek(range.start);
    else if (this.clock.now() >= this.timeline.duration) this.clock.seek(0);
    this.from = this.clock.now();
    this.clock.play();
    this.update();
  }

  pause(): void {
    this.clock.pause();
    this.update();
  }

  toggle(): void {
    if (this.clock.playing()) this.pause();
    else this.play();
  }

  proceed(): void {
    if (this.state.status === "waiting") this.play();
  }

  seek(time: number): void {
    this.clock.seek(clampTime(this.timeline, time));
    this.from = this.clock.now();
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
    this.from = this.clock.now();
    this.update();
  }

  private onTick(time: number): void {
    if (!this.clock.playing()) return;
    const pointIndex = pointIndexAt(this.timeline, this.from);
    const range = this.timeline.points[pointIndex];
    if (range && time >= range.end) {
      this.clock.seek(restMoment(this.timeline, pointIndex));
      this.clock.pause();
    }
    this.from = this.clock.now();
    this.update();
  }

  private compute(): PlayerState {
    const time = this.clock.now();
    let status: PlayerStatus = "paused";
    if (this.clock.playing()) status = "playing";
    else if (this.loading) status = "loading";
    else if (pointWaitingAt(this.timeline, time) !== null) status = "waiting";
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
