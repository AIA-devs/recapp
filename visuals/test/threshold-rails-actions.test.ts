import { describe, expect, it } from "vitest";
import { motionCurve } from "../src/core/curve.js";
import type { StepInfo } from "../src/core/program.js";
import { schedule, type Action } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { listSteps } from "../src/scenes.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { edit, frameAt, railsScene, trEngine, withSteps } from "./threshold-rails-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function table(steps: StepInfo[], index: number): { rows: string[]; minMs: number } {
  const step = steps[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("section 18: threshold-rails-price-source.json", () => {
  const steps = listSteps(example("threshold-rails-price-source"));

  it("steps[3]: one segment, and the badge on the iteration waits for it", () => {
    expect(table(steps, 3)).toEqual({ rows: ["cursor [n2] 0+600", "set:n2 [n2] 600+300", "plot:n2 [n2] 600+300"], minMs: 900 });
  });

  it("steps[4]: the rule changes and the cursor goes back: no judge, the badge does not wait", () => {
    expect(table(steps, 4)).toEqual({ rows: ["set:n2 [n2] 0+800", "cursor [n0] 0+800"], minMs: 800 });
  });

  it("steps[5]: two segments under the new rule", () => {
    expect(table(steps, 5)).toEqual({ rows: ["cursor [n2] 0+1200", "plot:n1 [n1] 600+300", "plot:n2 [n2] 1200+300"], minMs: 1500 });
  });

  it("steps[0]: the rails are focused and nothing is plotted", () => {
    expect(table(steps, 0)).toEqual({ rows: ["focus [enter,stay] 0+800"], minMs: 800 });
  });

  it("steps[6]: the ghost appears, so the focus moves with it; steps[7]: it leaves while the cursor goes on", () => {
    expect(table(steps, 6)).toEqual({ rows: ["appear:lost [lost] 0+800", "focus [n2,lost] 0+800"], minMs: 800 });
    expect(table(steps, 7)).toEqual({ rows: ["disappear:lost [lost] 0+800", "focus [] 0+800", "cursor [n3] 0+600", "plot:n3 [n3] 600+300"], minMs: 900 });
  });
});

describe("section 18: threshold-rails-canary-rollout.json", () => {
  const steps = listSteps(example("threshold-rails-canary-rollout"));

  it("steps[5]: the rule changes and the cursor goes back over a failed wave: no judge", () => {
    expect(table(steps, 5)).toEqual({ rows: ["cursor [w2] 0+800"], minMs: 800 });
  });

  it("steps[1]: two segments from the start", () => {
    expect(table(steps, 1)).toEqual({ rows: ["focus [] 0+800", "cursor [w2] 0+1200", "plot:w1 [w1] 600+300", "plot:w2 [w2] 1200+300"], minMs: 1500 });
  });
});

describe("the judge action (section 9.2)", () => {
  it("a step that changes the rule re-judges the plotted iterations whose looks change, in order, at T0 for 800 ms", () => {
    const list = listSteps(withSteps([{ upto: "end" }, { carry: true }, { carry: false }]));
    expect(table(list, 1)).toEqual({ rows: ["judge [n1,n2,n3] 0+800"], minMs: 800 });
    expect(table(list, 2).rows).toEqual(["judge [n1,n2,n3] 0+800"]);
  });

  it("showing the stay rail re-judges too, with the appear first and the judge after the appear", () => {
    const scene = edit((input) => (((input["rails"] as Json[])[1] as Json)["hidden"] = true), railsScene());
    const list = listSteps(withSteps([{ upto: "end", carry: true }, { show: ["stay"] }], scene));
    expect(table(list, 1)).toEqual({ rows: ["appear:stay [stay] 0+800", "judge [n2,n3] 0+800"], minMs: 800 });
  });

  it("an iteration that the step plots is not judged: the plot action carries it", () => {
    const list = listSteps(withSteps([{ upto: "n0" }, { upto: "n2", carry: true }]));
    expect(table(list, 1).rows.filter((row) => row.startsWith("judge"))).toEqual([]);
    expect(table(list, 1).rows).toEqual(["cursor [n2] 0+1200", "plot:n1 [n1] 600+300", "plot:n2 [n2] 1200+300"]);
  });

  it("a step with no change in any iteration has no judge", () => {
    expect(table(listSteps(withSteps([{ upto: "n0" }, { carry: true }])), 1)).toEqual({ rows: [], minMs: 0 });
  });
});

describe("the cursor and the plots (section 9.1 to 9.4)", () => {
  it("k segments of 600 ms when it moves forward, 800 ms when it moves back, nothing when it stays", () => {
    const list = listSteps(withSteps([{ upto: "n2" }, { upto: "n0" }, { upto: "n0" }, { upto: "end" }, { upto: "start" }]));
    expect(table(list, 0).rows).toEqual(["cursor [n2] 0+1800", "plot:n0 [n0] 600+300", "plot:n1 [n1] 1200+300", "plot:n2 [n2] 1800+300"]);
    expect(table(list, 0).minMs).toBe(2100);
    expect(table(list, 1)).toEqual({ rows: ["cursor [n0] 0+800"], minMs: 800 });
    expect(table(list, 2)).toEqual({ rows: [], minMs: 0 });
    expect(table(list, 3).rows).toEqual(["cursor [n3] 0+1800", "plot:n1 [n1] 600+300", "plot:n2 [n2] 1200+300", "plot:n3 [n3] 1800+300"]);
    expect(table(list, 4)).toEqual({ rows: ["cursor [] 0+800"], minMs: 800 });
  });

  it("the cursor waits for the appearing ghost (T1), and a camera moves first (T0)", () => {
    const list = listSteps(withSteps([{ upto: "n1" }, { show: ["lost"], upto: "n2" }, { camera: ["n2"], upto: "n3" }]));
    expect(table(list, 1).rows).toEqual(["appear:lost [lost] 0+800", "cursor [n2] 800+600", "plot:n2 [n2] 1400+300"]);
    expect(table(list, 2).rows).toEqual(["camera [n2] 0+800", "cursor [n3] 800+600", "plot:n3 [n3] 1400+300"]);
  });

  it("set, mark and pulse on an iteration where a segment ends wait for it; a callout and a focus do not", () => {
    const list = listSteps(withSteps([{ upto: "n0" }, { upto: "n1", set: { n1: { badge: "x" } }, mark: { n1: "changed" }, pulse: ["n1"], callout: [{ at: "enter", text: "Look." }], focus: ["n1"] }, { set: { n3: { badge: "later" } } }]));
    expect(table(list, 1).rows).toEqual(["focus [n1] 0+800", "callout:0 [enter] 0+300", "cursor [n1] 0+600", "set:n1 [n1] 600+300", "mark:n1 [n1] 600+300", "pulse:n1 [n1] 600+300", "plot:n1 [n1] 600+300"]);
    expect(table(list, 2).rows).toEqual(["set:n3 [n3] 0+800", "focus [] 0+800"]);
  });

  it("a set on an iteration the cursor passes but does not end at waits for its own segment: every passed iteration is an arrival", () => {
    const list = listSteps(withSteps([{ upto: "n3", set: { n1: { badge: "mid" } } }]));
    expect(table(list, 0).rows).toContain("set:n1 [n1] 1200+300");
  });

  it("with reduced motion judge, cursor and plot are 200 ms fades, and plot and the waiting changes start at T0", () => {
    const engine = trEngine(example("threshold-rails-price-source"));
    const reduced = schedule(engine.seeds(5), { kinds: engine.kinds, motion: "reduced" });
    expect(rows(reduced.actions)).toEqual(["cursor [n2] 0+200", "plot:n1 [n1] 0+200", "plot:n2 [n2] 0+200"]);
    const waiting = schedule(engine.seeds(3), { kinds: engine.kinds, motion: "reduced" });
    expect(rows(waiting.actions)).toEqual(["set:n2 [n2] 0+200", "cursor [n2] 0+200", "plot:n2 [n2] 0+200"]);
  });

  it("retime moves the cursor, and plot and the waiting set follow its segment", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), example("threshold-rails-price-source"), { step: -1 });
    viz.retime(3, { cursor: 500 });
    expect(rows(viz.steps[3]?.actions ?? [])).toEqual(["cursor [n2] 500+600", "set:n2 [n2] 1100+300", "plot:n2 [n2] 1100+300"]);
    viz.destroy();
  });
});

describe("the frame at t", () => {
  const input = example("threshold-rails-price-source");
  const engine = trEngine(input);

  it("steps[5] at t = 300: the cursor is halfway between n0 and n1 on the curve, and no column has appeared yet", () => {
    const frame = frameAt(engine, input, 5, 300);
    expect(frame.cursor).toEqual([{ from: 0, to: 1, u: motionCurve(0.5), opacity: 1 }]);
    expect(frame.objects.get("n1")?.visible).toBe(0);
    expect(frame.objects.get("n0")?.visible).toBe(1);
  });

  it("steps[5] at t = 750: n1 is half in, the cursor on its second segment", () => {
    const frame = frameAt(engine, input, 5, 750);
    expect(frame.objects.get("n1")?.visible).toBeCloseTo(0.5, 6);
    expect(frame.cursor).toEqual([{ from: 1, to: 2, u: motionCurve(0.25), opacity: 1 }]);
    expect(frame.objects.get("n2")?.visible).toBe(0);
  });

  it("steps[5] at the end: the cursor stands at n2 and n1 and n2 are in", () => {
    const frame = frameAt(engine, input, 5, 1500);
    expect(frame.cursor).toEqual([{ from: 1, to: 2, u: 1, opacity: 1 }]);
    expect(frame.objects.get("n2")?.visible).toBe(1);
  });

  it("steps[4]: the cursor goes back by fading out at n2 and in at n0, and the later columns vanish at 0", () => {
    const early = frameAt(engine, input, 4, 200);
    expect(early.cursor).toEqual([{ from: 2, to: 2, u: 0, opacity: 0.5 }, { from: 0, to: 0, u: 0, opacity: 0 }]);
    const late = frameAt(engine, input, 4, 600);
    expect(late.cursor[0]?.opacity).toBe(0);
    expect(late.cursor[1]?.opacity).toBeCloseTo(0.5, 6);
    expect(frameAt(engine, input, 4, 0).objects.get("n2")?.visible).toBe(0);
    expect(frameAt(engine, input, 4, 0).objects.get("n1")?.visible).toBe(0);
  });

  it("with reduced motion the cursor cross-fades over 200 ms", () => {
    const frame = frameAt(engine, input, 5, 100, "reduced");
    expect(frame.cursor).toEqual([{ from: 0, to: 0, u: 0, opacity: 0.5 }, { from: 2, to: 2, u: 0, opacity: 0.5 }]);
  });

  it("a rule change cross-fades the looks that it changes, linearly over 800 ms", () => {
    const scene = withSteps([{ upto: "end" }, { carry: true }]);
    const e = trEngine(scene);
    const mid = frameAt(e, scene, 1, 400);
    const column = mid.columns.get("n2");
    expect(column?.p).toBeCloseTo(0.5, 6);
    expect(column?.then).toMatchObject({ applied: "enter", meets: false, standing: false });
    expect(column?.now).toMatchObject({ applied: "stay", meets: true, standing: true });
    expect(mid.columns.get("n0")?.then).toBeNull();
    expect(frameAt(e, scene, 1, 800).columns.get("n2")?.p).toBe(1);
  });

  it("step -1 and a settled step show the cursor at its place and no cross-fade", () => {
    expect(engine.frame(-1, 0, { motion: "full", actions: [], byId: new Map(), runEnd: 0, t0: 0, t1: 0, waiting: new Set(), packetSpan: null }, "full").cursor).toEqual([{ from: -1, to: -1, u: 0, opacity: 1 }]);
    expect(engine.leaving(3, 0, "full").cursor).toEqual([{ from: 2, to: 2, u: 0, opacity: 1 }]);
    expect(engine.leaving(3, 0, "full").columns.get("n2")?.then).toBeNull();
  });
});
