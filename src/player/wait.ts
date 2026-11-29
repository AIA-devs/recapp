import type { BeatWait } from "../presentation.js";
import type { Show } from "./frame.js";
import { clipStart } from "./timeline.js";

const PAUSE_BEFORE_END_MS = 60;

export interface WaitSpot {
  segmentIndex: number;
  start: number;
  pauseAt: number;
  resumeAt: number;
  wait: BeatWait;
}

export function waitSpots(show: Pick<Show, "timeline" | "points">): WaitSpot[] {
  return show.timeline.segments.flatMap((segment, segmentIndex) => {
    const wait = show.points[segment.pointIndex]?.beats[segment.beatIndex]?.wait;
    if (!wait) return [];
    const said = segment.clip ? clipStart(segment) + segment.clip.durationMs : segment.end;
    const pauseAt = Math.max(segment.start, Math.min(said, segment.end - PAUSE_BEFORE_END_MS));
    return [{ segmentIndex, start: segment.start, pauseAt, resumeAt: segment.end, wait }];
  });
}

export function waitAt(spots: readonly WaitSpot[], time: number): WaitSpot | null {
  return spots.find((spot) => time >= spot.start && time < spot.resumeAt) ?? null;
}

export function shouldStop(spot: WaitSpot | null, time: number, playing: boolean, handled: number | null): boolean {
  return spot !== null && playing && time >= spot.pauseAt && (handled !== spot.segmentIndex || spot.wait.ask);
}

export function stillHandled(spots: readonly WaitSpot[], handled: number | null, time: number): number | null {
  if (handled === null) return null;
  const spot = spots.find((candidate) => candidate.segmentIndex === handled);
  return spot && time >= spot.start && time < spot.resumeAt ? handled : null;
}

export function secondsLeft(deadline: number | null, now: number): number | null {
  return deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
}
