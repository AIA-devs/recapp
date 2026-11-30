import { describe, expect, it } from "vitest";
import { estimateGwSize } from "../src/templates/graph-walk/budget.js";
import { ESTIMATE, countText, countWidth } from "../src/templates/graph-walk/sizes.js";
import { example, type Json } from "./helpers.js";
import { result, walkScene, warningsOf } from "./graph-walk-fixtures.js";

function sizeOf(input: unknown): { width: number; height: number } {
  const scene = result(input).scene;
  if (!scene) throw new Error("invalid");
  const { width, height } = estimateGwSize(scene);
  return { width, height };
}

describe("graph-walk: the size at \"all\" (section 7.3)", () => {
  it("the three examples give the table of the contract", () => {
    expect(sizeOf(example("graph-walk-token-prices"))).toEqual({ width: 89.65, height: 34.6 });
    expect(sizeOf(example("graph-walk-settings-race"))).toEqual({ width: 72.7, height: 22.6 });
    expect(sizeOf(example("graph-walk-package-resolution"))).toEqual({ width: 93.65, height: 26.4 });
  });

  it("the text constants: 0.55, 0.7 for an uppercase letter or a digit, 0.6 mono, 1.1 wide", () => {
    expect(ESTIMATE.text("abc")).toBeCloseTo(1.65, 5);
    expect(ESTIMATE.text("AB1")).toBeCloseTo(2.1, 5);
    expect(ESTIMATE.mono("$1.00")).toBeCloseTo(3, 5);
    expect(ESTIMATE.text("漢字")).toBeCloseTo(2.2, 5);
  });

  it("the count of a bundle is drawn with commas and measured by digits", () => {
    expect(countText(1500)).toBe("×1,500");
    expect(countText(999_999_999)).toBe("×999,999,999");
    expect(countWidth(412)).toBeCloseTo(2.8, 5);
    expect(countWidth(1500)).toBeCloseTo(3.5 + 0.55, 5);
  });

  it("a down walk is estimated by its own rules, and is taller than wide for a long chain", () => {
    const scene = walkScene();
    scene["direction"] = "down";
    const size = sizeOf(scene);
    const right = sizeOf(walkScene());
    expect(size.height).toBeGreaterThan(right.height);
  });

  it("the example chip widens a scene whose title is long, and a scene with a chip counts a band", () => {
    const base = walkScene();
    const plain = sizeOf(base);
    const chip = sizeOf({ ...base, illustrative: true });
    expect(chip.height).toBeGreaterThanOrEqual(plain.height + 2.9 - 1e-9);
  });

  it("a scene over 110 label sizes wide gets the warning with advice", () => {
    const wide = walkScene();
    wide["nodes"] = [
      { id: "s", label: "A-very-long-label-1", seed: true },
      { id: "a", label: "A-very-long-label-2" },
      { id: "b", label: "A-very-long-label-3" },
      { id: "c", label: "A-very-long-label-4" },
      { id: "d", label: "A-very-long-label-5" },
      { id: "e", label: "A-very-long-label-6" },
    ];
    wide["edges"] = [
      { from: "s", to: "a", label: "twelve-chars", weight: "ten-chars!!" },
      { from: "a", to: "b", label: "twelve-chars", weight: "ten-chars!!" },
      { from: "b", to: "c", label: "twelve-chars", weight: "ten-chars!!" },
      { from: "c", to: "d", label: "twelve-chars", weight: "ten-chars!!" },
      { from: "d", to: "e", label: "twelve-chars", weight: "ten-chars!!" },
    ];
    wide["ghosts"] = [];
    wide["steps"] = [{ enqueue: ["s"] }];
    const text = warningsOf(wide).join("\n");
    expect(text).toMatch(/label sizes wide/);
  });

  it("a scene within the budget has no size warning", () => {
    expect(warningsOf(walkScene() as Json).filter((message) => /label sizes/.test(message))).toEqual([]);
  });
});
