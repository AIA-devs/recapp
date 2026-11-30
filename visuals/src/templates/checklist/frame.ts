import { clamp01, mix, type Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type StepTimeline } from "../../core/timeline.js";
import type { Result } from "./limits.js";
import { SECTIONS, type ChecklistModel, type ChecklistObject, type Section } from "./model.js";
import { checkAction, TALLY_ACTION, type ChecklistLasting, type ChecklistMoment, type ChecklistState, type Tally } from "./state.js";
import type { ChecklistStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface ResultFrame {
  from: Result | null;
  to: Result | null;
  p: number;
  outcome: number;
}

export interface TallyFrame {
  from: Tally;
  to: Tally;
  p: number;
}

export interface ChecklistFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  results: Map<string, ResultFrame>;
  headers: Record<Section, number>;
  tally: TallyFrame;
  busyPhase: number;
}

export type ChecklistMachine = StepMachine<ChecklistObject, ChecklistStep, ChecklistLasting, ChecklistMoment>;

function looping(model: ChecklistModel, state: ChecklistState, motion: Motion): boolean {
  if (motion !== "full") return false;
  if (state.pulse.length > 0) return true;
  return model.work.some((id) => state.drawn.has(id) && state.objects.get(id)?.status === "busy");
}

function settledHeaders(model: ChecklistModel, state: ChecklistState): Record<Section, number> {
  const out: Record<Section, number> = { ask: 0, work: 0, risk: 0 };
  for (const section of SECTIONS) out[section] = model.ids(section).some((id) => state.drawn.has(id)) ? 1 : 0;
  return out;
}

function headerShares(model: ChecklistModel, prev: ChecklistState, cur: ChecklistState, objects: ReadonlyMap<string, ObjectFrame>): Record<Section, number> {
  const before = settledHeaders(model, prev);
  const after = settledHeaders(model, cur);
  const out: Record<Section, number> = { ...after };
  for (const section of SECTIONS) {
    if (before[section] === after[section]) continue;
    const appearing = after[section] === 1;
    out[section] = Math.max(0, ...model.ids(section).filter((id) => prev.drawn.has(id) !== appearing && cur.drawn.has(id) === appearing).map((id) => objects.get(id)?.visible ?? (appearing ? 1 : 0)));
  }
  return out;
}

export function computeChecklistFrame(model: ChecklistModel, machine: ChecklistMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): ChecklistFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const objects = machine.objectFrames(step, t, timeline, motion, () => 1);
  const results = new Map<string, ResultFrame>();
  for (const ask of model.asks) {
    const from = prev.lasting.results.get(ask) ?? null;
    const to = cur.lasting.results.get(ask) ?? null;
    const p = from === to ? 1 : actionProgress(timeline.byId.get(checkAction(ask)), t);
    const outcome = model.outcome(ask) === null ? 0 : clamp01(mix(from !== null ? 1 : 0, to !== null ? 1 : 0, p));
    results.set(ask, { from, to, p, outcome });
  }
  const before = prev.moment.tally;
  const after = cur.moment.tally;
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: looping(model, cur, motion),
    step,
    t,
    motion,
    objects,
    results,
    headers: headerShares(model, prev, cur, objects),
    tally: { from: before, to: after, p: before.text === after.text ? 1 : actionProgress(timeline.byId.get(TALLY_ACTION), t) },
    busyPhase: loopPhase(t, motion),
  };
}

export function settledChecklistFrame(model: ChecklistModel, machine: ChecklistMachine, step: number, t: number, motion: Motion, momentary: boolean): ChecklistFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const results = new Map<string, ResultFrame>();
  for (const ask of model.asks) {
    const result = state.lasting.results.get(ask) ?? null;
    results.set(ask, { from: result, to: result, p: 1, outcome: model.outcome(ask) !== null && result !== null ? 1 : 0 });
  }
  return {
    common: settled.common,
    step,
    t: 0,
    motion,
    objects: settled.objects,
    results,
    headers: settledHeaders(model, state),
    tally: { from: state.moment.tally, to: state.moment.tally, p: 1 },
    busyPhase: 0,
  };
}
