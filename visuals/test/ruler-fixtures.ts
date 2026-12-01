import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { schedule, type StepTimeline } from "../src/core/timeline.js";
import { RulerEngine } from "../src/templates/ruler/engine.js";
import type { RulerFrame } from "../src/templates/ruler/frame.js";
import type { RulerScene } from "../src/templates/ruler/types.js";
import { clone, type Json } from "./helpers.js";

export function rulerScene(): Json {
  return {
    version: 1,
    id: "base",
    template: "ruler",
    title: "Base ruler",
    reference: { id: "time", label: "Time before the restart", unit: "h", subunit: { unit: "min", per: 60 }, from: -24, to: 0, tick: 6 },
    derived: { id: "blocks", label: "Block height", unit: "blocks", align: { reference: 0, derived: 62655732 } },
    rates: [
      { id: "assumed", label: "2 s per block", reference: 1, derived: 1800 },
      { id: "actual", label: "0.2 s per block", reference: 1, derived: 18000 },
    ],
    windows: [{ id: "replay", label: "replay window", scale: "blocks", from: 62612532, to: 62655732 }],
    pins: [
      { id: "cursor", label: "saved cursor", scale: "blocks", at: 62609346, readout: true, hidden: true },
      { id: "start", label: "replay start", scale: "blocks", at: 62612532, hidden: true },
    ],
    gaps: [{ id: "skipped", label: "skipped", from: "cursor", to: "start", hidden: true }],
    steps: [{ say: "One." }, { say: "Two.", rate: "actual" }, { say: "Three.", show: ["cursor", "start", "skipped"] }, { say: "Four.", place: { start: { at: 62600000 } } }],
  };
}

export function withSteps(steps: Json[], scene: Json = rulerScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function withStep(index: number, patch: Json, scene: Json = rulerScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] as Json), ...patch };
  return copy;
}

export function result(input: unknown): { errors: Issue[]; warnings: Issue[]; scene?: RulerScene } {
  const out = validateScene(input);
  return out.ok ? { errors: [], warnings: out.warnings, scene: out.value as unknown as RulerScene } : { errors: out.issues, warnings: out.warnings };
}

export function errorsOf(input: unknown): string[] {
  return result(input).errors.map((issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  return result(input).warnings.map((issue) => issue.message);
}

export function engineOf(input: unknown): RulerEngine {
  const out = result(input);
  if (!out.scene) throw new Error(JSON.stringify(out.errors));
  return new RulerEngine(out.scene);
}

export function timelineOf(engine: RulerEngine, step: number, motion: "full" | "reduced" = "full"): StepTimeline {
  return schedule(engine.seeds(step), { motion, kinds: engine.kinds });
}

export function frameAt(engine: RulerEngine, step: number, t: number, motion: "full" | "reduced" = "full"): RulerFrame {
  return engine.frame(step, t, timelineOf(engine, step, motion), motion);
}

export function settledAt(engine: RulerEngine, step: number): RulerFrame {
  return frameAt(engine, step, timelineOf(engine, step).runEnd);
}

import { estimateMeasure } from "../src/render/measure.js";
import type { RulerView } from "../src/templates/ruler/view.js";
import { FakeHost } from "./host.js";

export function viewOf(engine: RulerEngine, size: [number, number] = [1280, 720]): RulerView {
  return engine.createView({ document: new FakeHost(size[0], size[1]).document, measure: estimateMeasure, idPrefix: "rv", aspect: size[0] / size[1] }) as RulerView;
}
