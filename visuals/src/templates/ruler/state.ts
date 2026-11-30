import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { capitalise, quote } from "../../core/words.js";
import type { RulerLasting, RulerModel } from "./model.js";
import type { RulerStep } from "./types.js";

export type RulerState = StepState<RulerLasting, null>;

export const RULER_KINDS = ["rate", "place"] as const;
export const RATE_ACTION = "rate";
export const RATE_MS = 1200;
export const PILL_MS = 300;

export function placeAction(id: string): string {
  return `place:${id}`;
}

export function rulerHooks(model: RulerModel): TemplateHooks<RulerStep, RulerLasting, null> {
  return {
    kinds: RULER_KINDS,
    initial: () => model.lasting(-1),
    lasting: (_previous, _step, _objects, index) => model.lasting(index),
    moment: () => null,
    gate: (id, lasting) => model.typeOf(id) !== "rate" || lasting.rate === id,
    gateReason: (id, state) => (model.typeOf(id) === "rate" && state.lasting.rate !== id ? "it is not in effect at this step" : undefined),
    gateHint: (id) => (model.typeOf(id) === "rate" ? 'put it in effect with "rate"' : undefined),
    nameable: (id, field) => {
      if (field !== "show" && field !== "hide") return undefined;
      const type = model.typeOf(id);
      const word = field === "show" ? "shown" : "hidden";
      if (type === "rate") {
        return { message: `Rate ${quote(id)} cannot be ${word}.`, hint: field === "show" ? `A rate is drawn while it is in effect. Use "rate": ${quote(id)}.` : 'A rate is drawn while it is in effect. Put another rate in effect with "rate" instead.' };
      }
      if (type === "scale") return { message: `${capitalise("scale")} ${quote(id)} cannot be ${word}.`, hint: "The two scales are always drawn." };
      return undefined;
    },
    seeds: (context, step): ActionSeed[] => {
      const seeds: ActionSeed[] = [];
      const next = context.cur.lasting.rate;
      if (next !== context.prev.lasting.rate) {
        seeds.push({ id: RATE_ACTION, kind: "rate", targets: [next], stepOrder: 0, sceneOrder: model.index.order(next), timing: { at: "t1", duration: RATE_MS } });
      }
      Object.keys(step.place ?? {})
        .filter((id) => model.typeOf(id) === "window" || model.typeOf(id) === "pin")
        .forEach((id, i) => seeds.push({ id: placeAction(id), kind: "place", targets: [id], stepOrder: i, sceneOrder: model.index.order(id), timing: { at: "t0", duration: TIMING.main } }));
      return seeds;
    },
  };
}
