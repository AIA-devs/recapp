import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import type { StatesModel } from "./model.js";
import type { StatesStep } from "./types.js";

export interface StatesLasting {
  at: string | null;
  tag: string | null;
}

export interface StatesMoment {
  from: string | null;
  route: string[];
}

export type StatesState = StepState<StatesLasting, StatesMoment>;

export const MOVE_ACTION = "move";
export const PLACE_ACTION = "place";
export const TAG_ACTION = "tag";
export const STATES_KINDS = [MOVE_ACTION, PLACE_ACTION, TAG_ACTION] as const;
export const SEGMENT_MS = 1200;
export const PLACE_MS = 800;
export const TAG_MS = 300;
export const FILL_MS = 300;
export const ARRIVED = ":token";

export function nextAt(model: StatesModel, previous: string | null, step: StatesStep): string | null {
  const via = step.via;
  if (via !== undefined && via.length > 0) {
    const last = model.transition(via[via.length - 1] ?? "");
    return last ? last.to : previous;
  }
  if (step.at === undefined) return previous;
  if (step.at === null) return null;
  return model.isState(step.at) ? step.at : previous;
}

export function visibleBetween(model: StatesModel, from: string, to: string, visible: ReadonlySet<string>): string[] {
  return model.between(from, to).filter((id) => visible.has(id));
}

export function routeOf(model: StatesModel, step: StatesStep | null, from: string | null, to: string | null, visible: ReadonlySet<string>): string[] {
  if (step === null) return [];
  if (step.via !== undefined && step.via.length > 0) return [...step.via];
  if (from === null || to === null || from === to) return [];
  const joining = visibleBetween(model, from, to, visible);
  return joining.length === 1 ? joining : [];
}

export function statesHooks(model: StatesModel): TemplateHooks<StatesStep, StatesLasting, StatesMoment> {
  return {
    kinds: STATES_KINDS,
    initial: () => ({ at: null, tag: null }),
    lasting: (previous, step) => {
      const at = nextAt(model, previous.at, step);
      const tag = step.tag !== undefined ? step.tag : previous.tag;
      return at === previous.at && tag === previous.tag ? previous : { at, tag };
    },
    moment: (step, context) => {
      const from = context.previous?.lasting.at ?? null;
      return { from, route: routeOf(model, step, from, context.lasting.at, context.visible) };
    },
    seeds: (context): ActionSeed[] => {
      const { prev, cur } = context;
      const out: ActionSeed[] = [];
      const route = cur.moment.route;
      const from = prev.lasting.at;
      const to = cur.lasting.at;
      if (route.length > 0) {
        const segments = route.map((id) => {
          const end = model.transition(id)?.to;
          return { duration: SEGMENT_MS, arrives: end !== undefined ? [end] : [] };
        });
        out.push({ id: MOVE_ACTION, kind: MOVE_ACTION, targets: [...route], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments, self: ARRIVED } });
      } else if (from !== to) {
        out.push({ id: PLACE_ACTION, kind: PLACE_ACTION, targets: to !== null ? [to] : [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: PLACE_MS, arrives: [] }], self: null } });
      }
      if (prev.lasting.tag !== cur.lasting.tag) {
        const seed: ActionSeed = { id: TAG_ACTION, kind: TAG_ACTION, targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t1", duration: TIMING.short } };
        if (route.length > 0) seed.waitFor = ARRIVED;
        out.push(seed);
      }
      return out;
    },
  };
}
