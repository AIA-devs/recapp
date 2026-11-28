import type { Moment } from "../ask/types.js";
import type { Frame, Show } from "../player/frame.js";
import { playablePoints } from "../player/timeline.js";

export function momentOf(show: Show, frame: Frame): Moment {
  const duration = Math.floor(show.timeline.duration);
  const time = Math.min(duration, Math.max(0, Math.round(frame.time)));
  const picture = frame.picture;
  if (!picture) return { time, pointIndex: frame.pointIndex, beatIndex: frame.beatIndex, snapshotId: null, url: null };
  const snapshotId = picture.before ? (show.timeline.segments[frame.segmentIndex - 1]?.snapshotId ?? null) : picture.snapshotId;
  return { time, pointIndex: frame.pointIndex, beatIndex: frame.beatIndex, snapshotId, url: picture.url };
}

export interface MomentPlace {
  number: number | null;
  title: string;
}

export function placeOf(show: Show, pointIndex: number): MomentPlace {
  const position = playablePoints(show.timeline).indexOf(pointIndex);
  return { number: position === -1 ? null : position + 1, title: show.points[pointIndex]?.title ?? "" };
}
