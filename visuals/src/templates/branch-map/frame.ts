import type { Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type StepTimeline } from "../../core/timeline.js";
import type { BmModel, BmObject } from "./model.js";
import { countAction, countersAt, type BmLasting, type BmMoment, type BmState } from "./state.js";
import type { BmStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export type BmMachine = StepMachine<BmObject, BmStep, BmLasting, BmMoment>;

export interface CounterFrame {
  from: string | null;
  to: string | null;
  p: number;
}

export interface BmFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  counters: Map<string, CounterFrame>;
}

function settledCounters(model: BmModel, state: BmState): Map<string, CounterFrame> {
  const out = new Map<string, CounterFrame>();
  for (const branch of model.branches) {
    const text = countersAt(state, branch.id)?.text ?? null;
    out.set(branch.id, { from: text, to: text, p: 1 });
  }
  return out;
}

export function computeBmFrame(model: BmModel, machine: BmMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): BmFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const counters = new Map<string, CounterFrame>();
  for (const branch of model.branches) {
    const before = countersAt(prev, branch.id)?.text ?? null;
    const after = countersAt(cur, branch.id)?.text ?? null;
    const action = timeline.byId.get(countAction(branch.id));
    if (action) counters.set(branch.id, { from: before, to: after, p: actionProgress(action, t) });
    else {
      const text = cur.drawn.has(branch.id) ? after : before;
      counters.set(branch.id, { from: text, to: text, p: 1 });
    }
  }
  return { common: machine.commonFrame(step, t, timeline, motion), loops: motion === "full" && cur.pulse.length > 0, step, t, motion, objects: machine.objectFrames(step, t, timeline, motion, () => 1), counters };
}

export function settledBmFrame(model: BmModel, machine: BmMachine, step: number, t: number, motion: Motion, momentary: boolean): BmFrame {
  const settled = machine.settled(step, t, motion, momentary);
  return { common: settled.common, loops: momentary && motion === "full" && machine.state(step).pulse.length > 0, step, t, motion, objects: settled.objects, counters: settledCounters(model, machine.state(step)) };
}
