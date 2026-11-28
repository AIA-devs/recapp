import type { Timeline } from "../presentation.js";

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
