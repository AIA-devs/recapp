import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeTimelineFrame, settledTimelineFrame, type TimelineFrame, type TimelineMachine } from "./frame.js";
import { TimelineModel } from "./model.js";
import { timelineSelection } from "./select.js";
import { timelineHooks, type TimelineState } from "./state.js";
import type { TimelineScene } from "./types.js";
import { TimelineView } from "./view.js";

export class TimelineEngine implements SceneEngine<TimelineFrame> {
  readonly model: TimelineModel;
  readonly machine: TimelineMachine;
  readonly selection: SelectionSource<TimelineFrame>;

  constructor(readonly scene: TimelineScene) {
    this.model = new TimelineModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, timelineHooks(this.model));
    this.selection = timelineSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly TimelineState[] {
    return this.machine.states;
  }

  state(step: number): TimelineState {
    return this.machine.state(step);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): TimelineFrame {
    if (step < 0) return settledTimelineFrame(this.model, this.machine, -1, 0, motion, false);
    return computeTimelineFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): TimelineFrame {
    return settledTimelineFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): TimelineView {
    return new TimelineView(this, env);
  }
}
