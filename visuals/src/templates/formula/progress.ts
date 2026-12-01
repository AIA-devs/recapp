import { motionCurve } from "../../core/curve.js";
import { mix, type Motion } from "../../core/frame.js";
import { ancestorsOf, type Emphasis, type FocusGraph } from "../../core/state.js";
import { actionProgress, type StepTimeline } from "../../core/timeline.js";
import { putAction, strikeAction, type FormulaLasting } from "./state.js";

export interface PutFrame {
  from: string | null;
  to: string | null;
  p: number;
}

export interface StrikeFrame {
  length: number;
  opacity: number;
}

export interface FieldFrames {
  puts: Map<string, PutFrame>;
  strikes: Map<string, StrikeFrame>;
}

export interface FormulaPaint extends FieldFrames {
  parts: Map<string, number>;
}

export interface Focused {
  focus: readonly string[] | null;
  emphasis: ReadonlyMap<string, Emphasis>;
  graph: FocusGraph;
  drawn: ReadonlySet<string>;
}

function partsDim(state: Focused, id: string): number {
  const emphasis = state.emphasis.get(id);
  if (emphasis === "dimmed") return 1;
  const listed = state.focus;
  if (emphasis !== "focused" || listed === null) return 0;
  return listed.includes(id) || ancestorsOf(id, state.graph).some((holder) => listed.includes(holder)) ? 0 : 1;
}

export function settledParts(ids: Iterable<string>, state: Focused): Map<string, number> {
  return new Map([...ids].map((id) => [id, partsDim(state, id)]));
}

export function partFrames(ids: Iterable<string>, prev: Focused, cur: Focused, timeline: StepTimeline, t: number): Map<string, number> {
  const p = timeline.byId.has("focus") ? actionProgress(timeline.byId.get("focus"), t) : 1;
  return new Map([...ids].map((id) => [id, prev.drawn.has(id) ? mix(partsDim(prev, id), partsDim(cur, id), p) : partsDim(cur, id)]));
}

const NONE: StrikeFrame = { length: 0, opacity: 0 };
const DONE: StrikeFrame = { length: 1, opacity: 1 };

export function settledFields(symbols: readonly string[], terms: readonly string[], lasting: FormulaLasting): FieldFrames {
  const puts = new Map<string, PutFrame>();
  for (const id of symbols) {
    const value = lasting.puts.get(id) ?? null;
    puts.set(id, { from: value, to: value, p: 1 });
  }
  const strikes = new Map<string, StrikeFrame>();
  for (const id of terms) strikes.set(id, lasting.strikes.has(id) ? DONE : NONE);
  return { puts, strikes };
}

export interface FieldContext {
  symbols: readonly string[];
  terms: readonly string[];
  prev: FormulaLasting;
  cur: FormulaLasting;
  wasDrawn(id: string): boolean;
  timeline: StepTimeline;
  t: number;
  motion: Motion;
}

export function fieldFrames(ctx: FieldContext): FieldFrames {
  const puts = new Map<string, PutFrame>();
  for (const id of ctx.symbols) {
    const to = ctx.cur.puts.get(id) ?? null;
    const before = ctx.prev.puts.get(id) ?? null;
    const from = ctx.wasDrawn(id) ? before : to;
    puts.set(id, { from, to, p: from === to ? 1 : actionProgress(ctx.timeline.byId.get(putAction(id)), ctx.t) });
  }
  const strikes = new Map<string, StrikeFrame>();
  for (const id of ctx.terms) {
    const was = ctx.prev.strikes.has(id);
    const is = ctx.cur.strikes.has(id);
    if (was === is || !ctx.wasDrawn(id)) {
      strikes.set(id, is ? DONE : NONE);
      continue;
    }
    const p = actionProgress(ctx.timeline.byId.get(strikeAction(id)), ctx.t);
    if (is) strikes.set(id, ctx.motion === "reduced" ? { length: 1, opacity: p } : { length: motionCurve(p), opacity: 1 });
    else strikes.set(id, { length: 1, opacity: 1 - p });
  }
  return { puts, strikes };
}
