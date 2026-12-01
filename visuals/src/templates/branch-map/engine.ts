import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeBmFrame, settledBmFrame, type BmFrame, type BmMachine } from "./frame.js";
import { BmModel } from "./model.js";
import { bmSelection } from "./select.js";
import { bmHooks, type BmState } from "./state.js";
import type { BmScene } from "./types.js";
import { BmView } from "./view.js";

export class BmEngine implements SceneEngine<BmFrame> {
  readonly model: BmModel;
  readonly machine: BmMachine;
  readonly selection: SelectionSource<BmFrame>;

  constructor(readonly scene: BmScene) {
    this.model = new BmModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, bmHooks(this.model));
    this.selection = bmSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly BmState[] {
    return this.machine.states;
  }

  state(step: number): BmState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): BmFrame {
    if (step < 0) return settledBmFrame(this.model, this.machine, -1, 0, motion, false);
    return computeBmFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): BmFrame {
    return settledBmFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): BmView {
    return new BmView(this, env);
  }
}
