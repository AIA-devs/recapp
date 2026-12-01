import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { estimateMeasure } from "../src/render/measure.js";
import { chartSizeInLabels } from "../src/templates/chart/budget.js";
import { ChartEngine } from "../src/templates/chart/engine.js";
import { computeChartLayout, LABEL_PX, REFERENCE_ASPECT } from "../src/templates/chart/layout.js";
import type { ChartScene } from "../src/templates/chart/types.js";
import { chartScene, lineScene, stackedScene, withPlot, withSteps } from "./chart-fixtures.js";
import { clone, example, type Json } from "./helpers.js";

function parsed(input: unknown): ChartScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as ChartScene;
}

function size(input: unknown): ReturnType<typeof chartSizeInLabels> {
  return chartSizeInLabels(parsed(input));
}

function layoutOf(input: unknown): ReturnType<typeof computeChartLayout> {
  const engine = new ChartEngine(parsed(input));
  return computeChartLayout(engine.model, engine.states, engine.axis, estimateMeasure, REFERENCE_ASPECT, true);
}

function natural(input: unknown): { width: number; height: number } {
  const layout = layoutOf(input);
  return { width: layout.bounds.width / LABEL_PX, height: layout.bounds.height / LABEL_PX };
}

function areaWidth(input: Json): number {
  return layoutOf({ ...input, tiles: [] }).plot?.area.width ?? 0;
}

describe("chart: the size estimate of section 7 is the natural layout", () => {
  it.each(["chart-api-latency", "chart-ci-duration", "chart-ci-stages"])("%s: the layout without growth, plus 6.2 and 6.0 and the room of the step title", (name) => {
    const scene = example(name);
    const s = size(scene);
    const n = natural(scene);
    const title = parsed(scene).steps.some((step) => step.title !== undefined) ? 2.9 : 0;
    expect(s.width).toBeCloseTo(n.width + 6.2, 2);
    expect(s.height).toBeCloseTo(n.height + 6 + title, 2);
  });

  it("the step title counts 0 without one, 2.9 up to 60 characters and 4.5 beyond", () => {
    const base = size(withSteps(chartScene(), [{}, { say: "Two." }]));
    const short = size(withSteps(chartScene(), [{}, { title: "x".repeat(60) }]));
    const long = size(withSteps(chartScene(), [{}, { title: "x".repeat(61) }]));
    expect(short.height - base.height).toBeCloseTo(2.9, 6);
    expect(long.height - base.height).toBeCloseTo(4.5, 6);
    expect(short.width).toBe(base.width);
  });

  it("a callout, on a value or not, changes nothing in the size", () => {
    const plain = size(withSteps(chartScene(), [{}]));
    expect(size(withSteps(chartScene(), [{ callout: [{ at: "old.list", text: "Slow" }] }]))).toEqual(plain);
    const horizontal = withPlot(chartScene(), { horizontal: true });
    expect(size(withSteps(horizontal, [{ callout: [{ at: "old.list", text: "Slow" }] }]))).toEqual(size(withSteps(horizontal, [{}])));
  });

  it("a number that changes at some step makes the slots of vertical bars wider", () => {
    const plain = withPlot(chartScene(), { delta: false });
    const base = areaWidth(withSteps(plain, [{}]));
    const changed = areaWidth(withSteps(plain, [{ values: { "old.list": 1234 } }, { values: { "old.list": 99 } }]));
    expect(changed).toBeGreaterThan(base);
  });

  it("the places of a status and of a mark widen the slots, and a mark of the series counts for its values", () => {
    const plain = withPlot(chartScene(), { delta: false });
    const base = areaWidth(withSteps(plain, [{}]));
    const status = areaWidth(withSteps(plain, [{ set: { "old.list": { status: "error" } } }]));
    const removed = areaWidth(withSteps(plain, [{ mark: { old: "removed" } }]));
    expect(status).toBeGreaterThan(base);
    expect(removed).toBeGreaterThan(base);
    expect(areaWidth(withSteps(plain, [{ mark: { old: "added" } }]))).toBe(base);
  });

  it("horizontal bars grow in height with every category, side by side more than stacked", () => {
    const side = size(withSteps(withPlot(chartScene(), { horizontal: true }), [{}]));
    const stacked = size(withSteps(withPlot(stackedScene(), { horizontal: true }), [{}]));
    expect(side.height).toBeGreaterThan(stacked.height);
  });

  it("the plot is at least as wide as its header, and its badge counts", () => {
    const scene = clone(lineScene());
    (scene["plot"] as Json)["label"] = "x".repeat(60);
    scene["steps"] = [{}];
    const plain = size(scene);
    const badge = size(withSteps(scene, [{ set: { runs: { badge: "production" } } }]));
    expect(plain.width).toBeGreaterThan(60 * 0.55);
    expect(badge.width).toBeGreaterThan(plain.width);
  });

  it("tiles count four in a row and wrap", () => {
    const scene = chartScene();
    scene["tiles"] = Array.from({ length: 6 }, (_, i) => ({ id: `t${String(i)}`, label: "abc", value: 1 }));
    scene["steps"] = [{}];
    const four = clone(scene);
    four["tiles"] = (scene["tiles"] as Json[]).slice(0, 4);
    const wrapped = size(scene);
    const row = size(four);
    expect(wrapped.height).toBeGreaterThan(row.height);
    expect(wrapped.width).toBeCloseTo(row.width, 6);
  });
});
