import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeFlowFrame, settledFlowFrame, type FlowFrame, type FlowMachine } from "./frame.js";
import { FlowModel } from "./model.js";
import { flowSelection } from "./select.js";
import { flowHooks, type FlowState } from "./state.js";
import type { FlowScene } from "./types.js";
import { FlowView } from "./view.js";

export class FlowEngine implements SceneEngine<FlowFrame> {
  readonly model: FlowModel;
  readonly machine: FlowMachine;
  readonly selection: SelectionSource<FlowFrame>;

  constructor(readonly scene: FlowScene) {
    this.model = new FlowModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, flowHooks(this.model));
    this.selection = flowSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly FlowState[] {
    return this.machine.states;
  }

  state(step: number): FlowState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): FlowFrame {
    if (step < 0) return settledFlowFrame(this.model, this.machine, -1, 0, motion, false);
    return computeFlowFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): FlowFrame {
    return settledFlowFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): FlowView {
    return new FlowView(this, env);
  }
}
