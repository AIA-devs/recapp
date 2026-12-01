import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { estimateFormulaSize } from "../src/templates/formula/budget.js";
import { formulaSize, textUnits } from "../src/templates/formula/estimate.js";
import { clone, type Json } from "./helpers.js";
import { plainScene, retryScene, termsScene, validFormula, windowScene, withStep } from "./formula-fixtures.js";

function sizeOf(input: unknown): { width: number; height: number } {
  const { width, height } = estimateFormulaSize(validFormula(input));
  return { width, height };
}

describe("formula: the size at \"all\" (section 8)", () => {
  it("the two examples give the table of the contract", () => {
    expect(sizeOf(windowScene())).toEqual({ width: 64.61, height: 19.9 });
    expect(sizeOf(retryScene())).toEqual({ width: 40.31, height: 20.8 });
  });

  it("the columns of the table: the label column and the left and right parts of the math", () => {
    const window = validFormula(windowScene());
    const size = formulaSize(window, window.steps, { runtime: true, titles: [], illustrative: false });
    expect(size.labels).toBe(9.7);
    expect(size.math).toBe(45.71);
    const retry = validFormula(retryScene());
    const retrySize = formulaSize(retry, retry.steps, { runtime: true, titles: [], illustrative: true });
    expect(retrySize.labels).toBe(7.2);
    expect(retrySize.math).toBe(23.91);
    expect(retrySize.top).toBe(2.9);
  });

  it("the text constants: 0.6, 0.65 semibold, 0.7 and 0.8 for an uppercase letter or a digit, 0.9 for a symbol, 1.25 wide", () => {
    expect(textUnits("abc")).toBeCloseTo(1.8, 5);
    expect(textUnits("abc", true)).toBeCloseTo(1.95, 5);
    expect(textUnits("AB1")).toBeCloseTo(2.1, 5);
    expect(textUnits("AB1", true)).toBeCloseTo(2.4, 5);
    expect(textUnits("a≈b")).toBeCloseTo(2.1, 5);
    expect(textUnits("漢字")).toBeCloseTo(2.5, 5);
  });

  it("a step title adds a band: 2.9 up to 60 characters, 4.5 beyond; illustrative counts at least 2.9", () => {
    const base = sizeOf(windowScene()).height;
    expect(sizeOf(withStep({ title: "Short" }, 0)).height).toBeCloseTo(base + 2.9, 5);
    expect(sizeOf(withStep({ title: "x".repeat(61) }, 0)).height).toBeCloseTo(base + 4.5, 5);
    const plain = clone(windowScene());
    plain["illustrative"] = true;
    expect(sizeOf(plain).height).toBeCloseTo(base + 2.9, 5);
  });

  it("illustrative is at least 0.55 × the characters of the longest title + 6.25 + 6.2 wide", () => {
    const scene = termsScene([{ text: "1" }]);
    scene["illustrative"] = true;
    expect(sizeOf(scene).width).toBeCloseTo(12.45, 2);
    const titled = withStep({ title: "x".repeat(40) }, 0, scene);
    expect(sizeOf(titled).width).toBeCloseTo(0.55 * 40 + 12.45, 2);
  });

  it("a label, a mark bar, a badge and a callout each add their part to the width", () => {
    const plain = clone(windowScene());
    const lines = plain["lines"] as Json[];
    delete lines[0]?.["label"];
    delete lines[1]?.["label"];
    delete lines[2]?.["label"];
    delete lines[2]?.["change"];
    const base = sizeOf(plain).width;
    expect(sizeOf(withStep({ set: { cap: { label: "twelve chars" } } }, 0, plain)).width).toBeCloseTo(base + textUnits("twelve chars") + 1.2, 2);
    expect(sizeOf(withStep({ set: { cap: { badge: "bad" } } }, 0, plain)).width).toBeCloseTo(base + 1.2 + textUnits("bad", true) + 1.2, 2);
    expect(sizeOf(withStep({ callout: [{ at: "cap", text: "Here." }] }, 0, plain)).width).toBeCloseTo(base + 16.6, 2);
    expect(sizeOf(withStep({ mark: { base: "changed" } }, 1, plain)).width).toBeCloseTo(base + 0.6, 2);
  });

  it("a mark on a term adds 0.8; a result adds 0.8 and 0.4", () => {
    const plain = clone(windowScene());
    const base = sizeOf(plain);
    const marked = sizeOf(withStep({ mark: { real: "changed" } }, 1));
    expect(marked.width).toBeCloseTo(base.width + 0.8, 2);
    expect(marked.height).toBeCloseTo(base.height, 2);
    const bare = sizeOf(termsScene([{ text: "1" }, "=", { text: "2" }]));
    const result = sizeOf(termsScene([{ text: "1" }, { id: "r", terms: ["=", { text: "2" }], result: true }]));
    expect(result.height).toBeCloseTo(bare.height + 0.4, 2);
    expect(result.width).toBeCloseTo(bare.width + 0.8 + 0.3, 1);
  });

  it("with align left every line starts at the left edge: the column is the widest line", () => {
    const equals = sizeOf(windowScene()).width;
    const left = clone(windowScene());
    left["align"] = "left";
    expect(sizeOf(left).width).toBeLessThan(equals);
  });

  it("over 110 by 60 gives the warning of SPEC 3.9 with the advice of the template", () => {
    const wide = termsScene([{ sym: "W" }, "=", ...Array.from({ length: 10 }, () => ({ text: "1234567890", unit: "blocks" }))]);
    const issue = validateScene(wide).warnings.find((entry) => entry.message.includes("label sizes wide"));
    expect(issue?.message).toBe("At \"all\" the picture would be 166 label sizes wide (the budget is 110), so its text would be drawn under 11 px in a picture of 1280 by 720.");
    expect(issue?.hint).toBe("Shorten the longest line, split it into two lines that continue with \"=\", or move long words into the line's label.");
    const stack = (levels: number): Json => (levels === 0 ? { text: "1" } : { num: [stack(levels - 1)], den: [stack(levels - 1)] });
    const fraction = stack(3);
    const tall = plainScene(Array.from({ length: 4 }, (_, i) => ({ id: `l${String(i)}`, terms: [fraction] })));
    const height = estimateFormulaSize(validFormula(tall)).height;
    expect(height).toBeGreaterThan(60);
    expect(validateScene(tall).warnings.find((entry) => entry.message.includes("label sizes high"))?.hint).toBe("Use fewer lines, or put a second derivation into its own scene.");
  });

  it("the estimate is rounded to two decimals", () => {
    const { width, height } = estimateFormulaSize(validFormula(windowScene()));
    expect(width).toBe(Math.round(width * 100) / 100);
    expect(height).toBe(Math.round(height * 100) / 100);
  });
});
