import type { Timeline } from "../presentation.js";

export const DRIFT_MS = 150;

export interface ClipMark {
  segmentIndex: number;
  file: string;
  start: number;
  durationMs: number;
}

export interface ClipMoment {
  clip: ClipMark;
  offset: number;
}

export function clipsOf(timeline: Timeline): ClipMark[] {
  return timeline.segments.flatMap((segment, segmentIndex) =>
    segment.clip && segment.clip.durationMs > 0 ? [{ segmentIndex, file: segment.clip.file, start: segment.start + (segment.leadMs ?? 0), durationMs: segment.clip.durationMs }] : [],
  );
}

export function recordingFiles(timeline: Timeline): string[] {
  return [...new Set(clipsOf(timeline).map((clip) => clip.file))];
}

export function clipAt(clips: readonly ClipMark[], time: number): ClipMoment | null {
  let low = 0;
  let high = clips.length - 1;
  let found: ClipMark | null = null;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const clip = clips[middle];
    if (!clip) break;
    if (clip.start <= time) {
      found = clip;
      low = middle + 1;
    } else high = middle - 1;
  }
  if (!found) return null;
  const offset = time - found.start;
  return offset < found.durationMs ? { clip: found, offset } : null;
}

export type PlaceReason = "start" | "join" | "far";

export interface Voice {
  position(): number;
  paused(): boolean;
  ended(): boolean;
  play(): void;
  pause(): void;
  place(ms: number): void;
}

export type NarrationNote =
  | { kind: "begin"; clip: ClipMark; offset: number; placed: boolean; why: PlaceReason }
  | { kind: "place"; clip: ClipMark; from: number; to: number; why: PlaceReason }
  | { kind: "resume"; clip: ClipMark; position: number }
  | { kind: "pause"; clip: ClipMark; position: number }
  | { kind: "end"; clip: ClipMark; position: number }
  | { kind: "stopped"; clip: ClipMark; position: number };

interface Engaged {
  clip: ClipMark;
  voice: Voice;
  heard: number;
  stuckSince: number | null;
  following: boolean;
  held: boolean;
}

export const HOLD_MS = 1000;
export const FAR_MS = 500;

export class Narrator {
  private engaged: Engaged | null = null;
  private finished: number | null = null;
  private last: number | null = null;
  private allowed = true;

  constructor(
    private readonly clips: readonly ClipMark[],
    private readonly voiceFor: (file: string) => Voice | null,
    private readonly note: (note: NarrationNote) => void = () => {},
  ) {}

  current(): ClipMark | null {
    return this.engaged?.clip ?? null;
  }

  allow(allowed: boolean): void {
    this.allowed = allowed;
    if (!allowed) this.hush();
  }

  stop(): void {
    this.hush();
  }

  wake(time: number, now: number): void {
    if (this.next(time, 0, now) !== time) this.last = time;
  }

  next(time: number, step: number, now: number): number {
    if (this.last !== null && time !== this.last) this.moved();
    const free = time + step;
    if (!this.allowed) {
      this.release();
      return this.went(free);
    }
    const engaged = this.engaged;
    if (engaged) {
      const led = this.lead(engaged, time, free, now);
      if (led !== null) return this.went(led);
    }
    const inside = clipAt(this.clips, time);
    if (inside && this.finished !== inside.clip.start && this.begin(inside.clip, inside.offset, inside.offset === 0 ? "start" : "join", now)) return this.went(time);
    const coming = this.clips.find((clip) => clip.start > time && clip.start <= free);
    if (coming && this.begin(coming, 0, "start", now)) return this.went(coming.start);
    return this.went(free);
  }

  private lead(engaged: Engaged, time: number, free: number, now: number): number | null {
    const { clip, voice } = engaged;
    if (voice.ended()) {
      this.note({ kind: "end", clip, position: voice.position() });
      this.finished = clip.start;
      this.engaged = null;
      return null;
    }
    if (engaged.held) {
      engaged.held = false;
      engaged.following = false;
      engaged.heard = voice.position();
      engaged.stuckSince = now;
      voice.play();
      this.note({ kind: "resume", clip, position: engaged.heard });
      return time;
    }
    if (voice.paused() && engaged.following) {
      engaged.held = true;
      this.note({ kind: "stopped", clip, position: voice.position() });
      return time;
    }
    const position = voice.position();
    if (position > engaged.heard) {
      engaged.heard = position;
      engaged.stuckSince = null;
      const sound = clip.start + position;
      if (sound < time - FAR_MS) {
        const inside = clipAt(this.clips, time);
        if (!inside || inside.clip.start !== clip.start) {
          this.release();
          return null;
        }
        this.note({ kind: "place", clip, from: position, to: inside.offset, why: "far" });
        voice.place(inside.offset);
        engaged.heard = inside.offset;
        engaged.following = false;
        engaged.stuckSince = now;
        return time;
      }
      engaged.following = true;
      return Math.min(sound, this.after(clip));
    }
    engaged.stuckSince ??= now;
    return now - engaged.stuckSince < HOLD_MS ? time : free;
  }

  private begin(clip: ClipMark, offset: number, why: PlaceReason, now: number): boolean {
    const voice = this.voiceFor(clip.file);
    if (!voice) return false;
    const placed = voice.ended() || Math.abs(voice.position() - offset) >= 1;
    this.note({ kind: "begin", clip, offset, placed, why });
    if (placed) voice.place(offset);
    voice.play();
    this.engaged = { clip, voice, heard: offset, stuckSince: now, following: false, held: false };
    return true;
  }

  private after(clip: ClipMark): number {
    return this.clips.find((other) => other.start > clip.start)?.start ?? Number.POSITIVE_INFINITY;
  }

  private moved(): void {
    this.release();
    this.finished = null;
  }

  private hush(): void {
    const engaged = this.engaged;
    if (!engaged || engaged.held) return;
    engaged.held = true;
    if (!engaged.voice.paused()) {
      engaged.voice.pause();
      this.note({ kind: "pause", clip: engaged.clip, position: engaged.voice.position() });
    }
  }

  private release(): void {
    const engaged = this.engaged;
    if (!engaged) return;
    if (!engaged.voice.paused()) {
      engaged.voice.pause();
      this.note({ kind: "pause", clip: engaged.clip, position: engaged.voice.position() });
    }
    this.engaged = null;
  }

  private went(time: number): number {
    this.last = time;
    return time;
  }
}
