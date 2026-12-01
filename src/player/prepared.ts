import type { Failure, Presentation, Snapshot, Timeline } from "../presentation.js";

export interface Shown {
  presentation: Presentation;
  timeline: Timeline;
  snapshots: readonly Snapshot[];
  failures: readonly Failure[];
}

export function preparedPoints(timeline: Pick<Timeline, "prepared" | "points">): number {
  const prepared = timeline.prepared;
  if (prepared === undefined) return timeline.points.length;
  return timeline.points.filter((range) => range.start < prepared).length;
}

export function shownPart(show: Shown): unknown[] {
  const { presentation, timeline, snapshots, failures } = show;
  if (timeline.prepared === undefined) return [presentation, timeline, snapshots, failures];
  const count = preparedPoints(timeline);
  const inside = (entry: { pointIndex: number }) => entry.pointIndex < count;
  return [timeline.prepared, presentation.points.slice(0, count), timeline.segments.filter(inside), snapshots.filter(inside), failures.filter(inside)];
}
