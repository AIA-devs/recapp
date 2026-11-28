import { motionCurve } from "../../core/curve.js";
import type { Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type StepTimeline } from "../../core/timeline.js";
import type { SequenceModel, SequenceObject } from "./model.js";
import type { SequenceLasting, SequenceMoment } from "./state.js";
import type { SequenceStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export type SequenceMachine = StepMachine<SequenceObject, SequenceStep, SequenceLasting, SequenceMoment>;

export interface SequenceFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  drawing: Map<string, number>;
  busyPhase: number;
}

function hasLoops(machine: SequenceMachine, step: number, motion: Motion): boolean {
  if (motion !== "full") return false;
  const state = machine.state(step);
  if (state.pulse.length > 0) return true;
  for (const [id, object] of state.objects) if (object.status === "busy" && state.drawn.has(id)) return true;
  return false;
}

export function computeSequenceFrame(model: SequenceModel, machine: SequenceMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): SequenceFrame {
  const t = Math.max(0, rawT);
  const objects = machine.objectFrames(step, t, timeline, motion, (id, appearing) => (appearing ? actionProgress(timeline.byId.get(`message:${id}`), t) : 1));
  const drawing = new Map<string, number>();
  if (motion === "full") {
    for (const id of model.messages) {
      const action = timeline.byId.get(`message:${id}`);
      const frame = objects.get(id);
      if (!action || !frame || frame.entering !== "appear") continue;
      drawing.set(id, motionCurve(actionProgress(action, t)));
      objects.set(id, { ...frame, visible: 1 });
    }
  }
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: hasLoops(machine, step, motion),
    step,
    t,
    motion,
    objects,
    drawing,
    busyPhase: loopPhase(t, motion),
  };
}

export function settledSequenceFrame(machine: SequenceMachine, step: number, t: number, motion: Motion, momentary: boolean): SequenceFrame {
  const settled = machine.settled(step, t, motion, momentary);
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, drawing: new Map(), busyPhase: 0 };
}
