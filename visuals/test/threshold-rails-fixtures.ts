import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import type { ViewEnv } from "../src/core/template.js";
import { schedule, type StepTimeline } from "../src/core/timeline.js";
import { estimateMeasure } from "../src/render/measure.js";
import { listSteps } from "../src/scenes.js";
import { TrEngine } from "../src/templates/threshold-rails/engine.js";
import type { TrFrame } from "../src/templates/threshold-rails/frame.js";
import type { TrScene } from "../src/templates/threshold-rails/types.js";
import type { TrView } from "../src/templates/threshold-rails/view.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

export function railsScene(): Json {
  return {
    version: 1,
    id: "rails",
    template: "threshold-rails",
    title: "A pool keeps its standing through a failed read",
    x: { label: "pass" },
    y: { label: "liquidity", unit: "k$" },
    better: "higher",
    rails: [
      { id: "enter", role: "enter", label: "enter", value: 100 },
      { id: "stay", role: "stay", label: "stay", value: 50 },
    ],
    standing: { in: "source", out: "no source", start: "out" },
    carry: false,
    iterations: [
      { id: "n0", label: "N", value: 130 },
      { id: "n1", label: "N+1", failed: "read failed" },
      { id: "n2", label: "N+2", value: 72 },
      { id: "n3", label: "N+3", value: 81 },
    ],
    ghosts: [{ id: "lost", of: "n2", label: "token unpriced", sublabel: "its pools written down", hidden: true }],
    steps: [
      { say: "Rails.", focus: ["enter", "stay"] },
      { say: "N.", upto: "n0" },
      { say: "Failed.", upto: "n1" },
      { say: "N+2.", upto: "n2", set: { n2: { badge: "unpriced" } } },
      { say: "Fix.", carry: true, upto: "n0", set: { n2: { badge: null } } },
      { say: "Again.", upto: "n2" },
      { say: "Ghost.", show: ["lost"], focus: ["n2", "lost"] },
      { say: "End.", hide: ["lost"], upto: "end" },
    ],
  };
}

export function withSteps(steps: Json[], scene: Json = railsScene()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function withStep(index: number, patch: Json, scene: Json = railsScene()): Json {
  const copy = clone(scene);
  const steps = copy["steps"] as Json[];
  steps[index] = { ...(steps[index] as Json), ...patch };
  return copy;
}

export function edit(change: (scene: Json) => void, scene: Json = railsScene()): Json {
  const copy = clone(scene);
  change(copy);
  return copy;
}

export function iterationsOf(count: number, label = (i: number) => String(i + 1), value = (i: number) => 40 + ((i * 37) % 80)): Json[] {
  return Array.from({ length: count }, (_, i) => ({ id: `i${String(i)}`, label: label(i), value: value(i) }));
}

export function errorsOf(input: unknown): string[] {
  const result = validateScene(input);
  return result.ok ? [] : result.issues.map((issue: Issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function warningsOf(input: unknown): string[] {
  return validateScene(input).warnings.map((issue: Issue) => `${issue.path}: ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
}

export function parsed(input: unknown): TrScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as TrScene;
}

export function trEngine(input: unknown): TrEngine {
  return new TrEngine(parsed(input));
}

export function timelineOf(input: unknown, step: number): StepTimeline {
  const info = listSteps(input)[step];
  if (!info) throw new Error("no step");
  return { motion: "full", actions: info.actions, byId: new Map(info.actions.map((a) => [a.id, a])), runEnd: info.minMs, t0: 0, t1: 0, waiting: new Set<string>(), packetSpan: null };
}

export function frameAt(engine: TrEngine, input: unknown, step: number, t: number, motion: "full" | "reduced" = "full"): TrFrame {
  const timeline = motion === "reduced" ? schedule(engine.seeds(step), { kinds: engine.kinds, motion }) : timelineOf(input, step);
  return engine.frame(step, t, timeline, motion);
}

export function viewOf(engine: TrEngine, size: [number, number] = [1280, 720]): TrView {
  const env: ViewEnv = { document: new FakeHost(size[0], size[1]).document, measure: estimateMeasure, idPrefix: "rv", aspect: size[0] / size[1] };
  return engine.createView(env);
}
