import type { Beat, Presentation, Snapshot } from "../presentation.js";

export interface ReplayStep {
  snapshotId: number;
  beat: Beat;
}

export interface ReplayPlan {
  fresh: boolean;
  play: number[];
}

export function replaySteps(presentation: Presentation | null, snapshots: Snapshot[]): ReplayStep[] {
  return [...snapshots]
    .sort((a, b) => a.id - b.id)
    .map((snapshot) => {
      const beat = presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
      if (!beat || beat.kind !== "do") throw new Error(`Snapshot ${snapshot.id} has no action in the show, so the show cannot be replayed`);
      return { snapshotId: snapshot.id, beat };
    });
}

export function planReplay(order: number[], target: number, position: number | null): ReplayPlan {
  const to = order.indexOf(target);
  if (to < 0) throw new Error(`The show has no snapshot ${target}`);
  const from = position === null ? -1 : order.indexOf(position);
  if (from < 0 || from > to) return { fresh: true, play: order.slice(0, to + 1) };
  return { fresh: false, play: order.slice(from + 1, to + 1) };
}

export function placeOf(url: string): string {
  if (!URL.canParse(url)) return url;
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}

function originOf(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const origin = new URL(url).origin;
  return origin === "null" ? null : origin;
}

function withoutOrigin(text: string, url: string): string {
  const origin = originOf(url);
  const plain = origin ? text.split(origin).join("") : text;
  return plain
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

export function matchesRecording(recorded: string | null, recordedUrl: string, content: string | null, url: string): boolean {
  if (recorded === null || content === null || recorded.trim() === "") return false;
  return placeOf(url) === placeOf(recordedUrl) && withoutOrigin(content, url) === withoutOrigin(recorded, recordedUrl);
}

export interface Comparison {
  snapshotId: number;
  recordedUrl: string;
  url: string;
  recordedContent: string | null;
  content: string | null;
  dataChanged: boolean;
}

const LIMIT = "Replaying the show's actions cannot undo changes to the data the product keeps on its server.";

export function exactness(seen: Comparison): string | null {
  const name = `snapshot ${seen.snapshotId}`;
  const differences: string[] = [];
  if (placeOf(seen.url) !== placeOf(seen.recordedUrl)) {
    differences.push(`it is at ${placeOf(seen.url)} instead of ${placeOf(seen.recordedUrl)}`);
  }
  if (seen.recordedContent !== null && seen.content !== null) {
    if (withoutOrigin(seen.content, seen.url) !== withoutOrigin(seen.recordedContent, seen.recordedUrl)) {
      differences.push("its content is not what was recorded");
    }
    if (differences.length === 0) return null;
  }
  if (differences.length > 0) {
    return `The live page is not exactly at ${name}: ${differences.join(", and ")}. Most likely the product's data has changed since the show was recorded. ${LIMIT}`;
  }
  const changed = seen.dataChanged ? " The product has also taken requests that change its data since it was started." : "";
  return `The live page could not be checked against ${name}: RECAPP has no record of what that snapshot's page contained, so it is not known whether the page is exactly as recorded.${changed} ${LIMIT}`;
}
