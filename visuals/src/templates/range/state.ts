import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import type { RangeModel } from "./model.js";
import type { TileNumber } from "./numbers.js";
import type { RangeStep, Side } from "./types.js";

export const CURSOR_KIND = "cursor";
export const DRAIN_KIND = "drain";
export const UNDRAIN_KIND = "undrain";

export const DURATION = { cursor: 1200, drain: 1500, arrow: 1200 } as const;

export const SIDE_LIST: readonly Side[] = ["below", "above"];

export function isSide(key: string): key is Side {
  return key === "below" || key === "above";
}

export interface RangeLasting {
  cursor: number | null;
  drains: Readonly<Record<Side, string | null>>;
  filled: ReadonlySet<string>;
}

export type RangeMoment = Record<string, never>;
export type RangeState = StepState<RangeLasting, RangeMoment>;

export function applyStep(model: RangeModel, previous: RangeLasting, step: RangeStep): RangeLasting {
  let cursor = previous.cursor;
  if (step.cursor !== undefined && model.plot.cursor) cursor = step.cursor === null ? model.cursorStart : step.cursor;
  const drains: Record<Side, string | null> = { ...previous.drains };
  for (const [side, tile] of Object.entries(step.drain ?? {})) {
    if (!isSide(side)) continue;
    if (tile === null) drains[side] = null;
    else if (drains[side] === null && model.tileOf(tile)) drains[side] = tile;
  }
  const filled = new Set(previous.filled);
  for (const side of SIDE_LIST) {
    const tile = drains[side];
    if (tile !== null) filled.add(tile);
  }
  return { cursor, drains, filled };
}

export function drainedIds(model: RangeModel, lasting: RangeLasting): Set<string> {
  const out = new Set<string>();
  if (lasting.cursor === null) return out;
  for (const side of SIDE_LIST) {
    if (lasting.drains[side] === null) continue;
    for (const band of model.onSide(side, lasting.cursor)) out.add(band.id);
  }
  return out;
}

export function tileNumberAt(model: RangeModel, lasting: RangeLasting, id: string): TileNumber {
  const tile = model.tileOf(id);
  if (!tile) return null;
  return model.drainTargets.has(id) && !lasting.filled.has(id) ? null : tile.value;
}

export function filledFrom(lasting: RangeLasting, id: string): Side | null {
  return SIDE_LIST.find((side) => lasting.drains[side] === id) ?? null;
}

export function sideAction(kind: typeof DRAIN_KIND | typeof UNDRAIN_KIND, side: Side): string {
  return `${kind}:${side}`;
}

export function rangeHooks(model: RangeModel): TemplateHooks<RangeStep, RangeLasting, RangeMoment> {
  return {
    kinds: [CURSOR_KIND, DRAIN_KIND, UNDRAIN_KIND],
    initial: () => ({ cursor: model.cursorStart, drains: { below: null, above: null }, filled: new Set<string>() }),
    lasting: (previous, step) => applyStep(model, previous, step),
    moment: () => ({}),
    nameable: (id, field) => (model.typeOf(id) === "ghost" && field === "mark" ? { message: `${quote(id)} is a ghost, which cannot be marked.`, hint: "Mark the real object; the ghost is what did not happen." } : undefined),
    seeds: (context, step): ActionSeed[] => {
      const before = context.prev.lasting;
      const after = context.cur.lasting;
      const seeds: ActionSeed[] = [];
      if (before.cursor !== after.cursor) seeds.push({ id: CURSOR_KIND, kind: CURSOR_KIND, targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: DURATION.cursor, arrives: [] }], self: null } });
      Object.entries(step.drain ?? {}).forEach(([side, given], i) => {
        if (!isSide(side)) return;
        const was = before.drains[side];
        if (given !== null && was === null && after.drains[side] === given) {
          seeds.push({ id: sideAction(DRAIN_KIND, side), kind: DRAIN_KIND, targets: [given], stepOrder: i, sceneOrder: 0, timing: { at: "t1", duration: DURATION.drain } });
        } else if (given === null && was !== null) {
          seeds.push({ id: sideAction(UNDRAIN_KIND, side), kind: UNDRAIN_KIND, targets: [was], stepOrder: i, sceneOrder: 0, timing: { at: "t0", duration: TIMING.main } });
        }
      });
      return seeds;
    },
  };
}
