import type { Moment } from "../ask/types.js";
import type { Frame, Show, StageLayout } from "../player/frame.js";
import { playablePoints } from "../player/timeline.js";
import type { DiagramPlace, SelectedElement } from "../player/visual.js";

export function momentOf(show: Show, frame: Frame, selected: SelectedElement | null = null, place: DiagramPlace | null = null, shown: StageLayout = frame.layout, onPage = false): Moment {
  const duration = Math.floor(show.timeline.duration);
  const time = Math.min(duration, Math.max(0, Math.round(frame.time)));
  const picture = frame.picture;
  const seen = frame.scene !== null && shown === "diagram";
  const opened = place && place.openPath.length > 0 && seen ? { openPath: place.openPath.map((node) => node.id) } : {};
  const chosen = { ...opened, ...(selected && seen ? { selected } : {}), ...(onPage && shown === "browser" ? { onPage: true as const } : {}) };
  if (!picture) return { time, pointIndex: frame.pointIndex, beatIndex: frame.beatIndex, snapshotId: null, url: null, ...chosen };
  const snapshotId = picture.before ? (show.timeline.segments[frame.segmentIndex - 1]?.snapshotId ?? null) : picture.snapshotId;
  return { time, pointIndex: frame.pointIndex, beatIndex: frame.beatIndex, snapshotId, url: picture.url, ...chosen };
}

export interface MomentPlace {
  number: number | null;
  title: string;
}

export function placeOf(show: Show, pointIndex: number): MomentPlace {
  const position = playablePoints(show.timeline).indexOf(pointIndex);
  return { number: position === -1 ? null : position + 1, title: show.points[pointIndex]?.title ?? "" };
}

export function insideOf(place: DiagramPlace | null): string | null {
  const open = place?.openPath ?? [];
  return open.length > 0 ? `inside ${open.map((node) => node.label).join(" › ")}` : null;
}

export function withChoices(at: Moment, now: Moment | null): Moment {
  const { time, pointIndex, beatIndex, snapshotId, url } = at;
  const kept = { time, pointIndex, beatIndex, snapshotId, url };
  if (!now || now.pointIndex !== pointIndex) return { ...kept, ...(at.onPage ? { onPage: true as const } : {}) };
  return { ...kept, ...(now.openPath ? { openPath: now.openPath } : {}), ...(now.selected ? { selected: now.selected } : {}), ...(now.onPage ? { onPage: true as const } : {}) };
}
