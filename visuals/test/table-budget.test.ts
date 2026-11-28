import { describe, expect, it } from "vitest";
import { validateScene } from "../src/core/validate.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { estimateTableSize } from "../src/templates/table/budget.js";
import type { TableScene } from "../src/templates/table/types.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { tableBase, tableFixture, withSteps } from "./table-fixtures.js";

function budget(input: unknown) {
  return validateScene(input).warnings.filter((w) => w.message.includes("label sizes"));
}

function wide(columns: number, rows: number, text: string): Json {
  const scene = tableBase();
  const table = (scene["tables"] as Json[])[0] as Json;
  table["columns"] = Array.from({ length: columns }, (_, i) => ({ id: `c${String(i)}`, label: `column_${String(i)}` }));
  table["rows"] = Array.from({ length: rows }, (_, r) => ({ id: `r${String(r)}`, cells: Object.fromEntries(Array.from({ length: columns }, (_, c) => [`c${String(c)}`, `${text}${String(r)}${String(c)}`])) }));
  return scene;
}

function estimateOf(input: unknown) {
  const result = validateScene(input);
  if (!result.ok) throw new Error(`invalid: ${JSON.stringify(result.issues)}`);
  return estimateTableSize(result.value as TableScene);
}

function drawnZoom(input: unknown): number {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, { step: -1 });
  host.frame();
  const transform = container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
  viz.destroy();
  const match = /scale\(([\d.]+)\)/.exec(transform);
  return match ? Number(match[1]) : 1;
}

describe("the size budget of 3.9 for tables", () => {
  it.each([
    ["the example", example("table-order-status")],
    ["the recommended limits", tableFixture("table-limits")],
    ["three tables", tableFixture("table-three")],
    ["every mark", tableFixture("table-marks")],
    ["a tall narrow table", tableFixture("table-narrow")],
    ["long values", tableFixture("table-long-values")],
  ])("%s stays within it", (_name, input) => {
    expect(budget(input)).toEqual([]);
  });

  it("a table too wide for the picture gets the warning, with what is over and what to shorten", () => {
    const warning = budget(wide(12, 4, "a-value-of-twenty-two-"))[0];
    expect(warning?.message).toMatch(/^At "all" the picture would be \d+ label sizes wide \(the budget is 110\), so its text would be drawn under 11 px in a picture of 1280 by 720\.$/);
    expect(warning?.hint).toMatch(/Make the tables narrower: shorten the longest values \(the longest: "a-value-of-twenty-two-/);
    expect(warning?.hint).toMatch(/show only the columns the story needs/);
  });

  it("a table too high gets the advice to show fewer rows", () => {
    const scene = wide(2, 30, "v");
    const warning = budget(scene)[0];
    expect(warning?.message).toMatch(/label sizes high \(the budget is 60\)/);
    expect(warning?.hint).toMatch(/Make the tables lower: show fewer example rows/);
  });

  it("counts the step titles the runtime draws above the picture", () => {
    const plain = estimateOf(wide(3, 12, "v"));
    const titled = estimateOf(withSteps([{ title: "A title that the runtime draws in the corner of the picture" }], wide(3, 12, "v")));
    expect(titled.height).toBeGreaterThan(plain.height);
    expect(titled.width).toBe(plain.width);
  });

  it("counts an updated cell as its old and new values side by side", () => {
    const longer = "a much longer note than before";
    const once = tableBase();
    ((((once["tables"] as Json[])[0] as Json)["rows"] as Json[])[0] as Json)["cells"] = { id: 1, total: "49.00", note: longer };
    const updated = estimateOf(withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: longer } }] }]));
    expect(updated.width).toBeGreaterThan(estimateOf(once).width);
    expect(estimateOf(once).width).toBeGreaterThan(estimateOf(tableBase()).width);
  });

  it.each([
    ["the example", example("table-order-status")],
    ["the recommended limits", tableFixture("table-limits")],
    ["long values", tableFixture("table-long-values")],
    ["twelve wide columns", wide(12, 4, "a-value-of-twenty-two-")],
    ["thirty rows", wide(2, 30, "v")],
    ["nine columns", wide(9, 6, "value-")],
  ])("%s: the estimate agrees with what is drawn at 1280 by 720", (_name, input) => {
    const estimate = estimateOf(input);
    const passes = estimate.width <= 110 && estimate.height <= 60;
    const labelPx = drawnZoom(input) * 13;
    if (passes) expect(labelPx).toBeGreaterThanOrEqual(11 - 1e-6);
    else expect(labelPx).toBeLessThan(11);
    const steps = (input as { steps: { title?: string }[] }).steps;
    const top = titleInset(steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), 1280, estimateMeasure);
    const width = ((estimate.width / 110) * 1280 - 72) * (13 / 11);
    const height = ((estimate.height / 60) * 720 - 72 - top) * (13 / 11);
    expect(labelPx).toBeCloseTo(13 * Math.min(1208 / width, (648 - top) / height, 1.35), 3);
  });
});
