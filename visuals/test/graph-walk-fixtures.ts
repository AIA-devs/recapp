import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { GwEngine } from "../src/templates/graph-walk/engine.js";
import type { GwScene } from "../src/templates/graph-walk/types.js";
import { clone, type Json } from "./helpers.js";

export function walkScene(): Json {
  return {
    version: 1,
    id: "walk",
    template: "graph-walk",
    title: "A small walk",
    nodes: [
      { id: "s", label: "S", seed: true, value: "$1" },
      { id: "a", label: "A" },
      { id: "b", label: "B", sublabel: "second" },
      { id: "c", label: "C" },
      { id: "d", label: "D" },
    ],
    edges: [
      { from: "s", to: "a", label: "x" },
      { from: "s", to: "b", count: 1500, weight: "$4.1M" },
      { from: "a", to: "c" },
      { from: "b", to: "c", id: "bc" },
      { from: "c", to: "d" },
    ],
    ghosts: [{ id: "g1", of: "bc", label: "$0, out of routing", hidden: true }],
    steps: [
      { say: "Start.", enqueue: ["s"] },
      { say: "S.", visit: "s", enqueue: ["a", "b"], write: { a: "$2", b: "$3" } },
      { say: "A.", visit: "a", enqueue: ["c"], write: { c: "$4" }, fail: { bc: "too short" } },
      { say: "Taint.", taint: "spread" },
      { say: "B.", visit: "b" },
      { say: "Ghost.", show: ["g1"] },
      { say: "Done.", hide: ["g1"], visit: null },
    ],
  };
}

export function withSteps(steps: Json[], scene: Json = walkScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function withStep(index: number, patch: Json, scene: Json = walkScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] as Json), ...patch };
  return copy;
}

export function result(input: unknown): { errors: Issue[]; warnings: Issue[]; scene?: GwScene } {
  const out = validateScene(input);
  return out.ok ? { errors: [], warnings: out.warnings, scene: out.value as unknown as GwScene } : { errors: out.issues, warnings: out.warnings };
}

export function errorsOf(input: unknown): string[] {
  return result(input).errors.map((issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  return result(input).warnings.map((issue) => issue.message);
}

export function engineOf(input: unknown): GwEngine {
  const out = result(input);
  if (!out.scene) throw new Error(JSON.stringify(out.errors));
  return new GwEngine(out.scene);
}
