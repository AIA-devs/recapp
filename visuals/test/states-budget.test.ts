import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { estimateStates, estimateStatesSize } from "../src/templates/states/budget.js";
import { computeStatesLayout } from "../src/templates/states/layout.js";
import { StatesModel } from "../src/templates/states/model.js";
import type { StatesScene } from "../src/templates/states/types.js";
import { estimateMeasure } from "../src/render/measure.js";
import { example, type Json } from "./helpers.js";
import { orderScene } from "./states-fixtures.js";

function scene(input: unknown): StatesScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as StatesScene;
}

describe("states: the size at \"all\" (section 7.4), with the runtime's padding and the step title (SPEC 3.9)", () => {
  it("states-order-payment, by hand", () => {
    const estimate = estimateStates(scene(example("states-order-payment")));
    expect(estimate.token).toBeCloseTo(10.65, 6);
    expect(estimate.states.get("pending")).toEqual({ width: expect.closeTo(11.2, 6) as unknown, height: expect.closeTo(3.8, 6) as unknown, before: 2.6 });
    expect(estimate.plates.get("old-cancel")).toBeCloseTo(8.35, 6);
    expect(estimate.spaces.map((s) => Number(s.toFixed(2)))).toEqual([8, 10.75, 10.75]);
    expect(estimate.band).toBe(0);
    expect(estimate.width).toBeCloseTo(77.25 + 16.6, 6);
    expect(estimate.height).toBeCloseTo(30.9, 6);
    expect(estimate.title).toBe(2.9);
    expect(estimate.pictureWidth).toBeCloseTo(77.25 + 16.6 + 6.2, 6);
    expect(estimate.pictureHeight).toBeCloseTo(30.9 + 6.0 + 2.9, 6);
  });

  it("states-live-socket, by hand", () => {
    const estimate = estimateStates(scene(example("states-live-socket")));
    expect(estimate.token).toBeCloseTo(16.7, 6);
    expect(estimate.band).toBeCloseTo(1.2, 6);
    expect(estimate.spaces.map((s) => Number(s.toFixed(2)))).toEqual([4, 4, 4]);
    expect(estimate.width).toBeCloseTo(58.9 + 16.6, 6);
    expect(estimate.height).toBeCloseTo(30.5, 6);
    expect(estimate.pictureWidth).toBeCloseTo(58.9 + 16.6 + 6.2, 6);
    expect(estimate.pictureHeight).toBeCloseTo(30.5 + 6.0 + 2.9, 6);
  });

  it("a state grows for the ends on its sides, and is never taller than wide", () => {
    const input: Json = {
      ...orderScene(),
      start: "hub",
      states: [{ id: "hub", label: "Hub" }, ...["a", "b", "c", "d", "e"].map((id) => ({ id, label: id }))],
      transitions: ["a", "b", "c", "d", "e"].map((to) => ({ from: "hub", to })),
      steps: [{ at: "hub" }],
    };
    const hub = estimateStates(scene(input)).states.get("hub");
    expect(hub?.height).toBeCloseTo(5.5, 6);
    expect(hub?.width).toBeCloseTo(5.5, 6);
  });

  it("the token without item and tag is 2.2 wide; a callout adds 16.6; a long title adds 4.5", () => {
    const plain: Json = { ...orderScene(), steps: [{ at: "created", title: "x".repeat(61) }] };
    delete plain["item"];
    const estimate = estimateStates(scene(plain));
    expect(estimate.token).toBe(2.2);
    expect(estimate.title).toBe(4.5);
    const callout = estimateStates(scene({ ...plain, steps: [{ at: "created", callout: [{ at: "created", text: "here" }] }] }));
    expect(callout.width - estimate.width).toBeCloseTo(16.6, 6);
  });

  it("the estimate handed to the budget is rounded to two decimals, half away from zero (SPEC 3.9)", () => {
    for (const name of ["states-order-payment", "states-live-socket"]) {
      const value = scene(example(name));
      const raw = estimateStates(value);
      const size = estimateStatesSize(value);
      expect(size.width, name).toBe(Math.round(raw.pictureWidth * 100) / 100);
      expect(size.height, name).toBe(Math.round(raw.pictureHeight * 100) / 100);
    }
  });

  it("the warning's advice follows the direction", () => {
    const right = estimateStatesSize(scene(example("states-order-payment")));
    expect(right.narrower).toMatch(/use "direction": "down" for a long life/);
    const down = estimateStatesSize(scene(example("states-live-socket")));
    expect(down.lower).toMatch(/"direction": "right"/);
  });

  it("the picture this build draws for the examples is no larger than the estimate allows: labels stay at 11 px or more at \"all\" in 1280 by 720", () => {
    for (const name of ["states-order-payment", "states-live-socket"]) {
      const value = scene(example(name));
      const layout = computeStatesLayout(new StatesModel(value), estimateMeasure);
      const title = estimateStates(value).title * 13;
      const zoom = Math.min((1280 - 72) / layout.bounds.width, (720 - 72 - title) / layout.bounds.height, 1.35);
      expect(13 * zoom, name).toBeGreaterThanOrEqual(11);
    }
  });
});
