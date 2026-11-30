import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SIZE_BUDGET } from "../src/core/limits.js";
import { PICTURE } from "../src/core/picture.js";
import { TEXT } from "../src/render/fonts.js";
import { titleInset } from "../src/render/hud-layout.js";
import { validateScene } from "../src/scenes.js";
import { estimateStatesSize, statesSizeInLabels } from "../src/templates/states/budget.js";
import { computeStatesLayout } from "../src/templates/states/layout.js";
import { StatesModel } from "../src/templates/states/model.js";
import type { StatesScene } from "../src/templates/states/types.js";
import { estimateMeasure } from "../src/render/measure.js";
import { example, examplesDir, type Json } from "./helpers.js";
import { orderScene } from "./states-fixtures.js";

function scene(input: unknown): StatesScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as StatesScene;
}

function layoutSize(value: StatesScene): { width: number; height: number } {
  return computeStatesLayout(new StatesModel(value), estimateMeasure).bounds;
}

function fixture(name: string): StatesScene {
  return scene(JSON.parse(readFileSync(join(examplesDir, "..", "test", "fixtures", "states", `${name}.json`), "utf8")) as unknown);
}

function drawnLabel(value: StatesScene): number {
  const layout = layoutSize(value);
  const titles = value.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const top = titleInset(titles, PICTURE.width, estimateMeasure);
  const zoom = Math.min((PICTURE.width - 2 * PICTURE.pad) / layout.width, (PICTURE.height - top - 2 * PICTURE.pad) / layout.height, PICTURE.maxScale);
  return TEXT.label.size * zoom;
}

const NAMES = ["states-order-payment", "states-live-socket", "bare-right", "deploy-right", "illustration-down", "illustration-right", "trial-export", "upload-down"];

describe("states: the size at \"all\" is what the layout draws in 1280 by 720, in the units of the budget (SPEC 3.9)", () => {
  it.each(NAMES)("%s: the estimate is over the budget exactly when the labels are drawn under 11 px", (name) => {
    const value = name.startsWith("states-") ? scene(example(name)) : fixture(name);
    const size = statesSizeInLabels(value);
    const over = size.width > SIZE_BUDGET.width || size.height > SIZE_BUDGET.height;
    const label = drawnLabel(value);
    if (over) expect(label, name).toBeLessThan(PICTURE.minText + 1e-6);
    else expect(label, name).toBeGreaterThanOrEqual(PICTURE.minText - 1e-6);
  });

  it("a layout drawn at exactly 11 px is exactly at the budget: 1280 px of picture are 110 label sizes", () => {
    const value = scene(example("states-order-payment"));
    const width = layoutSize(value).width;
    const picture = (width * (PICTURE.minText / TEXT.label.size) + 2 * PICTURE.pad) / PICTURE.width;
    expect(statesSizeInLabels(value).width).toBeCloseTo(picture * SIZE_BUDGET.width, 6);
  });

  it("a callout reserves nothing: the picture is as wide with or without one", () => {
    const plain: Json = { ...orderScene(), steps: [{ at: "created", title: "x".repeat(61) }] };
    const estimate = statesSizeInLabels(scene(plain));
    const callout = statesSizeInLabels(scene({ ...plain, steps: [{ at: "created", title: "x".repeat(61), callout: [{ at: "created", text: "here" }] }] }));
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
});
