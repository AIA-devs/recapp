import type { LiveStatus } from "../live/status.js";

export interface ShownPicture {
  snapshotId: number;
  before: boolean;
}

export interface RestoreProgress {
  done: number;
  total: number;
}

function ordered(ids: readonly number[]): number[] {
  return [...new Set(ids)].sort((a, b) => a - b);
}

export function restoreTarget(picture: ShownPicture | null, snapshotIds: readonly number[]): number | null {
  const ids = ordered(snapshotIds);
  const first = ids[0];
  if (first === undefined) return null;
  if (!picture) return first;
  const atOrBefore = ids.filter((id) => id <= picture.snapshotId);
  const own = atOrBefore[atOrBefore.length - 1];
  if (own === undefined) return first;
  if (!picture.before || own !== picture.snapshotId) return own;
  return atOrBefore[atOrBefore.length - 2] ?? own;
}

export function restoreProgress(status: LiveStatus | null, target: number | null, snapshotIds: readonly number[]): RestoreProgress | null {
  if (status?.state !== "restoring" || target === null) return null;
  const ids = ordered(snapshotIds);
  const total = ids.indexOf(target) + 1;
  if (total === 0) return null;
  const done = status.snapshotId === null ? 0 : ids.indexOf(status.snapshotId) + 1;
  return { done: Math.min(Math.max(done, 0), total), total };
}
