import { validateScene } from "../src/scenes.js";
import { isDeck } from "../src/core/validate.js";
import type { Issue } from "../src/core/issues.js";
import { FormulaEngine } from "../src/templates/formula/engine.js";
import type { FormulaScene } from "../src/templates/formula/types.js";
import { clone, example, type Json } from "./helpers.js";

export function validFormula(input: unknown): FormulaScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  const value = result.value;
  if (isDeck(value)) throw new Error("A deck, not a formula scene");
  return value as FormulaScene;
}

export function formulaEngine(input: unknown): FormulaEngine {
  return new FormulaEngine(validFormula(input));
}

export function windowScene(): Json {
  return example("formula-block-window");
}

export function retryScene(): Json {
  return example("formula-retry-budget");
}

export function withStep(step: Json, index: number, scene: Json = windowScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] ?? {}), ...step };
  return copy;
}

export function plainScene(lines: Json[], steps: Json[] = [{ say: "One." }], extra: Json = {}): Json {
  return { version: 1, template: "formula", title: "A formula", lines, steps, ...extra };
}

export function termsScene(terms: unknown[], steps: Json[] = [{ say: "One." }]): Json {
  return plainScene([{ id: "cap", terms }], steps);
}

export function issuesOf(input: unknown): Issue[] {
  const result = validateScene(input);
  return result.ok ? [] : result.issues;
}

export function errorsOf(input: unknown): string[] {
  return issuesOf(input).map((issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  const result = validateScene(input);
  return result.warnings.map((issue) => `${issue.path}: ${issue.message}`);
}
