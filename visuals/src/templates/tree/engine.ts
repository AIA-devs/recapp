import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeTreeFrame, settledTreeFrame, type TreeFrame, type TreeMachine } from "./frame.js";
import { TreeModel } from "./model.js";
import { treeSelection } from "./select.js";
import { treeHooks, type TreeState } from "./state.js";
import type { TreeScene } from "./types.js";
import { TreeView } from "./view.js";

export class TreeEngine implements SceneEngine<TreeFrame> {
  readonly model: TreeModel;
  readonly machine: TreeMachine;
  readonly selection: SelectionSource<TreeFrame>;

  constructor(readonly scene: TreeScene) {
    this.model = new TreeModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, treeHooks(this.model));
    this.selection = treeSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly TreeState[] {
    return this.machine.states;
  }

  state(step: number): TreeState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): TreeFrame {
    if (step < 0) return settledTreeFrame(this.model, this.machine, -1, 0, motion, false);
    return computeTreeFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): TreeFrame {
    return settledTreeFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): TreeView {
    return new TreeView(this, env);
  }
}
