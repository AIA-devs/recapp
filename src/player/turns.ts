import type { Point, Timeline, Turn, TurnExpect } from "../presentation.js";

export interface TurnWindow {
  key: string;
  pointIndex: number;
  beatIndex: number;
  start: number;
  waitFrom: number;
  end: number;
  resume: number;
  lateUntil: number;
  turn: Turn;
}

export function turnWindows(timeline: Timeline, points: readonly Pick<Point, "beats">[]): TurnWindow[] {
  const windows: TurnWindow[] = [];
  timeline.segments.forEach((segment) => {
    const turn = points[segment.pointIndex]?.beats[segment.beatIndex]?.turn;
    if (!turn) return;
    const after = timeline.segments.find((candidate) => candidate.pointIndex === segment.pointIndex && candidate.beatIndex === segment.beatIndex + 1 + turn.skip);
    const resume = after ? after.start : (timeline.points[segment.pointIndex + 1]?.start ?? segment.end);
    const second = timeline.segments.find((candidate) => candidate.pointIndex === segment.pointIndex && candidate.beatIndex === segment.beatIndex + 2);
    const reached = Math.max(segment.end, resume);
    windows.push({
      key: `${segment.pointIndex}:${segment.beatIndex}`,
      pointIndex: segment.pointIndex,
      beatIndex: segment.beatIndex,
      start: segment.start,
      waitFrom: Math.max(segment.start, segment.end - turn.wait),
      end: segment.end,
      resume: reached,
      lateUntil: turn.skip > 1 && second ? Math.min(reached, second.start) : reached,
      turn,
    });
  });
  return windows;
}

export function turnAt(windows: readonly TurnWindow[], time: number): TurnWindow | null {
  return windows.find((window) => time >= window.start && time < window.end) ?? null;
}

export function turnStillOpen(windows: readonly TurnWindow[], time: number): TurnWindow | null {
  return windows.find((window) => time >= window.start && time < window.lateUntil) ?? null;
}

export function resumeAfterTurn(windows: readonly TurnWindow[], done: ReadonlySet<string>, time: number): number | null {
  if (windows.some((candidate) => candidate.turn.free === true && time >= candidate.waitFrom && time < candidate.end)) return time;
  const window = windows.find((candidate) => done.has(candidate.key) && time >= candidate.start && time < candidate.resume);
  return window ? window.resume : null;
}

export function forgottenTurns(windows: readonly TurnWindow[], done: ReadonlySet<string>, time: number): string[] {
  return windows.filter((window) => done.has(window.key) && time < window.start).map((window) => window.key);
}

export function placeMatches(turn: Pick<Turn, "place">, place: string | null): boolean {
  if (place === null) return false;
  if (!turn.place) return true;
  const path = place.split(/[?#]/)[0] ?? place;
  return path.startsWith(turn.place);
}

export function waitLeft(window: Pick<TurnWindow, "waitFrom" | "end">, time: number): number {
  const total = window.end - window.waitFrom;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, (window.end - time) / total));
}

export const EXPECT_LABELS: Record<TurnExpect, string> = {
  page: "Click something in the app",
  open: "Open a box in a diagram",
  ask: "Ask a question",
  change: "Ask for a change",
};
