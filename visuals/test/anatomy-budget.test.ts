import { describe, expect, it } from "vitest";
import { estimateAnatomyScene, insideEstimate, titleBand } from "../src/templates/anatomy/budget.js";
import { ESTIMATE_METRICS } from "../src/templates/anatomy/metrics.js";
import { SIZE_BUDGET } from "../src/core/limits.js";
import { exampleNames, example, type Json } from "./helpers.js";
import { edited, invoiceScene, poolScene, result, warningsOf } from "./anatomy-fixtures.js";
import type { AnScene } from "../src/templates/anatomy/types.js";

function sceneOf(input: Json): AnScene {
  const out = result(input).scene;
  if (!out) throw new Error("invalid");
  return out;
}

function sizeOf(input: Json): { width: number; height: number } {
  const { width, height } = estimateAnatomyScene(sceneOf(input));
  return { width, height };
}

describe("anatomy: the size at \"all\" (section 8)", () => {
  it("the two examples give the table of the contract", () => {
    expect(sizeOf(poolScene())).toEqual({ width: 72.1, height: 42.7 });
    expect(sizeOf(invoiceScene())).toEqual({ width: 103.76, height: 39.8 });
  });

  it("the pieces of the pool: two parts of 15.05 (F 3.05), a card of 33.7 by 33.8, a ghost column of 15.6, a callout margin of 16.6", () => {
    const scene = sceneOf(poolScene());
    const sk = insideEstimate(scene, scene.steps);
    expect(sk.part?.w).toBeCloseTo(15.05, 5);
    expect(sk.part?.figure).toBeCloseTo(3.05, 5);
    expect(sk.card.w).toBeCloseTo(33.7, 5);
    expect(sk.card.h).toBeCloseTo(33.8, 5);
    expect(sk.ghostColumn?.w).toBeCloseTo(15.6, 5);
    expect(sk.margin).toBe(16.6);
  });

  it("the pieces of the invoice: three parts of 25.32, F 14.62 with the struck old text, a card of 80.76, a ghost column of 16.8, no margin", () => {
    const scene = sceneOf(invoiceScene());
    const sk = insideEstimate(scene, scene.steps);
    expect(sk.part?.w).toBeCloseTo(25.32, 5);
    expect(sk.part?.figure).toBeCloseTo(14.62, 5);
    expect(sk.card.w).toBeCloseTo(80.76, 5);
    expect(sk.ghostColumn?.w).toBeCloseTo(16.8, 5);
    expect(sk.margin).toBe(0);
  });

  it("the text constants of SPEC 3.9: 0.6 regular and 0.65 semibold, 0.7 and 0.8 for an uppercase letter or a digit, 0.9 for a symbol, 0.61 mono, 1.25 wide, math at 1.25 and scripts at 0.9", () => {
    expect(ESTIMATE_METRICS.text("abc", "sublabel")).toBeCloseTo(1.8, 5);
    expect(ESTIMATE_METRICS.text("abc")).toBeCloseTo(1.95, 5);
    expect(ESTIMATE_METRICS.text("AB1", "sublabel")).toBeCloseTo(2.1, 5);
    expect(ESTIMATE_METRICS.text("AB1", "badge")).toBeCloseTo(2.4, 5);
    expect(ESTIMATE_METRICS.text("a×b", "sublabel")).toBeCloseTo(2.1, 5);
    expect(ESTIMATE_METRICS.mono("$1.00")).toBeCloseTo(3.05, 5);
    expect(ESTIMATE_METRICS.text("漢字")).toBeCloseTo(2.5, 5);
    expect(ESTIMATE_METRICS.math("ab", "math")).toBeCloseTo(1.25 * 1.2, 5);
    expect(ESTIMATE_METRICS.math("ab", "mathResult")).toBeCloseTo(1.25 * 1.3, 5);
    expect(ESTIMATE_METRICS.math("ab", "script")).toBeCloseTo(0.9 * 1.2, 5);
  });

  it("the step title band: 0 without a title, 2.9 up to 60 characters, 4.5 over, and 2.9 for an illustrative scene", () => {
    expect(titleBand([], false)).toBe(0);
    expect(titleBand(["x".repeat(60)], false)).toBe(2.9);
    expect(titleBand(["x".repeat(61)], false)).toBe(4.5);
    expect(titleBand([], true)).toBe(2.9);
    const long = edited(poolScene(), (s) => (((s["steps"] as Json[])[0] as Json)["title"] = "x".repeat(70)));
    expect(sizeOf(long).height).toBeCloseTo(33.8 + 6 + 4.5, 5);
  });

  it("a part without a figure line takes no line, and a sublabel makes every part taller by one text line", () => {
    const sub = edited(poolScene(), (s) => (((s["parts"] as Json[])[0] as Json)["sublabel"] = "first"));
    const a = sceneOf(poolScene());
    const b = sceneOf(sub);
    expect(insideEstimate(b, b.steps).part?.h).toBeCloseTo((insideEstimate(a, a.steps).part?.h ?? 0) + 1.3, 5);
    const noAmount = edited(poolScene(), (s) => {
      for (const part of s["parts"] as Json[]) delete part["amount"];
    });
    const c = sceneOf(noAmount);
    expect(insideEstimate(c, c.steps).part?.lines).toEqual(["price", "value"]);
  });

  it("the rule counts its evaluated row only when a step evaluates it", () => {
    const quiet = edited(poolScene(), (s) => ((s["steps"] as Json[]).splice(3, 1)));
    const evaluated = sceneOf(poolScene());
    const plain = sceneOf(quiet);
    expect(insideEstimate(evaluated, evaluated.steps).rule?.evaluated).not.toBeNull();
    expect(insideEstimate(plain, plain.steps).rule?.evaluated).toBeNull();
  });

  it("every anatomy example is within the size budget", () => {
    for (const name of exampleNames().filter((entry) => entry.startsWith("anatomy-"))) {
      const size = sizeOf(example(name));
      expect(size.width, name).toBeLessThanOrEqual(SIZE_BUDGET.width);
      expect(size.height, name).toBeLessThanOrEqual(SIZE_BUDGET.height);
    }
  });

  it("a scene over the budget gets the warning, with advice for what is over", () => {
    const wide = edited(invoiceScene(), (s) => {
      for (const part of s["parts"] as Json[]) part["label"] = "A very long label of a part that is wide";
      (s["parts"] as Json[]).push({ id: "extra", label: "Another long label for one more part", amount: "1", price: "2", value: "3" });
    });
    expect(warningsOf(wide).some((line) => /At "all" the picture would be \d+ label sizes wide/.test(line))).toBe(true);
  });
});
