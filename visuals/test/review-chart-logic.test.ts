// Review V5 of the chart template, round 1: promises to the core that the builder's tests leave open.
// A visual that passes validateVisual never makes mount throw (SPEC 12), at any step, played or jumped to;
// the first frame of a step is the last frame of the step before (3.8: a step starts from the state of
// step N−1); the sum label of a stacked bar is bright when a drawn segment of it is (section 4).
import { describe, expect, it } from "vitest";
import { mountWithHost, validateVisual } from "../src/delivery.js";
import { listSteps } from "../src/scenes.js";
import type { ChartEngine } from "../src/templates/chart/engine.js";
import type { ChartFrame, Struck } from "../src/templates/chart/frame.js";
import { chartEngine } from "./chart-fixtures.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";

function timeline(engine: ChartEngine, step: number) {
  const info = listSteps(engine.scene)[step];
  if (!info) throw new Error("no step");
  return { motion: "full" as const, actions: info.actions, byId: new Map(info.actions.map((a) => [a.id, a])), runEnd: info.minMs, t0: 0, t1: 0, waiting: new Set<string>(), packetSpan: null };
}

function frameAt(engine: ChartEngine, step: number, t: number | "end"): ChartFrame {
  if (step < 0) return engine.frame(-1, 0, timeline(engine, 0), "full");
  const end = listSteps(engine.scene)[step]?.minMs ?? 0;
  return engine.frame(step, t === "end" ? end : t, timeline(engine, step), "full");
}

function shown<T>(tw: { from: T; to: T; p: number }): T | "mixed" {
  if (tw.p >= 1 || tw.from === tw.to) return tw.to;
  if (tw.p <= 0) return tw.from;
  return "mixed";
}

function struck(pieces: readonly Struck[]): string[] {
  return pieces.filter((piece) => piece.opacity > 0.001).map((piece) => `${piece.text}@${piece.opacity.toFixed(3)}`).sort();
}

function picture(frame: ChartFrame, points: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [id, v] of frame.values) {
    out[`value ${id}`] = {
      end: v.now && v.nowOpacity > 0.001 && (points || v.now.end !== v.now.start || v.textOpacity > 0.001) ? Math.round(v.now.end * 1e6) / 1e6 : null,
      text: v.textOpacity > 0.001 ? shown(v.text) : null,
      struck: struck(v.struck),
      ghosts: v.ghosts.filter((ghost) => ghost.opacity > 0.001).map((ghost) => `${String(ghost.at)}@${ghost.opacity.toFixed(3)}`),
    };
  }
  for (const [id, sum] of frame.sums) out[`sum ${id}`] = { end: sum.end === null || sum.opacity <= 0.001 ? null : Math.round(sum.end * 1e6) / 1e6, text: sum.opacity > 0.001 ? shown(sum.text) : null, struck: struck(sum.struck) };
  for (const [id, pill] of frame.pills) out[`pill ${id}`] = pill.opacity > 0.001 ? shown(pill.look)?.valueOf() : null;
  for (const [id, tile] of frame.tiles) out[`tile ${id}`] = { number: shown(tile.number), struck: struck(tile.struck), pill: shown(tile.pill) };
  return out;
}

describe("review V5 chart: the first frame of a step is the last frame of the step before (3.3, 3.8)", () => {
  for (const name of ["chart-api-latency", "chart-ci-duration", "chart-ci-stages"]) {
    const engine = chartEngine(example(name));
    for (let step = 0; step < engine.stepCount; step++) {
      it(`${name} steps[${String(step)}] at 0 equals steps[${String(step - 1)}] at its end`, () => {
        const points = engine.model.kind === "line";
        expect(picture(frameAt(engine, step, 0), points)).toEqual(picture(frameAt(engine, step - 1, "end"), points));
      });
    }
  }
});

const EDGE: [string, Json][] = [
  [
    "every value without a number until a step gives one, a threshold for the range",
    {
      version: 1,
      template: "chart",
      title: "Late numbers",
      plot: { id: "p", label: "Plot", kind: "bar", unit: "ms", categories: [{ id: "a", label: "A" }, { id: "b", label: "B" }], series: [{ id: "s", label: "S", values: { a: null } }], thresholds: [{ id: "t", label: "target", value: 300 }] },
      steps: [{ say: "One." }, { values: { "s.a": 120 } }, { values: { "s.b": 80 }, callout: [{ at: "s.b", text: "Now measured" }] }, { values: { "s.a": null }, camera: ["s.b"] }],
    },
  ],
  [
    "only negative numbers, horizontal, with delta from a before of 0",
    {
      version: 1,
      template: "chart",
      title: "Savings",
      plot: {
        id: "p",
        label: "Change in cost",
        kind: "bar",
        horizontal: true,
        delta: true,
        unit: "$",
        categories: [{ id: "a", label: "Storage" }, { id: "b", label: "Compute" }],
        series: [
          { id: "old", label: "Before", role: "before", values: { a: 0, b: -40 } },
          { id: "new", label: "After", role: "after", values: { a: -12.5, b: -80 } },
        ],
        thresholds: [{ id: "t", label: "goal", value: -50 }],
      },
      steps: [{ say: "One." }, { values: { "new.a": -30 }, set: { "new.a": { status: "ok" } }, mark: { "new.b": "changed" } }, { focus: ["new.a"], pulse: ["new.b"] }, { values: { "new.a": null }, camera: ["a", "t"] }],
    },
  ],
  [
    "a line plot of one category",
    {
      version: 1,
      template: "chart",
      title: "One point",
      plot: { id: "p", label: "Runs", kind: "line", categories: [{ id: "a", label: "#1" }], series: [{ id: "s", label: "Total", values: { a: 7 } }] },
      steps: [{ say: "One." }, { values: { "s.a": 9 }, callout: [{ at: "s.a", text: "Slower" }] }, { values: { "s.a": null } }, { camera: ["s.a"] }],
    },
  ],
  [
    "a stacked plot with a bar of zeros, tiny numbers and a hidden top series",
    {
      version: 1,
      template: "chart",
      title: "Small parts",
      tiles: [{ id: "t", label: "Total", value: 0.0000006, unit: "s", before: 0 }],
      plot: {
        id: "p",
        label: "Parts",
        kind: "bar",
        stacked: true,
        horizontal: true,
        categories: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
        series: [
          { id: "x", label: "X", values: { a: 0.0000004, b: 0 } },
          { id: "y", label: "Y", hidden: true, values: { a: 0.0000002, b: 0 } },
        ],
      },
      steps: [{ say: "One." }, { show: ["y"], callout: [{ at: "y.a", text: "Small" }] }, { values: { "x.a": 0.0000001, t: 0.0000003 } }, { hide: ["y"], camera: ["a"] }],
    },
  ],
  [
    "tiles only",
    {
      version: 1,
      template: "chart",
      title: "Tiles",
      tiles: [
        { id: "a", label: "Hit rate", value: 82, unit: "%" },
        { id: "b", label: "Errors", value: 3, before: 3, better: "lower", hidden: true },
      ],
      steps: [{ say: "One." }, { show: ["b"] }, { values: { a: 90, b: 0 }, set: { b: { status: "error", badge: "new" } } }, { camera: ["b"], pulse: ["a"] }],
    },
  ],
  [
    "a plot hidden at first, three stacked series shown from the bottom up",
    {
      version: 1,
      template: "chart",
      title: "Late plot",
      tiles: [{ id: "t", label: "Total", value: 9, unit: "min" }],
      plot: {
        id: "p",
        label: "Stages",
        kind: "bar",
        stacked: true,
        hidden: true,
        unit: "min",
        categories: [{ id: "a", label: "Before" }, { id: "b", label: "After", hidden: true }],
        series: [
          { id: "i", label: "Install", values: { a: 5.8, b: 0.9 } },
          { id: "r", label: "Rest", hidden: true, values: { a: 8.3, b: 8.3 } },
          { id: "z", label: "Upload", hidden: true, values: { a: 1, b: 1 } },
        ],
      },
      steps: [{ say: "One." }, { show: ["p"], camera: ["p"] }, { show: ["r", "z", "b"] }, { values: { "i.b": 2.4 }, focus: ["b"], callout: [{ at: "i.b", text: "Cold" }] }],
    },
  ],
];

describe("review V5 chart: a visual that passes validateVisual never makes mount throw, at any step (SPEC 12)", () => {
  it.each(EDGE)("%s", (_name, scene) => {
    const visual = visualOf(scene);
    const result = validateVisual(visual);
    expect(result.ok, JSON.stringify(result.ok ? [] : result.issues)).toBe(true);
    const host = new FakeHost(640, 480);
    const errors: unknown[] = [];
    const mounted = mountWithHost(host, host.container(), visual, { theme: "dark" });
    mounted.viz.on("error", (error) => errors.push(error));
    host.frame();
    for (let step = 0; step < visual.steps.length; step++) {
      mounted.goTo(step, { animate: true });
      host.run(400);
      host.run(2000);
    }
    for (let step = visual.steps.length - 1; step >= -1; step--) {
      mounted.goTo(step, { animate: false });
      host.run(50);
    }
    mounted.viz.setMotion("reduced");
    mounted.goTo(1, { animate: true });
    host.run(100);
    mounted.viz.seek(visual.steps.length - 1, 150);
    host.run(50);
    expect(errors).toEqual([]);
    mounted.destroy();
  });
});

describe("review V5 chart: the sum label of a stacked bar is bright when at least one drawn segment of the bar is (section 4)", () => {
  it("chart-ci-stages steps[0]: focus on the series install keeps the sum of the bar before bright", () => {
    const engine = chartEngine(example("chart-ci-stages"));
    const frame = frameAt(engine, 0, "end");
    expect(frame.sums.get("before")?.dim).toBe(0);
  });

  it("chart-ci-stages steps[2]: focus on the category after dims the sum of the bar before", () => {
    const engine = chartEngine(example("chart-ci-stages"));
    const frame = frameAt(engine, 2, "end");
    expect(frame.sums.get("before")?.dim).toBe(1);
    expect(frame.sums.get("after")?.dim).toBe(0);
  });
});
