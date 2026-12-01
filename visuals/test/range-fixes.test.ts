import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { schedule } from "../src/core/timeline.js";
import { estimateMeasure } from "../src/render/measure.js";
import { arrowRoute } from "../src/templates/range/arrow.js";
import type { RangeEngine } from "../src/templates/range/engine.js";
import { xOf } from "../src/templates/range/layout.js";
import { compare } from "../src/templates/range/numbers.js";
import type { RangeView } from "../src/templates/range/view.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { engineOf } from "./range-fixtures.js";

const CAMERA = { zoom: 1, fromZoom: 1, toZoom: 1, p: 1 };

function viewOf(engine: RangeEngine): RangeView {
  const host = new FakeHost(1280, 720);
  const view = engine.createView({ document: host.document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 });
  host.document.body.appendChild(view.element as unknown as Node);
  return view;
}

describe("range: the fixes of review round 1", () => {
  it("S2: a comparison exactly at its tolerance holds, one past it does not", () => {
    expect(compare(1.3, 1, 0.3, false, null)?.holds).toBe(true);
    expect(compare(1.4, 1, 0.3, false, null)?.holds).toBe(false);
    expect(compare(1.1, 1, 10, true, null)?.holds).toBe(true);
    expect(compare(1.11, 1, 10, true, null)?.holds).toBe(false);
    expect(compare(110, 100, 10, true, null)?.holds).toBe(true);
  });

  it.each([["range-pool-gap", 3], ["range-pool-gap", 4], ["range-request-timeouts", 4]] as [string, number][])("S1: %s step %i: below the top of the plot the arrow stays on its own side of the cursor", (name, step) => {
    const engine = engineOf(example(name));
    const view = viewOf(engine);
    const state = engine.state(step);
    const side = (["above", "below"] as const).find((s) => engine.state(step - 1).lasting.drains[s] === null && state.lasting.drains[s] !== null) ?? "above";
    const cursor = state.lasting.cursor as number;
    const route = arrowRoute(view.layout, engine.model, side, cursor, state.lasting.drains[side] as string, [], [], state.drawn);
    const line = xOf(view.layout.plot, cursor);
    for (const point of route?.points ?? []) if (point.y > view.layout.plot.area.y) expect(side === "above" ? point.x >= line : point.x <= line).toBe(true);
    view.destroy();
  });

  it("S3: a drained bar with a mark keeps the mark's outline", () => {
    const engine = engineOf(JSON.parse(readFileSync("test/fixtures/range/marks-statuses.json", "utf8")) as Json);
    const view = viewOf(engine);
    const timeline = schedule(engine.seeds(4), { kinds: engine.kinds });
    view.draw(engine.frame(4, timeline.runEnd, timeline, "full"), CAMERA);
    const band = view.element.querySelector('[data-id="m2"]');
    expect(band?.querySelector(".rv-chart-outline")?.getAttribute("d")).toBeTruthy();
    expect(band?.querySelector(".rv-range-drained")?.getAttribute("d")).toBeTruthy();
    view.destroy();
  });

  it("B3: a band label stays inside the plot area", () => {
    const engine = engineOf(JSON.parse(readFileSync("test/fixtures/review-range/edge-labels.json", "utf8")) as Json);
    const view = viewOf(engine);
    const area = view.layout.plot.area;
    for (const box of view.layout.plot.bands.values()) if (box.extent) {
      expect(box.extent.x).toBeGreaterThanOrEqual(area.x - 0.01);
      expect(box.extent.x + box.extent.width).toBeLessThanOrEqual(area.x + area.width + 0.01);
    }
    view.destroy();
  });
});
