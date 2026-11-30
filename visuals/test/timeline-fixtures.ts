import type { Motion } from "../src/core/frame.js";
import { schedule } from "../src/core/timeline.js";
import { validateScene } from "../src/scenes.js";
import { TimelineEngine } from "../src/templates/timeline/engine.js";
import type { TimelineFrame } from "../src/templates/timeline/frame.js";
import type { TimelineScene } from "../src/templates/timeline/types.js";
import { clone, type Json } from "./helpers.js";

export function timelineBase(): Json {
  return {
    version: 1,
    id: "base-timeline",
    template: "timeline",
    title: "A worker and two calls",
    unit: "ms",
    groups: [{ id: "calls", label: "Calls" }],
    lanes: [
      { id: "user", label: "GET /user", sublabel: "profile", group: "calls" },
      { id: "orders", label: "GET /orders", group: "calls" },
      { id: "worker", label: "Worker" },
    ],
    spans: [
      { id: "user-call", lane: "user", label: "user", start: 0, end: 120 },
      { id: "orders-call", lane: "orders", label: "orders", start: 120, end: 420 },
      { id: "job-a", lane: "worker", label: "a", start: 0, end: 200 },
      { id: "job-b", lane: "worker", label: "b", start: 200, end: 380 },
      { id: "late", lane: "worker", label: "late", start: 600, end: 700, hidden: true },
    ],
    events: [
      { id: "cached", lane: "orders", label: "from cache", time: 450 },
      { id: "ready", label: "ready", time: 500 },
    ],
    steps: [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

export function withSteps(steps: Json[], scene: Json = timelineBase()): Json {
  const copy = clone(scene);
  copy["steps"] = steps;
  return copy;
}

export function timelineEngine(scene: Json): TimelineEngine {
  const result = validateScene(scene);
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 1));
  return new TimelineEngine(result.value as unknown as TimelineScene);
}

export function frameAt(engine: TimelineEngine, step: number, t: number, motion: Motion = "full"): TimelineFrame {
  const timeline = schedule(engine.seeds(step), { kinds: engine.kinds, motion });
  return engine.frame(step, t, timeline, motion);
}
