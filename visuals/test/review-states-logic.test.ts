// Review V10 of the states template, round 1: the logic against visuals/spec/states.md and SPEC.
// B1 fails; the other blocks pass and pin what was checked: the worked timings of section 14, the waiting
// changes of section 8.3 on the state a route starts from, and the hints of section 13.
// See visuals/reviews/V10-states-round-1.md.
import { describe, expect, it } from "vitest";
import { EXAMPLE_SENTENCE } from "../src/core/selection.js";
import { listSteps, validateScene } from "../src/scenes.js";
import { estimateStatesSize } from "../src/templates/states/budget.js";
import { clone, example, type Json } from "./helpers.js";
import { described, rig } from "./selection-rig.js";

function illustrative(input: Json): Json {
  const copy = clone(input);
  copy["illustrative"] = true;
  return copy;
}

function sizeOf(input: Json): { width: number; height: number } {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return estimateStatesSize(result.value as never);
}

function actions(input: Json, step: number): string[] {
  const info = listSteps(input)[step];
  if (!info) throw new Error(`no step ${String(step)}`);
  return info.actions.map((action) => `${action.id} ${String(action.start)}+${String(action.duration)}`);
}

describe("review V10 states, B1: an illustrative scene is marked as an example (SPEC 4, 3.9, 10 and 13 \"The example chip\")", () => {
  it("the chip is drawn at every step, step −1 included", () => {
    const scene = illustrative(example("states-order-payment"));
    for (const step of [-1, 0, 8]) expect(rig(scene, step).root.querySelectorAll(".rv-example-chip").length, `step ${String(step)}`).toBe(1);
  });

  it("the selection says so, in the payload and in the text", () => {
    const { element } = described(illustrative(example("states-order-payment")), "pending", 2);
    expect(element.payload.illustrative).toBe(true);
    expect(element.text).toContain(EXAMPLE_SENTENCE);
  });

  it("the size estimate counts the title band of at least 2.9 and the chip beside the longest title (SPEC 3.9)", () => {
    const plain = clone(example("states-order-payment"));
    for (const step of plain["steps"] as Json[]) delete step["title"];
    const marked = illustrative(plain);
    expect(sizeOf(marked).height - sizeOf(plain).height).toBeCloseTo(2.9, 6);
    const titled = clone(example("states-order-payment"));
    ((titled["steps"] as Json[])[4] as Json)["title"] = "x".repeat(100);
    titled["illustrative"] = true;
    expect(sizeOf(titled).width).toBeGreaterThanOrEqual(0.55 * 100 + 6.25 + 6.2);
  });
});

describe("review V10 states: the worked timings of section 14 (pass)", () => {
  it("states-order-payment steps[4]: the token jumps after what appears; minMs 1600", () => {
    expect(actions(example("states-order-payment"), 4)).toContain("place 800+800");
    expect(listSteps(example("states-order-payment"))[4]?.minMs).toBe(1600);
  });

  it("states-order-payment steps[5]: a move of two segments, the pulse waits for segment 0, the tag for the move", () => {
    expect(actions(example("states-order-payment"), 5)).toEqual(["focus 0+800", "callout:0 0+300", "move 0+2400", "pulse:failed 1200+300", "tag 2400+300"]);
  });

  it("states-live-socket steps[4] and steps[8]", () => {
    expect(listSteps(example("states-live-socket"))[4]?.minMs).toBe(3900);
    expect(actions(example("states-live-socket"), 8)).toEqual(["camera 0+800", "set:offline 800+800", "move 800+2400", "set:open 3200+300"]);
  });

  it("section 8.3: a set on the state the route starts from waits when a later segment ends there", () => {
    const input = clone(example("states-order-payment"));
    ((input["steps"] as Json[])[5] as Json)["set"] = { pending: { badge: "again" } };
    expect(actions(input, 5)).toContain("set:pending 2400+300");
  });
});

describe("review V10 states: the hints of section 13 (pass)", () => {
  it("status active on a state and on a transition", () => {
    const input = clone(example("states-order-payment"));
    ((input["steps"] as Json[])[2] as Json)["set"] = { pending: { status: "active" }, "pending->paid": { status: "active" } };
    const result = validateScene(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.map((issue) => issue.hint)).toEqual([
      "The token shows the current state. Move it with \"at\" or \"via\", or use \"ok\", \"busy\", \"error\" or \"off\".",
      "The taken plate already shows the transition the token travels. Move the token with \"via\", or use \"error\" or \"off\".",
    ]);
  });

  it("via that does not start where the token is", () => {
    const input = clone(example("states-order-payment"));
    ((input["steps"] as Json[])[3] as Json)["via"] = ["created->pending"];
    const result = validateScene(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.message).toBe("The token is on \"pending\" at the end of step 2, but \"created->pending\" leaves \"created\".");
    expect(result.issues[0]?.hint).toBe("The first transition must leave \"pending\". Transitions leaving it: pending->paid, old-cancel, pending->failed.");
  });
});
