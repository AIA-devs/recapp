import type { Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import type { StepTimeline } from "../../core/timeline.js";
import type { AnModel, AnObject } from "./model.js";
import { paintAnatomy, settledPaint, type AnLasting, type AnMoment, type AnPaint } from "./state.js";
import type { AnStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface AnFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  paint: AnPaint;
}

export type AnMachine = StepMachine<AnObject, AnStep, AnLasting, AnMoment>;

export function computeAnFrame(model: AnModel, machine: AnMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): AnFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: motion === "full" && cur.pulse.length > 0,
    step,
    t,
    motion,
    objects: machine.objectFrames(step, t, timeline, motion, () => 1),
    paint: paintAnatomy(model, prev, cur, timeline, t, motion, step >= 1 ? machine.state(step - 2) : null),
  };
}

export function settledAnFrame(model: AnModel, machine: AnMachine, step: number, t: number, motion: Motion, momentary: boolean): AnFrame {
  const settled = machine.settled(step, t, motion, momentary);
  const cur = machine.state(step);
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, paint: settledPaint(model, step >= 0 ? machine.state(step - 1) : null, cur, t, motion, momentary) };
}
