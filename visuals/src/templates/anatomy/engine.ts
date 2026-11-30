import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { AnyState, SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeAnFrame, settledAnFrame, type AnFrame, type AnMachine } from "./frame.js";
import { AnModel } from "./model.js";
import { anatomyFacts, anatomyLabel, anatomyOrder } from "./select.js";
import { AnInstance, anatomyHooks, type AnLasting, type AnMoment } from "./state.js";
import type { StepState } from "../../core/fold.js";
import type { AnScene } from "./types.js";
import { AnView } from "./view.js";

export type AnState = StepState<AnLasting, AnMoment>;

export class AnEngine implements SceneEngine<AnFrame> {
  readonly model: AnModel;
  readonly instance: AnInstance;
  readonly machine: AnMachine;
  readonly selection: SelectionSource<AnFrame>;

  constructor(readonly scene: AnScene) {
    this.model = new AnModel(scene);
    this.instance = new AnInstance(this.model, scene.steps);
    this.machine = new StepMachine(this.model.index, scene.steps, anatomyHooks(this.instance, (id) => this.model.index.order(id)));
    this.selection = {
      state: (step) => this.machine.state(Math.max(-1, Math.min(this.stepCount - 1, step))) as AnyState,
      order: (drawn) => anatomyOrder(this.model, drawn),
      label: (id, state) => anatomyLabel(this.model, this.instance, state, id),
      facts: (id, at) => {
        const state = at.state;
        const prev = at.step >= 0 ? this.machine.state(at.step - 1) : null;
        return anatomyFacts(this.model, this.instance, id, { step: at.step, objects: state.objects, drawn: at.drawn, prevDrawn: prev?.drawn ?? null }, at.label);
      },
    };
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly AnState[] {
    return this.machine.states;
  }

  state(step: number): AnState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): AnFrame {
    if (step < 0) return settledAnFrame(this.model, this.machine, -1, 0, motion, false);
    return computeAnFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): AnFrame {
    return settledAnFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): AnView {
    return new AnView(this, env);
  }
}
