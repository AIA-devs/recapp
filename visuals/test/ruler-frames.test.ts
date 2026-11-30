import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { example, type Json } from "./helpers.js";
import { engineOf, frameAt, rulerScene, timelineOf, viewOf, withStep } from "./ruler-fixtures.js";

const SCENES: [string, () => Json][] = [
  ["replay-window", () => example("ruler-replay-window")],
  ["log-buffer", () => example("ruler-log-buffer")],
  ...readdirSync("test/fixtures/ruler").map((file): [string, () => Json] => [file.replace(".json", ""), () => JSON.parse(readFileSync(`test/fixtures/ruler/${file}`, "utf8")) as Json]),
];

const CAMERA = { zoom: 1, fromZoom: 1, toZoom: 1, p: 1 };

describe.each(SCENES)("ruler view: %s", (_name, make) => {
  it("draws every step at every moment, in both motions, without throwing", () => {
    const engine = engineOf(make());
    const view = viewOf(engine);
    view.draw(engine.frame(-1, 0, timelineOf(engine, 0), "full"), CAMERA);
    for (const motion of ["full", "reduced"] as const) {
      for (let step = 0; step < engine.stepCount; step++) {
        const end = timelineOf(engine, step, motion).runEnd;
        for (const fraction of [0, 0.3, 0.6, 1, 1.5]) view.draw(frameAt(engine, step, Math.round(end * fraction), motion), CAMERA);
        view.draw(engine.leaving(step, 100, motion), CAMERA);
      }
    }
    expect(view.element.querySelectorAll("[data-id]").length).toBeGreaterThan(0);
  });

  it("gives the runtime geometry for every drawn object at every step", () => {
    const engine = engineOf(make());
    const view = viewOf(engine);
    for (let step = -1; step < engine.stepCount; step++) {
      const state = engine.state(step);
      const shapes = view.shapes({ step, frame: null });
      expect(new Set(shapes.map((shape) => shape.id))).toEqual(new Set([...state.drawn]));
      for (const id of state.drawn) {
        const anchor = view.anchor(id, { step, frame: null });
        expect(anchor, `${id} at step ${String(step)}`).toBeDefined();
        expect(anchor?.width).toBeGreaterThan(0);
      }
    }
  });
});

describe("ruler: loops and busy", () => {
  it("a pulse or a busy window keeps the clock running, a still step does not", () => {
    const pulsing = engineOf(withStep(1, { pulse: ["replay"] }));
    expect(frameAt(pulsing, 1, 100).loops).toBe(true);
    expect(frameAt(pulsing, 1, 100, "reduced").loops).toBe(false);
    expect(frameAt(engineOf(rulerScene()), 2, 100).loops).toBe(false);
    const busy = engineOf(withStep(1, { set: { replay: { status: "busy" } } }));
    expect(frameAt(busy, 1, 400).loops).toBe(true);
    expect(frameAt(busy, 1, 400).busyPhase).toBeCloseTo(400 / 1200, 9);
  });
});
