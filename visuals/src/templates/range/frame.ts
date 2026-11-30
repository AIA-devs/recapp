import { motionCurve } from "../../core/curve.js";
import { clamp01, tween, type Motion, type Tween } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type Action, type StepTimeline } from "../../core/timeline.js";
import type { PillLook, Struck, TileFrame } from "../chart/frame.js";
import { decimalsOf } from "../chart/numbers.js";
import { placeOf, type RangeModel, type RangeObject } from "./model.js";
import { compare, positionText, signedText, tileNumberText } from "./numbers.js";
import { drainedIds, DURATION, SIDE_LIST, sideAction, tileNumberAt, DRAIN_KIND, UNDRAIN_KIND, CURSOR_KIND, type RangeLasting, type RangeMoment, type RangeState } from "./state.js";
import type { RangeStep, Side } from "./types.js";

export type RangeMachine = StepMachine<RangeObject, RangeStep, RangeLasting, RangeMoment>;

export type Fill = "dark" | "light" | "accent";
export type Holding = "holds" | "fails";

export interface BandFrame {
  id: string;
  fill: Tween<Fill>;
  sunk: number;
  grow: number;
}

export interface CursorFrame {
  at: number;
  from: number | null;
  p: number;
  position: Tween<string>;
  active: Tween<string> | null;
}

export interface ArrowFrame {
  side: Side;
  tile: string;
  growth: number;
  opacity: number;
}

export interface RowFrame {
  id: string;
  verdict: Tween<Holding | null>;
}

export interface RangeFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  cursor: CursorFrame | null;
  bands: Map<string, BandFrame>;
  arrows: ArrowFrame[];
  tiles: Map<string, TileFrame>;
  rows: Map<string, RowFrame>;
  busyPhase: number;
}

export function fillAt(model: RangeModel, id: string, at: number | null): Fill {
  const band = model.bandOf(id);
  if (!band || at === null) return "dark";
  const place = placeOf(band, at);
  return place === "below" ? "dark" : place === "above" ? "light" : "accent";
}

export function holdingOf(model: RangeModel, lasting: RangeLasting, id: string): Holding | null {
  const row = model.comparisonOf(id);
  if (!row) return null;
  const result = compare(tileNumberAt(model, lasting, row.a), tileNumberAt(model, lasting, row.b), row.within, row.relative, model.tileOf(row.b)?.unit ?? null);
  return result === null ? null : result.holds ? "holds" : "fails";
}

interface Context {
  model: RangeModel;
  step: number;
  prev: RangeState;
  cur: RangeState;
  timeline: StepTimeline | null;
  t: number;
  motion: Motion;
}

function actionOf(ctx: Context, id: string): Action | undefined {
  return ctx.timeline?.byId.get(id);
}

function progress(ctx: Context, id: string): number {
  return ctx.timeline ? actionProgress(ctx.timeline.byId.get(id), ctx.t) : 1;
}

function sideProgress(ctx: Context, action: Action | undefined, span: number): number {
  if (!action) return 1;
  if (ctx.motion === "reduced") return actionProgress(action, ctx.t);
  const u = clamp01((ctx.t - action.start) / span);
  return motionCurve(u);
}

function cursorOf(ctx: Context): CursorFrame | null {
  const { model, prev, cur } = ctx;
  const to = cur.lasting.cursor;
  const from = prev.lasting.cursor;
  if (to === null || from === null) return to === null ? null : plain(ctx, to);
  if (to === from) return plain(ctx, to);
  const u = progress(ctx, CURSOR_KIND);
  const oldText = positionText(from, null);
  const newText = positionText(to, null);
  const active = (at: number) => signedText(model.activeValue(at));
  const hasActive = model.plot.active !== undefined;
  if (ctx.motion === "reduced") {
    return { at: to, from, p: u, position: tween(oldText, newText, u), active: hasActive ? tween(active(from), active(to), u) : null };
  }
  const at = from + (to - from) * motionCurve(u);
  const decimals = Math.max(decimalsOf(from), decimalsOf(to));
  const text = u <= 0 ? oldText : u >= 1 ? newText : positionText(at, decimals);
  const value = active(at);
  return { at, from: null, p: 1, position: tween(text, text, 1), active: hasActive ? tween(value, value, 1) : null };
}

function plain(ctx: Context, at: number): CursorFrame {
  const text = positionText(at, null);
  const value = signedText(ctx.model.activeValue(at));
  return { at, from: null, p: 1, position: tween(text, text, 1), active: ctx.model.plot.active !== undefined ? tween(value, value, 1) : null };
}

function bandFrames(ctx: Context, objects: ReadonlyMap<string, ObjectFrame>): Map<string, BandFrame> {
  const { model, prev, cur } = ctx;
  const before = prev.lasting;
  const after = cur.lasting;
  const wasDrained = drainedIds(model, before);
  const isDrained = drainedIds(model, after);
  const out = new Map<string, BandFrame>();
  const reduced = ctx.motion === "reduced";
  const moving = before.cursor !== after.cursor && before.cursor !== null && after.cursor !== null;
  const u = moving ? progress(ctx, CURSOR_KIND) : 1;
  const at = moving && !reduced ? (before.cursor as number) + ((after.cursor as number) - (before.cursor as number)) * motionCurve(u) : after.cursor;
  for (const band of model.bands) {
    const id = band.id;
    const f = objects.get(id);
    const newcomer = !prev.drawn.has(id) && cur.drawn.has(id);
    const leaving = prev.drawn.has(id) && !cur.drawn.has(id);
    const was = wasDrained.has(id);
    const is = isDrained.has(id);
    let sunk = 0;
    if (newcomer) sunk = is ? 1 : 0;
    else if (leaving) sunk = was ? 1 : 0;
    else if (was && is) sunk = 1;
    else if (was) {
      const side = before.cursor === null ? "below" : placeOf(band, before.cursor);
      sunk = side === "at" ? 0 : 1 - sideProgress(ctx, actionOf(ctx, sideAction(UNDRAIN_KIND, side)), 800);
    } else if (is) {
      const side = after.cursor === null ? "below" : placeOf(band, after.cursor);
      sunk = side === "at" ? 1 : sideProgress(ctx, actionOf(ctx, sideAction(DRAIN_KIND, side)), DURATION.arrow);
    }
    const entering = f?.entering ?? null;
    const grow = reduced || entering === null ? 1 : motionCurve(f?.visible ?? 1);
    const fill: Tween<Fill> = reduced && moving ? tween(fillAt(model, id, before.cursor), fillAt(model, id, after.cursor), u) : tween(fillAt(model, id, at), fillAt(model, id, at), 1);
    out.set(id, { id, fill, sunk, grow });
  }
  return out;
}

function arrowsOf(ctx: Context): ArrowFrame[] {
  const out: ArrowFrame[] = [];
  const timeline = ctx.timeline;
  if (!timeline || ctx.motion === "reduced") return out;
  for (const side of SIDE_LIST) {
    const action = timeline.byId.get(sideAction(DRAIN_KIND, side));
    const tile = action?.targets[0];
    if (!action || tile === undefined || !ctx.cur.drawn.has(tile) || ctx.t < action.start) continue;
    const elapsed = ctx.t - action.start;
    const growth = motionCurve(clamp01(elapsed / DURATION.arrow));
    const opacity = 1 - clamp01((elapsed - DURATION.arrow) / (DURATION.drain - DURATION.arrow));
    if (opacity > 0) out.push({ side, tile, growth, opacity });
  }
  return out;
}

function fillProgress(ctx: Context, tile: string): number {
  const timeline = ctx.timeline;
  if (!timeline) return 1;
  const action = [...timeline.actions].find((entry) => entry.kind === DRAIN_KIND && entry.targets[0] === tile);
  if (!action) return 1;
  if (ctx.motion === "reduced") return actionProgress(action, ctx.t);
  return clamp01((ctx.t - action.start - DURATION.arrow) / (DURATION.drain - DURATION.arrow));
}

function tileFrame(ctx: Context, id: string): TileFrame {
  const { model, prev, cur } = ctx;
  const from = tileNumberAt(model, prev.lasting, id);
  const to = tileNumberAt(model, cur.lasting, id);
  const p = from === to ? 1 : fillProgress(ctx, id);
  const none: Tween<PillLook | null> = { from: null, to: null, p: 1 };
  const struck: Struck[] = [];
  return { id, number: tween(tileNumberText(from), tileNumberText(to), p), struck, pill: none };
}

function rowFrame(ctx: Context, id: string): RowFrame {
  const { model, prev, cur } = ctx;
  const row = model.comparisonOf(id);
  const from = holdingOf(model, prev.lasting, id);
  const to = holdingOf(model, cur.lasting, id);
  if (!row || from === to) return { id, verdict: tween<Holding | null>(to, to, 1) };
  const moved = [row.a, row.b].filter((tile) => tileNumberAt(model, prev.lasting, tile) !== tileNumberAt(model, cur.lasting, tile));
  const p = moved.length === 0 ? 1 : Math.min(...moved.map((tile) => fillProgress(ctx, tile)));
  return { id, verdict: tween(from, to, p) };
}

function looping(model: RangeModel, state: RangeState, motion: Motion): boolean {
  if (motion !== "full") return false;
  return state.pulse.length > 0 || model.tiles.some((tile) => state.objects.get(tile.id)?.status === "busy");
}

function assemble(model: RangeModel, ctx: Context, objects: Map<string, ObjectFrame>, common: RangeFrame["common"]): RangeFrame {
  const rows = new Map(model.comparisons.map((row) => [row.id, rowFrame(ctx, row.id)]));
  return {
    common,
    loops: looping(model, ctx.cur, ctx.motion),
    step: ctx.step,
    t: ctx.t,
    motion: ctx.motion,
    objects,
    cursor: cursorOf(ctx),
    bands: bandFrames(ctx, objects),
    arrows: arrowsOf(ctx),
    tiles: new Map(model.tiles.map((tile) => [tile.id, tileFrame(ctx, tile.id)])),
    rows,
    busyPhase: loopPhase(ctx.t, ctx.motion),
  };
}

export function computeRangeFrame(model: RangeModel, machine: RangeMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): RangeFrame {
  const t = Math.max(0, rawT);
  const ctx: Context = { model, step, prev: machine.state(step - 1), cur: machine.state(step), timeline, t, motion };
  const objects = machine.objectFrames(step, t, timeline, motion, (id, appearing) => {
    const carried = timeline.byId.get(`${appearing ? "appear" : "disappear"}:${id}`);
    return actionProgress(carried, t);
  });
  return assemble(model, ctx, objects, machine.commonFrame(step, t, timeline, motion));
}

export function settledRangeFrame(model: RangeModel, machine: RangeMachine, step: number, t: number, motion: Motion, momentary: boolean): RangeFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const ctx: Context = { model, step, prev: state, cur: state, timeline: null, t: 0, motion: "full" };
  const frame = assemble(model, ctx, settled.objects, settled.common);
  frame.motion = motion;
  frame.t = momentary ? Math.max(0, t) : 0;
  frame.loops = looping(model, state, motion);
  return frame;
}
