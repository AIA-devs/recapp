import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { visualOf } from "./selection-fixtures.js";
import type { Json } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, viewerChecks } from "./selection-rig.js";
import { edited, invoiceScene, poolScene } from "./anatomy-fixtures.js";

const HEAD = (step: number, count = 7) => `The viewer selected 1 object in the picture "A pool next to an uncertain token keeps its liquidity" (anatomy), at step ${String(step)} of ${String(count)}.`;
const EXAMPLE = "This picture is marked as an example: its names and numbers show how it works and were not measured.";

function lines(scene: Json, id: string, step: number): string[] {
  return described(scene, id, step).element.text.split("\n");
}

describe("anatomy: payload and text (section 10)", () => {
  it("every drawn object of the examples is described the same way by the scope and by describeElement", { timeout: 60000 }, () => {
    describesEveryObject("anatomy-pool-uncertain-side");
    describesEveryObject("anatomy-invoice-total");
  });

  it("the whole: its parts in a line of their own", () => {
    const text = lines(poolScene(), "pool", 0);
    expect(text[0]).toBe(HEAD(1));
    expect(text[1]).toBe(EXAMPLE);
    expect(text[2]).toBe('1. Whole "Pool 0xab…12" (id pool), "V3, 0.05 %".');
    expect(text).toContain("   Parts: WBNB side, X side.");
    expect(described(poolScene(), "pool", 0).item).toMatchObject({ type: "whole", parts: ["a", "b"] });
  });

  it("a part: its place in the whole and the texts of its figures, with the captions of the scene", () => {
    const { item, element } = described(poolScene(), "b", 2);
    expect(item).toMatchObject({ id: "b", type: "part", amount: "3.1M", price: "?", value: "?" });
    expect(element.text).toContain('1. Part "X side" (id b), in "Pool 0xab…12". Badge: "uncertain". In focus. reserve 3.1M, price ?, value ?');
    expect(item.relations).toEqual([{ role: "inside", id: "pool", label: "Pool 0xab…12" }]);
  });

  it("a part without a figure text says no text for it through its captions", () => {
    const scene = edited(poolScene(), (s) => (((s["parts"] as Json[])[0] as Json)["price"] = undefined));
    expect(described(scene, "a", 0).element.text).toContain("no price");
  });

  it("a figure: its label is the part's label and the caption, its text, and the old text when it changed", () => {
    const first = described(invoiceScene(), "calls.price", 4);
    expect(first.item).toMatchObject({ id: "calls.price", type: "figure", label: "API calls, unit price", part: "calls", field: "price", value: "$0.40 / 1k", previous: "$0.40 / call" });
    expect(first.element.text).toContain('Figure "API calls, unit price" (id calls.price).');
    expect(first.element.text).toContain("Before this step: $0.40 / call.");
    expect(first.item.relations).toEqual([{ role: "figure-of", id: "calls", label: "API calls" }]);
    expect(described(invoiceScene(), "calls.price", 5).item["previous"]).toBeUndefined();
    expect(described(poolScene(), "b.value", 2).item).toMatchObject({ value: "?" });
  });

  it("the rule: its linear text, and the evaluated text or that it is not evaluated", () => {
    const before = described(poolScene(), "rule", 2);
    expect(before.item).toMatchObject({ type: "rule", math: "L = V_A + V_B", evaluated: null });
    expect(before.element.text).toContain("Not evaluated at this step.");
    const after = described(poolScene(), "rule", 3);
    expect(after.item).toMatchObject({ evaluated: "L = $737k + ? = ?" });
    expect(after.element.text).toContain("Evaluated at this step: L = $737k + ? = ?");
    expect(after.element.text).toContain('Rule "liquidity = Σ priced sides" (id rule).');
  });

  it("a term: the rule it is in, and the figure it stands for with that figure's text at the step", () => {
    const { item, element } = described(poolScene(), "vb", 3);
    expect(item).toMatchObject({ id: "vb", type: "term", form: "symbol", math: "V_B", figure: "b.value" });
    expect(element.text).toContain('Term "V_B" (id vb), in rule "liquidity = Σ priced sides".');
    expect(element.text).toContain('Stands for figure "X side, value" (id b.value), ? at this step.');
    expect(item.relations.map((relation) => relation.role)).toEqual(["inside", "stands-for"]);
  });

  it("the stored value and the total: their text, and the old text at a step where it changed", () => {
    expect(described(poolScene(), "stored", 4).element.text).toContain("$1.48M.");
    const total = described(invoiceScene(), "total", 4);
    expect(total.item).toMatchObject({ type: "total", value: "$604.40", previous: "$480,124.40" });
    expect(total.element.text).toContain("Before this step: $480,124.40.");
  });

  it("the threshold: what it requires and its verdict from its status", () => {
    const off = described(poolScene(), "floor", 4);
    expect(off.item).toMatchObject({ type: "threshold", op: ">=", value: "$50", verdict: "not checked" });
    expect(off.element.text).toContain("The total must be ≥ $50.");
    expect(off.element.text).toContain("Not checked at this step.");
    expect(off.item.relations.map((relation) => relation.role)).toEqual(["inside", "compares"]);
    expect(described(invoiceScene(), "limit", 3).item).toMatchObject({ verdict: "not met", op: "<=" });
    expect(described(invoiceScene(), "limit", 5).item).toMatchObject({ verdict: "met" });
    expect(described(poolScene(), "floor", 0).item["verdict"]).toBeNull();
  });

  it("the decision: its outcome and all the outcomes it can take", () => {
    const none = described(poolScene(), "decision", 3);
    expect(none.item).toMatchObject({ type: "decision", outcome: null });
    expect(none.element.text).toContain("No outcome yet.");
    const skip = described(poolScene(), "decision", 4);
    expect(skip.item["outcome"]).toBe("skip");
    expect(skip.item["outcomes"]).toEqual([{ id: "skip", label: "skip write", sublabel: "keep stored" }, { id: "write", label: "write new value", sublabel: null }]);
    expect(skip.element.text).toContain("skip write, keep stored.");
    expect(skip.element.text).toContain("Possible outcomes: skip write; write new value.");
  });

  it("a ghost: beside its object, what would have happened otherwise", () => {
    const { item, element } = described(poolScene(), "zero", 5);
    expect(item).toMatchObject({ type: "ghost", of: "decision" });
    expect(element.text).toContain('Ghost "written as $0" (id zero), "drops out of routing", beside decision "write": what would have happened otherwise, not what happened.');
    expect(item.relations).toEqual([{ role: "beside", id: "decision", label: "write" }]);
  });

  it("the label of a term without one is its text, of a rule without one is rule", () => {
    const scene = edited(poolScene(), (s) => delete (s["rule"] as Json)["label"]);
    expect(described(scene, "rule", 3).item.label).toBe("rule");
    expect(described(poolScene(), "va", 3).item.label).toBe("V_A");
  });

  it("a hidden term is left out of the linear text of the rule", () => {
    const scene = edited(poolScene(), (s) => (((s["rule"] as Json)["terms"] as Json[])[2] = { id: "va", sym: "V", sub: "A", figure: "a.value", hidden: true }));
    expect(described(scene, "rule", 0).item["math"]).toBe("L = + V_B");
  });

  it("describeElement answers null for what is not drawn", () => {
    expect(describeElement(visualOf(poolScene()), "zero", 2)).toBeNull();
  });
});

describe("anatomy: Tab order and relations", () => {
  it("is the whole, the parts, the rule, its terms, stored, total, threshold, the decision, the ghosts; figures are not Tab stops", () => {
    expect(order(poolScene(), 5)).toEqual(["pool", "a", "b", "rule", "va", "vb", "stored", "total", "floor", "decision", "zero"]);
    expect(order(poolScene(), 2)).toEqual(["pool", "a", "b", "rule", "va", "vb", "stored", "total", "floor", "decision"]);
  });

  it("the whole contains what is drawn of its parts, rule, readouts and decision, not its ghosts", () => {
    const { item } = described(poolScene(), "pool", 5);
    expect(item.relations.map((relation) => relation.id)).toEqual(["a", "b", "rule", "stored", "total", "floor", "decision"]);
    expect(item.relations.every((relation) => relation.role === "contains")).toBe(true);
  });

  it("a term inside a group is inside that group", () => {
    const scene = edited(poolScene(), (s) => {
      (s["rule"] as Json)["terms"] = [{ sym: "L" }, "=", { id: "grp", paren: true, terms: [{ id: "va", sym: "V", sub: "A", figure: "a.value" }, "+", { id: "vb", sym: "V", sub: "B", figure: "b.value" }] }];
    });
    expect(described(scene, "va", 2).item.relations[0]).toMatchObject({ role: "inside", id: "grp" });
    expect(described(scene, "grp", 2).item).toMatchObject({ form: "group", math: "(V_A + V_B)" });
  });
});

describe("anatomy: the viewer and the agent", () => {
  viewerChecks(poolScene, 2, "a", "decision", "zero");
  agentChecks(poolScene, 2, "a", "b");
});
