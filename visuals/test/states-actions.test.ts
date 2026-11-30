import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { kindOrder } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { orderScene, statesEngine, withSteps } from "./states-fixtures.js";

function rows(input: unknown, step: number): string[] {
  return (listSteps(input)[step]?.actions ?? []).map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

describe("states: the action kinds move, place and tag", () => {
  it("come between token and the table kinds, in the order move, place, tag", () => {
    const kinds = statesEngine(orderScene()).kinds;
    const reference = kindOrder();
    expect(kinds.get("move")).toBeGreaterThan(reference.get("token") ?? Infinity);
    expect(kinds.get("place")).toBe((kinds.get("move") ?? 0) + 1);
    expect(kinds.get("tag")).toBe((kinds.get("place") ?? 0) + 1);
    expect(kinds.get("insert")).toBeGreaterThan(kinds.get("tag") ?? Infinity);
  });

  it("a step with at and exactly one visible transition between the states is a move, not a place", () => {
    const scene = withSteps([{ at: "created" }, { at: "pending" }, { at: "paid" }]);
    expect(rows(scene, 1)).toEqual(["move [created->pending] 0+1200"]);
    expect(rows(scene, 2)).toEqual(["move [pending->paid] 0+1200"]);
  });

  it("a hidden transition makes the same step a place at T1, and showing it in the step makes it a move after the appear", () => {
    const scene = orderScene();
    ((scene["transitions"] as Json[])[1] as Json)["hidden"] = true;
    expect(rows(withSteps([{ at: "pending" }, { at: "paid" }], scene), 1)).toEqual(["place [paid] 0+800"]);
    expect(rows(withSteps([{ at: "pending" }, { show: ["pending->paid"], at: "paid" }], scene), 1)).toEqual(["appear:pending->paid [pending->paid] 0+800", "move [pending->paid] 800+1200"]);
  });

  it("a route of r transitions lasts 1200 r, the tag waits for it, and a change of tag alone starts at T1", () => {
    const scene = withSteps([{ at: "created" }, { via: ["created->pending", "wait", "wait"], tag: "attempt 2" }, { tag: "attempt 3" }]);
    expect(rows(scene, 1)).toEqual(["move [created->pending,wait,wait] 0+3600", "tag [] 3600+300"]);
    expect(listSteps(scene)[1]?.minMs).toBe(3900);
    expect(rows(scene, 2)).toEqual(["tag [] 0+300"]);
  });

  it("with reduced motion the move is one 200 ms fade and the step ends once it has", async () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), example("states-order-payment"), { step: -1, motion: "reduced" });
    host.frame();
    void viz.setStep(4);
    host.run(400);
    const done = viz.setStep(5);
    host.run(1200);
    expect(await done).toEqual({ completed: true });
    expect(viz.steps[5]?.minMs).toBe(2700);
    viz.destroy();
  });

  it("retime moves the move, and the waiting changes and the tag follow it", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), example("states-order-payment"), { step: -1 });
    viz.retime(5, { move: 500 });
    const actions = viz.steps[5]?.actions ?? [];
    expect(actions.find((a) => a.id === "move")?.start).toBe(500);
    expect(actions.find((a) => a.id === "pulse:failed")?.start).toBe(1700);
    expect(actions.find((a) => a.id === "tag")?.start).toBe(2900);
    expect(viz.steps[5]?.minMs).toBe(3200);
    viz.destroy();
  });
});
