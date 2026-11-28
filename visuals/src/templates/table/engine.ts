import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeTableFrame, settledTableFrame, type TableFrame, type TableMachine } from "./frame.js";
import { TableModel } from "./model.js";
import { tableHooks, type TableState } from "./state.js";
import { tableSelection } from "./select.js";
import type { TableScene } from "./types.js";
import { TableView } from "./view.js";

export class TableEngine implements SceneEngine<TableFrame> {
  readonly model: TableModel;
  readonly machine: TableMachine;
  readonly selection: SelectionSource<TableFrame>;

  constructor(readonly scene: TableScene) {
    this.model = new TableModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, tableHooks(this.model));
    this.selection = tableSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly TableState[] {
    return this.machine.states;
  }

  state(step: number): TableState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): TableFrame {
    if (step < 0) return settledTableFrame(this.model, this.machine, -1, 0, motion, false);
    return computeTableFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): TableFrame {
    return settledTableFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): TableView {
    return new TableView(this, env);
  }
}
