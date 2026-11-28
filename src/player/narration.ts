import type { Timeline } from "../presentation.js";

export const DRIFT_MS = 150;
export const SETTLE_MS = 400;
export const FIRST_LEAD_MS = 80;
export const MAX_LEAD_MS = 400;
const LEARN_RATE = 0.8;
export const SEEK_SHARE = 0.5;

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

export interface Finished {
  file: string;
  start: number;
  position: number;
}

export interface Heard {
  file: string | null;
  position: number;
  playing: boolean;
  finished?: Finished | null;
}

export interface Wanted {
  time: number;
  audible: boolean;
}

export type AudioStep = { kind: "none" } | { kind: "stop" } | { kind: "start"; file: string; at: number; start: number } | { kind: "correct"; at: number };

export function audioStep(clips: readonly ClipMark[], wanted: Wanted, heard: Heard, sinceChange = Number.POSITIVE_INFINITY, lead = 0): AudioStep {
  if (!wanted.audible) return heard.playing ? { kind: "stop" } : { kind: "none" };
  const now = clipAt(clips, wanted.time);
  if (now && heard.playing && heard.file === now.clip.file) {
    if (sinceChange >= SETTLE_MS && Math.abs(heard.position - now.offset) > DRIFT_MS) return { kind: "correct", at: Math.min(now.offset + lead, now.clip.durationMs) };
    return { kind: "none" };
  }
  const soon = clipAt(clips, wanted.time + lead) ?? now;
  if (!soon) return heard.playing ? { kind: "stop" } : { kind: "none" };
  if (heard.playing && heard.file === soon.clip.file) return { kind: "none" };
  if (playedToEnd(heard.finished, soon)) return { kind: "none" };
  return { kind: "start", file: soon.clip.file, at: soon.offset, start: soon.clip.start };
}

// A recording often ends a little before its beat does (its decoded length is shorter than the measured one). Starting it
// again there would play its first word: an ended element seeks to 0 on play.
function playedToEnd(finished: Finished | null | undefined, wanted: ClipMoment): boolean {
  return !!finished && finished.file === wanted.clip.file && finished.start === Math.round(wanted.clip.start) && wanted.offset >= finished.position - DRIFT_MS;
}

// Where to put a recording that is `behind` ms behind the clock once it has settled: a little ahead when it is late, since
// the seek takes time, and on the clock when it is early, never behind it.
export function nudgedTo(offset: number, behind: number, durationMs: number): number {
  return Math.min(offset + Math.max(0, behind) * SEEK_SHARE, durationMs);
}

export function learnedLead(lead: number, behind: number): number {
  return Math.round(Math.min(MAX_LEAD_MS, Math.max(0, lead + behind * LEARN_RATE)));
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
