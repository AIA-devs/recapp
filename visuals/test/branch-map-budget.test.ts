import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { estimateMeasure } from "../src/render/measure.js";
import { estimateBranchMapSize } from "../src/templates/branch-map/budget.js";
import { computeBmLayout, SPEC_MEASURE, U } from "../src/templates/branch-map/layout.js";
import { monoUnits, textUnits } from "../src/templates/branch-map/numbers.js";
import { clone, example, type Json } from "./helpers.js";
import { bmScene, engineOf, result, warningsOf } from "./branch-map-fixtures.js";

function sizeOf(input: unknown): { width: number; height: number } {
  const scene = result(input).scene;
  if (!scene) throw new Error("invalid");
  const { width, height } = estimateBranchMapSize(scene);
  return { width, height };
}

const FIXTURES: [string, () => Json][] = readdirSync("test/fixtures/branch-map").map((file): [string, () => Json] => [file.replace(".json", ""), () => JSON.parse(readFileSync(`test/fixtures/branch-map/${file}`, "utf8")) as Json]);
const SCENES: [string, () => Json][] = [["local-fixes", () => example("branch-map-local-fixes")], ["open-branches", () => example("branch-map-open-branches")], ["base", () => bmScene()], ...FIXTURES];

describe("branch-map: the size at \"all\" (section 7)", () => {
  it("the two examples give the table of the contract", () => {
    expect(sizeOf(example("branch-map-local-fixes"))).toEqual({ width: 103.1, height: 23.6 });
    expect(sizeOf(example("branch-map-open-branches"))).toEqual({ width: 105.57, height: 38.7 });
  });

  it("the label column, the columns and the head column of the table", () => {
    const parts = (name: string) => {
      const engine = engineOf(example(name));
      const layout = computeBmLayout(engine.model, engine.states, SPEC_MEASURE);
      return { label: layout.labelColumn / U, columns: layout.columns.reduce((sum, column) => sum + column.width, 0) / U, count: layout.columns.length, head: layout.headColumn / U, lanes: layout.lanes.map((lane) => lane.height / U) };
    };
    const a = parts("branch-map-local-fixes");
    expect(a.label).toBeCloseTo(13.7, 9);
    expect(a.columns).toBeCloseTo(65, 9);
    expect(a.count).toBe(8);
    expect(a.head).toBeCloseTo(12.2, 9);
    a.lanes.forEach((lane) => expect(lane).toBeCloseTo(7.0, 9));
    const b = parts("branch-map-open-branches");
    expect(b.label).toBeCloseTo(13.7, 9);
    expect(b.columns).toBeCloseTo(60.87, 9);
    expect(b.count).toBe(7);
    expect(b.head).toBeCloseTo(18.8, 9);
    b.lanes.forEach((lane) => expect(lane).toBeCloseTo(5.1, 9));
  });

  it("the text constants of SPEC 3.9: 0.6, 0.65 semibold, 0.7 and 0.8 for a capital or a digit, 0.9 for a symbol, 0.61 mono, 1.25 wide", () => {
    expect(textUnits("abc")).toBeCloseTo(1.8, 9);
    expect(textUnits("abc", true)).toBeCloseTo(1.95, 9);
    expect(textUnits("AB1")).toBeCloseTo(2.1, 9);
    expect(textUnits("AB1", true)).toBeCloseTo(2.4, 9);
    expect(textUnits("a→b")).toBeCloseTo(2.1, 9);
    expect(monoUnits("3fa91c2")).toBeCloseTo(4.27, 9);
    expect(textUnits("漢字")).toBeCloseTo(2.5, 9);
  });

  it("a column is 5.47 wide with a sha alone and 10.8 with a label of 16 characters", () => {
    const sha = clone(bmScene());
    ((((sha["branches"] as Json[])[0] as Json)["commits"] as Json[])[0] as Json)["label"] = "x".repeat(16);
    const wide = computeBmLayout(engineOf(sha).model, engineOf(sha).states, SPEC_MEASURE);
    expect(wide.columns[0]?.width).toBeCloseTo((16 * 0.6 + 1.2) * U, 9);
    delete ((((sha["branches"] as Json[])[0] as Json)["commits"] as Json[])[0] as Json)["label"];
    expect(computeBmLayout(engineOf(sha).model, engineOf(sha).states, SPEC_MEASURE).columns[0]?.width).toBeCloseTo(5.47 * U, 9);
  });

  it("the band of the step title: 2.9 up to 60 characters, 4.5 over, 0 with no title", () => {
    const base = sizeOf(bmScene());
    const short = clone(bmScene());
    Object.assign((short["steps"] as Json[])[1] as Json, { title: "A short title" });
    const long = clone(bmScene());
    Object.assign((long["steps"] as Json[])[1] as Json, { title: "x".repeat(61) });
    expect(sizeOf(short).height).toBeCloseTo(base.height + 2.9, 9);
    expect(sizeOf(long).height).toBeCloseTo(base.height + 4.5, 9);
  });

  it("an illustrative scene counts the band of the chip as a title of up to 60 characters, and its width", () => {
    const base = sizeOf(bmScene());
    const chip = sizeOf({ ...bmScene(), illustrative: true });
    expect(chip.height).toBeCloseTo(base.height + 2.9, 9);
    expect(chip.width).toBeCloseTo(base.width, 9);
    const scene = clone(bmScene());
    Object.assign((scene["steps"] as Json[])[1] as Json, { title: "y".repeat(100) });
    const titled = sizeOf({ ...scene, illustrative: true });
    expect(titled.width).toBeCloseTo(Math.max(base.width, 0.55 * 100 + 6.25 + 6.2), 9);
    expect(titled.height).toBeCloseTo(base.height + 4.5, 9);
  });

  it("the estimate is the picture the layout draws, in label sizes, with the padding of the runtime: 6.2 across and 6.0 down", () => {
    for (const name of ["branch-map-local-fixes", "branch-map-open-branches"]) {
      const engine = engineOf(example(name));
      const spec = computeBmLayout(engine.model, engine.states, SPEC_MEASURE).bounds;
      expect(sizeOf(example(name))).toEqual({ width: Math.round((spec.width / U + 6.2) * 100) / 100, height: Math.round((spec.height / U + 6) * 100) / 100 });
    }
  });

  it.each(SCENES)("the picture drawn with real text is never larger than the estimate: %s", (_name, make) => {
    const engine = engineOf(make());
    const drawn = computeBmLayout(engine.model, engine.states, estimateMeasure).bounds;
    const { width, height } = sizeOf(make());
    expect(drawn.width / U + 6.2).toBeLessThanOrEqual(width + 1e-9);
    expect(drawn.height / U + 6).toBeLessThanOrEqual(height + 1e-9);
  });

  it("a longer label raises the width, more bracket lines or chips raise the height", () => {
    const labelled = clone(bmScene());
    ((((labelled["branches"] as Json[])[1] as Json)["commits"] as Json[])[1] as Json)["label"] = "a long label here";
    expect(sizeOf(labelled).width).toBeGreaterThan(sizeOf(bmScene()).width);
    const chips = clone(bmScene());
    const plain: Json = { ...clone(bmScene()), steps: [{ say: "One." }] };
    chips["chips"] = [1, 2, 3].map((i) => ({ id: `chip-${String(i)}`, branch: "work", label: `chip ${String(i)}` }));
    chips["steps"] = [{ say: "One." }];
    expect(sizeOf(chips).height).toBeCloseTo(sizeOf(plain).height + 3 * 1.3 - (1.3 + 1.9), 9);
    const brackets = clone(plain);
    brackets["chips"] = [];
    brackets["brackets"] = [{ id: "one", branch: "work", from: "w1", to: "w2", label: "a" }, { id: "two", branch: "work", from: "w2", to: "w3", label: "b" }];
    const one = clone(plain);
    one["chips"] = [];
    expect(sizeOf(brackets).height).toBeCloseTo(sizeOf(one).height + 1.9, 9);
  });

  it("a scene over the budget gets the warning with advice, one within it none", () => {
    expect(warningsOf(example("branch-map-local-fixes")).filter((message) => /label sizes/.test(message))).toEqual([]);
    expect(warningsOf(example("branch-map-open-branches")).filter((message) => /label sizes/.test(message))).toEqual([]);
    const wide = clone(bmScene());
    for (const commit of ((wide["branches"] as Json[])[0] as Json)["commits"] as Json[]) delete commit["hidden"];
    ((((wide["branches"] as Json[])[0] as Json)["commits"] as Json[])).push(...Array.from({ length: 10 }, (_, i) => ({ id: `long-${String(i)}`, sha: `5c0000${String(i)}`, label: "sixteen letters!!" })));
    const over = result(wide).warnings.find((issue) => /label sizes wide/.test(issue.message));
    expect(over?.message).toMatch(/would be \d+ label sizes wide \(the budget is 110\)/);
  });
});
