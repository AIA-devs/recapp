import { motionCurve } from "../../core/curve.js";
import { clamp01, tween, type Motion, type Tween } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, leaveOpacity, type StepTimeline } from "../../core/timeline.js";
import type { StatesModel, StatesObject } from "./model.js";
import { FILL_MS, MOVE_ACTION, PLACE_ACTION, SEGMENT_MS, TAG_ACTION, type StatesLasting, type StatesMoment } from "./state.js";
import type { StatesStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export type TokenAt = { kind: "rest"; state: string } | { kind: "path"; transition: string; fraction: number };

export interface TokenGhost {
  at: TokenAt;
  tag: Tween<string | null>;
  opacity: number;
}

export interface StatesFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  tokens: TokenGhost[];
  taken: Map<string, number>;
  busyPhase: number;
}

export type StatesMachine = StepMachine<StatesObject, StatesStep, StatesLasting, StatesMoment>;

function still(tag: string | null): Tween<string | null> {
  return tween(tag, tag, 1);
}

export function tokenGhosts(machine: StatesMachine, step: number, t: number, timeline: StepTimeline, motion: Motion): TokenGhost[] {
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const from = prev.lasting.at;
  const to = cur.lasting.at;
  const tagFrom = prev.lasting.tag;
  const tagTo = cur.lasting.tag;
  const route = cur.moment.route;
  const tagAction = timeline.byId.get(TAG_ACTION);
  const tagged = tween(tagFrom, tagTo, tagAction ? actionProgress(tagAction, t) : 1);
  const move = timeline.byId.get(MOVE_ACTION);
  const place = timeline.byId.get(PLACE_ACTION);
  const fade = (u: number): TokenGhost[] => {
    const out: TokenGhost[] = [];
    if (from !== null && u < 1) out.push({ at: { kind: "rest", state: from }, tag: still(tagFrom), opacity: 1 - u });
    if (to !== null && u > 0) out.push({ at: { kind: "rest", state: to }, tag: still(tagTo), opacity: u });
    return out;
  };
  if (move && route.length > 0) {
    const u = actionProgress(move, t);
    if (motion === "reduced") {
      if (from === to && to !== null) return [{ at: { kind: "rest", state: to }, tag: tagged, opacity: 1 }];
      return fade(u);
    }
    if (t < move.start) return from !== null ? [{ at: { kind: "rest", state: from }, tag: still(tagFrom), opacity: 1 }] : [];
    if (u >= 1) return to !== null ? [{ at: { kind: "rest", state: to }, tag: tagged, opacity: 1 }] : [];
    const elapsed = t - move.start;
    const k = Math.min(route.length - 1, Math.max(0, Math.floor(elapsed / SEGMENT_MS)));
    const local = clamp01((elapsed - SEGMENT_MS * k) / SEGMENT_MS);
    return [{ at: { kind: "path", transition: route[k] ?? "", fraction: motionCurve(local) }, tag: still(tagFrom), opacity: 1 }];
  }
  if (place) return fade(actionProgress(place, t));
  return to !== null ? [{ at: { kind: "rest", state: to }, tag: tagged, opacity: 1 }] : [];
}

export function takenLook(machine: StatesMachine, step: number, t: number, timeline: StepTimeline, motion: Motion): Map<string, number> {
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const out = new Map<string, number>();
  const leave = leaveOpacity(t, motion);
  if (leave > 0) for (const id of prev.moment.route) out.set(id, leave);
  const move = timeline.byId.get(MOVE_ACTION);
  if (!move) return out;
  const route = cur.moment.route;
  const seen = new Set<string>();
  route.forEach((id, k) => {
    if (seen.has(id)) return;
    seen.add(id);
    const fill = motion === "reduced" ? actionProgress(move, t) : clamp01((t - (move.start + SEGMENT_MS * k)) / FILL_MS);
    out.set(id, Math.max(out.get(id) ?? 0, fill));
  });
  return out;
}

function looping(model: StatesModel, machine: StatesMachine, step: number, motion: Motion): boolean {
  if (motion !== "full") return false;
  const state = machine.state(step);
  if (state.pulse.length > 0) return true;
  return model.states.some((id) => state.objects.get(id)?.status === "busy");
}

export function computeStatesFrame(model: StatesModel, machine: StatesMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): StatesFrame {
  const t = Math.max(0, rawT);
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: looping(model, machine, step, motion),
    step,
    t,
    motion,
    objects: machine.objectFrames(step, t, timeline, motion, () => 1),
    tokens: tokenGhosts(machine, step, t, timeline, motion),
    taken: takenLook(machine, step, t, timeline, motion),
    busyPhase: loopPhase(t, motion),
  };
}

export function settledStatesFrame(machine: StatesMachine, step: number, t: number, motion: Motion, momentary: boolean): StatesFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const amount = momentary ? leaveOpacity(t, motion) : 0;
  const taken = new Map<string, number>();
  if (amount > 0) for (const id of state.moment.route) taken.set(id, amount);
  const at = state.lasting.at;
  return {
    common: settled.common,
    step,
    t: 0,
    motion,
    objects: settled.objects,
    tokens: at !== null ? [{ at: { kind: "rest", state: at }, tag: still(state.lasting.tag), opacity: 1 }] : [],
    taken,
    busyPhase: 0,
  };
}
