import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeSequenceFrame, settledSequenceFrame, type SequenceFrame, type SequenceMachine } from "./frame.js";
import { SequenceModel } from "./model.js";
import { sequenceHooks, type SequenceState } from "./state.js";
import type { SequenceScene } from "./types.js";
import { SequenceView } from "./view.js";

export class SequenceEngine implements SceneEngine<SequenceFrame> {
  readonly model: SequenceModel;
  readonly machine: SequenceMachine;

  constructor(readonly scene: SequenceScene) {
    this.model = new SequenceModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, sequenceHooks(this.model));
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly SequenceState[] {
    return this.machine.states;
  }

  state(step: number): SequenceState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): SequenceFrame {
    if (step < 0) return settledSequenceFrame(this.machine, -1, 0, motion, false);
    return computeSequenceFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): SequenceFrame {
    return settledSequenceFrame(this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): SequenceView {
    return new SequenceView(this, env);
  }
}
