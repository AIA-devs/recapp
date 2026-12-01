import { describe, expect, it } from "vitest";
import { exampleNames, example, clone, type Json } from "./helpers.js";
import { errorsOf, rangeScene, result, warningsOf, withPlot, withStep, withSteps } from "./range-fixtures.js";

function plotWith(path: string, value: unknown, scene: Json = rangeScene()): Json {
  const copy = clone(scene);
  const keys = path.split(".");
  let at = copy as Record<string, unknown>;
  for (const key of keys.slice(0, -1)) at = at[key] as Record<string, unknown>;
  at[keys[keys.length - 1] as string] = value;
  return copy;
}

describe("range: the examples and the base scene (SPEC 3.10 point 12)", () => {
  it("the base scene is valid and has no warning", () => {
    expect(errorsOf(rangeScene())).toEqual([]);
    expect(warningsOf(rangeScene())).toEqual([]);
  });

  it.each(exampleNames().filter((name) => name.startsWith("range-")))("%s is valid within the budget and has no warning", (name) => {
    const out = result(example(name));
    expect(out.errors).toEqual([]);
    expect(out.warnings.map((w) => w.message)).toEqual([]);
  });

  it("the scene may be marked illustrative and keeps the field", () => {
    expect(result({ ...rangeScene(), illustrative: true }).scene?.illustrative).toBe(true);
    expect(result(rangeScene()).scene?.illustrative).toBeUndefined();
  });

  it("an unknown field is refused, and a ghost may not carry ref or change", () => {
    expect(errorsOf({ ...rangeScene(), zzz: 1 }).join("\n")).toMatch(/zzz/);
    const ghosts = [{ id: "g0", of: "t0", label: "x", hidden: true, change: "added" }];
    expect(errorsOf({ ...rangeScene(), ghosts }).join("\n")).toMatch(/ghosts\[0\]\.change: A ghost has no "change"/);
    const withRef = [{ id: "g0", of: "t0", label: "x", hidden: true, ref: [{ file: "a.ts" }] }];
    expect(errorsOf({ ...rangeScene(), ghosts: withRef }).join("\n")).toMatch(/ghosts\[0\]\.ref: A ghost has no "ref"/);
  });
});

describe("range: the axis, the bands and the value axis (section 14)", () => {
  it("the axis runs the wrong way", () => {
    const axis = { label: "x", from: 120, to: -120 };
    expect(errorsOf(withPlot({ axis, cursor: undefined, sides: undefined, active: undefined, bands: [{ id: "a", from: -10, to: 10, value: 1 }] }, { ...rangeScene(), steps: [{}] })).join("\n")).toContain('The axis runs from 120 to −120. "from" must be smaller than "to".');
  });

  it("a band with from at or after to, or outside the axis", () => {
    const bands = [{ id: "a", from: -60, to: -90, value: 1 }];
    expect(errorsOf(withPlot({ bands }, withSteps([{}]))).join("\n")).toContain('Band "a" runs from −60 to −90.');
    const outside = [{ id: "a", from: -10, to: 120, value: 1 }];
    expect(errorsOf(withPlot({ bands: outside }, withSteps([{}]))).join("\n")).toContain('Band "a" runs from −10 to 120, outside the axis, 0 to 100.');
  });

  it("bands that overlap or are out of order", () => {
    const overlap = [
      { id: "b3", from: 0, to: 30, value: 1 },
      { id: "b4", from: 20, to: 50, value: 1 },
    ];
    expect(errorsOf(withPlot({ bands: overlap }, withSteps([{}]))).join("\n")).toContain('Bands "b3" and "b4" overlap: 0 to 30 and 20 to 50. Bands may touch but not overlap.');
    const order = [
      { id: "b3", from: 40, to: 50, value: 1 },
      { id: "b4", from: 0, to: 10, value: 1 },
    ];
    expect(errorsOf(withPlot({ bands: order }, withSteps([{}]))).join("\n")).toContain('Bands "b3" and "b4" are out of order');
    const touching = [
      { id: "b3", from: 0, to: 30, value: 1 },
      { id: "b4", from: 30, to: 50, value: 1 },
    ];
    expect(errorsOf(withPlot({ bands: touching }, withSteps([{}])))).toEqual([]);
  });

  it("a negative value, and every band 0", () => {
    expect(errorsOf(plotWith("plot.bands", [{ id: "b2", from: 0, to: 10, value: -1 }], withSteps([{}]))).join("\n")).toContain('Band "b2" has the value −1. Heights are at least 0. Leave a gap out instead of writing 0.');
    expect(errorsOf(plotWith("plot.bands", [{ id: "b2", from: 0, to: 10, value: 0 }], withSteps([{}]))).join("\n")).toContain("Every band has the value 0, so the value axis has no range.");
  });

  it("a band narrower than a hundredth of the axis is a warning", () => {
    const bands = [{ id: "b9", from: 10, to: 10.5, value: 3 }];
    expect(warningsOf(withPlot({ bands }, withSteps([{}]))).join("\n")).toContain('Band "b9" is narrower than a hundredth of the axis and will be hard to see.');
  });

  it("the plot cannot be hidden", () => {
    expect(errorsOf(withPlot({ hidden: true })).join("\n")).toContain("The plot cannot be hidden. Hide its bands, or keep the camera on the tiles.");
  });

  it("limits: bands, band labels, words, units", () => {
    const many = Array.from({ length: 17 }, (_, i) => ({ id: `n${String(i)}`, from: i * 5, to: i * 5 + 4, value: 1 }));
    expect(warningsOf(withPlot({ bands: many }, withSteps([{}]))).join("\n")).toContain("17 bands; up to 16 reads best.");
    const long = [{ id: "a", from: 0, to: 10, value: 1, label: "a long label" }];
    expect(warningsOf(withPlot({ bands: long }, withSteps([{}]))).join("\n")).toContain("The label is 12 characters long; up to 8 reads best.");
    expect(warningsOf(withPlot({ sides: { below: "words of more than twenty", above: "x" } })).join("\n")).toContain("The words is 25 characters long; up to 20 reads best.");
    expect(result(plotWith("plot.bands", [{ id: "a", from: 0, to: 10, value: 1, label: "seventeen chars!!" }], withSteps([{}]))).errors.length).toBeGreaterThan(0);
  });
});

describe("range: the cursor, the sides and the drain (section 14)", () => {
  it("the cursor outside the axis, in the plot and in a step", () => {
    expect(errorsOf(withPlot({ cursor: { at: 140, label: "x" } })).join("\n")).toContain("The cursor at 140 is outside the axis, 0 to 100. Put it between");
    expect(errorsOf(withStep(1, { cursor: 140 })).join("\n")).toContain("The cursor at 140 is outside the axis, 0 to 100.");
  });

  it("sides, active, a step's cursor and drain need the cursor", () => {
    const bare = withPlot({ cursor: undefined, sides: undefined, active: undefined }, withSteps([{}]));
    expect(errorsOf(withPlot({ cursor: undefined }, withSteps([{}]))).join("\n")).toContain('"sides" needs a cursor. Add "cursor"');
    expect(errorsOf(withPlot({ cursor: undefined, sides: undefined }, withSteps([{}]))).join("\n")).toContain('"active" needs a cursor.');
    expect(errorsOf(withStep(0, { cursor: 4 }, bare)).join("\n")).toContain('"cursor" needs a cursor.');
    expect(errorsOf(withStep(0, { drain: { above: "t0" } }, bare)).join("\n")).toContain('"drain" needs a cursor. Add "cursor": { "at": …, "label": … } to the plot.');
  });

  it("a drain key other than below and above", () => {
    expect(errorsOf(withStep(2, { drain: { left: "t0" } })).join("\n")).toContain('"drain" has the side "left". The sides are "below" and "above" the cursor.');
  });

  it("a drain value that is not a tile", () => {
    expect(errorsOf(withStep(2, { drain: { above: "t9" } })).join("\n")).toContain('"drain.above" names "t9", which is not a tile. ');
    expect(errorsOf(withStep(2, { drain: { above: "a" } })).join("\n")).toContain("Tiles: t0, t1, ref.");
  });

  it("one tile filled from both sides at one step", () => {
    expect(errorsOf(withStep(2, { drain: { above: "t0", below: "t0" } })).join("\n")).toContain('Step 2 drains both sides into "t0". Give each side a tile of its own.');
  });

  it("a drained side given another tile, naming the step since which it is drained", () => {
    const steps = [{ show: ["t0", "t1"], drain: { above: "t0" } }, { say: "x" }, { drain: { above: "t1" } }];
    expect(errorsOf(withSteps(steps)).join("\n")).toContain('Step 2 drains "above" into "t1", but it is drained into "t0" since step 0. Restore it with "above": null in an earlier step.');
  });

  it("the cursor at another place than at the step before while a side is drained", () => {
    const steps = [{ show: ["t0"], drain: { above: "t0" } }, { cursor: 50 }];
    expect(errorsOf(withSteps(steps)).join("\n")).toContain('Step 1 moves the cursor while "above" is drained. Restore the side with "above": null in this step or before, and drain it again after the move.');
    expect(errorsOf(withSteps([{ show: ["t0"], drain: { above: "t0" } }, { drain: { above: null }, cursor: 50 }]))).toEqual([]);
    expect(errorsOf(withSteps([{ show: ["t0"], cursor: 50, drain: { above: "t0" } }])).join("\n")).toContain("moves the cursor while");
  });

  it("entries in drain: one reads best, two at most", () => {
    expect(warningsOf(withSteps([{ show: ["t0", "t1"], drain: { above: "t0", below: "t1" } }])).join("\n")).toContain('2 entries in "drain"; up to 1 reads best.');
    expect(errorsOf(withSteps([{ show: ["t0", "t1"], drain: { above: "t0", below: "t1", left: "t1" } }])).join("\n")).toContain('3 entries in "drain"; the limit is 2.');
  });

  it("a cursor entry that changes nothing, and a drain null on a side not drained, are warnings", () => {
    expect(warningsOf(withStep(1, { cursor: 30 })).join("\n")).toContain("The cursor is already at 30 here, so this entry changes nothing.");
    expect(warningsOf(withStep(1, { drain: { above: null } })).join("\n")).toContain('"above" is not drained here, so this entry changes nothing.');
  });

  it("a step that drains and pulses or points at the tile it fills", () => {
    expect(warningsOf(withStep(2, { pulse: ["t0"] })).join("\n")).toContain('Step 2 pulses "t0" at once, before the drain fills it. Pulse it in the next step.');
    expect(warningsOf(withStep(2, { callout: [{ at: "t0", text: "Here" }] })).join("\n")).toContain("before the drain fills it");
    expect(warningsOf(withStep(3, { pulse: ["t0"] })).join("\n")).not.toContain("before the drain fills it");
  });

  it("a drain target that no step shows", () => {
    const steps = [{ say: "x", drain: { above: "t1" } }];
    expect(warningsOf(withSteps(steps)).join("\n")).toContain('Tile "t1" is filled by a drain but hidden at every step.');
  });
});

describe("range: tiles, comparisons and ghosts (section 14, SPEC 3.11)", () => {
  it("a comparison whose a or b is not a tile, or both the same", () => {
    const rows = (row: Json) => ({ ...rangeScene(), comparisons: [{ id: "c0", label: "x", hidden: true, within: 1, ...row }] });
    expect(errorsOf(rows({ a: "t0", b: "t0" })).join("\n")).toContain('Comparison "c0" compares "t0" with itself. "a" is the result, "b" the number it is checked against.');
    expect(errorsOf(rows({ a: "t0", b: "a" })).join("\n")).toContain('Comparison "c0" compares "a", which is not a tile.');
    expect(errorsOf(rows({ a: "zz", b: "t0" })).join("\n")).toContain("Tiles: t0, t1, ref.");
  });

  it("within must be greater than 0", () => {
    const scene = { ...rangeScene(), comparisons: [{ id: "c0", label: "x", hidden: true, a: "t0", b: "ref", within: 0 }] };
    expect(errorsOf(scene).join("\n")).toContain('"within" of "c0" must be greater than 0. Write the tolerance, such as 0.01 for a hundredth of a percent.');
  });

  it("a comparison drawn while a tile of it is hidden", () => {
    const steps = [{ show: ["t0", "c0"] }];
    expect(errorsOf(withSteps(steps)).join("\n")).toContain('Comparison "c0" is drawn at step 0, but tile "ref" is hidden there. Show "ref" in step 0 or before, or show the comparison later.');
    expect(errorsOf(withSteps([{ show: ["t0", "ref", "c0"] }]))).toEqual([]);
  });

  it("a band accepts only the statuses idle, ok, error and off", () => {
    expect(errorsOf(withStep(1, { set: { a: { status: "active" } } })).join("\n")).toMatch(/cannot have the status "active"/);
    expect(errorsOf(withStep(1, { set: { a: { status: "error" } } }))).toEqual([]);
    expect(errorsOf(withStep(1, { set: { a: { badge: "x" } } })).join("\n")).toMatch(/has no "badge" to set/);
  });

  it("a ghost: not hidden, not beside a tile, two beside one tile, marked", () => {
    const ghosts = (list: Json[]) => ({ ...rangeScene(), ghosts: list });
    expect(errorsOf(ghosts([{ id: "g0", of: "t0", label: "x" }])).join("\n")).toContain('The ghost "g0" is not hidden at the start. Add "hidden": true');
    expect(errorsOf(ghosts([{ id: "g0", of: "load", label: "x", hidden: true }])).join("\n")).toContain('Ghost "g0" stands beside "load". In a range, a ghost stands beside a tile.');
    expect(errorsOf(ghosts([{ id: "g0", of: "t0", label: "x", hidden: true }, { id: "g1", of: "t0", label: "y", hidden: true }])).join("\n")).toContain('Ghosts "g0" and "g1" both stand beside "t0". Keep one; say the other in "say".');
    expect(errorsOf(withStep(1, { mark: { g0: "added" } })).join("\n")).toContain('"g0" is a ghost, which cannot be marked. Mark the real object; the ghost is what did not happen.');
  });

  it("a ghost that no step shows, or that is never hidden again, is a warning", () => {
    expect(warningsOf(withSteps([{}, {}, {}, {}])).join("\n")).toContain('The ghost "g0" is never shown.');
    expect(warningsOf(withSteps([{ show: ["t0", "g0"] }])).join("\n")).toContain('The ghost "g0" is shown and never hidden again.');
    expect(warningsOf(withSteps([{ show: ["g0"] }, { hide: ["g0"] }])).join("\n")).toContain('Ghost "g0" is drawn at step 0, but its tile "t0" is hidden there.');
  });

  it("an id used twice, in the plot and a tile", () => {
    const scene = { ...rangeScene(), tiles: [{ id: "a", label: "x", value: 1 }] };
    expect(errorsOf(scene).join("\n")).toMatch(/The id "a" is already used/);
  });

  it("a tile value may be a number or a text of 1 to 24 characters; a text cannot be compared", () => {
    const tiles = [
      { id: "t0", label: "x", value: "$41.7k", hidden: true },
      { id: "ref", label: "y", value: 40, hidden: true },
    ];
    expect(errorsOf({ ...rangeScene(), tiles, steps: [{ show: ["t0", "ref", "c0"], drain: { above: "t0" } }] })).toEqual([]);
    expect(result({ ...rangeScene(), tiles: [{ id: "t0", label: "x", value: "a very long text of over twenty-four characters" }] }).errors.length).toBeGreaterThan(0);
  });

  it("show of an object that is not hidden is a warning; the plot is never named in show", () => {
    expect(warningsOf(withStep(1, { show: ["a"] })).join("\n")).toContain('"a" is not hidden at this point');
    expect(errorsOf(withStep(1, { show: ["load"] })).join("\n")).toMatch(/"show" does not take|plot/);
  });
});
