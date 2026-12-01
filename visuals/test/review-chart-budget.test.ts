// Review V5 of the chart template, round 1: is the size estimate of the chart a safe bound for the picture
// the runtime draws? SPEC 3.9 counts the runtime's padding and the step title, and SPEC 13 promises 11 px
// labels in 1280 by 720 for every scene that passes the budget. The drawn size is computed here as the
// runtime fits the picture: the layout's bounds, 36 px of padding on each side, the title inset and the
// 1.35 cap, with the node measure (Chromium agrees: the 7-category scene below is drawn at 9.47 px there).
// See visuals/reviews/V5-chart-round-1.md, B1.
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { PICTURE } from "../src/core/picture.js";
import { estimateMeasure } from "../src/render/measure.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateChartSize } from "../src/templates/chart/budget.js";
import { ChartEngine } from "../src/templates/chart/engine.js";
import { CHART_TEXT, computeChartLayout } from "../src/templates/chart/layout.js";
import type { ChartScene } from "../src/templates/chart/types.js";
import type { Json } from "./helpers.js";

const IDS = ["a", "b", "c", "d", "e", "f", "g", "h"];

interface Shape {
  categories: number;
  horizontal?: boolean;
  tiles?: number;
  title?: boolean;
  callout?: boolean;
  delta?: boolean;
}

function scene(shape: Shape): Json {
  const ids = IDS.slice(0, shape.categories);
  const delta = shape.delta ?? true;
  const first: Json = {};
  if (shape.title) first["title"] = "Every endpoint under the target";
  if (shape.callout) first["callout"] = [{ at: "new.a", text: "From the cache" }];
  return {
    version: 1,
    template: "chart",
    title: "Latency before and after",
    tiles: Array.from({ length: shape.tiles ?? 0 }, (_, i) => ({ id: `t${String(i)}`, label: "p95 latency", sublabel: "one day", value: 210, unit: "ms", before: 820, better: "lower" })),
    plot: {
      id: "plot",
      label: "p95 by endpoint",
      kind: "bar",
      horizontal: shape.horizontal ?? false,
      delta,
      unit: "ms",
      categories: ids.map((id) => ({ id, label: `GET /${id}` })),
      series: [
        { id: "old", label: "Before", ...(delta ? { role: "before" } : {}), values: Object.fromEntries(ids.map((id) => [id, 820])) },
        { id: "new", label: "After", ...(delta ? { role: "after" } : {}), values: Object.fromEntries(ids.map((id) => [id, 140])) },
      ],
      thresholds: [{ id: "slo", label: "target 300 ms", value: 300 }],
    },
    steps: [first, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

function valid(input: Json): ChartScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as ChartScene;
}

function sizeWarned(input: Json): boolean {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.some((warning) => /label sizes/.test(warning.message));
}

function drawnLabelPx(input: Json): number {
  const value = valid(input);
  const engine = new ChartEngine(value);
  const layout = computeChartLayout(engine.model, engine.states, engine.axis, estimateMeasure, PICTURE.width / PICTURE.height);
  const titles = value.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const top = titleInset(titles, PICTURE.width, estimateMeasure);
  const zoom = Math.min((PICTURE.width - 2 * PICTURE.pad) / layout.bounds.width, (PICTURE.height - top - 2 * PICTURE.pad) / layout.bounds.height, PICTURE.maxScale);
  return Math.min(CHART_TEXT.value.size, CHART_TEXT.category.size, CHART_TEXT.threshold.size) * zoom;
}

const SHAPES: [string, Shape][] = [
  ["vertical bars, 3 categories, before and after with delta", { categories: 3 }],
  ["vertical bars, 5 categories, before and after with delta", { categories: 5 }],
  ["vertical bars, 6 categories, before and after with delta", { categories: 6 }],
  ["vertical bars, 7 categories, before and after with delta", { categories: 7 }],
  ["vertical bars, 7 categories, two series without delta", { categories: 7, delta: false }],
  ["vertical bars, 3 categories, four tiles, a callout on a value, a step title", { categories: 3, tiles: 4, callout: true, title: true }],
  ["horizontal bars, 8 categories side by side, four tiles", { categories: 8, horizontal: true, tiles: 4 }],
  ["horizontal bars, 8 categories side by side, four tiles, a step title", { categories: 8, horizontal: true, tiles: 4, title: true }],
  ["horizontal bars, 7 categories side by side, four tiles, a step title", { categories: 7, horizontal: true, tiles: 4, title: true }],
  ["horizontal bars, 6 categories side by side, four tiles, a step title", { categories: 6, horizontal: true, tiles: 4, title: true }],
  ["horizontal bars, 8 categories side by side, no tiles, a step title", { categories: 8, horizontal: true, title: true }],
];

describe("review V5 chart: a scene without the size warning is drawn with 11 px labels in 1280 by 720 (3.9, section 13)", () => {
  it.each(SHAPES)("%s", (_name, shape) => {
    const input = scene(shape);
    if (sizeWarned(input)) return;
    expect(drawnLabelPx(input)).toBeGreaterThanOrEqual(PICTURE.minText);
  });
});

describe("review V5 chart: the estimate counts what the runtime puts around the picture (3.9)", () => {
  it("a step title makes the estimated picture taller, as code.md section 7 counts it (2.9 for a title of up to 60 characters)", () => {
    const plain = estimateChartSize(valid(scene({ categories: 3 })));
    const titled = estimateChartSize(valid(scene({ categories: 3, title: true })));
    expect(titled.height - plain.height).toBeGreaterThanOrEqual(2.9);
  });

  // Section 7 by hand: 7 categories of 2 × (0.55 × 3 + 4.5) = 12.3; 4.5 + 7 × 12.3 + 0.55 × 22 + 1.2 + 2.4 = 106.3,
  // + 2.4 = 108.7 wide. With the 6.2 of padding: 114.9.
  it("the 6.2 of padding counts in the width: a scene that section 7 alone puts at 108.7 wide gets the warning", () => {
    const input = scene({ categories: 7 });
    (input["plot"] as Json)["thresholds"] = [{ id: "slo", label: "target 300 ms, the SLO", value: 300 }];
    expect(sizeWarned(input)).toBe(true);
  });

  // Section 7 by hand: tiles 8.9 + 1.2; plot 8 × (2 × 1.6 + 1.2) + 1.3 + 1.3 + 6.3 = 44.1; 10.1 + 44.1 + 2.4 = 56.6 tall.
  // With the 6.0 of padding and 2.9 for the title: 65.5.
  it("the 6.0 of padding and the title count in the height: four tiles over 8 horizontal categories side by side with a step title get the warning", () => {
    expect(sizeWarned(scene({ categories: 8, horizontal: true, tiles: 4, title: true }))).toBe(true);
  });
});
