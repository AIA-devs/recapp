import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import type { ChartModel } from "./model.js";
import { sumOf } from "./numbers.js";
import type { ChartStep } from "./types.js";

export interface ChartLasting {
  numbers: ReadonlyMap<string, number | null>;
}

export interface Changed {
  previous: number;
  current: number;
}

export interface SumChange {
  previous: number;
  current: number;
}

export interface ChartMoment {
  changed: ReadonlyMap<string, Changed>;
  sums: ReadonlyMap<string, SumChange>;
}

export type ChartState = StepState<ChartLasting, ChartMoment>;

export const VALUE_KIND = "value";

export function valueAction(id: string): string {
  return `${VALUE_KIND}:${id}`;
}

export function numberAt(lasting: ChartLasting, id: string): number | null {
  return lasting.numbers.get(id) ?? null;
}

export function applyValues(model: ChartModel, previous: ChartLasting, values: Readonly<Record<string, number | null>> | undefined): ChartLasting {
  if (!values) return previous;
  const numbers = new Map(previous.numbers);
  for (const [id, value] of Object.entries(values)) {
    if (!model.valueOf.has(id) && !model.tileOf.has(id)) continue;
    numbers.set(id, value === null ? model.definedNumber(id) : value);
  }
  return { numbers };
}

export function drawnSegments(model: ChartModel, category: string, state: { drawn: ReadonlySet<string>; lasting: ChartLasting }): number[] {
  const out: number[] = [];
  for (const value of model.valuesOfCategory(category)) {
    const number = numberAt(state.lasting, value.id);
    if (state.drawn.has(value.id) && number !== null) out.push(number);
  }
  return out;
}

export function barSum(model: ChartModel, category: string, state: { drawn: ReadonlySet<string>; lasting: ChartLasting }): number | null {
  const segments = drawnSegments(model, category, state);
  return segments.length > 0 ? sumOf(segments) : null;
}

export function chartHooks(model: ChartModel): TemplateHooks<ChartStep, ChartLasting, ChartMoment> {
  return {
    kinds: [VALUE_KIND],
    initial: () => ({ numbers: model.initialNumbers() }),
    lasting: (previous, step) => applyValues(model, previous, step.values),
    moment: (_step, context) => {
      const changed = new Map<string, Changed>();
      const sums = new Map<string, SumChange>();
      const previous = context.previous;
      if (!previous) return { changed, sums };
      for (const id of [...model.tileOf.keys(), ...model.valueOf.keys()]) {
        if (!previous.drawn.has(id) || !context.drawn.has(id)) continue;
        const before = numberAt(previous.lasting, id);
        const after = numberAt(context.lasting, id);
        if (before !== null && after !== null && before !== after) changed.set(id, { previous: before, current: after });
      }
      if (model.stacked) {
        for (const category of model.categories) {
          if (!model.valuesOfCategory(category.id).some((value) => changed.has(value.id))) continue;
          const before = barSum(model, category.id, previous);
          const after = barSum(model, category.id, { drawn: context.drawn, lasting: context.lasting });
          if (before !== null && after !== null && before !== after) sums.set(category.id, { previous: before, current: after });
        }
      }
      return { changed, sums };
    },
    gate: (id, lasting) => !model.valueOf.has(id) || numberAt(lasting, id) !== null,
    gateReason: (id, state) => (model.valueOf.has(id) && numberAt(state.lasting, id) === null ? "it has no number at this step" : undefined),
    gateHint: (id) => (model.valueOf.has(id) ? 'give it a number with "values"' : undefined),
    seeds: (_context, step): ActionSeed[] =>
      Object.keys(step.values ?? {})
        .filter((id) => model.valueOf.has(id) || model.tileOf.has(id))
        .map((id, i) => ({ id: valueAction(id), kind: VALUE_KIND, targets: [id], stepOrder: i, sceneOrder: model.index.order(id), timing: { at: "t0", duration: TIMING.main } })),
  };
}
