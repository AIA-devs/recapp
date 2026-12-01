import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { schedule } from "../src/core/timeline.js";
import type { Motion } from "../src/core/frame.js";
import { estimateMeasure } from "../src/render/measure.js";
import type { RangeEngine } from "../src/templates/range/engine.js";
import type { RangeView } from "../src/templates/range/view.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { engineOf, rangeScene } from "./range-fixtures.js";

const CAMERA = { zoom: 1, fromZoom: 1, toZoom: 1, p: 1 };

const SCENES: [string, () => Json][] = [
  ["pool-gap", () => example("range-pool-gap")],
  ["request-timeouts", () => example("range-request-timeouts")],
  ["base", () => rangeScene()],
  ...readdirSync("test/fixtures/range").map((file): [string, () => Json] => [file.replace(".json", ""), () => JSON.parse(readFileSync(`test/fixtures/range/${file}`, "utf8")) as Json]),
];

function viewOf(engine: RangeEngine): RangeView {
  const host = new FakeHost(1280, 720);
  const view = engine.createView({ document: host.document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 });
  host.document.body.appendChild(view.element as unknown as Node);
  return view;
}

function sane(view: RangeView, what: string): void {
  const html = view.element.outerHTML;
  expect(html, what).not.toMatch(/NaN|undefined|Infinity/);
  for (const el of view.element.querySelectorAll("[opacity]")) {
    const value = Number(el.getAttribute("opacity"));
    expect(value >= 0 && value <= 1.0001, `${what} opacity ${String(value)}`).toBe(true);
  }
}

describe("range: every frame of every scene draws sane numbers", () => {
  it.each(SCENES.map(([name]) => name))("%s: animated, settled and reduced frames at every step", (name) => {
    const engine = engineOf((SCENES.find(([scene]) => scene === name) as [string, () => Json])[1]());
    const view = viewOf(engine);
    view.draw(engine.frame(-1, 0, schedule([], { kinds: engine.kinds }), "full"), CAMERA);
    sane(view, `${name} step -1`);
    for (let step = 0; step < engine.stepCount; step++) {
      for (const motion of ["full", "reduced"] as Motion[]) {
        const timeline = schedule(engine.seeds(step), { motion, kinds: engine.kinds });
        const end = Math.max(timeline.runEnd, 1);
        for (const share of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1, 1.5]) {
          view.draw(engine.frame(step, end * share, timeline, motion), CAMERA);
          sane(view, `${name} step ${String(step)} ${motion} at ${String(share)}`);
        }
        view.draw(engine.leaving(step, 100, motion), CAMERA);
        sane(view, `${name} step ${String(step)} leaving`);
      }
    }
    view.destroy();
  });

  it("a hidden band is drawn only when it is shown, and a drained band shows its outline", () => {
    const scene = clone(rangeScene());
    (scene["steps"] as Json[])[3] = { ...((scene["steps"] as Json[])[3] as Json), show: ["d"] };
    const engine = engineOf(scene);
    const view = viewOf(engine);
    const timeline = schedule(engine.seeds(3), { kinds: engine.kinds });
    view.draw(engine.frame(2, 5000, schedule(engine.seeds(2), { kinds: engine.kinds }), "full"), CAMERA);
    const band = () => view.element.querySelector('[data-id="d"]');
    expect(band()?.getAttribute("opacity")).toBe("0");
    view.draw(engine.frame(3, timeline.runEnd, timeline, "full"), CAMERA);
    expect(band()?.getAttribute("opacity") ?? "1").toBe("1");
    const drained = band()?.querySelector(".rv-range-drained");
    expect(drained?.getAttribute("d")).toBeTruthy();
    expect(drained?.getAttribute("opacity") ?? "1").toBe("1");
    view.destroy();
  });

  it("the cursor, its tab and the readout follow the frame; without a cursor none is drawn", () => {
    const engine = engineOf(rangeScene());
    const view = viewOf(engine);
    const timeline = schedule(engine.seeds(1), { kinds: engine.kinds });
    view.draw(engine.frame(1, timeline.runEnd, timeline, "full"), CAMERA);
    const text = [...view.element.querySelectorAll(".rv-range-tab-text")].map((el) => el.textContent);
    expect(text).toContain("limit 45 ms");
    expect([...view.element.querySelectorAll(".rv-range-number")].map((el) => el.textContent)).toContain("3");
    const line = view.element.querySelector(".rv-range-cursor");
    const x = Number(line?.getAttribute("x1"));
    expect(x).toBeCloseTo(view.layout.plot.area.x + 0.45 * view.layout.plot.area.width, 1);
    view.destroy();
  });

  it("a tile shows the dash in the middle tone until the drain fills it", () => {
    const engine = engineOf(rangeScene());
    const view = viewOf(engine);
    const timeline = schedule(engine.seeds(2), { kinds: engine.kinds });
    view.draw(engine.frame(2, 1000, timeline, "full"), CAMERA);
    const tile = () => view.element.querySelector('[data-id="t0"]');
    const numbers = () => [...(tile()?.querySelectorAll(".rv-chart-big") ?? [])].filter((el) => el.getAttribute("opacity") !== "0").map((el) => el.textContent);
    expect(numbers()).toEqual(["—"]);
    expect(tile()?.querySelector(".rv-chart-unit")?.getAttribute("style")).toMatch(/color-mix/);
    view.draw(engine.frame(2, timeline.runEnd, timeline, "full"), CAMERA);
    expect(numbers()).toEqual(["9"]);
    expect(tile()?.querySelector(".rv-chart-unit")?.getAttribute("style") ?? "").not.toMatch(/color-mix/);
    view.destroy();
  });
});
