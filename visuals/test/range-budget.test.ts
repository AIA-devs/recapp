import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { estimateMeasure } from "../src/render/measure.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateRangeSize } from "../src/templates/range/budget.js";
import { computeRangeLayout, ESTIMATE, RANGE_TEXT, realMetrics, specMono, specText } from "../src/templates/range/layout.js";
import type { RangeScene } from "../src/templates/range/types.js";
import { clone, example, type Json } from "./helpers.js";
import { engineOf, rangeScene, result, warningsOf } from "./range-fixtures.js";

function sizeOf(input: unknown): { width: number; height: number } {
  const scene = result(input).scene;
  if (!scene) throw new Error(JSON.stringify(result(input).errors));
  const { width, height } = estimateRangeSize(scene);
  return { width, height };
}

function sizeWarning(input: Json): string | undefined {
  return warningsOf(input).find((message) => /label sizes/.test(message));
}

function scene(shape: { bands?: number; labelled?: boolean; tiles?: number; sub?: boolean; ghosts?: number; comparisons?: number; title?: string; callout?: boolean; labelLength?: number }): Json {
  const bands = shape.bands ?? 6;
  const tileCount = shape.tiles ?? 0;
  const text = (n: number) => "x".repeat(n);
  const tiles = Array.from({ length: Math.max(tileCount, 2) }, (_, i) => ({ id: `t${String(i)}`, label: shape.labelLength ? text(shape.labelLength) : `tile ${String(i)}`, ...(shape.sub ? { sublabel: "requests a day" } : {}), value: 100 + i, unit: "req", hidden: true }));
  const first: Json = { show: tiles.slice(0, tileCount).map((tile) => tile.id) };
  if (shape.title) first["title"] = shape.title;
  if (shape.callout) first["callout"] = [{ at: "t0", text: "Here" }];
  if (tileCount === 0) delete first["show"];
  return {
    version: 1,
    template: "range",
    title: "Budget",
    plot: {
      id: "plot",
      label: "Plot",
      axis: { label: "size", unit: "ms", from: 0, to: 1000 },
      quantity: { label: "count" },
      bands: Array.from({ length: bands }, (_, i) => ({ id: `n${String(i)}`, from: i * (1000 / bands), to: (i + 1) * (1000 / bands), value: 1 + (i % 4), ...(shape.labelled ? { label: `${String(i)}${text(7)}` } : {}) })),
      cursor: { at: 100, label: "limit" },
      sides: { below: "kept", above: "cut" },
    },
    tiles,
    comparisons: Array.from({ length: shape.comparisons ?? 0 }, (_, i) => ({ id: `c${String(i)}`, label: "check", a: "t0", b: "t1", within: 1, hidden: true })),
    ghosts: Array.from({ length: shape.ghosts ?? 0 }, (_, i) => ({ id: `g${String(i)}`, of: `t${String(i)}`, label: "otherwise it", sublabel: "the old value", hidden: true })),
    steps: [first, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

describe("range: the size at \"all\" (section 8)", () => {
  it("the two examples give the table of the contract", () => {
    expect(sizeOf(example("range-pool-gap"))).toEqual({ width: 74.03, height: 56 });
    expect(sizeOf(example("range-request-timeouts"))).toEqual({ width: 74.64, height: 49.6 });
  });

  it("the text constants: 0.6, 0.65 semibold, 0.7 and 0.8 for an uppercase letter or a digit, 0.9 for a symbol, 0.61 mono, 1.25 wide", () => {
    expect(specText("abc")).toBeCloseTo(1.8, 5);
    expect(specText("abc", true)).toBeCloseTo(1.95, 5);
    expect(specText("AB1")).toBeCloseTo(2.1, 5);
    expect(specText("AB1", true)).toBeCloseTo(2.4, 5);
    expect(specText("a≤b")).toBeCloseTo(2.1, 5);
    expect(specMono("1000 ms")).toBeCloseTo(4.27, 5);
    expect(specText("漢字")).toBeCloseTo(2.5, 5);
    expect(ESTIMATE.big("41.703 token0")).toBeCloseTo(2 * 9.35 * 13, 5);
  });

  it("a tile is 2.4 + the widest of its label, its sublabel and its big text twice the size; every slot takes the largest", () => {
    const layout = computeRangeLayout(engineOf(example("range-pool-gap")).model, engineOf(example("range-pool-gap")).states, ESTIMATE);
    expect(layout.tileSize.width / 13).toBeCloseTo(21.1, 6);
    expect(layout.tileSize.height / 13).toBeCloseTo(6.3, 6);
    const timeouts = computeRangeLayout(engineOf(example("range-request-timeouts")).model, engineOf(example("range-request-timeouts")).states, ESTIMATE);
    expect(timeouts.tileSize.width / 13).toBeCloseTo(14.75, 6);
    expect(timeouts.tileSize.height / 13).toBeCloseTo(7.6, 6);
  });

  it("the plot is 67.83 by 29.0 with a ghost and 68.44 by 31.7 without", () => {
    const a = computeRangeLayout(engineOf(example("range-pool-gap")).model, engineOf(example("range-pool-gap")).states, ESTIMATE).plot.frame;
    expect([a.width / 13, a.height / 13].map((v) => Math.round(v * 100) / 100)).toEqual([67.83, 29]);
    const b = computeRangeLayout(engineOf(example("range-request-timeouts")).model, engineOf(example("range-request-timeouts")).states, ESTIMATE).plot.frame;
    expect([b.width / 13, b.height / 13].map((v) => Math.round(v * 100) / 100)).toEqual([68.44, 31.7]);
  });

  it("the step title adds 2.9 for up to 60 characters and 4.5 beyond; illustrative counts the band of a title of 60 characters", () => {
    const plain = sizeOf(scene({}));
    expect(sizeOf(scene({ title: "A short title" })).height - plain.height).toBeCloseTo(2.9, 5);
    expect(sizeOf(scene({ title: "x".repeat(60) })).height - plain.height).toBeCloseTo(2.9, 5);
    expect(sizeOf(scene({ title: "x".repeat(61) })).height - plain.height).toBeCloseTo(4.5, 5);
    expect(sizeOf({ ...scene({}), illustrative: true }).height - plain.height).toBeCloseTo(2.9, 5);
    expect(sizeOf({ ...scene({ title: "x".repeat(70) }), illustrative: true }).height - plain.height).toBeCloseTo(4.5, 5);
  });

  it("a step with a callout adds 16.6 to the width", () => {
    expect(sizeOf(scene({ tiles: 1, callout: true })).width - sizeOf(scene({ tiles: 1 })).width).toBeCloseTo(16.6, 5);
  });

  it("every line of band labels adds 1.3 and a ghost takes 4 from the plot area but adds its row", () => {
    const base = sizeOf(scene({ bands: 12 }));
    const labelled = estimateRangeSize(result(scene({ bands: 12, labelled: true })).scene as RangeScene);
    const lines = computeRangeLayout(engineOf(scene({ bands: 12, labelled: true })).model, engineOf(scene({ bands: 12, labelled: true })).states, ESTIMATE).plot.labelLines;
    expect(lines).toBeGreaterThan(0);
    expect(labelled.height - base.height).toBeCloseTo(1.3 * lines, 5);
    const ghost = sizeOf(scene({ tiles: 2, ghosts: 1 }));
    const none = sizeOf(scene({ tiles: 2 }));
    expect(ghost.height - none.height).toBeCloseTo(6.3 + 1.2 - 4, 5);
  });

  it("the comparisons add 1.9 each and 1.2 once", () => {
    const none = sizeOf(scene({ tiles: 2 }));
    expect(sizeOf(scene({ tiles: 2, comparisons: 1 })).height - none.height).toBeCloseTo(3.1, 5);
    expect(sizeOf(scene({ tiles: 2, comparisons: 2 })).height - none.height).toBeCloseTo(5, 5);
  });

  it("a scene over 110 label sizes wide gets the warning with advice, and so does one over 60 tall", () => {
    const wide = sizeWarning(scene({ tiles: 4, labelLength: 55 }));
    expect(wide).toMatch(/label sizes wide/);
    const tall = sizeWarning(scene({ bands: 40, labelled: true, tiles: 4, sub: true, ghosts: 2, comparisons: 2, title: "x".repeat(80) }));
    expect(tall).toMatch(/label sizes high/);
    expect(result(scene({ tiles: 4, labelLength: 55 })).warnings.find((w) => /label sizes/.test(w.message))?.hint).toMatch(/Shorten the band labels/);
  });

  it("a scene within the budget has no size warning, and the recommended limits fit", () => {
    expect(sizeWarning(example("range-pool-gap"))).toBeUndefined();
    expect(sizeWarning(example("range-request-timeouts"))).toBeUndefined();
    expect(sizeWarning(scene({ bands: 16, labelled: true, tiles: 3, sub: true, ghosts: 1, comparisons: 1, title: "A short title" }))).toBeUndefined();
  });
});

const SHAPES: [string, Parameters<typeof scene>[0]][] = [
  ["bare", {}],
  ["sixteen labelled bands", { bands: 16, labelled: true }],
  ["three tiles with sublabels, a ghost, a comparison and a title", { tiles: 3, sub: true, ghosts: 1, comparisons: 1, title: "A short title" }],
  ["four tiles of 20 characters, two comparisons", { tiles: 4, labelLength: 20, comparisons: 2 }],
  ["twenty-four labelled bands, a callout", { bands: 24, labelled: true, tiles: 2, callout: true, title: "A short title" }],
  ["four tiles of 28 characters with sublabels, a callout", { tiles: 4, labelLength: 28, sub: true, callout: true }],
  ["two ghosts, two comparisons, three tiles, a long title", { tiles: 3, ghosts: 2, comparisons: 2, title: "x".repeat(70), bands: 12, labelled: true }],
];

function drawnPx(input: Json): { label: number; small: number } {
  const value = result(input).scene as RangeScene;
  const engine = engineOf(input);
  const layout = computeRangeLayout(engine.model, engine.states, realMetrics(estimateMeasure));
  const titles = value.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const top = titleInset(titles, PICTURE.width, estimateMeasure);
  const zoom = Math.min((PICTURE.width - 2 * PICTURE.pad) / layout.bounds.width, (PICTURE.height - top - 2 * PICTURE.pad) / layout.bounds.height, PICTURE.maxScale);
  const labels = [RANGE_TEXT.tileLabel, RANGE_TEXT.title, RANGE_TEXT.body, RANGE_TEXT.tick, RANGE_TEXT.tab, RANGE_TEXT.words, RANGE_TEXT.number, RANGE_TEXT.row, RANGE_TEXT.rowRest, RANGE_TEXT.ghost];
  const smalls = [RANGE_TEXT.tileSub, RANGE_TEXT.ghostWord, RANGE_TEXT.badge];
  return { label: Math.min(...labels.map((style) => style.size)) * zoom, small: Math.min(...smalls.map((style) => style.size)) * zoom };
}

describe("range: a scene without the size warning is drawn with 11 px labels and 10 px sublabels in 1280 by 720 (SPEC 3.9, 13)", () => {
  it.each(SHAPES)("%s", (_name, shape) => {
    const input = scene(shape);
    if (sizeWarning(input)) return;
    const px = drawnPx(input);
    expect(px.label).toBeGreaterThanOrEqual(PICTURE.minText);
    expect(px.small).toBeGreaterThanOrEqual(PICTURE.minSmallText);
  });

  it.each(["range-pool-gap", "range-request-timeouts"])("%s", (name) => {
    const px = drawnPx(example(name));
    expect(px.label).toBeGreaterThanOrEqual(PICTURE.minText);
    expect(px.small).toBeGreaterThanOrEqual(PICTURE.minSmallText);
  });

  it("the layout with the node's measure is at most 6 % larger than the estimate, which is what semibold labels add", () => {
    for (const [, shape] of SHAPES) {
      const input = scene(shape);
      const engine = engineOf(input);
      const estimate = sizeOf(input);
      const real = computeRangeLayout(engine.model, engine.states, realMetrics(estimateMeasure)).bounds;
      expect(real.width / 13 + 6.2 + (shape.callout ? 16.6 : 0)).toBeLessThanOrEqual(estimate.width * 1.06);
      expect(real.height / 13 + 6).toBeLessThanOrEqual(estimate.height * 1.06);
    }
  });

  it("the validator gives the same verdict for a copy: the estimate does not depend on the order of its sums", () => {
    const input = scene({ bands: 16, labelled: true, tiles: 3, sub: true });
    expect(sizeOf(clone(input))).toEqual(sizeOf(input));
  });

  it("the plain scene stays valid", () => {
    expect(validateScene(rangeScene()).ok).toBe(true);
  });
});
