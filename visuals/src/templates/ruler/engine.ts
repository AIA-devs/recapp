import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeRulerFrame, settledRulerFrame, type RulerFrame, type RulerMachine } from "./frame.js";
import { RulerModel } from "./model.js";
import { rulerSelection } from "./select.js";
import { rulerHooks, type RulerState } from "./state.js";
import type { RulerScene } from "./types.js";
import { RulerView } from "./view.js";

export class RulerEngine implements SceneEngine<RulerFrame> {
  readonly model: RulerModel;
  readonly machine: RulerMachine;
  readonly selection: SelectionSource<RulerFrame>;

  constructor(readonly scene: RulerScene) {
    this.model = new RulerModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, rulerHooks(this.model));
    this.selection = rulerSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly RulerState[] {
    return this.machine.states;
  }

  state(step: number): RulerState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): RulerFrame {
    if (step < 0) return settledRulerFrame(this.model, this.machine, -1, 0, motion, false);
    return computeRulerFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): RulerFrame {
    return settledRulerFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): RulerView {
    return new RulerView(this, env);
  }
}
