import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { chartSizeInLabels } from "../src/templates/chart/budget.js";
import type { ChartScene } from "../src/templates/chart/types.js";
import { chartScene, lineScene, stackedScene, withPlot, withSteps } from "./chart-fixtures.js";
import { clone, example, type Json } from "./helpers.js";

function size(input: unknown): ReturnType<typeof chartSizeInLabels> {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return chartSizeInLabels(result.value as ChartScene);
}

describe("chart: the size estimate of section 7, by hand", () => {
  it("chart-api-latency: three tiles over horizontal bars with delta and callouts", () => {
    const s = size(example("chart-api-latency"));
    expect(s.tiles.tile?.width).toBeCloseTo(13.5, 6);
    expect(s.tiles.tile?.height).toBeCloseTo(8.9, 6);
    expect(s.tiles.width).toBeCloseTo(3 * 13.5 + 2 * 1.2, 6);
    expect(s.tiles.height).toBeCloseTo(10.1, 6);
    expect(s.plot?.width).toBeCloseTo(9.9 + 1.2 + 50 + 0.55 * 9 + 1.1 + 4.5 + 16.6 + 2.4, 6);
    expect(s.plot?.height).toBeCloseTo(4 * (2 * 1.6 + 1.2) + 1.3 + 1.3 + 6.3, 6);
    expect(s.width).toBeCloseTo(93.05, 6);
    expect(s.height).toBeCloseTo(39, 6);
  });

  it("chart-ci-duration: two tiles over a line plot with a threshold and callouts", () => {
    const s = size(example("chart-ci-duration"));
    expect(s.tiles.tile?.width).toBeCloseTo(14.6, 6);
    expect(s.plot?.width).toBeCloseTo(4.5 + 8 * 3.4 + 0.55 * 13 + 1.2 + 2.4, 6);
    expect(s.plot?.height).toBeCloseTo(30 + 1.3 + 6.3 + 2.6, 6);
    expect(s.width).toBeCloseTo(44.85, 6);
    expect(s.height).toBeCloseTo(52.7, 6);
  });

  it("chart-ci-stages: one tile over stacked vertical bars", () => {
    const s = size(example("chart-ci-stages"));
    expect(s.tiles.tile?.width).toBeCloseTo(0.55 * 0 + 1.1 * 12 + 2.4, 6);
    expect(s.plot?.width).toBeCloseTo(4.5 + 2 * (0.55 * 21 + 1.2) + 1.2 + 2.4, 6);
    expect(s.width).toBeCloseTo(36, 6);
    expect(s.height).toBeCloseTo(52.7, 6);
  });

  it("a tile's big text counts twice when its number changes at some step", () => {
    const base = size(withSteps(chartScene(), [{}]));
    const changed = size(withSteps(chartScene(), [{ values: { p95: 2100 } }]));
    expect(base.tiles.tile?.width).toBeCloseTo(Math.max(0.55 * 3, 1.1 * 6, 0.55 * 11 + 5.05) + 2.4, 6);
    expect(changed.tiles.tile?.width).toBeCloseTo(1.1 * (2 * 4 + 3) + 2.4, 6);
  });

  it("vertical bars: the slots take the width of the numbers, glyph places, the pill", () => {
    const vertical = size(withSteps(chartScene(), [{}]));
    const v = 3;
    const category = Math.max(0.55 * 4 + 1.2, 2 * Math.max(1.6, 0.55 * v + 4.5));
    expect(vertical.plot?.width).toBeCloseTo(4.5 + 2 * category + 0.55 * 13 + 1.2 + 2.4, 6);
    expect(vertical.plot?.height).toBeCloseTo(30 + 1.3 + 6.3, 6);
    const statuses = size(withSteps(chartScene(), [{ set: { "old.list": { status: "error" } }, mark: { "old.item": "changed" } }]));
    const withGlyphs = Math.max(0.55 * 4 + 1.2, 2 * Math.max(1.6, 0.55 * v + 2.2 + 4.5));
    expect(statuses.plot?.width).toBeCloseTo(4.5 + 2 * withGlyphs + 0.55 * 13 + 1.2 + 2.4, 6);
  });

  it("a value drawn with the removed mark of its series counts the mark place", () => {
    const removed = size(withSteps(chartScene(), [{ mark: { old: "removed" } }]));
    const v = 3;
    const category = Math.max(0.55 * 4 + 1.2, 2 * Math.max(1.6, 0.55 * v + 1.1 + 4.5));
    expect(removed.plot?.width).toBeCloseTo(4.5 + 2 * category + 0.55 * 13 + 1.2 + 2.4, 6);
    const added = size(withSteps(chartScene(), [{ mark: { old: "added" } }]));
    expect(added.plot?.width).toBeCloseTo(size(withSteps(chartScene(), [{}])).plot?.width ?? 0, 6);
  });

  it("a callout on a value adds the callout margin, on vertical bars a row of 2.6", () => {
    const plain = size(withSteps(chartScene(), [{}]));
    const callout = size(withSteps(chartScene(), [{ callout: [{ at: "old.list", text: "Slow" }] }]));
    expect((callout.plot?.height ?? 0) - (plain.plot?.height ?? 0)).toBeCloseTo(2.6, 6);
    const onCategory = size(withSteps(chartScene(), [{ callout: [{ at: "list", text: "Slow" }] }]));
    expect(onCategory.plot?.height).toBeCloseTo(plain.plot?.height ?? 0, 6);
    const horizontal = withPlot(chartScene(), { horizontal: true });
    const h0 = size(withSteps(horizontal, [{}]));
    const h1 = size(withSteps(horizontal, [{ callout: [{ at: "old.list", text: "Slow" }] }]));
    expect((h1.plot?.width ?? 0) - (h0.plot?.width ?? 0)).toBeCloseTo(16.6, 6);
  });

  it("horizontal bars: one row per category of its slots, thresholds add a line", () => {
    const horizontal = size(withSteps(withPlot(chartScene(), { horizontal: true }), [{}]));
    expect(horizontal.plot?.height).toBeCloseTo(2 * (2 * 1.6 + 1.2) + 1.3 + 1.3 + 6.3, 6);
    const stacked = size(withSteps(withPlot(stackedScene(), { horizontal: true }), [{}]));
    expect(stacked.plot?.height).toBeCloseTo(2 * (1.6 + 1.2) + 1.3 + 6.3, 6);
  });

  it("lines: each category is at least 3 wide", () => {
    const line = size(withSteps(lineScene(), [{}]));
    expect(line.plot?.width).toBeCloseTo(4.5 + 3 * Math.max(0.55 * 2 + 1.2, 3) + 0.55 * 13 + 1.2 + 2.4, 6);
  });

  it("the plot is at least as wide as its header and its legend", () => {
    const scene = clone(lineScene());
    (scene["plot"] as Json)["label"] = "x".repeat(60);
    scene["steps"] = [{}];
    expect(size(scene).plot?.width).toBeCloseTo(0.55 * 60 + 1.1, 6);
    const badge = withSteps(scene, [{ set: { runs: { badge: "prod" } } }]);
    expect(size(badge).plot?.width).toBeCloseTo(0.55 * 60 + 1.1 + 0.55 * 4 + 1.2, 6);
  });

  it("tiles count four in a row and wrap", () => {
    const scene = chartScene();
    scene["tiles"] = Array.from({ length: 6 }, (_, i) => ({ id: `t${String(i)}`, label: "abc", value: 1 }));
    scene["steps"] = [{}];
    const s = size(scene);
    const w = Math.max(0.55 * 3, 1.1) + 2.4;
    expect(s.tiles.width).toBeCloseTo(4 * w + 3 * 1.2, 6);
    expect(s.tiles.height).toBeCloseTo(2 * (1.3 + 2.6 + 2.4 + 1.2), 6);
  });
});
