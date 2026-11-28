import type { SceneVisual } from "../presentation.js";
import { frameAt, sceneOfPoint, type Show, type StageLayout } from "./frame.js";
import { nextPlayablePoint, pointIndexAt, segmentIndexAt } from "./timeline.js";

export interface AheadScene {
  pointIndex: number;
  visual: SceneVisual;
  layout: StageLayout;
}

export function aheadScene(show: Show, time: number): AheadScene | null {
  const { timeline } = show;
  const segment = timeline.segments[segmentIndexAt(timeline, time)];
  if (!segment || time < segment.end) return null;
  const next = nextPlayablePoint(timeline, segment.pointIndex);
  const point = next === null ? undefined : show.points[next];
  const range = next === null ? undefined : timeline.points[next];
  const scene = point ? sceneOfPoint(point) : null;
  if (next === null || !scene || !range) return null;
  return { pointIndex: next, visual: scene.visual, layout: frameAt(show, range.start).layout };
}

export function keepAhead(show: Show, kept: number, time: number): boolean {
  const current = pointIndexAt(show.timeline, time);
  return current === kept || nextPlayablePoint(show.timeline, current) === kept;
}
