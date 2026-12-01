import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { putText } from "./facts.js";
import { PUT_TEXT_MAX } from "./limits.js";
import type { FormulaModel } from "./model.js";
import type { FormulaFields, FormulaStep } from "./types.js";

export interface FormulaLasting {
  puts: ReadonlyMap<string, string>;
  strikes: ReadonlySet<string>;
}

export type FormulaMoment = Record<string, never>;

export type FormulaState = StepState<FormulaLasting, FormulaMoment>;

export const FORMULA_KINDS = ["put", "strike"] as const;

export function putAction(id: string): string {
  return `put:${id}`;
}

export function strikeAction(id: string): string {
  return `strike:${id}`;
}

export function emptyLasting(): FormulaLasting {
  return { puts: new Map(), strikes: new Set() };
}

export function putValueText(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "number" && Number.isFinite(value)) return putText(value);
  if (typeof value === "string" && value.length >= 1 && [...value].length <= PUT_TEXT_MAX) return value;
  return undefined;
}

export interface Names {
  symbol(id: string): boolean;
  term(id: string): boolean;
}

export function applyFields(names: Names, previous: FormulaLasting, step: FormulaFields): FormulaLasting {
  const putEntries = Object.entries(step.put ?? {});
  const strikeEntries = Object.entries(step.strike ?? {});
  if (putEntries.length === 0 && strikeEntries.length === 0) return previous;
  const puts = new Map(previous.puts);
  const strikes = new Set(previous.strikes);
  for (const [id, value] of putEntries) {
    if (!names.symbol(id)) continue;
    const text = putValueText(value);
    if (text === null) puts.delete(id);
    else if (text !== undefined) puts.set(id, text);
  }
  for (const [id, value] of strikeEntries) {
    if (!names.term(id)) continue;
    if (value === true) strikes.add(id);
    else if (value === null) strikes.delete(id);
  }
  return { puts, strikes };
}

export function fieldSeeds(names: Names, step: FormulaFields, sceneOrder: (id: string) => number): ActionSeed[] {
  const seeds: ActionSeed[] = [];
  Object.keys(step.put ?? {}).forEach((id, i) => {
    if (names.symbol(id)) seeds.push({ id: putAction(id), kind: "put", targets: [id], stepOrder: i, sceneOrder: sceneOrder(id), timing: { at: "t0", duration: TIMING.main } });
  });
  Object.keys(step.strike ?? {}).forEach((id, i) => {
    if (names.term(id)) seeds.push({ id: strikeAction(id), kind: "strike", targets: [id], stepOrder: i, sceneOrder: sceneOrder(id), timing: { at: "t0", duration: TIMING.main } });
  });
  return seeds;
}

export function namesOf(model: FormulaModel): Names {
  return { symbol: (id) => model.symbols.includes(id), term: (id) => model.kindOf(id) === "term" };
}

export function formulaHooks(model: FormulaModel): TemplateHooks<FormulaStep, FormulaLasting, FormulaMoment> {
  const names = namesOf(model);
  return {
    kinds: FORMULA_KINDS,
    initial: emptyLasting,
    lasting: (previous, step) => applyFields(names, previous, step),
    moment: () => ({}),
    seeds: (_context, step) => fieldSeeds(names, step, (id) => model.index.order(id)),
  };
}
