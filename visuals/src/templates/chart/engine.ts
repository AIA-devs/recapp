import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { valueRange } from "./budget.js";
import { computeChartFrame, settledChartFrame, type ChartFrame, type ChartMachine } from "./frame.js";
import { ChartModel } from "./model.js";
import type { Axis } from "./numbers.js";
import { chartSelection } from "./select.js";
import { chartHooks, type ChartState } from "./state.js";
import type { ChartScene } from "./types.js";
import { ChartView } from "./view.js";

export class ChartEngine implements SceneEngine<ChartFrame> {
  readonly model: ChartModel;
  readonly machine: ChartMachine;
  readonly selection: SelectionSource<ChartFrame>;
  readonly axis: Axis | null;

  constructor(readonly scene: ChartScene) {
    this.model = new ChartModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, chartHooks(this.model));
    this.axis = this.model.plot ? valueRange(this.model, scene) : null;
    this.selection = chartSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly ChartState[] {
    return this.machine.states;
  }

  state(step: number): ChartState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): ChartFrame {
    if (step < 0) return settledChartFrame(this.model, this.machine, -1, 0, motion, false);
    return computeChartFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): ChartFrame {
    return settledChartFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): ChartView {
    return new ChartView(this, env);
  }
}
