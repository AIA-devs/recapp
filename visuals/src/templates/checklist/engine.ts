import type { Motion } from "../../core/frame.js";
import { StepMachine } from "../../core/machine.js";
import type { SelectionSource } from "../../core/selection.js";
import type { SceneEngine, ViewEnv } from "../../core/template.js";
import type { ActionSeed, StepTimeline } from "../../core/timeline.js";
import { computeChecklistFrame, settledChecklistFrame, type ChecklistFrame, type ChecklistMachine } from "./frame.js";
import { ChecklistModel } from "./model.js";
import { checklistSelection } from "./select.js";
import { checklistHooks, type ChecklistState, type Tally } from "./state.js";
import type { ChecklistScene } from "./types.js";
import { ChecklistView } from "./view.js";

export class ChecklistEngine implements SceneEngine<ChecklistFrame> {
  readonly model: ChecklistModel;
  readonly machine: ChecklistMachine;
  readonly selection: SelectionSource<ChecklistFrame>;

  constructor(readonly scene: ChecklistScene) {
    this.model = new ChecklistModel(scene);
    this.machine = new StepMachine(this.model.index, scene.steps, checklistHooks(this.model));
    this.selection = checklistSelection(this);
  }

  get stepCount(): number {
    return this.machine.stepCount;
  }

  get kinds(): ReadonlyMap<string, number> {
    return this.machine.kinds;
  }

  get states(): readonly ChecklistState[] {
    return this.machine.states;
  }

  state(step: number): ChecklistState {
    return this.machine.state(step);
  }

  tallies(): Tally[] {
    return this.machine.states.map((state) => state.moment.tally);
  }

  seeds(step: number): ActionSeed[] {
    return this.machine.seeds(step);
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): ChecklistFrame {
    if (step < 0) return settledChecklistFrame(this.model, this.machine, -1, 0, motion, false);
    return computeChecklistFrame(this.model, this.machine, step, t, timeline, motion);
  }

  leaving(step: number, t: number, motion: Motion): ChecklistFrame {
    return settledChecklistFrame(this.model, this.machine, step, t, motion, true);
  }

  createView(env: ViewEnv): ChecklistView {
    return new ChecklistView(this, env);
  }
}
