import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import type { Json } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, rig, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { orderScene, withSteps } from "./states-fixtures.js";

function scene(): Json {
  return withSteps([
    { part: "Checkout", at: "created" },
    { at: "pending", tag: "attempt 2", set: { "pending->paid": { label: "charge ok!" } }, mark: { wait: "added" }, callout: [{ at: "wait", text: "Polls" }] },
    { via: ["wait"], focus: ["pending"] },
    { at: null },
  ]);
}

describe("states: payload and text (section 9)", () => {
  it("a state where the token is: start, final, current, tag, relations and the sentences after the focus sentence", () => {
    const { element, item } = described(scene(), "pending", 1);
    expect(item).toMatchObject({ id: "pending", type: "state", label: "Awaiting payment", sublabel: "payment_pending", final: false, start: false, current: true, tag: "attempt 2" });
    expect(item.relations).toEqual([
      { role: "leads-to", id: "paid", label: "Paid", via: "pending->paid", viaLabel: "charge ok!" },
      { role: "leads-to", id: "pending", label: "Awaiting payment", via: "wait", viaLabel: "wait" },
      { role: "reached-from", id: "created", label: "Created", via: "created->pending", viaLabel: "checkout" },
      { role: "reached-from", id: "pending", label: "Awaiting payment", via: "wait", viaLabel: "wait" },
    ]);
    expect(element.text).toBe(
      [
        'The viewer selected 1 object in the picture "An order" (states), at step 2 of 4, chapter "Checkout".',
        '1. State "Awaiting payment" (id pending), "payment_pending". The token "Order 7" (attempt 2) is here now.',
        "   Leads to: Paid (charge ok!), Awaiting payment (wait).",
        "   Reached from: Created (checkout), Awaiting payment (wait).",
      ].join("\n"),
    );
  });

  it("the start and a final state, and a state the token is not on", () => {
    const start = described(scene(), "created", 0);
    expect(start.item).toMatchObject({ start: true, final: false, current: true, tag: null });
    expect(start.element.text).toContain('1. State "Created" (id created). Start state. The token "Order 7" is here now.');
    const final = described(scene(), "cancelled", 1);
    expect(final.item).toMatchObject({ final: true, current: false, tag: null });
    expect(final.element.text).toContain('1. State "Cancelled" (id cancelled). Final state.');
    expect(final.item.relations).toEqual([]);
    expect(described(scene(), "paid", 1).element.text).toContain("   Note: The charge went through.");
  });

  it("a transition: from and to, taken at this step, its focus and mark, the label without its own", () => {
    const taken = described(scene(), "wait", 2);
    expect(taken.item).toMatchObject({ id: "wait", type: "transition", label: "wait", from: "pending", to: "pending", taken: true });
    expect(taken.item.relations).toEqual([
      { role: "from", id: "pending", label: "Awaiting payment" },
      { role: "to", id: "pending", label: "Awaiting payment" },
    ]);
    expect(taken.element.text).toContain('1. Transition "wait" (id wait). Marked as added. In focus. Taken at this step.');
    expect(taken.element.text).toContain("   From: Awaiting payment. To: Awaiting payment.");
    const moved = described(scene(), "created->pending", 1);
    expect(moved.item.taken).toBe(true);
    expect(described(scene(), "created->pending", 2).item).toMatchObject({ taken: false, state: { emphasis: "dimmed" } });
    expect(described(scene(), "pending->paid", 2).item.state.emphasis).toBe("dimmed");
    const plain = withSteps([{ at: "created" }]);
    (plain["transitions"] as Json[])[1] = { from: "pending", to: "paid" };
    expect(described(plain, "pending->paid", 0).item.label).toBe("Awaiting payment → Paid");
  });

  it("without item the token sentence has no name; the callout of the step is listed", () => {
    const plain = scene();
    delete plain["item"];
    expect(described(plain, "pending", 1).element.text).toContain('1. State "Awaiting payment" (id pending), "payment_pending". The token (attempt 2) is here now.');
    expect(described(scene(), "wait", 1).element.text).toContain('   Callout: "Polls".');
  });

  it("Tab order: states in states order, then transitions; hidden ones are not described", () => {
    expect(order(scene(), 0)).toEqual(["created", "pending", "paid", "cancelled", "created->pending", "pending->paid", "wait"]);
    expect(describeElement(visualOf(scene()), "failed", 1)).toBeNull();
    expect(describeElement(visualOf(scene()), "pending->failed", 1)).toBeNull();
    expect(describeElement(visualOf(scene()), "ghost", 1)).toBeNull();
  });
});

describe("states: every object of the examples is described at every step where it is drawn", () => {
  it.each(["states-order-payment", "states-live-socket"])("%s", (name) => {
    describesEveryObject(name);
  });
});

describe("states: the viewer", () => {
  agentChecks(scene, 1, "pending", "pending->paid");
  viewerChecks(scene, 1, "pending", "pending->paid", "failed");
});

describe("states: selection on a step change", () => {
  it("the selection follows the token, and drops a state the step hides", () => {
    const steps = withSteps([{ at: "created" }, { at: "pending" }, { at: null, hide: ["paid"] }]);
    const r = rig(steps, 0);
    r.viz.select(["created", "paid"]);
    expect(r.viz.getSelection()?.items[0]?.["current"]).toBe(true);
    void r.viz.setStep(1, { animate: false });
    expect(r.viz.getSelection()?.items[0]?.["current"]).toBe(false);
    void r.viz.setStep(2, { animate: false });
    expect(r.viz.getSelection()?.items.map((item) => item.id)).toEqual(["created"]);
    expect(orderScene()["template"]).toBe("states");
  });
});
