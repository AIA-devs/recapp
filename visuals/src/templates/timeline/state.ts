import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import type { TimelineLasting, TimelineModel } from "./model.js";
import type { TimelineStep } from "./types.js";

export type TimelineState = StepState<TimelineLasting, null>;

export const TIMELINE_KINDS = ["time", "now", "now-off"] as const;
export const NOW_ACTION = "now";
export const NOW_OFF_ACTION = "now-off";
export const NOW_TIMING = { forward: 1200, back: TIMING.main, fade: TIMING.main } as const;

export function timeAction(id: string): string {
  return `time:${id}`;
}

export function nowDuration(previous: number | null, next: number): number {
  return previous !== null && previous < next ? NOW_TIMING.forward : NOW_TIMING.back;
}

export function timelineHooks(model: TimelineModel): TemplateHooks<TimelineStep, TimelineLasting, null> {
  return {
    kinds: TIMELINE_KINDS,
    initial: () => model.lasting(-1),
    lasting: (_previous, _step, _objects, index) => model.lasting(index),
    moment: () => null,
    nameable: (id, field) => {
      if ((field !== "show" && field !== "hide") || model.typeOf(id) !== "lane") return undefined;
      return { message: "Lanes cannot be hidden.", hint: `Hide the spans and events of ${quote(id)}, or put the lane in a group and hide the group.` };
    },
    seeds: (context, step): ActionSeed[] => {
      const seeds: ActionSeed[] = [];
      const named = Object.keys(step.times ?? {}).filter((id) => model.isTimed(id));
      named.forEach((id, i) => seeds.push({ id: timeAction(id), kind: "time", targets: [id], stepOrder: i, sceneOrder: model.index.order(id), timing: { at: "t0", duration: TIMING.main } }));
      const previous = context.prev.lasting.now;
      const next = context.cur.lasting.now;
      if (next !== null && next !== previous) {
        const arrives = previous !== null ? model.arrivals(next, context.cur.lasting) : [];
        seeds.push({ id: NOW_ACTION, kind: "now", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: nowDuration(previous, next), arrives }], self: null } });
      }
      if (next === null && previous !== null) seeds.push({ id: NOW_OFF_ACTION, kind: "now-off", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: NOW_TIMING.fade } });
      return seeds;
    },
  };
}
