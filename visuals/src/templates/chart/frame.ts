import { motionCurve } from "../../core/curve.js";
import { clamp01, mix, tween, type Motion, type Tween } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { Mark } from "../../core/schema.js";
import { visibilityCarrier, type CarrierContext } from "../../core/seeds.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, leaveOpacity, TIMING, type StepTimeline } from "../../core/timeline.js";
import type { ChartModel, ChartObject } from "./model.js";
import { signedText, changeOf, sumOf, verdictOf, type Verdict } from "./numbers.js";
import { numberAt, valueAction, type ChartLasting, type ChartMoment, type ChartState } from "./state.js";
import type { ChartStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export type ChartMachine = StepMachine<ChartObject, ChartStep, ChartLasting, ChartMoment>;

export interface Geometry {
  start: number;
  end: number;
}

export interface Struck {
  text: string;
  opacity: number;
  leaving: boolean;
}

export interface Ghost {
  at: number;
  opacity: number;
  leaving: boolean;
  neighbours: { category: string; at: number }[];
}

export interface ValueFrame {
  id: string;
  now: Geometry | null;
  nowOpacity: number;
  then: Geometry | null;
  thenOpacity: number;
  text: Tween<string | null>;
  textOpacity: number;
  struck: Struck[];
  ghosts: Ghost[];
  mark: Tween<Mark | null>;
}

export interface SumFrame {
  category: string;
  end: number | null;
  text: Tween<string | null>;
  opacity: number;
  then: { end: number; text: string; opacity: number } | null;
  struck: Struck[];
  ghosts: Ghost[];
  dim: number;
}

export interface PillLook {
  text: string;
  sign: -1 | 0 | 1;
  verdict: Verdict;
}

export interface PillFrame {
  category: string;
  value: string;
  look: Tween<PillLook | null>;
  opacity: number;
}

export interface TileFrame {
  id: string;
  number: Tween<string>;
  struck: Struck[];
  pill: Tween<PillLook | null>;
}

export interface ChartFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  values: Map<string, ValueFrame>;
  sums: Map<string, SumFrame>;
  pills: Map<string, PillFrame>;
  tiles: Map<string, TileFrame>;
  busyPhase: number;
}

export function drawnMark(model: ChartModel, state: ChartState, id: string): Mark | null {
  const info = model.valueOf.get(id);
  if (!info) return state.objects.get(id)?.mark ?? null;
  if (state.objects.get(info.series)?.mark === "removed" || state.objects.get(info.category)?.mark === "removed") return "removed";
  return state.objects.get(id)?.mark ?? null;
}

export function pillLook(before: number, after: number, unit: string | null, better: "lower" | "higher" | null): PillLook {
  const change = changeOf(before, after, unit);
  return { text: change.text, sign: change.sign, verdict: verdictOf(change, better) };
}

function samePill(a: PillLook | null, b: PillLook | null): boolean {
  return a === b || (a !== null && b !== null && a.text === b.text && a.verdict === b.verdict);
}

function pillTween(from: PillLook | null, to: PillLook | null, p: number): Tween<PillLook | null> {
  return samePill(from, to) ? { from: to, to, p: 1 } : { from, to, p };
}

interface Context {
  model: ChartModel;
  machine: ChartMachine;
  step: number;
  prev: ChartState;
  cur: ChartState;
  before: ChartState | null;
  carrier: CarrierContext<ChartLasting, ChartMoment>;
  timeline: StepTimeline;
  t: number;
  motion: Motion;
  leave: number;
}

function progressOf(ctx: Context, id: string | null): number {
  if (id === null) return 1;
  return actionProgress(ctx.timeline.byId.get(id), ctx.t);
}

function carrierOf(ctx: Context, id: string): string | null {
  const info = ctx.model.valueOf.get(id);
  if (!info) return ctx.timeline.byId.has(valueAction(id)) ? valueAction(id) : null;
  const was = ctx.prev.drawn.has(id);
  const is = ctx.cur.drawn.has(id);
  if (was !== is) {
    for (const container of [info.series, info.category]) {
      if (ctx.prev.drawn.has(container) === ctx.cur.drawn.has(container)) continue;
      const carrier = visibilityCarrier(ctx.carrier, container);
      if (carrier.kind !== "own") return null;
      const action = `${ctx.cur.drawn.has(container) ? "appear" : "disappear"}:${carrier.id}`;
      return ctx.timeline.byId.has(action) ? action : null;
    }
  }
  const own = valueAction(id);
  return ctx.timeline.byId.has(own) ? own : null;
}

function fadeIn(ctx: Context, action: string): number {
  const found = ctx.timeline.byId.get(action);
  if (!found) return 1;
  const span = Math.min(TIMING.leave, found.duration);
  return span <= 0 ? (ctx.t >= found.start ? 1 : 0) : clamp01((ctx.t - found.start) / span);
}

function curve(ctx: Context, p: number): number {
  return ctx.motion === "full" ? motionCurve(p) : p;
}

function markTween(ctx: Context, id: string, objects: ReadonlyMap<string, ObjectFrame>): Tween<Mark | null> {
  const from = drawnMark(ctx.model, ctx.prev, id);
  const to = drawnMark(ctx.model, ctx.cur, id);
  if (from === to) return tween(from, to, 1);
  const own = objects.get(id)?.mark;
  if (own && own.from !== own.to) return { from, to, p: own.p };
  const info = ctx.model.valueOf.get(id);
  for (const container of info ? [info.series, info.category] : []) {
    const mark = objects.get(container)?.mark;
    if (mark && mark.from !== mark.to && (mark.from === "removed" || mark.to === "removed")) return { from, to, p: mark.p };
  }
  return { from, to, p: 1 };
}

function neighboursAt(ctx: Context, state: ChartState | null, id: string): { category: string; at: number }[] {
  const info = ctx.model.valueOf.get(id);
  if (!info || !state || ctx.model.kind !== "line") return [];
  const index = ctx.model.categories.findIndex((category) => category.id === info.category);
  const out: { category: string; at: number }[] = [];
  for (const other of [index - 1, index + 1]) {
    const category = ctx.model.categories[other];
    if (!category) continue;
    const neighbour = `${info.series}.${category.id}`;
    const number = numberAt(state.lasting, neighbour);
    if (state.drawn.has(neighbour) && number !== null) out.push({ category: category.id, at: number });
  }
  return out;
}

function onePiece(ctx: Context, id: string, moment: ChartMoment, opacity: number, leaving: boolean, state: ChartState | null): { struck: Struck[]; ghosts: Ghost[] } {
  const change = moment.changed.get(id);
  if (!change || opacity <= 0) return { struck: [], ghosts: [] };
  return {
    struck: [{ text: signedText(change.previous), opacity, leaving }],
    ghosts: ctx.model.valueOf.has(id) ? [{ at: change.previous, opacity, leaving, neighbours: neighboursAt(ctx, state, id) }] : [],
  };
}

function lookPieces(ctx: Context, id: string): { struck: Struck[]; ghosts: Ghost[]; fade: number; leave: number } {
  const leaving = onePiece(ctx, id, ctx.prev.moment, ctx.leave, true, ctx.before);
  const fade = ctx.cur.moment.changed.has(id) ? fadeIn(ctx, valueAction(id)) : 0;
  const current = onePiece(ctx, id, ctx.cur.moment, fade, false, ctx.prev);
  const leave = ctx.prev.moment.changed.has(id) ? ctx.leave : 0;
  return { struck: [...leaving.struck, ...current.struck], ghosts: [...leaving.ghosts, ...current.ghosts], fade, leave };
}

interface Span {
  from: number | null;
  to: number | null;
  p: number;
  u: number;
}

function spanOf(ctx: Context, id: string): Span {
  const from = ctx.prev.drawn.has(id) ? numberAt(ctx.prev.lasting, id) : null;
  const to = ctx.cur.drawn.has(id) ? numberAt(ctx.cur.lasting, id) : null;
  const p = from === to ? 1 : progressOf(ctx, carrierOf(ctx, id));
  return { from, to, p, u: curve(ctx, p) };
}

function textTween(span: Span): Tween<string | null> {
  return tween(span.from === null ? null : signedText(span.from), span.to === null ? null : signedText(span.to), span.p);
}

function sideBySide(ctx: Context, id: string, objects: ReadonlyMap<string, ObjectFrame>): ValueFrame {
  const span = spanOf(ctx, id);
  const pieces = lookPieces(ctx, id);
  const base = { id, struck: pieces.struck, ghosts: pieces.ghosts, mark: markTween(ctx, id, objects), text: textTween(span) };
  const visible = objects.get(id)?.visible ?? 0;
  const line = ctx.model.kind === "line";
  const textOpacity = line ? Math.max(pieces.fade, pieces.leave) : visible;
  if (span.from === null && span.to === null) return { ...base, now: null, nowOpacity: 0, then: null, thenOpacity: 0, textOpacity: 0 };
  if (line) {
    if (span.from !== null && span.to !== null) {
      if (ctx.motion === "reduced" && span.from !== span.to && span.p < 1) {
        return { ...base, now: { start: span.to, end: span.to }, nowOpacity: span.p, then: { start: span.from, end: span.from }, thenOpacity: 1 - span.p, textOpacity };
      }
      const at = mix(span.from, span.to, span.u);
      return { ...base, now: { start: at, end: at }, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity };
    }
    const at = (span.to ?? span.from) as number;
    return { ...base, now: { start: at, end: at }, nowOpacity: visible, then: null, thenOpacity: 0, textOpacity };
  }
  if (ctx.motion === "reduced") {
    if (span.p >= 1) return { ...base, now: span.to === null ? null : { start: 0, end: span.to }, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity };
    return {
      ...base,
      now: span.to === null ? null : { start: 0, end: span.to },
      nowOpacity: span.p,
      then: span.from === null ? null : { start: 0, end: span.from },
      thenOpacity: 1 - span.p,
      textOpacity,
    };
  }
  const shown = span.p <= 0 ? span.from !== null : span.p >= 1 ? span.to !== null : true;
  const end = mix(span.from ?? 0, span.to ?? 0, span.u);
  return { ...base, now: shown ? { start: 0, end } : null, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity };
}

function stacked(ctx: Context, category: string, objects: ReadonlyMap<string, ObjectFrame>, values: Map<string, ValueFrame>): SumFrame {
  const model = ctx.model;
  const ids = model.valuesOfCategory(category).map((value) => value.id);
  const spans = ids.map((id) => spanOf(ctx, id));
  const changing = spans.filter((span) => span.from !== span.to);
  const p = changing.length > 0 ? Math.min(...changing.map((span) => span.p)) : 1;
  let top = 0;
  let thenTop = 0;
  let nowTop = 0;
  const reduced = ctx.motion === "reduced" && p < 1;
  ids.forEach((id, i) => {
    const span = spans[i] as Span;
    const base = { id, struck: [], ghosts: [], mark: markTween(ctx, id, objects), text: tween<string | null>(null, null, 1), textOpacity: 0 };
    if (reduced) {
      const thenGeometry = span.from === null ? null : { start: thenTop, end: thenTop + span.from };
      const nowGeometry = span.to === null ? null : { start: nowTop, end: nowTop + span.to };
      thenTop += span.from ?? 0;
      nowTop += span.to ?? 0;
      const same = thenGeometry !== null && nowGeometry !== null && thenGeometry.start === nowGeometry.start && thenGeometry.end === nowGeometry.end;
      values.set(id, same ? { ...base, now: nowGeometry, nowOpacity: 1, then: null, thenOpacity: 0 } : { ...base, now: nowGeometry, nowOpacity: p, then: thenGeometry, thenOpacity: 1 - p });
      return;
    }
    const height = mix(span.from ?? 0, span.to ?? 0, span.u);
    const shown = span.p <= 0 ? span.from !== null : span.p >= 1 ? span.to !== null : span.from !== null || span.to !== null;
    values.set(id, { ...base, now: shown ? { start: top, end: top + height } : null, nowOpacity: 1, then: null, thenOpacity: 0 });
    top += shown ? height : 0;
  });
  const before = spans.flatMap((span) => (span.from === null ? [] : [span.from]));
  const after = spans.flatMap((span) => (span.to === null ? [] : [span.to]));
  const from = before.length > 0 ? signedText(sumOf(before)) : null;
  const to = after.length > 0 ? signedText(sumOf(after)) : null;
  const opacity = from === null && to === null ? 0 : from === null ? p : to === null ? 1 - p : 1;
  const drawnIds = ids.filter((_id, i) => (spans[i] as Span).from !== null || (spans[i] as Span).to !== null);
  const dim = drawnIds.length > 0 ? Math.min(...drawnIds.map((id) => objects.get(id)?.dim ?? 0)) : 0;
  const pieces = sumPieces(ctx, category);
  if (reduced) {
    return { category, end: to === null ? null : nowTop, text: tween(to, to, 1), opacity: to === null ? 0 : p, then: from === null ? null : { end: thenTop, text: from, opacity: 1 - p }, struck: pieces.struck, ghosts: pieces.ghosts, dim };
  }
  return { category, end: from === null && to === null ? null : top, text: tween(from, to, p), opacity, then: null, struck: pieces.struck, ghosts: pieces.ghosts, dim };
}

function sumPieces(ctx: Context, category: string): { struck: Struck[]; ghosts: Ghost[] } {
  const struck: Struck[] = [];
  const ghosts: Ghost[] = [];
  const current = ctx.cur.moment.sums.get(category);
  const leaving = ctx.prev.moment.sums.get(category);
  if (leaving && ctx.leave > 0) {
    struck.push({ text: signedText(leaving.previous), opacity: ctx.leave, leaving: true });
    ghosts.push({ at: leaving.previous, opacity: ctx.leave, leaving: true, neighbours: [] });
  }
  if (current) {
    const changed = ctx.model.valuesOfCategory(category).filter((value) => ctx.cur.moment.changed.has(value.id));
    const fade = Math.min(...changed.map((value) => fadeIn(ctx, valueAction(value.id))));
    if (fade > 0) {
      struck.push({ text: signedText(current.previous), opacity: fade, leaving: false });
      ghosts.push({ at: current.previous, opacity: fade, leaving: false, neighbours: [] });
    }
  }
  return { struck, ghosts };
}

function pillFrame(ctx: Context, category: string, objects: ReadonlyMap<string, ObjectFrame>): PillFrame | null {
  const pair = ctx.model.delta;
  if (!pair) return null;
  const before = `${pair.before}.${category}`;
  const after = `${pair.after}.${category}`;
  const unit = ctx.model.unit;
  const lookAt = (state: ChartState): PillLook | null => {
    const b = numberAt(state.lasting, before);
    const a = numberAt(state.lasting, after);
    return state.drawn.has(before) && state.drawn.has(after) && b !== null && a !== null ? pillLook(b, a, unit, null) : null;
  };
  const spans = [spanOf(ctx, before), spanOf(ctx, after)].filter((span) => span.from !== span.to);
  const p = spans.length > 0 ? Math.min(...spans.map((span) => span.p)) : 1;
  const opacity = Math.min(objects.get(before)?.visible ?? 0, objects.get(after)?.visible ?? 0);
  return { category, value: after, look: pillTween(lookAt(ctx.prev), lookAt(ctx.cur), p), opacity };
}

function tileFrame(ctx: Context, id: string): TileFrame {
  const tile = ctx.model.tileOf.get(id);
  const from = numberAt(ctx.prev.lasting, id) ?? tile?.value ?? 0;
  const to = numberAt(ctx.cur.lasting, id) ?? tile?.value ?? 0;
  const p = from === to ? 1 : progressOf(ctx, ctx.timeline.byId.has(valueAction(id)) ? valueAction(id) : null);
  const pieces = lookPieces(ctx, id);
  const look = (value: number) => (tile?.before === undefined ? null : pillLook(tile.before, value, tile.unit ?? null, tile.better ?? null));
  return { id, number: tween(signedText(from), signedText(to), p), struck: pieces.struck, pill: pillTween(look(from), look(to), p) };
}

function looping(model: ChartModel, state: ChartState, motion: Motion): boolean {
  if (motion !== "full") return false;
  if (state.pulse.length > 0) return true;
  return model.tiles.some((tile) => state.objects.get(tile.id)?.status === "busy");
}

function contextOf(model: ChartModel, machine: ChartMachine, step: number, timeline: StepTimeline, t: number, motion: Motion): Context {
  return {
    model,
    machine,
    step,
    prev: machine.state(step - 1),
    cur: machine.state(step),
    before: step >= 1 ? machine.state(step - 2) : null,
    carrier: machine.context(step),
    timeline,
    t,
    motion,
    leave: leaveOpacity(t, motion),
  };
}

export function computeChartFrame(model: ChartModel, machine: ChartMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): ChartFrame {
  const t = Math.max(0, rawT);
  const ctx = contextOf(model, machine, step, timeline, t, motion);
  const objects = machine.objectFrames(step, t, timeline, motion, (id) => progressOf(ctx, carrierOf(ctx, id)));
  const values = new Map<string, ValueFrame>();
  const sums = new Map<string, SumFrame>();
  const pills = new Map<string, PillFrame>();
  if (model.stacked) {
    for (const category of model.categories) sums.set(category.id, stacked(ctx, category.id, objects, values));
  } else {
    for (const value of model.values) values.set(value.id, sideBySide(ctx, value.id, objects));
    for (const category of model.categories) {
      const pill = pillFrame(ctx, category.id, objects);
      if (pill) pills.set(category.id, pill);
    }
  }
  const tiles = new Map(model.tiles.map((tile) => [tile.id, tileFrame(ctx, tile.id)]));
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: looping(model, ctx.cur, motion),
    step,
    t,
    motion,
    objects,
    values,
    sums,
    pills,
    tiles,
    busyPhase: loopPhase(t, motion),
  };
}

export function settledChartFrame(model: ChartModel, machine: ChartMachine, step: number, t: number, motion: Motion, momentary: boolean): ChartFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const amount = momentary ? leaveOpacity(t, motion) : 0;
  const values = new Map<string, ValueFrame>();
  const sums = new Map<string, SumFrame>();
  const pills = new Map<string, PillFrame>();
  const struckOf = (id: string): Struck[] => {
    const change = state.moment.changed.get(id);
    return change && amount > 0 ? [{ text: signedText(change.previous), opacity: amount, leaving: true }] : [];
  };
  const line = model.kind === "line";
  const before = step >= 0 ? machine.state(step - 1) : null;
  for (const value of model.values) {
    const number = state.drawn.has(value.id) ? numberAt(state.lasting, value.id) : null;
    const change = state.moment.changed.get(value.id);
    const ghosts: Ghost[] = [];
    if (change && amount > 0) {
      const neighbours: Ghost["neighbours"] = [];
      if (line && before) {
        const index = model.categories.findIndex((category) => category.id === value.category);
        for (const other of [index - 1, index + 1]) {
          const category = model.categories[other];
          if (!category) continue;
          const id = `${value.series}.${category.id}`;
          const at = numberAt(before.lasting, id);
          if (before.drawn.has(id) && at !== null) neighbours.push({ category: category.id, at });
        }
      }
      ghosts.push({ at: change.previous, opacity: amount, leaving: true, neighbours });
    }
    const mark = drawnMark(model, state, value.id);
    values.set(value.id, {
      id: value.id,
      now: number === null ? null : line ? { start: number, end: number } : { start: 0, end: number },
      nowOpacity: 1,
      then: null,
      thenOpacity: 0,
      text: tween(number === null ? null : signedText(number), number === null ? null : signedText(number), 1),
      textOpacity: number === null ? 0 : line ? (change ? amount : 0) : 1,
      struck: model.stacked ? [] : struckOf(value.id),
      ghosts: model.stacked ? [] : ghosts,
      mark: tween(mark, mark, 1),
    });
  }
  if (model.stacked) {
    for (const category of model.categories) {
      let top = 0;
      for (const value of model.valuesOfCategory(category.id)) {
        const frame = values.get(value.id);
        if (!frame?.now) continue;
        const height = frame.now.end;
        frame.now = { start: top, end: top + height };
        frame.textOpacity = 0;
        top += height;
      }
      const addends = model.valuesOfCategory(category.id).flatMap((value) => {
        const number = numberAt(state.lasting, value.id);
        return state.drawn.has(value.id) && number !== null ? [number] : [];
      });
      const text = addends.length > 0 ? signedText(sumOf(addends)) : null;
      const sum = state.moment.sums.get(category.id);
      const drawnIds = model.valuesOfCategory(category.id).filter((value) => state.drawn.has(value.id));
      const dim = drawnIds.length > 0 ? Math.min(...drawnIds.map((value) => settled.objects.get(value.id)?.dim ?? 0)) : 0;
      sums.set(category.id, {
        category: category.id,
        end: text === null ? null : top,
        text: tween(text, text, 1),
        opacity: text === null ? 0 : 1,
        then: null,
        struck: sum && amount > 0 ? [{ text: signedText(sum.previous), opacity: amount, leaving: true }] : [],
        ghosts: sum && amount > 0 ? [{ at: sum.previous, opacity: amount, leaving: true, neighbours: [] }] : [],
        dim,
      });
    }
  }
  const pair = model.delta;
  if (pair) {
    for (const category of model.categories) {
      const b = `${pair.before}.${category.id}`;
      const a = `${pair.after}.${category.id}`;
      const nb = numberAt(state.lasting, b);
      const na = numberAt(state.lasting, a);
      const look = state.drawn.has(a) && state.drawn.has(b) && nb !== null && na !== null ? pillLook(nb, na, model.unit, null) : null;
      pills.set(category.id, { category: category.id, value: a, look: { from: look, to: look, p: 1 }, opacity: look ? 1 : 0 });
    }
  }
  const tiles = new Map<string, TileFrame>();
  for (const tile of model.tiles) {
    const number = numberAt(state.lasting, tile.id) ?? tile.value;
    const look = tile.before === undefined ? null : pillLook(tile.before, number, tile.unit ?? null, tile.better ?? null);
    tiles.set(tile.id, { id: tile.id, number: tween(signedText(number), signedText(number), 1), struck: struckOf(tile.id), pill: { from: look, to: look, p: 1 } });
  }
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, values, sums, pills, tiles, busyPhase: 0 };
}
