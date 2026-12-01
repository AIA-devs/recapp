import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeGwFrame, settledGwFrame, type GwFrame, type GwMachine } from "./frame.js";
import { GwModel } from "./model.js";
import { gwSelection } from "./select.js";
import { gwHooks, type GwState } from "./state.js";
import type { GwScene } from "./types.js";
import { GwView } from "./view.js";

export class GwEngine implements SceneEngine<GwFrame> {
  readonly model: GwModel;
  readonly machine: GwMachine;
  readonly selection: SelectionSource<GwFrame>;

  constructor(readonly scene: GwScene) {
    this.model = new GwModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, gwHooks(this.model));
    this.selection = gwSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly GwState[] {
    return this.machine.states;
  }

  state(step: number): GwState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): GwFrame {
    if (step < 0) return settledGwFrame(this.model, this.machine, -1, 0, motion, false);
    return computeGwFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): GwFrame {
    return settledGwFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): GwView {
    return new GwView(this, env);
  }
}
