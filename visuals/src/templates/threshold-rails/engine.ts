import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeTrFrame, settledTrFrame, type TrFrame, type TrMachine } from "./frame.js";
import { scaleAxis } from "./layout.js";
import { TrModel } from "./model.js";
import type { Axis } from "./numbers.js";
import { trSelection } from "./select.js";
import { trHooks, type TrState } from "./state.js";
import type { TrScene } from "./types.js";
import { TrView } from "./view.js";

export class TrEngine implements SceneEngine<TrFrame> {
  readonly model: TrModel;
  readonly machine: TrMachine;
  readonly selection: SelectionSource<TrFrame>;
  readonly axis: Axis;

  constructor(readonly scene: TrScene) {
    this.model = new TrModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, trHooks(this.model));
    const axis = scaleAxis(this.model);
    if (!axis) throw new Error("A threshold-rails scene needs a value range.");
    this.axis = axis;
    this.selection = trSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly TrState[] {
    return this.machine.states;
  }

  state(step: number): TrState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): TrFrame {
    if (step < 0) return settledTrFrame(this.model, this.machine, -1, 0, motion, false);
    return computeTrFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): TrFrame {
    return settledTrFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): TrView {
    return new TrView(this, env);
  }
}
