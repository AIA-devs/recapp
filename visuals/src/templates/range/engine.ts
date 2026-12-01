import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeRangeFrame, settledRangeFrame, type RangeFrame, type RangeMachine } from "./frame.js";
import { RangeModel } from "./model.js";
import { rangeSelection } from "./select.js";
import { rangeHooks, type RangeState } from "./state.js";
import type { RangeScene } from "./types.js";
import { RangeView } from "./view.js";

export class RangeEngine implements SceneEngine<RangeFrame> {
  readonly model: RangeModel;
  readonly machine: RangeMachine;
  readonly selection: SelectionSource<RangeFrame>;

  constructor(readonly scene: RangeScene) {
    this.model = new RangeModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, rangeHooks(this.model));
    this.selection = rangeSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly RangeState[] {
    return this.machine.states;
  }

  state(step: number): RangeState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): RangeFrame {
    if (step < 0) return settledRangeFrame(this.model, this.machine, -1, 0, motion, false);
    return computeRangeFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): RangeFrame {
    return settledRangeFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): RangeView {
    return new RangeView(this, env);
  }
}
