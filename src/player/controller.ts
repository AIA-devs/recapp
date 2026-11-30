import type { Timeline } from "../presentation.js";
import type { Clock, Leader } from "./clock.js";
import { answerPoints, clampTime, mainEnd, nextBeatTime, nextPointTime, previousBeatTime, previousPointTime } from "./timeline.js";

export type PlayerStatus = "loading" | "paused" | "playing" | "ended";

export interface PlayerState {
  time: number;
  status: PlayerStatus;
  answering?: number;
  held?: boolean;
  preparing?: boolean;
}

export interface AnswerOptions {
  wait?: boolean;
  resume?: boolean;
}

interface Excursion {
  pointIndex: number;
  start: number;
  end: number;
  back: number;
  resume: boolean;
  wait: boolean;
  held: boolean;
}

export interface PlayerOptions {
  time?: number;
  loading?: boolean;
}

export class PlayerController {
  private state: PlayerState;
  private loading: boolean;
  private excursion: Excursion | null = null;
  private waiting = false;
  private readonly finished = new Set<(pointIndex: number) => void>();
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

  get end(): number {
    return mainEnd(this.timeline);
  }

  get limit(): number | null {
    const prepared = this.timeline.prepared;
    return prepared === undefined || prepared >= this.end ? null : Math.max(0, prepared - 1);
  }

  get goesOn(): boolean {
    return this.clock.playing() || this.waiting;
  }

  private atLimit(): boolean {
    const limit = this.limit;
    return limit !== null && !this.excursion && this.clock.now() >= limit;
  }

  get returnTime(): number | null {
    return this.excursion?.back ?? null;
  }

  readonly onAnswered = (listener: (pointIndex: number) => void): (() => void) => {
    this.finished.add(listener);
    return () => {
      this.finished.delete(listener);
    };
  };

  answer(pointIndex: number, options: AnswerOptions = {}): void {
    const range = this.timeline.points[pointIndex];
    if (this.loading || !range || range.end <= range.start || range.start < this.end) return;
    if (this.timeline.prepared !== undefined && range.start >= this.timeline.prepared) return;
    const back = this.excursion ? this.excursion.back : Math.min(this.end, this.clock.now());
    this.excursion = { pointIndex, start: range.start, end: range.end, back, resume: options.resume ?? back < this.end, wait: options.wait ?? false, held: false };
    this.clock.seek(range.start);
    this.clock.play();
    this.update();
  }

  leaveAnswer(play = false): void {
    if (!this.excursion) return;
    this.finish(play);
  }

  play(): void {
    if (this.loading || this.clock.playing()) return;
    if (this.excursion?.held) {
      this.finish(true);
      return;
    }
    if (this.atLimit()) {
      this.waiting = true;
      this.update();
      return;
    }
    if (!this.excursion && this.clock.now() >= this.end) this.clock.seek(0);
    this.clock.play();
    this.update();
  }

  pause(): void {
    this.waiting = false;
    this.clock.pause();
    this.update();
  }

  follow(leader: Leader | null): void {
    this.clock.follow(leader);
  }

  setRate(rate: number): void {
    this.clock.speed(rate);
  }

  toggle(): void {
    if (this.clock.playing() || this.waiting) this.pause();
    else this.play();
  }

  seek(time: number): void {
    const excursion = this.excursion;
    if (excursion && Number.isFinite(time) && time >= excursion.start && time <= excursion.end) {
      excursion.held = excursion.held && time >= excursion.end - 1;
      this.clock.seek(time);
    } else {
      const pointIndex = this.answerAt(time);
      const range = pointIndex === null ? undefined : this.timeline.points[pointIndex];
      if (pointIndex !== null && range) {
        const back = excursion ? excursion.back : Math.min(this.end, this.clock.now());
        this.excursion = { pointIndex, start: range.start, end: range.end, back, resume: back < this.end, wait: false, held: false };
        this.clock.seek(time);
      } else {
        this.excursion = null;
        this.clock.seek(Math.min(clampTime(this.timeline, time), this.limit ?? Infinity));
        if (this.waiting && !this.atLimit()) {
          this.waiting = false;
          if (!this.loading) this.clock.play();
        }
      }
    }
    this.update();
  }

  private answerAt(time: number): number | null {
    if (!Number.isFinite(time) || time <= this.end) return null;
    return answerPoints(this.timeline).find((index) => {
      const range = this.timeline.points[index];
      return range !== undefined && time >= range.start && time < range.end;
    }) ?? null;
  }

  playFrom(time: number): void {
    this.seek(time);
    this.play();
  }

  playPoint(pointIndex: number): void {
    const range = this.timeline.points[pointIndex];
    if (range && range.start >= this.end && this.end < this.timeline.duration) return this.answer(pointIndex);
    if (range && range.end > range.start) this.playFrom(range.start);
  }

  nextBeat(): void {
    const time = nextBeatTime(this.timeline, this.clock.now());
    if (time !== null && (!this.excursion || time < this.excursion.end)) this.seek(time);
  }

  previousBeat(): void {
    this.seek(previousBeatTime(this.timeline, this.clock.now()));
  }

  nextPoint(): void {
    const time = nextPointTime(this.timeline, this.clock.now());
    if (time !== null) this.seek(time);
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
    const excursion = this.excursion;
    if (excursion && time >= excursion.end) {
      if (!excursion.wait) return this.finish(excursion.resume);
      excursion.held = true;
      this.clock.seek(Math.max(excursion.start, excursion.end - 1));
      this.clock.pause();
      this.update();
      for (const listener of [...this.finished]) listener(excursion.pointIndex);
      return;
    }
    const limit = this.limit;
    if (!excursion && limit !== null && time >= limit) {
      this.clock.seek(limit);
      this.clock.pause();
      this.waiting = true;
    } else if (!excursion && time >= this.end) {
      this.clock.seek(this.end);
      this.clock.pause();
    }
    this.update();
  }

  private finish(play: boolean): void {
    const excursion = this.excursion;
    if (!excursion) return;
    this.excursion = null;
    this.clock.pause();
    this.clock.seek(clampTime(this.timeline, excursion.back));
    if (play && excursion.back < this.end && !this.loading) this.clock.play();
    this.update();
    if (!excursion.held) for (const listener of [...this.finished]) listener(excursion.pointIndex);
  }

  private compute(): PlayerState {
    const time = this.clock.now();
    let status: PlayerStatus = "paused";
    const preparing = this.waiting && !this.excursion;
    if (this.clock.playing()) status = "playing";
    else if (this.loading || preparing) status = "loading";
    else if (!this.excursion && time >= this.end) status = "ended";
    const excursion = this.excursion;
    if (!excursion) return preparing && !this.loading ? { time, status, preparing: true } : { time, status };
    return excursion.held ? { time, status, answering: excursion.pointIndex, held: true } : { time, status, answering: excursion.pointIndex };
  }

  private update(): void {
    const next = this.compute();
    if (next.time === this.state.time && next.status === this.state.status && next.answering === this.state.answering && next.held === this.state.held && next.preparing === this.state.preparing) return;
    this.state = next;
    for (const listener of [...this.listeners]) listener();
  }
}
