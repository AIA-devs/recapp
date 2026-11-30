import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { estimateStatesSize, statesSizeInLabels } from "../src/templates/states/budget.js";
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

function layoutSize(value: StatesScene): { width: number; height: number } {
  return computeStatesLayout(new StatesModel(value), estimateMeasure).bounds;
}

describe("states: the size at \"all\" is the layout's, with the runtime's padding and the step title (SPEC 3.9)", () => {
  it.each(["states-order-payment", "states-live-socket"])("%s: the layout's bounds in label sizes + 6.2 and 6.0 + the title band of 2.9", (name) => {
    const value = scene(example(name));
    const size = statesSizeInLabels(value);
    const bounds = layoutSize(value);
    expect(size.title).toBe(2.9);
    expect(size.width).toBeCloseTo(bounds.width / 13 + 6.2, 6);
    expect(size.height).toBeCloseTo(bounds.height / 13 + 6 + 2.9, 6);
  });

  it("a callout reserves nothing: the picture is as wide with or without one", () => {
    const plain: Json = { ...orderScene(), steps: [{ at: "created", title: "x".repeat(61) }] };
    const estimate = statesSizeInLabels(scene(plain));
    expect(estimate.title).toBe(4.5);
    const callout = statesSizeInLabels(scene({ ...plain, steps: [{ at: "created", callout: [{ at: "created", text: "here" }] }] }));
    expect(callout.width).toBe(estimate.width);
  });

  it("a state with five ends on its side is drawn taller and as wide as it is tall", () => {
    const input: Json = {
      ...orderScene(),
      start: "hub",
      states: [{ id: "hub", label: "Hub" }, ...["a", "b", "c", "d", "e"].map((id) => ({ id, label: id }))],
      transitions: ["a", "b", "c", "d", "e"].map((to) => ({ from: "hub", to })),
      steps: [{ at: "hub" }],
    };
    const states = computeStatesLayout(new StatesModel(scene(input)), estimateMeasure).states;
    const hub = states.get("hub")?.rect;
    expect(hub?.height).toBeGreaterThan(states.get("a")?.rect.height ?? Infinity);
    expect(hub?.width).toBeGreaterThanOrEqual(hub?.height ?? Infinity);
  });

  it("the estimate handed to the budget is rounded to two decimals, half away from zero (SPEC 3.9)", () => {
    for (const name of ["states-order-payment", "states-live-socket"]) {
      const value = scene(example(name));
      const raw = statesSizeInLabels(value);
      const size = estimateStatesSize(value);
      expect(size.width, name).toBe(Math.round(raw.width * 100) / 100);
      expect(size.height, name).toBe(Math.round(raw.height * 100) / 100);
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
      const layout = layoutSize(value);
      const title = statesSizeInLabels(value).title * 13;
      const zoom = Math.min((1280 - 72) / layout.width, (720 - 72 - title) / layout.height, 1.35);
      expect(13 * zoom, name).toBeGreaterThanOrEqual(11);
    }
  });
});
