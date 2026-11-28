import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FontSpec, Measure } from "../src/core/template.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { estimateMeasure } from "../src/render/measure.js";
import { validateScene } from "../src/scenes.js";
import { tableSizeInLabels } from "../src/templates/table/budget.js";
import { foldLasting, REFERENCE_ASPECT, TableSizes } from "../src/templates/table/layout.js";
import { TableModel } from "../src/templates/table/model.js";
import type { TableScene } from "../src/templates/table/types.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { tableBase, tableFixture, withSteps } from "./table-fixtures.js";

const ROOT = new URL("../", import.meta.url);

const contractMeasure: Measure = {
  width(text: string, font: FontSpec): number {
    return [...text].length * font.size * (font.family === "mono" ? 0.6 : 0.55);
  },
};

function budget(input: unknown) {
  return validateScene(input).warnings.filter((w) => w.message.includes("label sizes"));
}

function sceneOf(input: unknown): TableScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(`invalid: ${JSON.stringify(result.issues)}`);
  return result.value as TableScene;
}

function sizes(input: unknown, measure: Measure = contractMeasure): TableSizes {
  const model = new TableModel(sceneOf(input));
  return new TableSizes(model, foldLasting(model), measure);
}

function wide(columns: number, rows: number, text: string): Json {
  const scene = tableBase();
  const table = (scene["tables"] as Json[])[0] as Json;
  table["columns"] = Array.from({ length: columns }, (_, i) => ({ id: `c${String(i)}`, label: `column_${String(i)}` }));
  table["rows"] = Array.from({ length: rows }, (_, r) => ({ id: `r${String(r)}`, cells: Object.fromEntries(Array.from({ length: columns }, (_, c) => [`c${String(c)}`, `${text}${String(r)}${String(c)}`])) }));
  return scene;
}

function compositionInside(): Json {
  const scene = JSON.parse(readFileSync(new URL("examples/composition/flow-account-delete-rows.json", ROOT), "utf8")) as Json;
  let inside: Json | undefined;
  const find = (value: unknown): void => {
    if (inside || typeof value !== "object" || value === null) return;
    if (Array.isArray(value)) value.forEach(find);
    else if ((value as Json)["template"] === "table" && (value as Json)["tables"]) inside = value as Json;
    else Object.values(value).forEach(find);
  };
  find(scene["nodes"]);
  const steps = (scene["steps"] as Json[]).map((step) => (step["apply"] ? { apply: step["apply"] } : {}));
  return { version: 1, template: "table", title: "Inside of db", tables: inside?.["tables"], steps };
}

function drawnLabelPx(input: unknown, measure: Measure): number {
  const host = new FakeHost(1280, 720);
  host.measure = measure;
  const container = host.container();
  const viz = createVizWithHost(host, container, input, { step: -1 });
  host.frame();
  const transform = container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
  viz.destroy();
  const match = /scale\(([\d.]+)\)/.exec(transform);
  return 13 * (match ? Number(match[1]) : 1);
}

const round = (value: number) => Math.round(value * 100) / 100;

describe("the size estimate of section 8, in label sizes", () => {
  it("the example: two tables side by side, 2.4 apart, and the padding of the picture", () => {
    const size = tableSizeInLabels(sceneOf(example("table-order-status")));
    const tables = Object.fromEntries([...size.tables].map(([id, t]) => [id, [round(t.width), round(t.height)]]));
    expect(tables).toEqual({ orders: [42.65, 14.5], history: [28.6, 8] });
    expect([round(size.width), round(size.height), round(size.pictureWidth), round(size.pictureHeight)]).toEqual([73.65, 14.5, 79.85, 20.5]);
  });

  it("the table inside the node db of the composition example: 54.05 by 11.6, as the composition contract measures it", () => {
    const size = tableSizeInLabels(sceneOf(compositionInside()));
    expect([round(size.width), round(size.height)]).toEqual([54.05, 11.6]);
    expect([...size.tables.values()].map((t) => [round(t.width), round(t.height)])).toEqual([
      [32.2, 9.8],
      [19.45, 11.6],
    ]);
  });

  it("a column: 1.2 wider than its label with the mark glyph, its sublabel and every value; null counts four", () => {
    const scene = withSteps([], {
      version: 1,
      template: "table",
      title: "T",
      tables: [{ id: "t", label: "t", columns: [{ id: "a", label: "abcd" }, { id: "b", label: "b", sublabel: "ten chars!" }, { id: "c", label: "c" }], rows: [{ id: "r", cells: { a: 1, b: "x", c: null } }] }],
    });
    const columns = tableSizeInLabels(sceneOf(scene)).tables.get("t")?.columns;
    expect([...(columns?.values() ?? [])].map(round)).toEqual([round(1.2 + 0.55 * 4 + 1.1), round(1.2 + 0.6 * 10), round(1.2 + Math.max(0.55 + 1.1, 0.6 * 4))]);
  });

  it("an updated cell counts its old and new values with 1.2 between them; a cell that was missing counts its new value only", () => {
    const longer = withSteps([{ apply: [{ table: "orders", update: "r1", cells: { note: "replaced by a long text" } }] }]);
    const columns = tableSizeInLabels(sceneOf(longer)).tables.get("orders")?.columns;
    expect(round(columns?.get("note") ?? 0)).toBe(round(1.2 + 0.6 * ("first".length + "replaced by a long text".length) + 1.2));
    const missing = withSteps([{ apply: [{ table: "orders", update: "r3", cells: { note: "replaced by a long text" } }] }]);
    expect(round(tableSizeInLabels(sceneOf(missing)).tables.get("orders")?.columns.get("note") ?? 0)).toBe(round(1.2 + 0.6 * 23));
  });

  it("labels, sublabels and badges at their longest over all steps; a sublabel adds 1.1 to the height", () => {
    const base = tableSizeInLabels(sceneOf(tableBase())).tables.get("orders");
    const patched = tableSizeInLabels(sceneOf(withSteps([{ set: { orders: { badge: "twelve chars", label: "orders_with_a_long_name" }, "orders.note": { label: "a much longer note label" } } }]))).tables.get("orders");
    expect(round(patched?.columns.get("note") ?? 0)).toBe(round(1.2 + 0.55 * 24 + 1.1));
    expect(round(patched?.title ?? 0)).toBe(round(0.55 * 23 + 1.1 + 0.55 * 12 + 1.2));
    expect(round(base?.height ?? 0)).toBe(round(2.5 + 2.5 + 1.1 + 1.8 * 3 + 1.2));
    const log = tableSizeInLabels(sceneOf(tableBase())).tables.get("log");
    expect(round(log?.height ?? 0)).toBe(round(2.5 + 2.5 + 1.2));
  });

  it("counts inserted rows and added columns", () => {
    const scene = withSteps([{ apply: [{ table: "orders", insert: { id: "r4", cells: {} } }, { table: "orders", addColumn: { id: "state", label: "state" }, fill: "fresh" }] }]);
    const table = tableSizeInLabels(sceneOf(scene)).tables.get("orders");
    expect(round(table?.height ?? 0)).toBe(round(2.5 + 2.5 + 1.1 + 1.8 * 4 + 1.2));
    expect(round(table?.columns.get("state") ?? 0)).toBe(round(1.2 + 0.55 * 5 + 1.1));
  });

  it("the step title: 0 without one, 2.9 up to 60 characters, 4.5 above", () => {
    const height = (input: Json) => tableSizeInLabels(sceneOf(input)).pictureHeight;
    const plain = height(tableBase());
    expect(round(height(withSteps([{ title: "x".repeat(60) }])) - plain)).toBe(2.9);
    expect(round(height(withSteps([{ title: "x".repeat(61) }])) - plain)).toBe(4.5);
  });
});

describe("the size budget of 3.9 with that estimate", () => {
  it.each([
    ["the example", example("table-order-status")],
    ["three tables", tableFixture("table-three")],
    ["every mark", tableFixture("table-marks")],
    ["a tall narrow table", tableFixture("table-narrow")],
  ])("%s stays within it", (_name, input) => {
    expect(budget(input)).toEqual([]);
  });

  it("a table too wide gets the warning, with what is over and what to shorten", () => {
    const warning = budget(wide(12, 4, "a-value-of-twenty-two-"))[0];
    expect(warning?.message).toMatch(/^At "all" the picture would be \d+ label sizes wide \(the budget is 110\), so its text would be drawn under 11 px in a picture of 1280 by 720\.$/);
    expect(warning?.hint).toMatch(/Make the tables narrower: shorten the longest values \(the longest: "a-value-of-twenty-two-/);
  });

  it("a table too high gets the advice to show fewer rows", () => {
    const warning = budget(wide(2, 30, "v"))[0];
    expect(warning?.message).toMatch(/label sizes high \(the budget is 60\)/);
    expect(warning?.hint).toMatch(/Make the tables lower: show fewer example rows/);
  });

  it("two tables at the recommended limits are over it side by side, as the estimate counts them, though the layout stacks them and draws them at 11 px or more", () => {
    const input = tableFixture("table-limits");
    expect(budget(input)[0]?.message).toMatch(/114 label sizes wide/);
    expect(sizes(input).layout(REFERENCE_ASPECT).key).toBe("[[0],[1]]");
    expect(drawnLabelPx(input, contractMeasure)).toBeGreaterThanOrEqual(11);
  });

  it("values longer than the recommended 24 characters are over it, at 111.8 wide, though they are drawn at 11 px or more", () => {
    const input = tableFixture("table-long-values");
    expect(budget(input)[0]?.message).toMatch(/112 label sizes wide/);
    expect(drawnLabelPx(input, contractMeasure)).toBeGreaterThanOrEqual(11);
  });
});

describe("the layout against the estimate", () => {
  const scenes: [string, Json][] = [
    ["the example", example("table-order-status")],
    ["the recommended limits", tableFixture("table-limits")],
    ["three tables", tableFixture("table-three")],
    ["every mark", tableFixture("table-marks")],
    ["a tall narrow table", tableFixture("table-narrow")],
    ["long values", tableFixture("table-long-values")],
    ["the composition inside", compositionInside()],
    ["twelve wide columns", wide(12, 4, "a-value-of-twenty-two-")],
    ["thirty rows", wide(2, 30, "v")],
  ];

  it.each(scenes)("%s: with text as wide as the estimate counts it, every table is drawn exactly at its estimate", (_name, input) => {
    const layout = sizes(input).layout(REFERENCE_ASPECT);
    for (const [id, box] of layout.tables) {
      const estimate = layout.estimate.tables.get(id);
      expect(round(box.width / 13), id).toBe(round(estimate?.width ?? 0));
      expect(round(box.height / 13), id).toBe(round(estimate?.height ?? 0));
      expect(box.over.columns.size, id).toBe(0);
    }
  });

  it.each(scenes)("%s: with wider text a table grows only by what its text needs beyond the estimate, and nothing is cut", (_name, input) => {
    const layout = sizes(input, estimateMeasure).layout(REFERENCE_ASPECT);
    for (const [id, box] of layout.tables) {
      const estimate = layout.estimate.tables.get(id);
      const over = [...box.over.columns.values()].reduce((sum, v) => sum + v, 0);
      const columns = box.columns.reduce((sum, c) => sum + c.width, 0);
      const estimated = [...(estimate?.columns.values() ?? [])].reduce((sum, v) => sum + v * 13, 0);
      expect(columns, id).toBeCloseTo(estimated + over, 6);
      expect(box.width, id).toBeCloseTo(Math.max((estimate?.width ?? 0) * 13, box.titleNeed, columns + 3 * 13), 6);
      expect(round(box.height / 13), id).toBe(round(estimate?.height ?? 0));
    }
  });

  it.each(scenes)("%s: side by side as the estimate counts, or stacked only when that draws larger text", (_name, input) => {
    const all = sizes(input);
    const layout = all.layout(REFERENCE_ASPECT);
    const count = layout.tables.size;
    if (count < 2) return;
    const zoom = (w: number, h: number) => Math.min(1208 / w, 648 / h, 1.35);
    if (layout.key !== JSON.stringify([[...Array(count).keys()]])) {
      expect(zoom(layout.all.width, layout.all.height)).toBeGreaterThan(zoom(all.estimate.width * 13, all.estimate.height * 13) * 1.01);
    } else {
      expect(round(layout.all.width / 13)).toBe(round(all.estimate.width));
    }
  });

  it.each(scenes)("%s: a picture within the estimate's budget is drawn with labels of 11 px or more at 1280 by 720", (_name, input) => {
    const estimate = tableSizeInLabels(sceneOf(input));
    const px = drawnLabelPx(input, contractMeasure);
    if (estimate.pictureWidth <= 110 && estimate.pictureHeight <= 60) expect(px).toBeGreaterThanOrEqual(11);
    expect(px).toBeGreaterThanOrEqual(Math.min(13 * 1.35, (11 * 110) / estimate.pictureWidth, (11 * 60) / estimate.pictureHeight) - 1e-6);
  });
});
