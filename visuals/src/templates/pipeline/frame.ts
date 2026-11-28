import { motionCurve } from "../../core/curve.js";
import { clamp01, type Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, type StepTimeline } from "../../core/timeline.js";
import type { PipelineModel, PipelineObject } from "./model.js";
import { TOKEN_ACTION, type PipelineLasting } from "./state.js";
import type { PipelineStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface TokenFrame {
  from: number;
  to: number;
  travel: boolean;
  fraction: number;
  out: number;
  in: number;
}

export interface PipelineFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  token: TokenFrame;
  busyPhase: number;
}

export type PipelineMachine = StepMachine<PipelineObject, PipelineStep, PipelineLasting, null>;

export function settledToken(position: number): TokenFrame {
  return { from: position, to: position, travel: false, fraction: 1, out: 0, in: 1 };
}

export function tokenFrame(from: number, to: number, timeline: StepTimeline, t: number, motion: Motion): TokenFrame {
  const action = timeline.byId.get(TOKEN_ACTION);
  if (!action || from === to) return settledToken(to);
  const u = actionProgress(action, t);
  if (motion === "reduced") return { from, to, travel: false, fraction: u, out: 1 - u, in: u };
  if (to < from) return { from, to, travel: false, fraction: u, out: 1 - clamp01(2 * u), in: clamp01(2 * u - 1) };
  if (u >= 1) return settledToken(to);
  if (u <= 0) return settledToken(from);
  return { from, to, travel: true, fraction: motionCurve(u), out: 0, in: 1 };
}

function looping(model: PipelineModel, machine: PipelineMachine, step: number, motion: Motion): boolean {
  if (motion !== "full") return false;
  const state = machine.state(step);
  if (state.pulse.length > 0) return true;
  return model.stages.some((id) => state.objects.get(id)?.status === "busy");
}

export function computePipelineFrame(model: PipelineModel, machine: PipelineMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): PipelineFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops: looping(model, machine, step, motion),
    step,
    t,
    motion,
    objects: machine.objectFrames(step, t, timeline, motion, () => 1),
    token: tokenFrame(prev.lasting.position, cur.lasting.position, timeline, t, motion),
    busyPhase: loopPhase(t, motion),
  };
}

export function settledPipelineFrame(machine: PipelineMachine, step: number, t: number, motion: Motion, momentary: boolean): PipelineFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, token: settledToken(state.lasting.position), busyPhase: 0 };
}
