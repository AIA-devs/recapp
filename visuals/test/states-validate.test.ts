import { describe, expect, it } from "vitest";
import { mountWithHost, validateVisual } from "../src/delivery.js";
import { validateScene } from "../src/scenes.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { visualOf } from "./selection-fixtures.js";
import { orderScene, withSteps } from "./states-fixtures.js";

const EXAMPLES = ["states-order-payment", "states-live-socket"];

function transitions(scene: Json): Json[] {
  return scene["transitions"] as Json[];
}

function statesOf(scene: Json): Json[] {
  return scene["states"] as Json[];
}

describe("states: the examples", () => {
  it.each(EXAMPLES)("%s passes validateScene with no warning, the size budget included", (name) => {
    expectClean(example(name));
  });

  it.each(EXAMPLES)("%s passes validateVisual and mounts", (name) => {
    const visual = visualOf(example(name));
    const result = validateVisual(visual);
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
    const host = new FakeHost(1280, 720);
    const mounted = mountWithHost(host, host.container(), visual, { theme: "light" });
    host.frame();
    const steps = (visual.steps as unknown[]).length;
    for (let step = 0; step < steps; step++) mounted.goTo(step, { animate: step % 2 === 0 });
    host.run(5000);
    mounted.destroy();
  });

  it("normalises: direction defaults to right, transitions to [], and a transition without id gets <from>-><to>", () => {
    const scene = orderScene();
    delete scene["direction"];
    const result = expectValid(scene);
    const value = result.value as unknown as Json;
    expect(value["direction"]).toBe("right");
    expect(transitions(value).map((t) => t["id"])).toEqual(["created->pending", "pending->paid", "pending->failed", "retry", "failed->cancelled", "wait"]);
    const bare = clone(scene);
    delete bare["transitions"];
    bare["steps"] = [{ at: "created" }];
    expect((expectValid(bare).value as unknown as Json)["transitions"]).toEqual([]);
  });
});

describe("states: validation errors of section 13, each with its hint", () => {
  it("start, from, to or at that names no state", () => {
    const scene = orderScene();
    scene["start"] = "creatd";
    const start = expectError(scene, "start", /^No state with id "creatd"\.$/);
    expect(start.hint).toBe('Did you mean "created"? States: created, pending, paid, failed, cancelled.');
    const bad = orderScene();
    (transitions(bad)[1] as Json)["to"] = "piad";
    expect(expectError(bad, "transitions[1].to", /No state with id "piad"/).hint).toBe('Did you mean "paid"? States: created, pending, paid, failed, cancelled.');
    const at = withSteps([{ at: "piad" }]);
    expect(expectError(at, "steps[0].at", /No state with id "piad"/).hint).toMatch(/^Did you mean "paid"\? States: /);
    const transition = withSteps([{ at: "retry" }]);
    expect(expectError(transition, "steps[0].at", /"retry" is a transition, not a state/).hint).toBe('"at" names a state. To move the token along "retry", write "via": ["retry"].');
  });

  it("two transitions with the same from and to, one without id", () => {
    const scene = orderScene();
    transitions(scene).push({ from: "pending", to: "pending", label: "refresh" });
    (transitions(scene)[5] as Json)["id"] = undefined;
    delete (transitions(scene)[5] as Json)["id"];
    const issue = expectError(scene, "transitions[5].id", /^Two transitions go from "pending" to "pending"\.$/);
    expect(issue.hint).toBe('Give each of them an "id", for example "wait" and "refresh".');
  });

  it('"at" and "via" in one step', () => {
    const issue = expectError(withSteps([{ at: "created" }, { at: "pending", via: ["created->pending"] }]), "steps[1]", /^The step has both "at" and "via"\.$/);
    expect(issue.hint).toBe('Use "via" to move along transitions, or "at" to put the token on a state.');
  });

  it('"via" is empty', () => {
    expect(expectError(withSteps([{ at: "created" }, { via: [] }]), "steps[1].via", /^"via" is empty\.$/).hint).toBe('List at least one transition, or use "at".');
  });

  it('"via" names a state', () => {
    const issue = expectError(withSteps([{ at: "created" }, { via: ["pending"] }]), "steps[1].via[0]", /^"via\[0\]" names "pending", a state\.$/);
    expect(issue.hint).toBe('"via" lists transitions. To put the token on "pending", write "at": "pending".');
  });

  it('"via" names no transition', () => {
    const issue = expectError(withSteps([{ at: "created" }, { via: ["created->pendng"] }]), "steps[1].via[0]", /^No transition with id "created->pendng"\.$/);
    expect(issue.hint).toMatch(/^Did you mean "created->pending"\? Transitions: created->pending, /);
  });

  it('"via" while the token is not on the picture', () => {
    const first = expectError(withSteps([{ via: ["created->pending"] }]), "steps[0].via", /^The token is not on any state before the first step\.$/);
    expect(first.hint).toBe('Put it on a state with "at" in an earlier step, or use "at" instead of "via" in this step.');
    expectError(withSteps([{ at: "created" }, { at: null }, { via: ["created->pending"] }]), "steps[2].via", /^The token is not on any state at the end of step 1\.$/);
  });

  it('"via" that does not start where the token is', () => {
    const issue = expectError(withSteps([{ at: "created" }, { at: "pending" }, { via: ["created->pending"] }]), "steps[2].via[0]", /^The token is on "pending" at the end of step 1, but "created->pending" leaves "created"\.$/);
    expect(issue.hint).toBe('The first transition must leave "pending". Transitions leaving it: pending->paid, pending->failed, wait.');
  });

  it('"via" that is not a chain', () => {
    const steps = [{ at: "created" }, { show: ["failed", "pending->failed", "retry", "failed->cancelled"] }, { via: ["created->pending", "pending->failed", "pending->paid"] }];
    const issue = expectError(withSteps(steps), "steps[2].via[2]", /^"via\[2\]" leaves "pending", but "via\[1\]" ends at "failed"\.$/);
    expect(issue.hint).toBe('Each transition must leave the state where the one before it ends. Transitions leaving "failed": retry, failed->cancelled.');
  });

  it('a transition in "via" that is not visible', () => {
    const steps = [{ at: "created" }, { at: "pending" }, { show: ["failed"] }, { via: ["pending->failed"] }, { show: ["pending->failed"] }];
    const issue = expectError(withSteps(steps), "steps[3].via[0]", /^Transition "pending->failed" is hidden at step 3\.$/);
    expect(issue.hint).toBe("Show it in this step or earlier. It becomes visible at step 4.");
  });

  it('"at" between two states that several visible transitions join', () => {
    const scene = orderScene();
    transitions(scene).push({ id: "again", from: "created", to: "pending", label: "again" });
    (transitions(scene)[0] as Json)["id"] = "checkout";
    const issue = expectError(withSteps([{ at: "created" }, { at: "pending" }], scene), "steps[1].at", /^Two visible transitions go from "created" to "pending": "checkout" and "again"\.$/);
    expect(issue.hint).toBe('Name the one the token takes with "via", for example "via": ["again"].');
    expectValid(withSteps([{ at: "created" }, { via: ["again"] }], scene));
  });

  it("the token's state is not visible: at the step that places it and at the step that hides it", () => {
    const placed = expectError(withSteps([{ at: "failed" }]), "steps[0].at", /^The token is on "failed", which is hidden at step 0\.$/);
    expect(placed.hint).toBe('Show "failed" in this step or earlier.');
    const hidden = expectError(withSteps([{ at: "paid" }, { hide: ["paid"] }]), "steps[1].hide[0]", /^The token is on "paid", which is hidden at step 1\.$/);
    expect(hidden.hint).toBe('Move the token first ("at", "via" or "at": null), or do not hide "paid".');
    expectValid(withSteps([{ at: "paid" }, { at: null, hide: ["paid"] }]));
  });

  it('"active" on a state and on a transition', () => {
    const state = expectError(withSteps([{ set: { paid: { status: "active" } } }]), "steps[0].set.paid.status", /^A state cannot have the status "active"\.$/);
    expect(state.hint).toBe('The token shows the current state. Move it with "at" or "via", or use "ok", "busy", "error" or "off".');
    const line = expectError(withSteps([{ set: { "pending->paid": { status: "active" } } }]), 'steps[0].set["pending->paid"].status', /^A transition cannot have the status "active"\.$/);
    expect(line.hint).toBe('The taken plate already shows the transition the token travels. Move the token with "via", or use "error" or "off".');
  });

  it("other patches a transition does not accept, with the hint listing what it accepts", () => {
    const badge = expectError(withSteps([{ set: { "pending->paid": { badge: "2" } } }]), 'steps[0].set["pending->paid"].badge', /has no "badge"/);
    expect(badge.hint).toBe("A transition accepts: status (idle, error, off), label.");
    expectError(withSteps([{ set: { "pending->paid": { status: "ok" } } }]), 'steps[0].set["pending->paid"].status', /cannot have the status "ok"/);
    expectValid(withSteps([{ set: { paid: { status: "ok", badge: "1", label: "Paid!", sublabel: "paid" }, "pending->paid": { status: "error", label: "declined" } } }]));
  });

  it("hard limits and unknown fields come from the schema", () => {
    const scene = orderScene();
    (statesOf(scene)[0] as Json)["kind"] = "service";
    expect(validateScene(scene).ok).toBe(false);
    expect(validateScene(withSteps([{ at: "created", tag: "x".repeat(25) }])).ok).toBe(false);
    const many = orderScene();
    many["states"] = Array.from({ length: 21 }, (_, i) => ({ id: `s${String(i)}`, label: `S${String(i)}` }));
    many["transitions"] = [];
    many["start"] = "s0";
    expect(validateScene(many).ok).toBe(false);
    const via = withSteps([{ at: "pending" }, { via: Array.from({ length: 9 }, () => "wait") }]);
    expect(validateScene(via).ok).toBe(false);
    expectValid(withSteps([{ at: "pending" }, { via: Array.from({ length: 8 }, () => "wait") }]));
  });

  it("a duplicate id across states and transitions", () => {
    const scene = orderScene();
    (transitions(scene)[5] as Json)["id"] = "paid";
    expectError(scene, "transitions[5].id", /The id "paid" is already used at states\[2\]/);
  });
});

describe("states: warnings of section 13", () => {
  it("a final state with a transition leaving it", () => {
    const scene = orderScene();
    transitions(scene).push({ from: "cancelled", to: "created", label: "reopen" });
    expect(expectWarning(scene, "transitions[6]").message).toBe('"cancelled" is final, but "cancelled->created" leaves it.');
  });

  it("a state that cannot be reached from the root", () => {
    const scene = orderScene();
    statesOf(scene).push({ id: "imported", label: "Imported" });
    transitions(scene).push({ from: "imported", to: "paid" });
    const warning = expectWarning(scene, "states[5]");
    expect(warning.message).toBe('"imported" cannot be reached from "created", so it is drawn after the last layer, as if it came last.');
    expect(warning.hint).toBe("Lead to it from an earlier state, or begin the scene at a state from which every state can be reached.");
  });

  it("more layers than the direction takes, and a crowded layer", () => {
    const chain = (n: number, direction: string): Json => ({
      ...orderScene(),
      direction,
      start: "s0",
      states: Array.from({ length: n }, (_, i) => ({ id: `s${String(i)}`, label: `S${String(i)}` })),
      transitions: Array.from({ length: n - 1 }, (_, i) => ({ from: `s${String(i)}`, to: `s${String(i + 1)}` })),
      steps: [{ at: "s0" }],
    });
    expect(expectWarning(chain(6, "right"), "states", /layers/).message).toBe('The scene has 6 layers; with "right" more than 4 make the text small when the whole scene is shown.');
    expect(expectWarning(chain(6, "right"), "states", /layers/).hint).toBe('Use "direction": "down", which takes up to 6, or split the life into two scenes.');
    expect(validateScene(chain(6, "down")).warnings.filter((w) => /layers/.test(w.message))).toEqual([]);
    const fan = (direction: string): Json => ({
      ...orderScene(),
      direction,
      start: "review",
      states: [{ id: "review", label: "Review" }, ...["approved", "rejected", "withdrawn", "stale", "duplicate", "spam"].map((id) => ({ id, label: id }))],
      transitions: ["approved", "rejected", "withdrawn", "stale", "duplicate", "spam"].map((to) => ({ from: "review", to })),
      steps: [{ at: "review" }],
    });
    const crowded = expectWarning(fan("right"), "states[1]", /stand in one column/);
    expect(crowded.message).toBe('"approved", "rejected", "withdrawn", "stale", "duplicate" and "spam" stand in one column, because each is one transition from "review"; with "right" more than 5 states in one column make the text small.');
    const row = expectWarning(fan("down"), "states[1]", /stand in one row/);
    expect(row.message).toContain('with "down" more than 3 states in one row');
    expect(row.hint).toContain('or use "direction": "right", which takes 5');
    expect(expectWarning(fan("right"), "states[0]", /lines end on the right side of "review"/).message).toBe('Six lines end on the right side of "review"; the state grows to hold them and the scene gets smaller.');
  });

  it("the estimated size over the budget names the measure", () => {
    const wide: Json = {
      ...orderScene(),
      start: "a",
      states: ["a", "b", "c", "d"].map((id) => ({ id, label: `${id.toUpperCase()} state with a very long label for the size budget`.slice(0, 58) })),
      transitions: [
        { from: "a", to: "b", label: "a very long transition label" },
        { from: "b", to: "c", label: "a very long transition label" },
        { from: "c", to: "d", label: "a very long transition label" },
      ],
      steps: [{ at: "a" }],
    };
    const warning = expectWarning(wide, "", /^At "all" the picture would be \d+ label sizes wide \(the budget is 110\)/);
    expect(warning.hint).toMatch(/Shorten the labels of states and transitions and the item/);
  });

  it('"at" that jumps because the joining transition is hidden', () => {
    const steps = [{ at: "created" }, { at: "pending" }, { show: ["failed"], at: "failed" }];
    const warning = expectWarning(withSteps(steps), "steps[2].at");
    expect(warning.message).toBe('The token jumps from "pending" to "failed" because "pending->failed" is hidden at step 2.');
    expect(warning.hint).toBe("Show it to make the token travel along it.");
  });

  it('"start" without a step that puts the token on the picture', () => {
    expect(expectWarning(withSteps([{ say: "Nothing moves." }]), "start").message).toBe('"start" is "created", but no step has "at" or "via", so the token is never drawn.');
  });

  it("a tag set while the token is not on the picture", () => {
    expect(expectWarning(withSteps([{ tag: "attempt 2" }, { at: "created" }]), "steps[0].tag").message).toBe('The tag "attempt 2" is set at step 0, but the token is not on the picture there, so it is not drawn.');
  });

  it("text lengths use this template's lower limits", () => {
    const scene = orderScene();
    (statesOf(scene)[0] as Json)["label"] = "Created at checkout";
    expect(expectWarning(scene, "states[0].label").message).toBe("The label is 19 characters long; up to 16 reads best.");
    expect(expectWarning(withSteps([{ at: "created", set: { paid: { label: "Paid by the customer" } } }]), "steps[0].set.paid.label").message).toBe("The label is 20 characters long; up to 16 reads best.");
    expect(expectWarning(withSteps([{ at: "created", tag: "attempt 2 of 9" }]), "steps[0].tag").message).toBe("The tag is 14 characters long; up to 12 reads best.");
    const item = orderScene();
    item["item"] = "Order of the customer";
    expectWarning(item, "item", /up to 16 reads best/);
  });
});
