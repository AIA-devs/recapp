import { describe, expect, it } from "vitest";
import { isWide, monoUnits, uiUnits, UNITS } from "../src/core/text-units.js";
import { estimateMeasure } from "../src/render/measure.js";
import { TEXT } from "../src/render/fonts.js";

describe("the text constants of SPEC 3.9", () => {
  it("a UI character counts 0.6 in regular text and 0.65 in semibold, an uppercase letter or a digit 0.7 and 0.8", () => {
    expect(uiUnits("abc")).toBeCloseTo(1.8, 9);
    expect(uiUnits("abc", true)).toBeCloseTo(1.95, 9);
    expect(uiUnits("AB1")).toBeCloseTo(2.1, 9);
    expect(uiUnits("AB1", true)).toBeCloseTo(2.4, 9);
  });

  it("a math operator or symbol counts 0.9 in either weight", () => {
    for (const symbol of ["×", "−", "=", "≈", "<", "→", "±", "≤", "+", "★"]) {
      expect(uiUnits(symbol), symbol).toBe(UNITS.symbol);
      expect(uiUnits(symbol, true), symbol).toBe(UNITS.symbol);
    }
  });

  it("a monospace character counts 0.61, a Wide or Fullwidth one 1.25 in either font", () => {
    expect(monoUnits("1000 ms")).toBeCloseTo(4.27, 9);
    expect(uiUnits("漢字")).toBeCloseTo(2.5, 9);
    expect(monoUnits("漢字")).toBeCloseTo(2.5, 9);
    expect(isWide("😀".codePointAt(0) ?? 0)).toBe(true);
    expect(isWide("a".codePointAt(0) ?? 0)).toBe(false);
  });

  it("the estimating measure counts a math operator at least as wide as Chromium draws it, 0.84, in regular and in semibold", () => {
    for (const font of [TEXT.sublabel, TEXT.label]) expect(estimateMeasure.width("×−=≈<→", font) / font.size).toBeGreaterThanOrEqual(0.84 * 6);
  });
});
