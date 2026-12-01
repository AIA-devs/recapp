import type { Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import type { ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import type { StepTimeline } from "../../core/timeline.js";
import type { FormulaModel, FormulaObject } from "./model.js";
import { fieldFrames, partFrames, settledFields, settledParts, type PutFrame, type StrikeFrame } from "./progress.js";
import type { FormulaLasting, FormulaMoment } from "./state.js";
import type { FormulaStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";
export type { PutFrame, StrikeFrame } from "./progress.js";

export interface FormulaFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  puts: Map<string, PutFrame>;
  strikes: Map<string, StrikeFrame>;
  parts: Map<string, number>;
}

export type FormulaMachine = StepMachine<FormulaObject, FormulaStep, FormulaLasting, FormulaMoment>;

export function computeFormulaFrame(model: FormulaModel, machine: FormulaMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): FormulaFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const objects = machine.objectFrames(step, t, timeline, motion, () => 1);
  const fields = fieldFrames({ symbols: model.symbols, terms: model.terms, prev: prev.lasting, cur: cur.lasting, wasDrawn: (id) => prev.drawn.has(id), timeline, t, motion });
  return { common: machine.commonFrame(step, t, timeline, motion), loops: motion === "full" && cur.pulse.length > 0, step, t, motion, objects, parts: partFrames(model.index.ids(), prev, cur, timeline, t), ...fields };
}

export function settledFormulaFrame(model: FormulaModel, machine: FormulaMachine, step: number, t: number, motion: Motion, momentary: boolean): FormulaFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, parts: settledParts(model.index.ids(), state), ...settledFields(model.symbols, model.terms, state.lasting) };
}
