import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { RangeEngine } from "../src/templates/range/engine.js";
import type { RangeScene } from "../src/templates/range/types.js";
import { clone, type Json } from "./helpers.js";

export function rangeScene(): Json {
  return {
    version: 1,
    id: "base",
    template: "range",
    title: "A base range",
    plot: {
      id: "load",
      label: "Load by response time",
      axis: { label: "response time", unit: "ms", from: 0, to: 100 },
      quantity: { label: "requests" },
      bands: [
        { id: "a", from: 0, to: 20, value: 5 },
        { id: "b", from: 20, to: 40, value: 8 },
        { id: "c", from: 40, to: 60, value: 3, label: "mid" },
        { id: "d", from: 70, to: 90, value: 6, hidden: true },
      ],
      cursor: { at: 30, label: "limit" },
      sides: { below: "kept", above: "dropped" },
      active: "active load",
    },
    tiles: [
      { id: "t0", label: "dropped", value: 9, unit: "req", hidden: true },
      { id: "t1", label: "kept", value: 13, unit: "req", hidden: true },
      { id: "ref", label: "logged", value: 9.05, unit: "req", hidden: true },
    ],
    comparisons: [{ id: "c0", label: "matches the log", a: "t0", b: "ref", within: 1, hidden: true }],
    ghosts: [{ id: "g0", of: "t0", label: "frozen", sublabel: "from August", hidden: true }],
    steps: [
      { say: "Start." },
      { say: "Move.", cursor: 45 },
      { say: "Drain.", show: ["t0"], drain: { above: "t0" } },
      { say: "Check.", show: ["ref", "c0"] },
      { say: "Ghost.", show: ["g0"], focus: ["t0", "g0"] },
      { say: "Back.", hide: ["g0"], drain: { above: null }, cursor: null },
    ],
  };
}

export function withSteps(steps: Json[], scene: Json = rangeScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function withStep(index: number, patch: Json, scene: Json = rangeScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] as Json), ...patch };
  return copy;
}

export function withPlot(patch: Json, scene: Json = rangeScene()): Json {
  const copy = clone(scene);
  copy["plot"] = { ...(copy["plot"] as Json), ...patch };
  return copy;
}

export function result(input: unknown): { errors: Issue[]; warnings: Issue[]; scene?: RangeScene } {
  const out = validateScene(input);
  return out.ok ? { errors: [], warnings: out.warnings, scene: out.value as unknown as RangeScene } : { errors: out.issues, warnings: out.warnings };
}

export function errorsOf(input: unknown): string[] {
  return result(input).errors.map((issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  return result(input).warnings.map((issue) => `${issue.path}: ${issue.message}`);
}

export function engineOf(input: unknown): RangeEngine {
  const out = result(input);
  if (!out.scene) throw new Error(JSON.stringify(out.errors));
  return new RangeEngine(out.scene);
}
