import { describe, expect, it } from "vitest";
import { estimateRulerSize } from "../src/templates/ruler/budget.js";
import { computeRulerLayout, SPEC_MEASURE, U } from "../src/templates/ruler/layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { monoUnits, textUnits } from "../src/templates/ruler/numbers.js";
import { clone, example, type Json } from "./helpers.js";
import { engineOf, result, rulerScene, warningsOf } from "./ruler-fixtures.js";

function sizeOf(input: unknown): { width: number; height: number } {
  const scene = result(input).scene;
  if (!scene) throw new Error("invalid");
  const { width, height } = estimateRulerSize(scene);
  return { width, height };
}

describe("ruler: the size at \"all\" (section 7)", () => {
  it("the two examples give the table of the contract", () => {
    expect(sizeOf(example("ruler-replay-window"))).toEqual({ width: 89.7, height: 31.6 });
    expect(sizeOf(example("ruler-log-buffer"))).toEqual({ width: 88.4, height: 27.4 });
  });

  it("the text constants of SPEC 3.9: 0.6, 0.65 semibold, 0.7 and 0.8 for a capital or a digit, 0.9 for a symbol, 0.61 mono, 1.25 wide", () => {
    expect(textUnits("abc")).toBeCloseTo(1.8, 9);
    expect(textUnits("abc", true)).toBeCloseTo(1.95, 9);
    expect(textUnits("AB1")).toBeCloseTo(2.1, 9);
    expect(textUnits("AB1", true)).toBeCloseTo(2.4, 9);
    expect(textUnits("a−b")).toBeCloseTo(2.1, 9);
    expect(monoUnits("62,000")).toBeCloseTo(3.66, 9);
    expect(textUnits("漢字")).toBeCloseTo(2.5, 9);
  });

  it("the label column of the examples: 17.5 and 16.2", () => {
    const column = (name: string) => computeRulerLayout(engineOf(example(name)).model, SPEC_MEASURE, 1.1 * U).column / U;
    expect(column("ruler-replay-window")).toBeCloseTo(17.5, 9);
    expect(column("ruler-log-buffer")).toBeCloseTo(16.2, 9);
  });

  it("the band of the step title: 2.9 up to 60 characters, 4.5 over, 0 with no title", () => {
    const base = sizeOf(rulerScene());
    const short = clone(rulerScene());
    Object.assign((short["steps"] as Json[])[1] as Json, { title: "A short title" });
    const long = clone(rulerScene());
    Object.assign((long["steps"] as Json[])[1] as Json, { title: "x".repeat(61) });
    expect(sizeOf(short).height).toBeCloseTo(base.height + 2.9, 9);
    expect(sizeOf(long).height).toBeCloseTo(base.height + 4.5, 9);
  });

  it("an illustrative scene counts the band of the chip as a title of up to 60 characters, and its width", () => {
    const base = sizeOf(rulerScene());
    const chip = sizeOf({ ...rulerScene(), illustrative: true });
    expect(chip.height).toBeCloseTo(base.height + 2.9, 9);
    expect(chip.width).toBeCloseTo(base.width, 9);
    const scene = clone(rulerScene());
    Object.assign((scene["steps"] as Json[])[1] as Json, { title: "y".repeat(100) });
    const titled = sizeOf({ ...scene, illustrative: true });
    expect(titled.width).toBeCloseTo(Math.max(base.width, 0.55 * 100 + 6.25 + 6.2), 9);
    expect(titled.height).toBeCloseTo(base.height + 4.5, 9);
  });

  it("the estimate is the picture the layout draws, in label sizes, with the padding of the runtime", () => {
    const engine = engineOf(example("ruler-replay-window"));
    const spec = computeRulerLayout(engine.model, SPEC_MEASURE, 1.1 * U).bounds;
    expect(sizeOf(example("ruler-replay-window"))).toEqual({ width: Math.round((spec.width / U + 6.2) * 100) / 100, height: Math.round((spec.height / U + 6) * 100) / 100 });
  });

  it("the picture drawn with real text is never larger than the estimate", () => {
    for (const name of ["ruler-replay-window", "ruler-log-buffer"]) {
      const engine = engineOf(example(name));
      const drawn = computeRulerLayout(engine.model, estimateMeasure).bounds;
      const { width, height } = sizeOf(example(name));
      expect(drawn.width / U + 6.2).toBeLessThanOrEqual(width + 1e-9);
      expect(drawn.height / U + 6).toBeLessThanOrEqual(height + 1e-9);
    }
  });

  it("long labels stack on extra lines and the estimate grows with them", () => {
    const scene = clone(rulerScene());
    (scene["windows"] as Json[])[0] = { id: "replay", label: "the replay window that a restart reads again", scale: "blocks", from: 62612532, to: 62655732 };
    expect(sizeOf(scene).width).toBeGreaterThan(sizeOf(rulerScene()).width - 1e-9);
  });

  it("a scene over the budget gets the warning with advice, one within it none", () => {
    const wide = clone(rulerScene());
    Object.assign(wide["reference"] as Json, { label: "The wall clock time that passed before the service restarted" });
    Object.assign((wide["rates"] as Json[])[0] as Json, { label: "a block every two seconds, as assumed" });
    Object.assign((wide["steps"] as Json[])[0] as Json, { set: { time: { badge: "a badge of 24 characters" } } });
    expect(result(wide).errors).toEqual([]);
    const message = result(wide).warnings.find((issue) => /label sizes wide/.test(issue.message));
    expect(message?.message).toMatch(/would be \d+ label sizes wide \(the budget is 110\)/);
    expect(message?.hint).toMatch(/Shorten the labels/);
    const tall = clone(rulerScene());
    tall["windows"] = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, label: `${id}`, scale: id < "d" ? "time" : "blocks", from: id < "d" ? -20 : 62600000, to: id < "d" ? -1 : 62655000 }));
    tall["pins"] = ["g", "h", "i", "j", "k", "l", "m", "n"].map((id, i) => ({ id, label: `pin ${id} with a long label ${"x".repeat(i * 4)}`, scale: i % 2 === 0 ? "time" : "blocks", at: i % 2 === 0 ? -3 - i : 62600000 + i * 1000, readout: true }));
    tall["gaps"] = [];
    tall["steps"] = [{ say: "One." }];
    expect(sizeOf(tall).height).toBeGreaterThan(sizeOf(rulerScene()).height);
    expect(warningsOf(rulerScene()).filter((message) => /label sizes/.test(message))).toEqual([]);
    expect(warningsOf(example("ruler-replay-window"))).toEqual([]);
  });
});
