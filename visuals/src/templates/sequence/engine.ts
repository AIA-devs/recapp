import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeSequenceFrame, settledSequenceFrame, type SequenceFrame, type SequenceMachine } from "./frame.js";
import { SequenceModel } from "./model.js";
import { sequenceHooks, type SequenceState } from "./state.js";
import { sequenceSelection } from "./select.js";
import type { SequenceScene } from "./types.js";
import { SequenceView } from "./view.js";

export class SequenceEngine implements SceneEngine<SequenceFrame> {
  readonly model: SequenceModel;
  readonly machine: SequenceMachine;
  readonly selection: SelectionSource<SequenceFrame>;

  constructor(readonly scene: SequenceScene) {
    this.model = new SequenceModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, sequenceHooks(this.model));
    this.selection = sequenceSelection(this);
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
    const seeds = this.machine.seeds(step);
    const drawnIn = new Set(seeds.filter((seed) => seed.kind === "message").flatMap((seed) => seed.targets));
    return seeds.map((seed) => {
      const target = seed.targets[0];
      return seed.kind === "callout" && target !== undefined && drawnIn.has(target) ? { ...seed, waitFor: target } : seed;
    });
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
