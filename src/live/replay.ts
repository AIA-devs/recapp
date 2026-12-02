import type { Beat, Presentation, Snapshot } from "../presentation.js";
import { keptSize, type Size } from "../viewport.js";

export interface ReplayStep {
  snapshotId: number;
  beat: Beat;
  viewport?: Size;
}

export function replaySteps(presentation: Presentation | null, snapshots: Snapshot[]): ReplayStep[] {
  return [...snapshots]
    .sort((a, b) => a.id - b.id)
    .map((snapshot) => {
      const beat = presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
      if (!beat || beat.kind !== "do") throw new Error(`Snapshot ${snapshot.id} has no action in the show, so the show cannot be replayed`);
      const viewport = snapshot.viewport ? keptSize(snapshot.viewport) : undefined;
      return viewport ? { snapshotId: snapshot.id, beat, viewport } : { snapshotId: snapshot.id, beat };
    });
}

export function placeOf(url: string): string {
  if (!URL.canParse(url)) return url;
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}
