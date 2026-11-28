import type { Timeline } from "../presentation.js";
import { cueIndexAt, type Show } from "./frame.js";
import { segmentIndexAt } from "./timeline.js";

export const HEARD_ENOUGH_MS = 1500;

export interface BeatPlace {
  pointIndex: number;
  beatIndex: number;
}

export function timeOfBeat(timeline: Timeline, place: BeatPlace): number {
  const segment = timeline.segments.find((candidate) => candidate.pointIndex === place.pointIndex && candidate.beatIndex === place.beatIndex);
  if (segment) return segment.start;
  const point = timeline.points[place.pointIndex];
  return point ? point.start : 0;
}

export function resumeMoment(show: Pick<Show, "timeline" | "cues" | "firstCue">, time: number): number {
  const { timeline, cues } = show;
  if (timeline.segments.length === 0) return time;
  const cueIndex = cueIndexAt(show as Show, segmentIndexAt(timeline, time), time);
  const cue = cues[cueIndex];
  if (!cue || cue.start > time) return time;
  if (time - cue.start >= HEARD_ENOUGH_MS) return cue.start;
  const before = cues[cueIndex - 1];
  const pointOf = (segmentIndex: number) => timeline.segments[segmentIndex]?.pointIndex;
  return before && pointOf(before.segmentIndex) === pointOf(cue.segmentIndex) ? before.start : cue.start;
}
