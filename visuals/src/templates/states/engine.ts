import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeStatesFrame, settledStatesFrame, type StatesFrame, type StatesMachine } from "./frame.js";
import { StatesModel } from "./model.js";
import { statesSelection } from "./select.js";
import { statesHooks, type StatesState } from "./state.js";
import type { StatesScene } from "./types.js";
import { StatesView } from "./view.js";

export class StatesEngine implements SceneEngine<StatesFrame> {
  readonly model: StatesModel;
  readonly machine: StatesMachine;
  readonly selection: SelectionSource<StatesFrame>;

  constructor(readonly scene: StatesScene) {
    this.model = new StatesModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, statesHooks(this.model));
    this.selection = statesSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  state(step: number): StatesState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): StatesFrame {
    if (step < 0) return settledStatesFrame(this.machine, -1, 0, motion, false);
    return computeStatesFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): StatesFrame {
    return settledStatesFrame(this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): StatesView {
    return new StatesView(this, env);
  }
}
