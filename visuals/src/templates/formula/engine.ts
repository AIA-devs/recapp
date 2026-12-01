import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeFormulaFrame, settledFormulaFrame, type FormulaFrame, type FormulaMachine } from "./frame.js";
import { FormulaModel } from "./model.js";
import { formulaSelection } from "./select.js";
import { formulaHooks, type FormulaState } from "./state.js";
import type { FormulaScene } from "./types.js";
import { FormulaView } from "./view.js";

export class FormulaEngine implements SceneEngine<FormulaFrame> {
  readonly model: FormulaModel;
  readonly machine: FormulaMachine;
  readonly selection: SelectionSource<FormulaFrame>;

  constructor(readonly scene: FormulaScene) {
    this.model = new FormulaModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, formulaHooks(this.model));
    this.selection = formulaSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  state(step: number): FormulaState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): FormulaFrame {
    if (step < 0) return settledFormulaFrame(this.model, this.machine, -1, 0, motion, false);
    return computeFormulaFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): FormulaFrame {
    return settledFormulaFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): FormulaView {
    return new FormulaView(this, env);
  }
}
