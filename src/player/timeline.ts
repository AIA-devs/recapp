import type { Segment, Timeline } from "../presentation.js";

export const SWAP_AT = 0.72;
export const BEAT_RESTART_MS = 600;
export const POINT_RESTART_MS = 1500;
export const POINT_REST_MS = 1;

function segmentAt(timeline: Timeline, index: number): Segment {
  const segment = timeline.segments[index];
  if (!segment) throw new Error(`The timeline has no segment ${index}`);
  return segment;
}

function pointRange(timeline: Timeline, index: number): { start: number; end: number } {
  const range = timeline.points[index];
  if (!range) throw new Error(`The timeline has no point ${index}`);
  return range;
}

export function clampTime(timeline: Timeline, time: number): number {
  if (!Number.isFinite(time)) return 0;
  return Math.min(timeline.duration, Math.max(0, time));
}

export function segmentIndexAt(timeline: Timeline, time: number): number {
  const { segments } = timeline;
  let low = 0;
  let high = segments.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (time >= segmentAt(timeline, middle).start) low = middle;
    else high = middle - 1;
  }
  return low;
}

export function pointIndexAt(timeline: Timeline, time: number): number {
  return segmentAt(timeline, segmentIndexAt(timeline, time)).pointIndex;
}

export function playablePoints(timeline: Timeline): number[] {
  return timeline.points.flatMap((range, index) => (range.end > range.start ? [index] : []));
}

export function nextPlayablePoint(timeline: Timeline, pointIndex: number): number | null {
  return playablePoints(timeline).find((index) => index > pointIndex) ?? null;
}

function previousPlayablePoint(timeline: Timeline, pointIndex: number): number | null {
  const earlier = playablePoints(timeline).filter((index) => index < pointIndex);
  return earlier[earlier.length - 1] ?? null;
}

export function restMoment(timeline: Timeline, pointIndex: number): number {
  return nextPlayablePoint(timeline, pointIndex) === null ? timeline.duration : Math.round(pointRange(timeline, pointIndex).end) - POINT_REST_MS;
}

export function pointWaitingAt(timeline: Timeline, time: number): number | null {
  for (const index of playablePoints(timeline)) {
    if (nextPlayablePoint(timeline, index) !== null && time === restMoment(timeline, index)) return index;
  }
  return null;
}

export function nextBeatTime(timeline: Timeline, time: number): number | null {
  const index = segmentIndexAt(timeline, time);
  return index + 1 < timeline.segments.length ? segmentAt(timeline, index + 1).start : null;
}

export function previousBeatTime(timeline: Timeline, time: number): number {
  const index = segmentIndexAt(timeline, time);
  const start = segmentAt(timeline, index).start;
  return time - start > BEAT_RESTART_MS || index === 0 ? start : segmentAt(timeline, index - 1).start;
}

export function nextPointTime(timeline: Timeline, time: number): number | null {
  const next = nextPlayablePoint(timeline, pointIndexAt(timeline, time));
  return next === null ? null : pointRange(timeline, next).start;
}

export function previousPointTime(timeline: Timeline, time: number): number {
  const index = pointIndexAt(timeline, time);
  const start = pointRange(timeline, index).start;
  const previous = previousPlayablePoint(timeline, index);
  return time - start > POINT_RESTART_MS || previous === null ? start : pointRange(timeline, previous).start;
}

export interface ChapterMark {
  pointIndex: number;
  start: number;
  end: number;
}

export interface SnapshotMark {
  time: number;
  failed: boolean;
}

export interface Marks {
  chapters: ChapterMark[];
  snapshots: SnapshotMark[];
}

export function marksOf(timeline: Timeline): Marks {
  return {
    chapters: playablePoints(timeline).map((pointIndex) => ({ pointIndex, start: pointRange(timeline, pointIndex).start, end: pointRange(timeline, pointIndex).end })),
    snapshots: timeline.segments
      .filter((segment) => segment.kind === "do")
      .map((segment) => ({ time: segment.start + (segment.end - segment.start) * SWAP_AT, failed: segment.failed })),
  };
}

export function timeFromQuery(search: string, timeline: Timeline): number {
  const raw = new URLSearchParams(search).get("t");
  if (raw === null || raw.trim() === "") return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(timeline.duration, Math.round(value));
}

export function queryWithTime(search: string, time: number): string {
  const params = new URLSearchParams(search);
  const rounded = Math.max(0, Math.round(time));
  if (rounded === 0) params.delete("t");
  else params.set("t", String(rounded));
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}
