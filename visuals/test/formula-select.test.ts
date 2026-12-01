import { describe, expect, it } from "vitest";
import type { Json } from "./helpers.js";
import { described, order, rig, spot, click } from "./selection-rig.js";
import { plainScene, retryScene, windowScene, withStep } from "./formula-fixtures.js";

describe("formula: payload and text (section 10)", () => {
  it("a line: its linear text, its contained terms", () => {
    const { element, item } = described(windowScene(), "cap", 2);
    expect(item).toMatchObject({
      id: "cap",
      type: "line",
      label: "the cap",
      note: "How many blocks the indexer replays after a restart, at most.",
      math: "W = (24 h × 3,600 s/h) / [struck: 2 s] = 43,200 blocks",
      relations: [
        { role: "contains", id: "tb", label: "[struck: 2 s]" },
        { role: "contains", id: "cap-result", label: "= 43,200 blocks" },
      ],
    });
    expect(element.text.split("\n")).toEqual([
      'The viewer selected 1 object in the picture "A day of replay, counted in blocks" (formula), at step 3 of 5.',
      '1. Line "the cap" (id cap). W = (24 h × 3,600 s/h) / [struck: 2 s] = 43,200 blocks. In focus.',
      "   Note: How many blocks the indexer replays after a restart, at most.",
      "   Contains: [struck: 2 s], = 43,200 blocks.",
      'Narration at this step: "Base makes a block every fifth of a second, so those forty-three thousand two hundred blocks last eight thousand six hundred and forty seconds."',
    ]);
  });

  it("a symbol: with a value, struck, inside its line", () => {
    const { element, item } = described(windowScene(), "tb", 2);
    expect(item).toMatchObject({
      id: "tb",
      type: "term",
      label: "[struck: 2 s]",
      note: "The block time the cap assumed for every chain.",
      form: "symbol",
      math: "[struck: 2 s]",
      symbol: "t_block",
      value: "2 s",
      struck: true,
      result: false,
      line: "cap",
      relations: [{ role: "inside", id: "cap", label: "the cap" }],
    });
    const lines = element.text.split("\n");
    expect(lines[1]).toBe('1. Term "[struck: 2 s]" (id tb), in line "the cap". Symbol t_block, with the value 2 s at this step. Struck through: an assumption shown to be wrong. In focus.');
    expect(lines[3]).toBe("   Inside: the cap.");
  });

  it("a symbol without a value, and the result of a line", () => {
    const first = described(windowScene(), "tb", 0);
    expect(first.item).toMatchObject({ label: "t_block", value: null, struck: false, math: "t_block" });
    expect(first.element.text.split("\n")[1]).toBe('1. Term "t_block" (id tb), in line "the cap". Symbol t_block, without a value at this step. In focus.');
    const result = described(windowScene(), "cap-result", 1);
    expect(result.item).toMatchObject({ type: "term", form: "group", math: "= 43,200 blocks", result: true, struck: false });
    expect(result.element.text.split("\n")[1]).toBe('1. Term "= 43,200 blocks" (id cap-result), in line "the cap". The result of its line.');
  });

  it("a term inside a fraction or a group with an id is inside it as well as inside its line", () => {
    const { item } = described(retryScene(), "d", 1);
    expect(item.relations).toEqual([{ role: "inside", id: "wait", label: "total wait" }]);
    const nested = plainScene([{ id: "sum", label: "sum", terms: [{ id: "grp", terms: [{ id: "inner", text: "1" }, "+", { text: "2" }] }] }]);
    const inner = described(nested, "inner", 0).item;
    expect(inner.relations).toEqual([{ role: "inside", id: "sum", label: "sum" }, { role: "inside", id: "grp", label: "1 + 2" }]);
    const group = described(nested, "grp", 0).item;
    expect(group).toMatchObject({ form: "group", math: "1 + 2" });
    expect(group.relations).toEqual([{ role: "inside", id: "sum", label: "sum" }]);
  });

  it("a line without a label is line n, counted from 1", () => {
    const scene = withStep({}, 0);
    const lines = scene["lines"] as Json[];
    delete lines[2]?.["label"];
    expect(described(scene, "fix", 4).item.label).toBe("line 3");
  });

  it("a scene with illustrative carries the sentence and the flag", () => {
    const { element } = described(retryScene(), "wait", 0);
    expect(element.payload.illustrative).toBe(true);
    expect(element.text.split("\n")[1]).toBe("This picture is marked as an example: its names and numbers show how it works and were not measured.");
  });

  it("the Tab order: each line followed by its terms, only what is drawn", () => {
    expect(order(windowScene(), 0)).toEqual(["cap", "tb"]);
    expect(order(windowScene(), 1)).toEqual(["cap", "tb", "cap-result"]);
    expect(order(windowScene(), 3)).toEqual(["cap", "tb", "cap-result", "base", "real", "base-result"]);
    expect(order(windowScene(), 4)).toEqual(["cap", "tb", "cap-result", "base", "real", "base-result", "fix", "fix-result"]);
  });
});

describe("formula: the viewer", () => {
  it("a click on a term selects the term, on the line outside its terms the line", () => {
    const r = rig(windowScene(), 3);
    click(r, spot(r, "real"));
    expect(r.selects.at(-1)?.items.map((entry) => entry.id)).toEqual(["real"]);
    click(r, spot(r, "base"));
    expect(r.selects.at(-1)?.items.map((entry) => entry.id)).toContain("base");
  });
});
