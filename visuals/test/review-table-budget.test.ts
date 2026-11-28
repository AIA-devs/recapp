// Review V5 of the table template, round 1: is the size estimate a safe bound for what is drawn?
// The two edge scenes pass the budget of the code and of the 0.28 rule, yet Chromium on this machine draws
// their cell text at 10.9 px (uppercase semibold labels, DejaVu Sans Bold 0.755 em a letter) and 7.9 px
// (Japanese values, 1.0 em a character against the 0.6 counted). See visuals/reviews/V5-table-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { estimateMeasure } from "../src/render/measure.js";
import { foldLasting, TableSizes } from "../src/templates/table/layout.js";
import { TableModel } from "../src/templates/table/model.js";
import type { TableScene } from "../src/templates/table/types.js";
import type { Json } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-table/${name}.json`, ROOT), "utf8")) as Json;
}

function sizeWarning(scene: Json): string | undefined {
  const result = validateScene(scene);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.find((w) => /label sizes/.test(w.message))?.message;
}

function table(id: string, columns: number, rows: number): Json {
  return {
    id,
    label: id,
    columns: Array.from({ length: columns }, (_, i) => ({ id: `c${String(i)}`, label: `column_${String(i)}` })),
    rows: Array.from({ length: rows }, (_, r) => ({ id: `r${String(r)}`, cells: Object.fromEntries(Array.from({ length: columns }, (_, c) => [`c${String(c)}`, `value-${String(r)}${String(c)}-abcdefg`])) })),
  };
}

describe("review V5: a scene drawn under 11 px at 1280 by 720 gets the size warning (3.9, section 13)", () => {
  it("uppercase semibold column labels: drawn at 10.9 px, so the scene is over the budget", () => {
    expect(sizeWarning(fixture("upper-labels-edge"))).toBeDefined();
  });

  it("East Asian wide characters in values: drawn at 7.9 px, so the scene is over the budget", () => {
    expect(sizeWarning(fixture("wide-chars-edge"))).toBeDefined();
  });
});

describe("review V5: three tables in the arrangement the layout takes", () => {
  const scene: Json = { version: 1, template: "table", title: "Three tables", tables: [table("a", 3, 6), table("b", 3, 6), table("c", 3, 6)], steps: [{}, {}, {}, {}] };

  it("the layout takes two over one at 16:9 for three equal tables", () => {
    const result = validateScene(scene);
    if (!result.ok) throw new Error("invalid");
    const model = new TableModel(result.value as TableScene);
    expect(new TableSizes(model, foldLasting(model), estimateMeasure).layout(16 / 9).key).toBe("[[0,1],[2]]");
  });

  it("and the size estimate is that of this arrangement, so a picture that fits in it gets no size warning", () => {
    expect(sizeWarning(scene)).toBeUndefined();
  });
});
