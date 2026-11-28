import { foldStates, type PatchKey, type StateHooks, type StepFields, type StepState } from "./fold.js";
import type { CommonFrame, Motion } from "./frame.js";
import type { IssueSink } from "./issues.js";
import { commonFrame, objectFrames, settledCommonFrame, settledObjectFrames, type ObjectFrame } from "./object-frames.js";
import type { ObjectIndex, SceneObject } from "./objects.js";
import { RefChecker, type RefHooks } from "./refs.js";
import { commonSeeds, type CarrierContext } from "./seeds.js";
import { kindOrder, leaveOpacity, type ActionSeed, type StepTimeline } from "./timeline.js";

export interface TemplateHooks<S extends StepFields, L, M> extends StateHooks<S, L, M>, RefHooks<L, M> {
  kinds?: readonly string[];
  seeds?(context: CarrierContext<L, M>, step: S): ActionSeed[];
  carries?(id: string, key: PatchKey | "mark", context: CarrierContext<L, M>): string | undefined;
}

export class StepMachine<O extends SceneObject, S extends StepFields, L, M> {
  readonly states: StepState<L, M>[];
  readonly kinds: ReadonlyMap<string, number>;

  constructor(
    readonly index: ObjectIndex<O>,
    readonly steps: readonly S[],
    readonly hooks: TemplateHooks<S, L, M>,
  ) {
    this.states = foldStates(index, steps, hooks);
    this.kinds = kindOrder(hooks.kinds ?? []);
  }

  get stepCount(): number {
    return this.steps.length;
  }

  state(step: number): StepState<L, M> {
    const state = this.states[step + 1];
    if (!state) throw new RangeError(`No step ${String(step)} in this scene.`);
    return state;
  }

  context(step: number): CarrierContext<L, M> {
    const gate = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null;
    const drawn = this.hooks.drawn ? this.hooks.drawn.bind(this.hooks) : null;
    return { index: this.index as ObjectIndex<SceneObject>, prev: this.state(step - 1), cur: this.state(step), gate, drawn };
  }

  seeds(step: number): ActionSeed[] {
    const definition = this.steps[step];
    if (!definition) throw new RangeError(`No step ${String(step)} in this scene.`);
    const context = this.context(step);
    return [...commonSeeds(context, definition), ...(this.hooks.seeds?.(context, definition) ?? [])];
  }

  objectFrames(step: number, t: number, timeline: StepTimeline, motion: Motion, carried: (id: string, appearing: boolean) => number): Map<string, ObjectFrame> {
    const context = this.context(step);
    const hook = this.hooks.carries;
    return objectFrames({ ...context, timeline, t, motion, carried, carries: hook ? (id, key) => hook(id, key, context) : undefined });
  }

  commonFrame(step: number, t: number, timeline: StepTimeline, motion: Motion): CommonFrame {
    return commonFrame(this.state(step - 1), this.state(step), timeline, t, motion);
  }

  settled(step: number, t: number, motion: Motion, momentary = true): { objects: Map<string, ObjectFrame>; common: CommonFrame } {
    const amount = momentary ? leaveOpacity(t, motion) : 0;
    const state = this.state(step);
    return { objects: settledObjectFrames({ index: this.index as ObjectIndex<SceneObject> }, state, amount), common: settledCommonFrame(state, amount) };
  }

  refs(sink: IssueSink): RefChecker<L, M> {
    return new RefChecker(this.index as ObjectIndex<SceneObject>, this.states, sink, this.hooks);
  }
}
