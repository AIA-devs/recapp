import { describe, expect, it } from "vitest";
import { motionCurve } from "../src/core/curve.js";
import type { StepInfo } from "../src/core/program.js";
import { listSteps } from "../src/scenes.js";
import { schedule, type Action } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { Polyline } from "../src/layout/geometry.js";
import { placeOf } from "../src/templates/pipeline/layout.js";
import type { PipelineView } from "../src/templates/pipeline/view.js";
import { estimateMeasure } from "../src/render/measure.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { pipelineEngine, pipelineFixture, pipelineScene, plainPipeline, withSteps } from "./pipeline-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function table(steps: StepInfo[], index: number): { rows: string[]; minMs: number } {
  const step = steps[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("pipeline-recapp: the actions of every step", () => {
  const steps = listSteps(example("pipeline-recapp"));

  it("step 0 moves nothing", () => expect(table(steps, 0)).toEqual({ rows: [], minMs: 0 }));

  it.each([
    [1, "done"],
    [2, "context"],
    [3, "copy"],
    [4, "script"],
  ] as const)("step %i: the token moves to %s at T1 = 0 for 800 ms", (step, target) => expect(table(steps, step)).toEqual({ rows: [`token [${target}] 0+800`], minMs: 800 }));

  it("step 5: the callout sorts before the token at the same start", () =>
    expect(table(steps, 5)).toEqual({ rows: ["callout:0 [record] 0+300", "token [record] 0+800"], minMs: 800 }));

  it("step 6: a badge set on the stage where the token's move ends waits for the move (section 7)", () =>
    expect(table(steps, 6)).toEqual({ rows: ["token [sleep] 0+800", "set:sleep [sleep] 800+300"], minMs: 1100 }));

  it("step 7: a set on the stage the token leaves does not wait; the pulse on the stage it reaches does", () =>
    expect(table(steps, 7)).toEqual({ rows: ["set:sleep [sleep] 0+800", "token [talk] 0+800", "pulse:talk [talk] 800+300"], minMs: 1100 }));
});

describe("pipeline: the token action (3.8, section 7)", () => {
  const steps = (list: Json[], scene = pipelineScene()) => listSteps(withSteps(scene, list));

  it("moving to start or end has no target", () => {
    const list = steps([{ at: "end" }, { at: "start" }, { at: "store" }, {}]);
    expect(table(list, 0).rows).toEqual(["token [] 0+800"]);
    expect(table(list, 1).rows).toEqual(["token [] 0+800"]);
    expect(table(list, 2).rows).toEqual(["token [store] 0+800"]);
  });

  it("naming the cursor's own place again moves nothing", () => {
    const list = steps([{ at: "start" }, { at: "run" }, { at: "run" }, {}]);
    expect(table(list, 0)).toEqual({ rows: [], minMs: 0 });
    expect(table(list, 2)).toEqual({ rows: [], minMs: 0 });
  });

  it("a jump over several stages is one action of 800 ms", () => {
    expect(table(steps([{ at: "store" }, {}, {}, {}]), 0)).toEqual({ rows: ["token [store] 0+800"], minMs: 800 });
  });

  it("with a camera action the token waits for T0 = 800, as everything else; set and pulse on its arrival stage wait for the move, a mark on a stage it passes does not", () => {
    const list = steps([{ at: "run", camera: ["worker"], set: { run: { badge: "2 s" } }, mark: { queue: "changed" }, focus: ["run"], pulse: ["run"], callout: [{ at: "run", text: "Here" }], title: "Running" }, {}, {}, {}]);
    expect(table(list, 0)).toEqual({
      rows: ["camera [worker] 0+800", "mark:queue [queue] 800+800", "focus [run] 800+800", "callout:0 [run] 800+300", "title [] 800+300", "token [run] 800+800", "set:run [run] 1600+300", "pulse:run [run] 1600+300"],
      minMs: 1900,
    });
  });

  it("a move to start or end, or back, waits nothing on a stage: only a move that ends on a stage is an arrival", () => {
    const list = steps([{ at: "store" }, { at: "end", mark: { store: "added" } }, { at: "queue", pulse: ["queue"] }, {}]);
    expect(table(list, 1)).toEqual({ rows: ["mark:store [store] 0+800", "token [] 0+800"], minMs: 800 });
    expect(table(list, 2)).toEqual({ rows: ["token [queue] 0+800", "pulse:queue [queue] 800+300"], minMs: 1100 });
  });

  it("a step with no change of the cursor has no token action", () => {
    const list = steps([{ at: "queue" }, { set: { queue: { status: "error" } } }, {}, {}]);
    expect(table(list, 1)).toEqual({ rows: ["set:queue [queue] 0+800"], minMs: 800 });
  });

  it("the first step of a pipeline scene in a deck starts after the cross-fade", () => {
    const flow = example("flow-two-databases");
    const { version: _a, ...first } = flow;
    const { version: _b, ...second } = withSteps(pipelineScene(), [{ at: "receive" }, { at: "queue" }]);
    const deck = { version: 1, title: "Two scenes", scenes: [{ ...first, id: "dbs" }, second] };
    const flat = listSteps(deck);
    const at = (flow["steps"] as Json[]).length;
    expect(table(flat, at)).toEqual({ rows: ["scene [] 0+800", "token [receive] 800+800"], minMs: 1600 });
    expect(table(flat, at + 1)).toEqual({ rows: ["token [queue] 0+800"], minMs: 800 });
  });

  it("with reduced motion the token is a fade of 200 ms at its start", () => {
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ at: "run", camera: ["worker"] }, {}, {}, {}]));
    const timeline = schedule(engine.seeds(0), { motion: "reduced", kinds: engine.kinds });
    expect(rows(timeline.actions)).toEqual(["camera [worker] 0+200", "token [run] 800+200"]);
  });

  it("retime moves the token, and the statuses it carries follow it", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), withSteps(pipelineScene(), [{ at: "queue" }, { at: "run" }, {}, {}]), { step: 0 });
    viz.retime(1, { token: 1000 });
    expect(rows(viz.steps[1]?.actions ?? [])).toEqual(["token [run] 1000+800"]);
    expect(viz.steps[1]?.minMs).toBe(1800);
    viz.destroy();
    const engine = pipelineEngine(withSteps(pipelineScene(), [{ at: "queue" }, { at: "run" }, {}, {}]));
    const timeline = schedule(engine.seeds(1), { kinds: engine.kinds, retiming: new Map([["token", 1000]]) });
    expect(engine.frame(1, 900, timeline, "full").objects.get("run")?.status.p).toBe(0);
    expect(engine.frame(1, 1400, timeline, "full").objects.get("run")?.status.p).toBeCloseTo(0.5);
  });
});

describe("pipeline: the retry fixture", () => {
  const steps = listSteps(pipelineFixture("retry"));

  it("the failure is a set on the stage the token reaches, and it waits for the token", () => expect(table(steps, 2)).toEqual({ rows: ["token [send] 0+800", "set:send [send] 800+300"], minMs: 1100 }));

  it("the retry repeats the stage with no move: a set, a pulse and a callout", () =>
    expect(table(steps, 3)).toEqual({ rows: ["set:send [send] 0+800", "pulse:send [send] 0+300", "callout:0 [send] 0+300"], minMs: 800 }));

  it("moving on returns the status and moves the token", () => expect(table(steps, 4)).toEqual({ rows: ["set:send [send] 0+800", "token [record] 0+800"], minMs: 800 }));
});

describe("pipeline: the frame at t", () => {
  const scene = withSteps(pipelineScene(), [{ at: "receive" }, { at: "run" }, { at: "end" }, { at: "queue" }]);
  const engine = pipelineEngine(scene);
  const timelineOf = (step: number, motion: "full" | "reduced" = "full") => schedule(engine.seeds(step), { motion, kinds: engine.kinds });

  it("step -1 and a settled step draw the token still at the cursor", () => {
    expect(engine.frame(-1, 0, timelineOf(0), "full").token).toEqual({ from: -1, to: -1, travel: false, fraction: 1, position: -1, out: 0, in: 1 });
    expect(engine.frame(1, 800, timelineOf(1), "full").token).toEqual({ from: 2, to: 2, travel: false, fraction: 1, position: 2, out: 0, in: 1 });
  });

  it("a forward move travels along the curve of 3.8", () => {
    const token = engine.frame(1, 200, timelineOf(1), "full").token;
    expect(token).toMatchObject({ from: 0, to: 2, travel: true });
    expect(token.fraction).toBeCloseTo(motionCurve(0.25), 6);
    expect(token.position).toBeCloseTo(2 * motionCurve(0.25), 6);
  });

  it("a move back fades out where the token was, then fades in at its new place", () => {
    const quarter = engine.frame(3, 200, timelineOf(3), "full").token;
    expect(quarter).toMatchObject({ from: 4, to: 1, travel: false, out: 0.5, in: 0 });
    const late = engine.frame(3, 600, timelineOf(3), "full").token;
    expect(late.out).toBe(0);
    expect(late.in).toBeCloseTo(0.5);
  });

  it("with reduced motion the token cross-fades in 200 ms and never travels", () => {
    const token = engine.frame(1, 100, timelineOf(1, "reduced"), "reduced").token;
    expect(token).toMatchObject({ from: 0, to: 2, travel: false });
    expect(token.out).toBeCloseTo(0.5);
    expect(token.in).toBeCloseTo(0.5);
  });

  it("the token carries the statuses the cursor derives: each stage changes while the token reaches it, the stage it leaves from the start", () => {
    const position = 2 * motionCurve(0.25);
    const early = engine.frame(1, 200, timelineOf(1), "full");
    expect(early.objects.get("receive")?.status.p).toBeCloseTo(position, 6);
    expect(early.objects.get("queue")?.status).toMatchObject({ from: "idle", to: "ok" });
    expect(early.objects.get("queue")?.status.p).toBeCloseTo(position, 6);
    expect(early.objects.get("run")?.status).toEqual({ from: "idle", to: "active", p: 0 });
    const half = engine.frame(1, 400, timelineOf(1), "full");
    expect(half.objects.get("receive")?.status).toEqual({ from: "active", to: "ok", p: 1 });
    expect(half.objects.get("queue")?.status).toEqual({ from: "idle", to: "ok", p: 1 });
    expect(half.objects.get("run")?.status).toEqual({ from: "idle", to: "active", p: 0 });
    expect(engine.frame(1, 600, timelineOf(1), "full").objects.get("run")?.status.p).toBeCloseTo(2 * motionCurve(0.75) - 1, 6);
    expect(half.objects.get("store")?.status.p).toBe(1);
  });

  it("during a move over several stages no stage ahead of the token shows its new status: one not yet approached is untouched, the one approached completes when the token is there", () => {
    const long = pipelineEngine(withSteps(plainPipeline(), [{ at: "end" }, {}, {}, {}]));
    const timeline = schedule(long.seeds(0), { kinds: long.kinds });
    for (const t of [0, 100, 250, 400, 550, 700, 800]) {
      const frame = long.frame(0, t, timeline, "full");
      long.model.stages.forEach((id, index) => {
        const p = frame.objects.get(id)?.status.p ?? 1;
        if (index >= frame.token.position + 1) expect([t, id, p]).toEqual([t, id, 0]);
        else if (index > frame.token.position) expect([t, id, p < 1]).toEqual([t, id, true]);
      });
    }
  });

  it("with reduced motion or on a move back the statuses change with the token action as one", () => {
    const back = engine.frame(3, 400, timelineOf(3), "full");
    expect(back.objects.get("run")?.status).toEqual({ from: "ok", to: "idle", p: 0.5 });
    const reduced = engine.frame(1, 100, timelineOf(1, "reduced"), "reduced");
    expect(reduced.objects.get("queue")?.status.p).toBeCloseTo(0.5, 6);
  });

  it("a status set at the same step on the arrival stage is carried by its own set action, which waits for the move", () => {
    const own = pipelineEngine(withSteps(pipelineScene(), [{ at: "receive" }, { at: "run", camera: ["worker"], set: { run: { status: "busy" } } }, {}, {}]));
    const timeline = schedule(own.seeds(1), { kinds: own.kinds });
    expect(own.frame(1, 1200, timeline, "full").objects.get("run")?.status).toEqual({ from: "idle", to: "busy", p: 0 });
    expect(own.frame(1, 1750, timeline, "full").objects.get("run")?.status).toEqual({ from: "idle", to: "busy", p: 0.5 });
    expect(own.frame(1, 1200, timeline, "full").objects.get("receive")?.status).toEqual({ from: "active", to: "ok", p: 1 });
  });

  it("a set of another key on a stage the token passes leaves that stage's derived status to the token (B4)", () => {
    const badge = pipelineEngine(withSteps(pipelineScene(), [{ at: "receive" }, { at: "run", set: { queue: { badge: "3 jobs" } } }, {}, {}]));
    const timeline = schedule(badge.seeds(1), { kinds: badge.kinds, retiming: new Map([["token", 1000]]) });
    expect(badge.frame(1, 900, timeline, "full").objects.get("queue")?.status).toEqual({ from: "idle", to: "ok", p: 0 });
    expect(badge.frame(1, 400, timeline, "full").objects.get("queue")?.badge.p).toBe(0.5);
    expect(badge.frame(1, 1800, timeline, "full").objects.get("queue")?.status.p).toBe(1);
  });

  it("the item is never dimmed: focus changes the stages, not the token", () => {
    const focused = pipelineEngine(withSteps(pipelineScene(), [{ at: "run", focus: ["store"] }, {}, {}, {}]));
    const frame = focused.frame(0, 800, schedule(focused.seeds(0), { kinds: focused.kinds }), "full");
    expect(frame.objects.get("run")?.dim).toBe(1);
    expect(frame.token).toMatchObject({ to: 2, in: 1 });
  });

  it("busy stages and pulses keep the frame looping with full motion only", () => {
    const busy = pipelineEngine(withSteps(plainPipeline(), [{ set: { run: { status: "busy" } } }, { set: { run: { status: null } } }, {}, {}]));
    expect(busy.frame(0, 900, schedule(busy.seeds(0), { kinds: busy.kinds }), "full").loops).toBe(true);
    expect(busy.frame(1, 900, schedule(busy.seeds(1), { kinds: busy.kinds }), "full").loops).toBe(false);
    expect(busy.frame(0, 900, schedule(busy.seeds(0), { kinds: busy.kinds, motion: "reduced" }), "reduced").loops).toBe(false);
  });

  it("leaving a step shows its settled state with the momentary fields fading", () => {
    const callouts = pipelineEngine(withSteps(plainPipeline(), [{ at: "run", callout: [{ at: "run", text: "x" }] }, {}, {}, {}]));
    const frame = callouts.leaving(0, 150, "full");
    expect(frame.token).toMatchObject({ from: 2, to: 2, in: 1 });
    expect(frame.common.callouts[0]?.opacity).toBeCloseTo(0.5);
  });
});

describe("pipeline: where the drawn token is", () => {
  const scene = withSteps(pipelineScene(), [{ at: "receive" }, { at: "run" }, { at: "end" }, { at: "queue" }]);

  function tokenAt(step: number, ms: number): { x: number; y: number; opacity: number }[] {
    const host = new FakeHost();
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step, motion: "full" });
    host.frame();
    viz.seek(step, ms);
    const out = [...container.querySelectorAll(".rv-token")].map((el) => {
      const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(el.getAttribute("transform") ?? "");
      const hidden = el.getAttribute("visibility") === "hidden";
      return { x: Number(match?.[1] ?? NaN), y: Number(match?.[2] ?? NaN), opacity: hidden ? 0 : Number(el.getAttribute("opacity") ?? 1) };
    });
    viz.destroy();
    return out.filter((token) => token.opacity > 0);
  }

  const view = pipelineEngine(scene).createView({ document: new FakeHost().document, measure: estimateMeasure, idPrefix: "t", aspect: 16 / 9 }) as PipelineView;

  it("before the move it is at the old place, after it at the new one", () => {
    const start = placeOf(view.layout, 0);
    const end = placeOf(view.layout, 2);
    expect(tokenAt(1, 0)).toEqual([{ ...start, opacity: 1 }]);
    expect(tokenAt(1, 800)).toEqual([{ ...end, opacity: 1 }]);
  });

  it("during a move it is where the curve of 3.8 puts it in stages passed: halfway through a move over two stages, at the stage between", () => {
    const [half] = tokenAt(1, 400);
    const middle = placeOf(view.layout, 1);
    expect(half?.x).toBeCloseTo(middle.x, 1);
    expect(half?.y).toBeCloseTo(middle.y, 1);
    const [early] = tokenAt(1, 200);
    const expected = new Polyline(view.layout.legs[1] ?? []).at(2 * motionCurve(0.25)).point;
    expect(early?.x).toBeCloseTo(expected.x, 1);
    expect(early?.y).toBeCloseTo(expected.y, 1);
  });

  it("at step -1 it waits to the left of the first stage", () => {
    const first = view.layout.stages.get("receive");
    const [token] = tokenAt(-1, 0);
    expect(token && first && token.x < first.x).toBe(true);
  });

  it("at end it sits to the right of the last stage", () => {
    const last = view.layout.stages.get("store");
    const [token] = tokenAt(2, 800);
    expect(token && last && token.x > last.x + last.width).toBe(true);
  });
});
