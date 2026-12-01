// Review V13 of the formula template, round 1: is the size estimate a safe bound for what is drawn?
// SPEC 3.9: "The estimate counts everything the runtime puts around the picture … so that a scene that passes is
// drawn at the size section 13 promises"; SPEC 13 "Readable at a glance": every label at 11 px or more at 1280 by 720.
// See visuals/reviews/V13-formula-round-1.md, B1 and B2.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { validateScene } from "../src/index.js";
import { estimateMeasure } from "../src/render/measure.js";
import { fitView } from "../src/runtime/camera.js";
import { formulaSize } from "../src/templates/formula/estimate.js";
import { L, layoutFormula } from "../src/templates/formula/layout.js";
import type { Json } from "./helpers.js";
import { termsScene, validFormula } from "./formula-fixtures.js";

function fixture(name: string): Json {
  return JSON.parse(readFileSync(`test/fixtures/review-formula/${name}.json`, "utf8")) as Json;
}

function sizeWarning(input: Json): string | undefined {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.find((w) => /label sizes/.test(w.message))?.message;
}

// The label size drawn at "all" in a picture of 1280 by 720, on the jsdom layout (estimateMeasure).
function labelPx(input: Json): number {
  const scene = validFormula(input);
  const geo = layoutFormula(scene, scene.steps, estimateMeasure);
  return L * fitView({ rect: geo.bounds, scale: 1 }, { width: 1280, height: 720, top: 0, pad: PICTURE.pad }).zoom;
}

describe("review V13 formula, B1: with align equals, a line without a top-level = or ≈ is left out of the width (section 8, SPEC 3.9)", () => {
  it("budget-line-without-equals: a scene that draws its labels under 11 px gets the size warning", () => {
    const input = fixture("budget-line-without-equals");
    const px = labelPx(input);
    expect(px).toBeLessThan(11);
    expect(sizeWarning(input), `labels drawn at ${px.toFixed(2)} px without a warning`).toBeDefined();
  });

  it("the math column of the estimate is at least the widest line, whether or not it has an =", () => {
    const scene = validFormula(fixture("budget-line-without-equals"));
    const estimate = formulaSize(scene, scene.steps, { runtime: false, titles: [], illustrative: false });
    const geo = layoutFormula(scene, scene.steps, estimateMeasure);
    expect(estimate.math).toBeGreaterThanOrEqual(geo.mathWidth / L);
  });
});

describe("review V13 formula, B2: the height of a row is its tallest ascent plus its deepest descent, not its tallest term (section 8, SPEC 3.9)", () => {
  it("budget-tall-fractions: a scene that draws its labels under 11 px gets the size warning", () => {
    const input = fixture("budget-tall-fractions");
    const px = labelPx(input);
    expect(px).toBeLessThan(11);
    expect(sizeWarning(input), `labels drawn at ${px.toFixed(2)} px without a warning`).toBeDefined();
  });

  it("a row with a fraction heavy on top beside one heavy below is estimated at least as tall as it is laid out", () => {
    const top = { num: [{ num: [{ sym: "a" }], den: [{ sym: "b" }] }], den: [{ sym: "c" }] };
    const bottom = { num: [{ sym: "d" }], den: [{ num: [{ sym: "e" }], den: [{ sym: "f" }] }] };
    const scene = validFormula(termsScene([{ sym: "x" }, "=", top, "×", bottom]));
    const estimate = formulaSize(scene, scene.steps, { runtime: false, titles: [], illustrative: false });
    const geo = layoutFormula(scene, scene.steps, estimateMeasure);
    expect(estimate.height).toBeGreaterThanOrEqual(geo.height / L - 0.01);
  });

  it("a row with x^2 beside y_i is estimated at least as tall as it is laid out", () => {
    const scene = validFormula(termsScene([{ text: "x", sup: "2" }, "+", { text: "y", sub: "i" }]));
    const estimate = formulaSize(scene, scene.steps, { runtime: false, titles: [], illustrative: false });
    const geo = layoutFormula(scene, scene.steps, estimateMeasure);
    expect(estimate.height).toBeGreaterThanOrEqual(geo.height / L - 0.01);
  });
});
