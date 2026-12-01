import { motionCurve } from "../../core/curve.js";
import { clamp01, tween, type Motion, type Tween } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, TIMING, type StepTimeline } from "../../core/timeline.js";
import type { InsidePaint } from "./inside.js";
import type { GwModel, GwObject } from "./model.js";
import { chipAction, failAction, fillOf, HOP_MS, LOSER_MS, sameSlot, slotOf, valueAction, WAVE_MS, type Fill, type GwLasting, type GwMoment, type GwState, type Slot } from "./state.js";
import type { GwStep } from "./types.js";
import type { Hop } from "./walk.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export type GwMachine = StepMachine<GwObject, GwStep, GwLasting, GwMoment>;

export interface TabEntry {
  position: number;
  opacity: number;
}

export interface ChipDraw {
  from: Slot;
  to: Slot;
  p: number;
  opacity: number;
}

export interface HopFrame {
  hop: Hop;
  fraction: number;
  opacity: number;
  refused: number;
  still: boolean;
}

export interface HolderForm {
  morph: number;
  inside: number;
}

export interface OpenFrame {
  from: string | null;
  to: string | null;
  u: number;
  graph: number;
  holders: Map<string, HolderForm>;
}

export interface GwFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  fills: Map<string, Tween<Fill>>;
  taint: Map<string, number>;
  tabs: Map<string, TabEntry[]>;
  values: Map<string, Tween<string | null>>;
  failures: Map<string, Tween<string | null>>;
  chips: Map<string, ChipDraw[]>;
  hops: HopFrame[];
  open: OpenFrame;
  insides: Map<string, InsidePaint>;
  viewState?: GwState;
}

export const REFUSE_MS = 300;
const ARRIVE_MS = 100;

export function openFrame(model: GwModel, from: string | null, to: string | null, u: number, motion: Motion): OpenFrame {
  const holders = new Map<string, HolderForm>();
  const reduced = motion === "reduced";
  for (const id of model.holders) {
    const was = from === id;
    const is = to === id;
    let form: HolderForm = { morph: is ? 1 : 0, inside: is ? 1 : 0 };
    if (is && !was) form = reduced ? { morph: u, inside: u } : { morph: motionCurve(clamp01(2 * u)), inside: clamp01(2 * u - 1) };
    else if (was && !is) form = reduced ? { morph: 1 - u, inside: 1 - u } : { morph: 1 - motionCurve(clamp01(2 * u - 1)), inside: 1 - clamp01(2 * u) };
    holders.set(id, form);
  }
  let graph = 1;
  if (from === to) graph = to === null ? 1 : 0;
  else if (from === null) graph = reduced ? 1 - u : 1 - clamp01(2 * u);
  else if (to === null) graph = reduced ? u : clamp01(2 * u - 1);
  else graph = 0;
  return { from, to, u, graph, holders };
}

function tabPosition(queue: readonly string[], id: string): number | null {
  const at = queue.indexOf(id);
  return at < 0 ? null : at + 1;
}

export function computeGwFrame(model: GwModel, machine: GwMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): GwFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const hasVisited = model.scene.queue.visited !== false;
  const openAction = timeline.byId.get("open");
  const openU = openAction ? actionProgress(openAction, t) : 1;
  const objects = machine.objectFrames(step, t, timeline, motion, (_id, appearing) => {
    if (motion === "reduced") return openU;
    return appearing ? clamp01(2 * openU - 1) : clamp01(2 * openU);
  });
  const open = openFrame(model, openAction ? prev.lasting.open : cur.lasting.open, cur.lasting.open, openU, motion);
  const before = prev.lasting.walk;
  const after = cur.lasting.walk;
  const at = (id: string) => actionProgress(timeline.byId.get(id), t);
  const reduced = motion === "reduced";
  const hopSpan = (id: string): { start: number; end: number } | null => {
    const hop = cur.moment.hops.find((entry) => entry.to === id && entry.kind !== "loser" && timeline.byId.has(entry.id));
    const action = hop ? timeline.byId.get(hop.id) : undefined;
    return action ? { start: action.start, end: action.start + (reduced ? action.duration : HOP_MS) } : null;
  };
  const arrival = (span: { start: number; end: number }): number => (reduced ? clamp01((t - span.start) / Math.max(1, span.end - span.start)) : t >= span.end ? 1 : 0);
  const hopByKind = (kind: Hop["kind"], key: "to" | "edge", id: string) => cur.moment.hops.find((entry) => entry.kind === kind && entry[key] === id);

  const fills = new Map<string, Tween<Fill>>();
  const values = new Map<string, Tween<string | null>>();
  const tabs = new Map<string, TabEntry[]>();
  const chips = new Map<string, ChipDraw[]>();
  const taint = new Map<string, number>();
  const visitAction = timeline.byId.get("visit");
  const taintAction = timeline.byId.get("taint");
  for (const id of model.nodes) {
    fills.set(id, tween(fillOf(before, id), fillOf(after, id), visitAction ? actionProgress(visitAction, t) : 1));

    const oldValue = before.values.get(id) ?? null;
    const newValue = after.values.get(id) ?? null;
    let valueP = 1;
    if (oldValue !== newValue) {
      const own = timeline.byId.get(valueAction(id));
      if (own) valueP = at(valueAction(id));
      else {
        const span = hopSpan(id);
        valueP = span === null ? 1 : arrival(span);
      }
    }
    values.set(id, tween(oldValue, newValue, valueP));

    const was = tabPosition(before.queue, id);
    const is = tabPosition(after.queue, id);
    const entries: TabEntry[] = [];
    const chip = timeline.byId.get(chipAction(id));
    const u = chip ? actionProgress(chip, t) : 1;
    if (was === is) {
      if (is !== null) entries.push({ position: is, opacity: 1 });
    } else if (was !== null && is !== null) {
      entries.push({ position: was, opacity: 1 - u }, { position: is, opacity: u });
    } else if (was !== null) {
      const ms = chip ? chip.duration * u : 0;
      entries.push({ position: was, opacity: reduced ? 1 - u : 1 - clamp01(ms / 400) });
    } else if (is !== null) {
      const span = hopSpan(id);
      if (span !== null) entries.push({ position: is, opacity: arrival(span) });
      else if (reduced) entries.push({ position: is, opacity: u });
      else entries.push({ position: is, opacity: clamp01((chip ? chip.duration * u - 400 : 400) / 400) });
    }
    tabs.set(id, entries.filter((entry) => entry.opacity > 0));

    const slotBefore = slotOf(before, id, hasVisited);
    const slotAfter = slotOf(after, id, hasVisited);
    const draws: ChipDraw[] = [];
    if (slotBefore && slotAfter) {
      if (sameSlot(slotBefore, slotAfter)) draws.push({ from: slotAfter, to: slotAfter, p: 1, opacity: 1 });
      else if (reduced) draws.push({ from: slotBefore, to: slotBefore, p: 1, opacity: 1 - u }, { from: slotAfter, to: slotAfter, p: 1, opacity: u });
      else draws.push({ from: slotBefore, to: slotAfter, p: motionCurve(u), opacity: 1 });
    } else if (slotAfter) {
      const waits = timeline.waiting.has(chipAction(id));
      const ms = chip ? chip.duration * u : 0;
      const opacity = chip === undefined ? 1 : reduced || waits ? u : clamp01((ms - 400) / 400);
      if (opacity > 0) draws.push({ from: slotAfter, to: slotAfter, p: 1, opacity });
    } else if (slotBefore) {
      const ms = chip ? chip.duration * u : 0;
      const opacity = chip === undefined ? 0 : reduced ? 1 - u : 1 - clamp01(ms / 400);
      if (opacity > 0) draws.push({ from: slotBefore, to: slotBefore, p: 1, opacity });
    }
    chips.set(id, draws);

    const was2 = before.taint.has(id);
    const is2 = after.taint.has(id);
    let amount = is2 ? 1 : 0;
    if (was2 !== is2 && taintAction) {
      const elapsed = t - taintAction.start;
      if (is2) {
        const wave = Math.max(0, cur.moment.waves.findIndex((group) => group.includes(id)));
        amount = reduced ? at("taint") : clamp01((elapsed - WAVE_MS * wave) / WAVE_MS);
      } else amount = 1 - (reduced ? at("taint") : clamp01(elapsed / WAVE_MS));
    }
    taint.set(id, amount);
  }

  const failures = new Map<string, Tween<string | null>>();
  for (const id of model.edges) {
    const oldText = before.failures.get(id) ?? null;
    const newText = after.failures.get(id) ?? null;
    let p = 1;
    if (oldText !== newText) {
      const hop = hopByKind("fail", "edge", id);
      const action = hop ? timeline.byId.get(hop.id) : undefined;
      if (action) p = arrival({ start: action.start, end: action.start + (reduced ? action.duration : HOP_MS) });
      else p = at(failAction(id));
    }
    failures.set(id, tween(oldText, newText, p));
  }

  const hops: HopFrame[] = [];
  for (const hop of cur.moment.hops) {
    const action = timeline.byId.get(hop.id);
    if (!action) continue;
    const loser = hop.kind === "loser";
    const race = hop.kind === "winner" || loser;
    if (reduced) {
      if (!race || t < action.start) continue;
      hops.push({ hop, fraction: 1, opacity: clamp01((t - action.start) / TIMING.reduced), refused: loser ? 1 : 0, still: true });
      continue;
    }
    const elapsed = t - action.start;
    if (elapsed < 0) continue;
    const span = loser ? LOSER_MS - REFUSE_MS : HOP_MS;
    if (elapsed >= action.duration) continue;
    const fraction = motionCurve(clamp01(elapsed / span));
    const refused = loser ? clamp01((elapsed - span) / ARRIVE_MS) : 0;
    const opacity = loser ? 1 - clamp01((elapsed - span) / REFUSE_MS) : 1;
    hops.push({ hop, fraction, opacity, refused, still: false });
  }

  const insides = new Map<string, InsidePaint>();
  for (const [holder, inside] of model.insides) insides.set(holder, inside.paint({ step, before: step >= 1 ? machine.state(step - 2) : null, prev, cur, timeline, t, motion }));
  let busy = false;
  for (const [id, object] of cur.objects) if (object.status === "busy" && cur.drawn.has(id)) busy = true;
  return { common: machine.commonFrame(step, t, timeline, motion), loops: motion === "full" && (cur.pulse.length > 0 || busy), step, t, motion, objects, fills, taint, tabs, values, failures, chips, hops, open, insides };
}

export function settledGwFrame(model: GwModel, machine: GwMachine, step: number, t: number, motion: Motion, momentary: boolean): GwFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const hasVisited = model.scene.queue.visited !== false;
  const walk = state.lasting.walk;
  const fills = new Map<string, Tween<Fill>>();
  const values = new Map<string, Tween<string | null>>();
  const tabs = new Map<string, TabEntry[]>();
  const chips = new Map<string, ChipDraw[]>();
  const taint = new Map<string, number>();
  for (const id of model.nodes) {
    const fill = fillOf(walk, id);
    fills.set(id, tween(fill, fill, 1));
    const value = walk.values.get(id) ?? null;
    values.set(id, tween(value, value, 1));
    const position = tabPosition(walk.queue, id);
    tabs.set(id, position === null ? [] : [{ position, opacity: 1 }]);
    const slot = slotOf(walk, id, hasVisited);
    chips.set(id, slot ? [{ from: slot, to: slot, p: 1, opacity: 1 }] : []);
    taint.set(id, walk.taint.has(id) ? 1 : 0);
  }
  const failures = new Map<string, Tween<string | null>>();
  for (const id of model.edges) {
    const text = walk.failures.get(id) ?? null;
    failures.set(id, tween(text, text, 1));
  }
  const insides = new Map<string, InsidePaint>();
  const previous = step >= 0 ? machine.state(step - 1) : null;
  for (const [holder, inside] of model.insides) insides.set(holder, inside.settled({ step, previous, state, t, motion, momentary }));
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, fills, taint, tabs, values, failures, chips, hops: [], open: openFrame(model, state.lasting.open, state.lasting.open, 1, motion), insides };
}
