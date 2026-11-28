import type { Beat, SegmentClip } from "../presentation.js";

export const OUTLINE_MS = 400;
export const MOVE_MS = 900;
export const REST_MS = 400;
export const CLICK_MS = 500;
export const KEY_MS = 110;
export const CLEAR_KEYS = 3;
export const TYPING_CAP_MS = 2400;
export const MIN_KEY_MS = 10;
export const PRESS_MS = 300;
export const LEAD_MS = 600;
export const REACT_MS = 250;
export const HOLD_MS = 1500;
export const ACTION_REST_MS = 500;

export interface ActionPace {
  length: number;
  moveFrom: number;
  moveUntil: number;
  actAt: number;
  actUntil: number;
  swapAt: number;
  keyGapMs: number;
}

type Action = Pick<Beat, "action" | "value">;

const AIMED = new Set(["click", "fill", "select", "hover"]);

export function keyGap(value: string): number {
  const count = [...value].length;
  if (count === 0) return 0;
  const gap = Math.min(KEY_MS, Math.floor(TYPING_CAP_MS / count));
  return gap < MIN_KEY_MS ? 0 : gap;
}

function actMs(beat: Action): number {
  if (beat.action === "fill") return ([...beat.value].length + CLEAR_KEYS) * keyGap(beat.value);
  if (beat.action === "press") return PRESS_MS;
  if (beat.action === "goto") return 0;
  return CLICK_MS;
}

function naturalPace(beat: Action): ActionPace {
  const aimed = AIMED.has(beat.action);
  const moveFrom = aimed ? OUTLINE_MS : LEAD_MS;
  const moveUntil = aimed ? moveFrom + MOVE_MS : moveFrom;
  const actAt = aimed ? moveUntil + REST_MS : moveUntil;
  const actUntil = actAt + actMs(beat);
  const swapAt = actUntil + REACT_MS;
  return { length: swapAt + HOLD_MS, moveFrom, moveUntil, actAt, actUntil, swapAt, keyGapMs: beat.action === "fill" ? keyGap(beat.value) : 0 };
}

export function actionLength(beat: Action, clip: Pick<SegmentClip, "durationMs"> | null = null): number {
  const paced = naturalPace(beat).length;
  return clip ? Math.max(paced, Math.ceil(clip.durationMs) + ACTION_REST_MS) : paced;
}

export function actionPace(beat: Action, length: number): ActionPace {
  const natural = naturalPace(beat);
  const scale = length > 0 ? Math.min(1, length / natural.length) : 0;
  if (scale === 1) return { ...natural, length };
  return {
    length,
    moveFrom: natural.moveFrom * scale,
    moveUntil: natural.moveUntil * scale,
    actAt: natural.actAt * scale,
    actUntil: natural.actUntil * scale,
    swapAt: natural.swapAt * scale,
    keyGapMs: Math.floor(natural.keyGapMs * scale),
  };
}

function ease(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}

export function travelled(pace: ActionPace, elapsed: number): number {
  if (elapsed <= pace.moveFrom) return 0;
  if (elapsed >= pace.moveUntil) return 1;
  return ease((elapsed - pace.moveFrom) / (pace.moveUntil - pace.moveFrom));
}

export function clickShare(pace: ActionPace, elapsed: number): number | null {
  if (elapsed < pace.actAt || elapsed >= pace.actUntil) return null;
  return (elapsed - pace.actAt) / (pace.actUntil - pace.actAt);
}

export function typedAt(pace: ActionPace, value: string, elapsed: number): string | null {
  if (elapsed < pace.actAt || elapsed >= pace.swapAt) return null;
  const characters = [...value];
  if (pace.keyGapMs <= 0) return value;
  const first = pace.actAt + CLEAR_KEYS * pace.keyGapMs;
  const count = elapsed < first ? 0 : Math.min(characters.length, Math.floor((elapsed - first) / pace.keyGapMs) + 1);
  return characters.slice(0, count).join("");
}

export function acted(pace: ActionPace, elapsed: number): boolean {
  return elapsed >= pace.actAt;
}
