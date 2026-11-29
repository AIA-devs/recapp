import type { Point, Segment, Timeline } from "../presentation.js";
import { segmentPace } from "./pace.js";

export const BEAT_RESTART_MS = 600;
export const POINT_RESTART_MS = 1500;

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

export function clipStart(segment: Pick<Segment, "start" | "leadMs">): number {
  return segment.start + (segment.leadMs ?? 0);
}

export function mainEnd(timeline: Pick<Timeline, "duration" | "main">): number {
  return timeline.main ?? timeline.duration;
}

export function clampTime(timeline: Timeline, time: number): number {
  if (!Number.isFinite(time)) return 0;
  return Math.min(mainEnd(timeline), Math.max(0, time));
}

export function answerPoints(timeline: Timeline): number[] {
  const end = mainEnd(timeline);
  return timeline.points.flatMap((range, index) => (range.end > range.start && range.start >= end && end < timeline.duration ? [index] : []));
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
  const end = mainEnd(timeline);
  return timeline.points.flatMap((range, index) => (range.end > range.start && (range.start < end || end >= timeline.duration) ? [index] : []));
}

export function nextPlayablePoint(timeline: Timeline, pointIndex: number): number | null {
  return playablePoints(timeline).find((index) => index > pointIndex) ?? null;
}

function previousPlayablePoint(timeline: Timeline, pointIndex: number): number | null {
  const earlier = playablePoints(timeline).filter((index) => index < pointIndex);
  return earlier[earlier.length - 1] ?? null;
}

export function nextBeatTime(timeline: Timeline, time: number): number | null {
  const index = segmentIndexAt(timeline, time);
  if (index + 1 >= timeline.segments.length) return null;
  const next = segmentAt(timeline, index + 1).start;
  return next < mainEnd(timeline) || time >= mainEnd(timeline) ? next : null;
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

export function swapTime(points: readonly Point[], segment: Segment): number {
  const beat = points[segment.pointIndex]?.beats[segment.beatIndex];
  return beat ? segment.start + segmentPace(beat, segment).swapAt : segment.start;
}

export function marksOf(timeline: Timeline, points: readonly Point[]): Marks {
  return {
    chapters: playablePoints(timeline).map((pointIndex) => ({ pointIndex, start: pointRange(timeline, pointIndex).start, end: pointRange(timeline, pointIndex).end })),
    snapshots: timeline.segments
      .filter((segment) => segment.kind === "do" && (segment.start < mainEnd(timeline) || mainEnd(timeline) >= timeline.duration))
      .map((segment) => ({ time: swapTime(points, segment), failed: segment.failed })),
  };
}

export function timeFromQuery(search: string, timeline: Timeline): number {
  const raw = new URLSearchParams(search).get("t");
  if (raw === null || raw.trim() === "") return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(mainEnd(timeline), Math.round(value));
}

export function queryWithTime(search: string, time: number): string {
  const params = new URLSearchParams(search);
  const rounded = Math.max(0, Math.round(time));
  if (rounded === 0) params.delete("t");
  else params.set("t", String(rounded));
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}
