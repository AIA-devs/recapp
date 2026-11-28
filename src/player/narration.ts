import type { Timeline } from "../presentation.js";

export const DRIFT_MS = 150;
export const SETTLE_MS = 400;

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
    segment.clip && segment.clip.durationMs > 0 ? [{ segmentIndex, file: segment.clip.file, start: segment.start, durationMs: segment.clip.durationMs }] : [],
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

export interface Heard {
  file: string | null;
  position: number;
  playing: boolean;
}

export interface Wanted {
  time: number;
  audible: boolean;
}

export type AudioStep = { kind: "none" } | { kind: "stop" } | { kind: "start"; file: string; at: number } | { kind: "correct"; at: number };

export function audioStep(clips: readonly ClipMark[], wanted: Wanted, heard: Heard, sinceChange = Number.POSITIVE_INFINITY): AudioStep {
  const target = wanted.audible ? clipAt(clips, wanted.time) : null;
  if (!target) return heard.playing ? { kind: "stop" } : { kind: "none" };
  if (heard.file !== target.clip.file || !heard.playing) return { kind: "start", file: target.clip.file, at: target.offset };
  if (sinceChange >= SETTLE_MS && Math.abs(heard.position - target.offset) > DRIFT_MS) return { kind: "correct", at: target.offset };
  return { kind: "none" };
}

export interface Audibility {
  playing: boolean;
  live: boolean;
  leftShow: boolean;
  blocked: boolean;
}

export function audible(state: Audibility): boolean {
  return state.playing && !state.live && !state.leftShow && !state.blocked;
}
