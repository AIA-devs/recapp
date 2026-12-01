import { describe, expect, it } from "vitest";
import { clamp01 } from "../src/core/frame.js";
import { schedule } from "../src/core/timeline.js";
import type { Json } from "./helpers.js";
import { AnInstance } from "../src/templates/anatomy/state.js";
import { edited, engineOf, invoiceScene, poolScene, withStep, withSteps } from "./anatomy-fixtures.js";

function textsAt(scene: Json, step: number, ids: string[]): (string | null)[] {
  const engine = engineOf(scene);
  return ids.map((id) => engine.instance.text(step, id));
}

describe("anatomy: what the figures show", () => {
  it("the definition gives the texts, and a figure without text shows none", () => {
    expect(textsAt(poolScene(), -1, ["a.amount", "a.price", "a.value", "b.price", "stored", "total", "floor"])).toEqual(["1,204", "$612", "$737k", "?", "$1.48M", "?", "$50"]);
    const bare = edited(poolScene(), (s) => (((s["parts"] as Json[])[0] as Json)["price"] = undefined));
    expect(textsAt(bare, -1, ["a.price"])).toEqual([null]);
  });

  it("a number is written in its shortest form", () => {
    const scene = edited(poolScene(), (s) => {
      ((s["parts"] as Json[])[0] as Json)["amount"] = 1204;
      ((s["parts"] as Json[])[0] as Json)["price"] = 0.1 + 0.2;
      ((s["parts"] as Json[])[0] as Json)["value"] = 1e21;
    });
    expect(textsAt(scene, -1, ["a.amount", "a.price", "a.value"])).toEqual(["1204", "0.30000000000000004", "1000000000000000000000"]);
  });

  it("figures changes a text from its step on, and null returns it to its definition", () => {
    const scene = edited(poolScene(), (s) => {
      ((s["steps"] as Json[])[1] as Json)["figures"] = { "b.price": "$2", total: 9 };
      ((s["steps"] as Json[])[3] as Json)["figures"] = { "b.price": null };
    });
    expect(textsAt(scene, 0, ["b.price", "total"])).toEqual(["?", "?"]);
    expect(textsAt(scene, 1, ["b.price", "total"])).toEqual(["$2", "9"]);
    expect(textsAt(scene, 2, ["b.price", "total"])).toEqual(["$2", "9"]);
    expect(textsAt(scene, 3, ["b.price", "total"])).toEqual(["?", "9"]);
  });

  it("evaluate draws the evaluated row from its step until null", () => {
    const scene = edited(poolScene(), (s) => (((s["steps"] as Json[])[5] as Json)["evaluate"] = { rule: null }));
    const engine = engineOf(scene);
    expect([-1, 0, 2, 3, 4, 5].map((step) => engine.instance.lasting(step).evaluated.has("rule"))).toEqual([false, false, false, true, true, false]);
  });

  it("decide shows the outcome from its step on, and null shows none", () => {
    const scene = edited(poolScene(), (s) => (((s["steps"] as Json[])[6] as Json)["decide"] = { decision: null }));
    const engine = engineOf(scene);
    expect([3, 4, 5, 6].map((step) => engine.instance.lasting(step).outcomes.get("decision") ?? null)).toEqual([null, "skip", "skip", null]);
  });

  it("entries that name another instance's objects are left alone", () => {
    const model = engineOf(poolScene()).model;
    const instance = new AnInstance(model, [{ figures: { "someone-else.price": "1", "a.price": "$9" }, evaluate: { other: true }, decide: { other: "skip" } }]);
    expect(instance.text(0, "a.price")).toBe("$9");
    expect(instance.lasting(0).evaluated.size).toBe(0);
    expect(instance.lasting(0).outcomes.get("decision")).toBeNull();
  });
});

describe("anatomy: the objects of the scene", () => {
  it("are ordered: the whole, the parts, the figures part by part, the rule, its terms, stored, total, threshold, the decision, the ghosts", () => {
    const engine = engineOf(poolScene());
    expect([...engine.model.index.ids()]).toEqual(["pool", "a", "b", "a.amount", "a.price", "a.value", "b.amount", "b.price", "b.value", "rule", "va", "vb", "stored", "total", "floor", "decision", "zero"]);
  });

  it("a figure is held by its part, a term by the rule or by the group that holds it, the rest by the whole", () => {
    const scene = edited(poolScene(), (s) => {
      (s["rule"] as Json)["terms"] = [{ sym: "L" }, "=", { id: "grp", paren: true, terms: [{ id: "va", sym: "V", sub: "A", figure: "a.value" }, "+", { id: "vb", sym: "V", sub: "B", figure: "b.value" }] }];
    });
    const model = engineOf(scene).model;
    expect(model.get("a.price")?.containers).toEqual(["a"]);
    expect(model.get("va")?.containers).toEqual(["grp"]);
    expect(model.get("grp")?.containers).toEqual(["rule"]);
    expect(model.get("floor")?.containers).toEqual(["pool"]);
    expect(model.get("zero")?.containers).toEqual([]);
  });

  it("a hidden part hides its figures, and a ghost is drawn only between show and hide", () => {
    const scene = withSteps([{ say: "x" }, { say: "y", show: ["b"] }], edited(poolScene(), (s) => ((s["parts"] as Json[])[1] as Json)["hidden"] = true));
    const engine = engineOf(scene);
    expect(engine.state(0).drawn.has("b.price")).toBe(false);
    expect(engine.state(1).drawn.has("b.price")).toBe(true);
    expect(engine.state(0).drawn.has("a.price")).toBe(true);
    const ghost = engineOf(poolScene());
    expect([4, 5, 6].map((step) => ghost.state(step).drawn.has("zero"))).toEqual([false, true, false]);
  });

  it("focus keeps the contents of a listed whole, part and rule bright (3.4, rule 2)", () => {
    const dimmed = (step: number, focus: string[], id: string) => engineOf(withStep(step, { focus })).state(step).emphasis.get(id);
    expect(dimmed(1, ["pool"], "b.price")).toBe("focused");
    expect(dimmed(1, ["a"], "a.value")).toBe("focused");
    expect(dimmed(1, ["a"], "b.value")).toBe("dimmed");
    expect(dimmed(3, ["rule"], "va")).toBe("focused");
    expect(dimmed(3, ["rule"], "a")).toBe("dimmed");
  });

});

describe("anatomy: a figure that changes shows its old text for the step", () => {
  const frameAt = (step: number, t: number) => {
    const engine = engineOf(invoiceScene());
    const timeline = schedule(engine.seeds(step), { kinds: engine.kinds });
    return engine.frame(step, t, timeline, "full");
  };

  it("at step 4 of the invoice calls.price, calls.value and total are changed, the rest are not", () => {
    const paint = frameAt(4, 800).paint;
    const struck = [...paint.texts].filter(([, entry]) => entry.struck !== null).map(([id]) => id).sort();
    expect(struck).toEqual(["calls.price", "calls.value", "total"]);
    expect(paint.texts.get("calls.price")?.struck?.text).toBe("$0.40 / call");
    expect(paint.texts.get("total")?.struck?.text).toBe("$480,124.40");
  });

  it("the struck text fades in over 300 ms from the middle of the action, and the new text cross-fades over 800", () => {
    expect(frameAt(4, 0).paint.texts.get("total")?.struck?.opacity).toBe(0);
    expect(frameAt(4, 400).paint.texts.get("total")?.struck?.opacity).toBe(0);
    expect(frameAt(4, 550).paint.texts.get("total")?.struck?.opacity).toBeCloseTo(0.5, 5);
    expect(frameAt(4, 700).paint.texts.get("total")?.struck?.opacity).toBe(1);
    expect(frameAt(4, 400).paint.texts.get("total")?.text.p).toBeCloseTo(clamp01(400 / 800), 5);
    expect(frameAt(4, 800).paint.texts.get("total")?.text.p).toBe(1);
  });

  it("the next step has no struck text of its own; the old ones leave from 0 over 300 ms", () => {
    const engine = engineOf(invoiceScene());
    expect([...frameAt(5, 800).paint.texts.values()].some((entry) => entry.struck !== null)).toBe(false);
    expect(engine.leaving(4, 0, "full").paint.texts.get("total")?.struck?.opacity).toBe(1);
    expect(engine.leaving(4, 150, "full").paint.texts.get("total")?.struck?.opacity).toBeCloseTo(0.5, 5);
    expect(engine.leaving(4, 300, "full").paint.texts.get("total")?.struck).toBeNull();
  });

  it("the old texts of step 4 are still drawn at the start of step 5 and fade out over 300 ms", () => {
    const early = frameAt(5, 100).paint.texts.get("total")?.struck;
    expect(early?.text).toBe("$480,124.40");
    expect(early?.opacity).toBeCloseTo(2 / 3, 5);
    expect(frameAt(5, 300).paint.texts.get("total")?.struck).toBeNull();
  });

  it("a figure returned to no text with null is changed to the dash, and the estimate reserves its old text beside it", () => {
    const scene = edited(poolScene(), (s) => {
      delete ((s["parts"] as Json[])[1] as Json)["price"];
      (((s["steps"] as Json[])[1] as Json)["figures"] = { "b.price": "$5" });
      (((s["steps"] as Json[])[2] as Json)["figures"] = { "b.price": null });
    });
    const engine = engineOf(scene);
    expect(engine.instance.changes("b.price")).toEqual([["$5", "—"]]);
    const timeline = schedule(engine.seeds(2), { kinds: engine.kinds });
    expect(engine.frame(2, 800, timeline, "full").paint.texts.get("b.price")?.struck?.text).toBe("$5");
  });

  it("a figure that is not drawn at the step before is not changed", () => {
    const scene = edited(invoiceScene(), (s) => (((s["parts"] as Json[])[0] as Json)["hidden"] = true));
    (((scene["steps"] as Json[])[3] as Json)["show"] = ["calls"]);
    (((scene["steps"] as Json[])[1] as Json)["focus"] = undefined);
    (((scene["steps"] as Json[])[1] as Json)["pulse"] = undefined);
    (((scene["steps"] as Json[])[1] as Json)["set"] = undefined);
    (((scene["steps"] as Json[])[3] as Json)["focus"] = undefined);
    const engine = engineOf(scene);
    const timeline = schedule(engine.seeds(3), { kinds: engine.kinds });
    expect(engine.frame(3, 800, timeline, "full").paint.texts.get("calls.price")?.struck).toBeNull();
  });

  it("a jump to a step shows the texts of that step, the evaluated rows and the outcomes", () => {
    const engine = engineOf(poolScene());
    const frame = engine.leaving(4, 1000, "full");
    expect(frame.paint.evaluated.get("rule")).toBe(1);
    expect(frame.paint.outcomes.get("decision")?.to).toBe("skip");
    expect(engine.frame(-1, 0, schedule([], { kinds: engine.kinds }), "full").paint.evaluated.get("rule")).toBe(0);
  });
});
