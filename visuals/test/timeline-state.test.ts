import { describe, expect, it } from "vitest";
import { clockOf, createVizWithHost } from "../src/runtime/viz.js";
import { eventProgress, spanProgress } from "../src/templates/timeline/model.js";
import type { TimelineEngine } from "../src/templates/timeline/engine.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
import { seededRandom } from "./flow-fixtures.js";
import { timelineBase, timelineEngine, withSteps } from "./timeline-fixtures.js";

function serialise(engine: TimelineEngine, step: number): unknown {
  const state = engine.state(step);
  return {
    spans: [...state.lasting.spans],
    events: [...state.lasting.events],
    now: state.lasting.now,
    named: state.lasting.named,
    objects: [...state.objects],
    drawn: [...state.drawn].sort(),
    emphasis: [...state.emphasis],
    camera: state.camera,
    pulse: state.pulse,
    callouts: state.callouts,
  };
}

const SCENES: [string, Json][] = [
  ["timeline-parallel-requests", example("timeline-parallel-requests")],
  ["timeline-nightly-jobs", example("timeline-nightly-jobs")],
  ["base", withSteps([{ now: 0, hide: ["calls"] }, { now: 380, times: { "job-a": { end: 150 }, ready: { time: 380 } }, show: ["calls", "late"] }, { times: { "job-a": null }, now: null }, { now: 700, set: { "job-b": { status: "ok", badge: "done" } } }])],
];

describe("times and now as lasting fields (section 5)", () => {
  const engine = timelineEngine(SCENES[2]?.[1] as Json);

  it("step -1 has the times of the definition and no now line", () => {
    const lasting = engine.state(-1).lasting;
    expect(lasting.spans.get("job-a")).toEqual({ start: 0, end: 200 });
    expect(lasting.events.get("ready")).toBe(500);
    expect(lasting.now).toBeNull();
  });

  it("a key left out keeps its value, null returns to the definition, and now lasts until a step changes it", () => {
    expect(engine.state(1).lasting.spans.get("job-a")).toEqual({ start: 0, end: 150 });
    expect(engine.state(1).lasting.events.get("ready")).toBe(380);
    expect(engine.state(1).lasting.named).toEqual(["job-a", "ready"]);
    expect(engine.state(2).lasting.spans.get("job-a")).toEqual({ start: 0, end: 200 });
    expect(engine.state(2).lasting.events.get("ready")).toBe(380);
    expect(engine.state(2).lasting.now).toBeNull();
    expect(engine.state(3).lasting.now).toBe(700);
    expect(engine.state(1).lasting.now).toBe(380);
  });

  it("hiding a group hides its lanes, spans and events but never changes their own hidden value", () => {
    const state = engine.state(0);
    for (const id of ["calls", "user", "orders", "user-call", "orders-call", "cached"]) expect(state.drawn.has(id)).toBe(false);
    expect(state.objects.get("user-call")?.hidden).toBe(false);
    expect(state.drawn.has("worker")).toBe(true);
    expect(state.drawn.has("ready")).toBe(true);
    expect(engine.state(1).drawn.has("cached")).toBe(true);
  });

  it("focus on a group keeps its lanes and their spans and events bright (focus rule 2 at any depth)", () => {
    const nightly = timelineEngine(example("timeline-nightly-jobs"));
    const emphasis = nightly.state(3).emphasis;
    for (const id of ["after", "a-backup", "a-report", "a-backup-run", "a-report-run"]) expect(emphasis.get(id)).toBe("focused");
    for (const id of ["before", "b-backup", "b-report-run", "traffic"]) expect(emphasis.get(id)).toBe("dimmed");
  });

  it("progress: done, running, pending, or null without a now line", () => {
    expect(spanProgress({ start: 0, end: 100 }, 100)).toBe("done");
    expect(spanProgress({ start: 0, end: 100 }, 50)).toBe("running");
    expect(spanProgress({ start: 100, end: 200 }, 100)).toBe("pending");
    expect(spanProgress({ start: 100, end: 200 }, null)).toBeNull();
    expect(eventProgress(100, 100)).toBe("done");
    expect(eventProgress(100, 99)).toBe("pending");
    expect(eventProgress(100, null)).toBeNull();
  });
});

describe("a step is a state: jump to any step", () => {
  it.each(SCENES)("%s: forward, backward and random jumps give the same state", (_name, scene) => {
    const reference = timelineEngine(scene);
    const count = reference.stepCount;
    const expected = new Map<number, string>();
    for (let n = -1; n < count; n++) expected.set(n, JSON.stringify(serialise(reference, n)));
    const backward = timelineEngine(scene);
    for (let n = count - 1; n >= -1; n--) expect(JSON.stringify(serialise(backward, n))).toBe(expected.get(n));
    const random = timelineEngine(scene);
    const next = seededRandom(7);
    for (let i = 0; i < 40; i++) {
      const n = Math.floor(next() * (count + 1)) - 1;
      expect(JSON.stringify(serialise(random, n))).toBe(expected.get(n));
    }
  });

  it.each(SCENES)("%s: the state of a step does not depend on the steps after it", (_name, scene) => {
    const steps = scene["steps"] as Json[];
    const full = timelineEngine(scene);
    for (let n = 0; n < steps.length; n++) {
      const truncated = clone(scene);
      truncated["steps"] = steps.slice(0, n + 1);
      const engine = timelineEngine(truncated);
      expect(engine.state(n).lasting).toEqual(full.state(n).lasting);
      expect([...engine.state(n).objects]).toEqual([...full.state(n).objects]);
    }
  });

  it.each(SCENES)("%s: the picture at the end of each step is the same after playing through and after a jump", { timeout: 60000 }, async (_name, scene) => {
    const host = new FakeHost();
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: -1, motion: "full" });
    host.frame();
    for (let n = 0; n < viz.steps.length; n++) {
      const done = viz.setStep(n);
      host.run((viz.steps[n]?.minMs ?? 0) + 64);
      await done;
      viz.pause();
      const t = clockOf(viz);
      const played = picture(container.querySelector("svg") as Element);
      const jumpHost = new FakeHost();
      const jumpContainer = jumpHost.container();
      const jumped = createVizWithHost(jumpHost, jumpContainer, scene, { step: n, motion: "full" });
      jumpHost.frame();
      jumped.seek(n, t);
      expect(played).toBe(picture(jumpContainer.querySelector("svg") as Element));
      jumped.destroy();
      viz.resume();
    }
    viz.destroy();
  });

  it("a jump backwards draws the times and the now line of the target step, with nothing of the step it left", () => {
    const scene = example("timeline-parallel-requests");
    const host = new FakeHost();
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: 4, motion: "full" });
    host.frame();
    void viz.setStep(1);
    host.frame();
    const jumped = picture(container.querySelector("svg") as Element);
    const freshHost = new FakeHost();
    const fresh = freshHost.container();
    const direct = createVizWithHost(freshHost, fresh, scene, { step: 1, motion: "full" });
    freshHost.frame();
    expect(jumped).toBe(picture(fresh.querySelector("svg") as Element));
    expect(fresh.querySelector(".rv-tl-tab-text")?.textContent).toBe("420 ms");
    viz.destroy();
    direct.destroy();
  });

  it("the frame at the end of the run equals the settled state of the step", () => {
    const engine = timelineEngine(SCENES[2]?.[1] as Json);
    for (let n = 0; n < engine.stepCount; n++) {
      const lasting = engine.state(n).lasting;
      const settled = engine.leaving(n, 1e9, "full");
      for (const [id, time] of lasting.spans) expect(settled.spans.get(id)?.copies).toEqual([{ ...time, opacity: 1 }]);
      expect(settled.now.map((line) => line.time)).toEqual(lasting.now === null ? [] : [lasting.now]);
    }
  });

  it("the base scene's steps validate without warnings", () => {
    expect(timelineEngine(timelineBase()).stepCount).toBe(4);
  });
});
