import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { schedule, type StepTimeline } from "../src/core/timeline.js";
import { estimateMeasure } from "../src/render/measure.js";
import { BmEngine } from "../src/templates/branch-map/engine.js";
import type { BmFrame } from "../src/templates/branch-map/frame.js";
import type { BmScene } from "../src/templates/branch-map/types.js";
import type { BmView } from "../src/templates/branch-map/view.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

export function bmScene(): Json {
  return {
    version: 1,
    id: "base",
    template: "branch-map",
    title: "Base map",
    branches: [
      { id: "main", label: "main", commits: [{ id: "base", sha: "3fa91c2", label: "base" }, { id: "more", count: 7, hidden: true }, { id: "tip", sha: "7c0d2e9", hidden: true }] },
      { id: "work", label: "feat/work", sublabel: "local", base: "base", hidden: true, commits: [{ id: "w1", sha: "a81f2c4", label: "first" }, { id: "w2", sha: "b27d9e1" }, { id: "w3", count: 3 }] },
    ],
    chips: [{ id: "unpushed", branch: "work", label: "not pushed", hidden: true }],
    brackets: [{ id: "both", branch: "work", from: "w1", to: "w2", label: "two commits", hidden: true }],
    links: [{ id: "same", from: "w2", to: "tip", kind: "related", label: "same files", hidden: true }],
    steps: [{ say: "One." }, { say: "Two.", show: ["work"] }, { say: "Three.", show: ["more", "tip"] }, { say: "Four.", show: ["unpushed", "both", "same"] }],
  };
}

export function withStep(index: number, patch: Json, scene: Json = bmScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] as Json), ...patch };
  return copy;
}

export function result(input: unknown): { errors: Issue[]; warnings: Issue[]; scene?: BmScene } {
  const out = validateScene(input);
  return out.ok ? { errors: [], warnings: out.warnings, scene: out.value as unknown as BmScene } : { errors: out.issues, warnings: out.warnings };
}

export function errorsOf(input: unknown): string[] {
  return result(input).errors.map((issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  return result(input).warnings.map((issue) => issue.message);
}

export function engineOf(input: unknown): BmEngine {
  const out = result(input);
  if (!out.scene) throw new Error(JSON.stringify(out.errors));
  return new BmEngine(out.scene);
}

export function timelineOf(engine: BmEngine, step: number, motion: "full" | "reduced" = "full"): StepTimeline {
  return schedule(engine.seeds(step), { motion, kinds: engine.kinds });
}

export function frameAt(engine: BmEngine, step: number, t: number, motion: "full" | "reduced" = "full"): BmFrame {
  return engine.frame(step, t, timelineOf(engine, step, motion), motion);
}

export function settledAt(engine: BmEngine, step: number): BmFrame {
  return frameAt(engine, step, timelineOf(engine, step).runEnd);
}

export function viewOf(engine: BmEngine, size: [number, number] = [1280, 720]): BmView {
  return engine.createView({ document: new FakeHost(size[0], size[1]).document, measure: estimateMeasure, idPrefix: "rv", aspect: size[0] / size[1] }) as BmView;
}
