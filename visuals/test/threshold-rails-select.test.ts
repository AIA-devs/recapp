import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { example } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { edit, railsScene, withStep } from "./threshold-rails-fixtures.js";

const PRICE = "threshold-rails-price-source";
const CANARY = "threshold-rails-canary-rollout";
const RULE = "Rule at this step: a value must be ≥ the enter rail (100 k$) to qualify and ≥ the stay rail (50 k$) to stay qualified; a failed iteration";

function hiddenStay() {
  return withStep(0, { focus: ["enter"] }, edit((scene) => (((scene["rails"] as Record<string, unknown>[])[1] as Record<string, unknown>)["hidden"] = true), railsScene()));
}

describe("threshold-rails: payload and text (section 10)", () => {
  it("an iteration with a value: the number, its rail, the verdict and the standing after it", () => {
    const { element, item } = described(example(PRICE), "n2", 5);
    expect(item).toMatchObject({ id: "n2", type: "iteration", label: "N+2", value: 72, failed: null, unit: "k$", applied: "stay", meets: true, standing: "in", carried: null });
    expect(item.relations).toEqual([
      { role: "after", id: "n1", label: "N+1" },
      { role: "judged-against", id: "stay", label: "stay" },
    ]);
    expect(element.text).toContain('1. Iteration "N+2" (id n2), 72 k$, judged against rail "stay" (≥ 50 k$): meets it. Standing after it: source.');
    expect(element.text).toContain("   After: N+1.");
  });

  it("an iteration that does not meet its rail, under the old rule", () => {
    const { element, item } = described(example(PRICE), "n2", 3);
    expect(item).toMatchObject({ applied: "enter", meets: false, standing: "out" });
    expect(element.text).toContain('72 k$, judged against rail "enter" (≥ 100 k$): does not meet it. Standing after it: not a source.');
  });

  it("a failed iteration: the error and whether the standing was reset or kept", () => {
    const reset = described(example(PRICE), "n1", 3);
    expect(reset.item).toMatchObject({ value: null, failed: "read failed", unit: "k$", applied: null, meets: null, standing: "out", carried: "reset" });
    expect(reset.element.text).toContain('1. Iteration "N+1" (id n1), failed, "read failed". The standing was reset: not a source.');
    const kept = described(example(PRICE), "n1", 5);
    expect(kept.item).toMatchObject({ standing: "in", carried: "kept" });
    expect(kept.element.text).toContain('failed, "read failed". The standing was kept: source.');
    expect(kept.item.relations.map((r) => r.role)).toEqual(["after", "before"]);
  });

  it("a rail: its role and value, the iterations it is applied to", () => {
    const { element, item } = described(example(PRICE), "stay", 5);
    expect(item).toMatchObject({ id: "stay", type: "rail", role: "stay", value: 50, unit: "k$", appliesAt: ["n2"] });
    expect(item.relations).toEqual([{ role: "applies-at", id: "n2", label: "N+2" }]);
    expect(element.text).toContain('1. Rail "stay" (id stay), the stay rail: ≥ 50 k$. Applied at this step to: N+2.');
    const none = described(example(PRICE), "enter", 0);
    expect(none.item).toMatchObject({ appliesAt: [], relations: [] });
    expect(none.element.text).toContain('1. Rail "enter" (id enter), the enter rail: ≥ 100 k$. Not applied to any plotted iteration at this step. In focus.');
    expect(described(example(PRICE), "enter", 7).item).toMatchObject({ appliesAt: ["n0"] });
  });

  it("a ghost: beside its iteration, what would have happened otherwise", () => {
    const { element, item } = described(example(PRICE), "lost", 6);
    expect(item).toMatchObject({ id: "lost", type: "ghost", label: "token unpriced", sublabel: "its pools written down", of: "n2" });
    expect(item.relations).toEqual([{ role: "beside", id: "n2", label: "N+2" }]);
    expect(element.text).toContain('1. Ghost "token unpriced" (id lost), "its pools written down", beside iteration "N+2": what would have happened otherwise, not what happened. In focus.');
  });

  it("the sentence of the rule follows that of the example, and changes with the step", () => {
    const first = described(example(PRICE), "n0", 3).element.text.split("\n");
    expect(first[1]).toBe("This picture is marked as an example: its names and numbers show how it works and were not measured.");
    expect(first[2]).toBe(`${RULE} resets the standing.`);
    expect(described(example(PRICE), "n0", 5).element.text).toContain(`${RULE} keeps the standing.`);
    expect(described(example(CANARY), "keep", 5).element.text).not.toContain("marked as an example");
  });

  it("the rule names the stay rail only while it is drawn, and the signs follow better", () => {
    const one = hiddenStay();
    const text = described(withStep(3, { show: ["stay"] }, one), "n0", 3).element.text;
    expect(text).toContain("Rule at this step: a value must be ≥ the enter rail (100 k$) to qualify and ≥ the stay rail (50 k$) to stay qualified;");
    expect(described(one, "n0", 2).element.text).toContain("Rule at this step: a value must be ≥ the enter rail (100 k$) to qualify; a failed iteration resets the standing.");
    expect(described(example(CANARY), "w2", 5).element.text).toContain("Rule at this step: a value must be ≤ the enter rail (1 %) to qualify and ≤ the stay rail (2 %) to stay qualified; a failed iteration resets the standing.");
  });

  it("a judgement changes with the rail drawn: the stay rail hidden judges against enter", () => {
    const one = hiddenStay();
    const hidden = described(withStep(3, { carry: true }, one), "n2", 3);
    expect(hidden.item).toMatchObject({ applied: "enter", meets: false });
    const shown = described(withStep(3, { carry: true, show: ["stay"] }, one), "n2", 3);
    expect(shown.item).toMatchObject({ applied: "stay", meets: true });
  });

  it("the Tab order: rails, then the plotted iterations, then ghosts", () => {
    expect(order(example(PRICE), -1)).toEqual(["enter", "stay"]);
    expect(order(example(PRICE), 5)).toEqual(["enter", "stay", "n0", "n1", "n2"]);
    expect(order(example(PRICE), 6)).toEqual(["enter", "stay", "n0", "n1", "n2", "lost"]);
    expect(order(example(PRICE), 7)).toEqual(["enter", "stay", "n0", "n1", "n2", "n3"]);
  });

  it("an iteration that is not plotted is not described; a hidden ghost either", () => {
    const visual = visualOf(example(PRICE));
    expect(describeElement(visual, "n3", 5)).toBeNull();
    expect(describeElement(visual, "lost", 5)).toBeNull();
    expect(describeElement(visual, "n9", 5)).toBeNull();
  });

  for (const name of [PRICE, CANARY]) {
    it(`${name}: every drawn object has a payload that agrees with describeElement`, () => describesEveryObject(name));
  }
});

describe("threshold-rails: the viewer", () => {
  viewerChecks(() => example(PRICE), 5, "n2", "stay", "n3");
});

describe("threshold-rails: the agent", () => {
  agentChecks(() => example(PRICE), 5, "n2", "stay");
});
