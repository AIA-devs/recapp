import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computePipelineFrame, settledPipelineFrame, type PipelineFrame, type PipelineMachine } from "./frame.js";
import { PipelineModel } from "./model.js";
import { pipelineHooks, type PipelineState } from "./state.js";
import { pipelineSelection } from "./select.js";
import type { PipelineScene } from "./types.js";
import { PipelineView } from "./view.js";

export class PipelineEngine implements SceneEngine<PipelineFrame> {
  readonly model: PipelineModel;
  readonly machine: PipelineMachine;
  readonly selection: SelectionSource<PipelineFrame>;

  constructor(readonly scene: PipelineScene) {
    this.model = new PipelineModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, pipelineHooks(this.model));
    this.selection = pipelineSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly PipelineState[] {
    return this.machine.states;
  }

  state(step: number): PipelineState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): PipelineFrame {
    if (step < 0) return settledPipelineFrame(this.machine, -1, 0, motion, false);
    return computePipelineFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): PipelineFrame {
    return settledPipelineFrame(this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): PipelineView {
    return new PipelineView(this, env);
  }
}
