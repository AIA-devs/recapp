import type { Presentation, Snapshot } from "../presentation.js";

export interface ShownPicture {
  snapshotId: number;
  before: boolean;
}

export interface ShowStep {
  id: number;
  opensPage: boolean;
}

function ordered(steps: readonly ShowStep[]): ShowStep[] {
  const byId = new Map(steps.map((step) => [step.id, step]));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function start(steps: ShowStep[]): number | null {
  const first = steps[0];
  return first?.opensPage ? first.id : null;
}

export function restoreTarget(picture: ShownPicture | null, steps: readonly ShowStep[]): number | null {
  const ids = ordered(steps);
  if (!picture) return start(ids);
  const atOrBefore = ids.filter((step) => step.id <= picture.snapshotId);
  const own = atOrBefore[atOrBefore.length - 1];
  if (!own) return start(ids);
  if (!picture.before || own.id !== picture.snapshotId) return own.id;
  return atOrBefore[atOrBefore.length - 2]?.id ?? null;
}

export function stepsOf(snapshots: readonly Snapshot[], presentation: Presentation): ShowStep[] {
  return snapshots.map((snapshot) => ({ id: snapshot.id, opensPage: presentation.points[snapshot.pointIndex]?.beats[snapshot.beatIndex]?.action === "goto" }));
}
