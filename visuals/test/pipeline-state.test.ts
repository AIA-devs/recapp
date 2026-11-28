import { describe, expect, it } from "vitest";
import { clockOf, createVizWithHost } from "../src/runtime/viz.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
import { seededRandom } from "./flow-fixtures.js";
import { allPipelineScenes, pipelineEngine, pipelineFixture, pipelineScene, serialisePipelineState, withSteps } from "./pipeline-fixtures.js";

function statuses(engine: ReturnType<typeof pipelineEngine>, step: number): Record<string, string> {
  const state = engine.state(step);
  return Object.fromEntries(engine.model.stages.map((id) => [id, state.objects.get(id)?.status ?? "?"]));
}

describe("pipeline-recapp: the state of every step", () => {
  const engine = pipelineEngine(example("pipeline-recapp"));
  const idle = { done: "idle", context: "idle", copy: "idle", script: "idle", record: "idle", sleep: "idle", talk: "idle" };

  it("step -1 and step 0: the item waits at the start, every stage idle", () => {
    for (const step of [-1, 0]) {
      expect(engine.state(step).lasting).toEqual({ at: "start", position: -1 });
      expect(statuses(engine, step)).toEqual(idle);
    }
  });

  it.each([
    [1, "done", { ...idle, done: "active" }],
    [2, "context", { ...idle, done: "ok", context: "active" }],
    [3, "copy", { ...idle, done: "ok", context: "ok", copy: "active" }],
    [4, "script", { ...idle, done: "ok", context: "ok", copy: "ok", script: "active" }],
    [5, "record", { ...idle, done: "ok", context: "ok", copy: "ok", script: "ok", record: "active" }],
    [6, "sleep", { done: "ok", context: "ok", copy: "ok", script: "ok", record: "ok", sleep: "active", talk: "idle" }],
    [7, "talk", { done: "ok", context: "ok", copy: "ok", script: "ok", record: "ok", sleep: "ok", talk: "active" }],
  ] as const)("step %i: the cursor is on %s, stages before it ok, after it idle", (step, at, expected) => {
    expect(engine.state(step).lasting.at).toBe(at);
    expect(statuses(engine, step)).toEqual(expected);
  });

  it("the badge of sleep lasts from step 6 until step 7 returns it", () => {
    expect(engine.state(5).objects.get("sleep")?.badge).toBeNull();
    expect(engine.state(6).objects.get("sleep")?.badge).toBe("5 hours");
    expect(engine.state(7).objects.get("sleep")?.badge).toBeNull();
  });

  it("momentary fields belong to their own step", () => {
    expect(engine.state(5).callouts).toEqual([{ at: "record", text: "The slowest stage" }]);
    expect(engine.state(6).callouts).toEqual([]);
    expect(engine.state(7).pulse).toEqual(["talk"]);
    expect(engine.state(6).pulse).toEqual([]);
  });

  it("every stage and lane is visible and drawn at every step, and nothing is dimmed", () => {
    for (let step = -1; step < engine.stepCount; step++) {
      const state = engine.state(step);
      expect(state.drawn.size).toBe(10);
      expect([...state.emphasis.values()].every((value) => value === "normal")).toBe(true);
    }
  });

  it("a stage's container is its lane", () => {
    expect(engine.state(0).graph.containers("context")).toEqual(["recapp"]);
    expect(engine.state(0).graph.parts("recapp")).toEqual(["context", "copy", "script", "record", "sleep"]);
  });
});

describe("pipeline: the state at any step", () => {
  it.each(allPipelineScenes())("%s: forward, backward and random jumps give the same state", (_name, scene) => {
    const reference = pipelineEngine(scene);
    const count = reference.stepCount;
    const expected = new Map<number, string>();
    for (let n = -1; n < count; n++) expected.set(n, JSON.stringify(serialisePipelineState(reference.state(n))));
    const backward = pipelineEngine(scene);
    for (let n = count - 1; n >= -1; n--) expect(JSON.stringify(serialisePipelineState(backward.state(n)))).toBe(expected.get(n));
    const random = pipelineEngine(scene);
    const next = seededRandom(11);
    for (let i = 0; i < 60; i++) {
      const n = Math.floor(next() * (count + 1)) - 1;
      expect(JSON.stringify(serialisePipelineState(random.state(n)))).toBe(expected.get(n));
    }
  });

  it.each(allPipelineScenes())("%s: the state of a step does not depend on the steps after it", (_name, scene) => {
    const steps = scene["steps"] as Json[];
    const full = pipelineEngine(scene);
    for (let n = 0; n < steps.length; n++) {
      const truncated = clone(scene);
      truncated["steps"] = steps.slice(0, n + 1);
      expect(serialisePipelineState(pipelineEngine(truncated).state(n))).toEqual(serialisePipelineState(full.state(n)));
    }
  });

  it.each([["pipeline-recapp", example("pipeline-recapp")], ["twice", pipelineFixture("twice")], ["statuses-marks", pipelineFixture("statuses-marks")]] as const)("%s: the picture at the end of each step is the same after playing through and after a jump", { timeout: 60000 }, async (_name, scene) => {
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
});

describe("pipeline: the cursor and statuses given with set", () => {
  it("a status set on a stage wins over the derived one until it is returned with null", () => {
    const engine = pipelineEngine(
      withSteps(pipelineScene(), [{ at: "queue", set: { queue: { status: "error", badge: "timeout" } } }, { at: "run" }, { set: { queue: { status: null } } }, { at: "end" }]),
    );
    expect(engine.state(0).objects.get("queue")).toMatchObject({ status: "error", badge: "timeout" });
    expect(engine.state(1).objects.get("queue")).toMatchObject({ status: "error", badge: "timeout" });
    expect(engine.state(1).objects.get("run")?.status).toBe("active");
    expect(engine.state(2).objects.get("queue")).toMatchObject({ status: "ok", badge: "timeout" });
    expect(statuses(engine, 3)).toEqual({ receive: "ok", queue: "ok", run: "ok", store: "ok" });
  });

  it("at end every stage is ok, and at start every stage is idle again", () => {
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ at: "end" }, { at: "start" }, { at: "receive" }, { at: "end" }]));
    expect(engine.state(0).lasting).toEqual({ at: "end", position: 4 });
    expect(statuses(engine, 0)).toEqual({ receive: "ok", queue: "ok", run: "ok", store: "ok" });
    expect(engine.state(1).lasting).toEqual({ at: "start", position: -1 });
    expect(statuses(engine, 1)).toEqual({ receive: "idle", queue: "idle", run: "idle", store: "idle" });
  });

  it("a step without at keeps the cursor of the step before", () => {
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ at: "run" }, { say: "Still." }, { mark: { run: "changed" } }, { at: "store" }]));
    expect(engine.state(1).lasting.at).toBe("run");
    expect(engine.state(2).lasting.at).toBe("run");
    expect(engine.state(2).objects.get("run")?.mark).toBe("changed");
  });

  it("a lane holds badge, label and mark, never a status", () => {
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ at: "end", set: { worker: { badge: "3 nodes", label: "Workers" } }, mark: { worker: "added" } }, {}, {}, {}]));
    expect(engine.state(0).objects.get("worker")).toMatchObject({ status: "idle", badge: "3 nodes", label: "Workers", mark: "added" });
  });

  it("focus on a lane brightens its stages and dims the rest; focus on a stage lights its lane", () => {
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ focus: ["worker"] }, { focus: ["queue"] }, {}, {}]));
    const a = engine.state(0).emphasis;
    expect([a.get("worker"), a.get("run"), a.get("store"), a.get("api"), a.get("receive")]).toEqual(["focused", "focused", "focused", "dimmed", "dimmed"]);
    const b = engine.state(1).emphasis;
    expect([b.get("queue"), b.get("api"), b.get("receive"), b.get("worker")]).toEqual(["focused", "focused", "dimmed", "dimmed"]);
  });
});

describe("pipeline: a retry that repeats one stage is a status and a badge", () => {
  const engine = pipelineEngine(pipelineFixture("retry"));

  it("the item stays on the stage while it fails and is retried", () => {
    expect(engine.state(2).lasting.at).toBe("send");
    expect(engine.state(2).objects.get("send")).toMatchObject({ status: "error", badge: "attempt 1" });
    expect(engine.state(3).lasting.at).toBe("send");
    expect(engine.state(3).objects.get("send")).toMatchObject({ status: "busy", badge: "attempt 2" });
  });

  it("when the item moves on, the stage returns to the derived ok and keeps its badge", () => {
    expect(engine.state(4).lasting.at).toBe("record");
    expect(engine.state(4).objects.get("send")).toMatchObject({ status: "ok", badge: "attempt 2" });
    expect(engine.state(5).objects.get("send")).toMatchObject({ status: "ok", badge: "attempt 2" });
  });

  it("the stage count stays at three: the retry adds no stage", () => {
    expect(engine.model.stages).toEqual(["render", "send", "record"]);
  });
});
