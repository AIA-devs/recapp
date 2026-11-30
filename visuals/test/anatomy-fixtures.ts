import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { AnEngine } from "../src/templates/anatomy/engine.js";
import type { AnScene } from "../src/templates/anatomy/types.js";
import { clone, example, type Json } from "./helpers.js";

export function poolScene(): Json {
  return example("anatomy-pool-uncertain-side");
}

export function invoiceScene(): Json {
  return example("anatomy-invoice-total");
}

export function withSteps(steps: Json[], scene: Json = poolScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function withStep(index: number, patch: Json, scene: Json = poolScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] as Json), ...patch };
  return copy;
}

export function edited(scene: Json, change: (copy: Json) => void): Json {
  const copy = clone(scene);
  change(copy);
  return copy;
}

export function result(input: unknown): { errors: Issue[]; warnings: Issue[]; scene?: AnScene } {
  const out = validateScene(input);
  return out.ok ? { errors: [], warnings: out.warnings, scene: out.value as unknown as AnScene } : { errors: out.issues, warnings: out.warnings };
}

export function errorsOf(input: unknown): string[] {
  return result(input).errors.map((issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  return result(input).warnings.map((issue) => `${issue.path}: ${issue.message}`);
}

export function engineOf(input: unknown): AnEngine {
  const out = result(input);
  if (!out.scene) throw new Error(JSON.stringify(out.errors));
  return new AnEngine(out.scene);
}
