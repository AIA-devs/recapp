// Review V14 of the range template, round 1: faults of the picture that the screenshots and the Chromium probe
// showed, checked on the geometry the view gives the runtime. Each block names its finding in
// visuals/reviews/V14-range-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CameraState, Rect } from "../src/core/template.js";
import { PICTURE } from "../src/core/picture.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { fitView, toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { listSteps } from "../src/scenes.js";
import type { RangeEngine } from "../src/templates/range/engine.js";
import { BOX, RANGE_TEXT } from "../src/templates/range/layout.js";
import type { RangeView } from "../src/templates/range/view.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { engineOf } from "./range-fixtures.js";

type Size = [number, number];

const ROOT = new URL("../", import.meta.url);
const CAMERA: CameraState = { zoom: 1, fromZoom: 1, toZoom: 1, p: 1 };

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function timeline(engine: RangeEngine, step: number) {
  const info = listSteps(engine.scene)[step];
  if (!info) throw new Error("no step");
  return { motion: "full" as const, actions: info.actions, byId: new Map(info.actions.map((a) => [a.id, a])), runEnd: info.minMs, t0: 0, t1: 0, waiting: new Set<string>(), packetSpan: null };
}

function viewOf(engine: RangeEngine, size: Size): RangeView {
  return engine.createView({ document: new FakeHost(size[0], size[1]).document, measure: estimateMeasure, idPrefix: "rv", aspect: size[0] / size[1] });
}

function cameraAt(engine: RangeEngine, view: RangeView, step: number, size: Size): { camera: CameraView; viewport: Viewport } {
  const titles = engine.scene.steps.flatMap((entry) => (entry.title !== undefined ? [entry.title] : []));
  const viewport: Viewport = { width: size[0], height: size[1], top: titleInset(titles, size[0], estimateMeasure), pad: PICTURE.pad };
  const value = engine.scene.steps.slice(0, step + 1).reduce<"all" | string[]>((camera, entry) => entry.camera ?? camera, "all");
  const region = value === "all" ? { kind: "all" as const } : { kind: "ids" as const, ids: value };
  return { camera: fitView(view.bounds(region, { step, frame: null }), viewport), viewport };
}

function onScreen(rect: Rect, camera: CameraView, viewport: Viewport): Rect {
  const a = toScreen(camera, viewport, rect.x, rect.y);
  return { x: a.x, y: a.y, width: rect.width * camera.zoom, height: rect.height * camera.zoom };
}

function show(rect: Rect): string {
  return `${rect.x.toFixed(0)},${rect.y.toFixed(0)} ${rect.width.toFixed(0)}×${rect.height.toFixed(0)}`;
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function tickRects(view: RangeView): { x: Rect[]; value: Rect[] } {
  const plot = view.layout.plot;
  const tickTop = plot.area.y + plot.area.height;
  return {
    x: plot.xTicks.map((tick) => ({ x: tick.anchor, y: tickTop, width: tick.width, height: BOX.line })),
    value: plot.valueTicks.map((tick) => ({ x: plot.area.x - BOX.tickGap - tick.width, y: tick.y - RANGE_TEXT.tick.line / 2, width: tick.width, height: RANGE_TEXT.tick.line })),
  };
}

describe("review V14 range, B1: the camera of a step depends only on the scene, the step and the time, never on the picture drawn before, and does not follow the cursor (SPEC 3.3, SPEC 3.8; section 17 point 14)", () => {
  const region = { kind: "ids" as const, ids: ["r1", "r2"] };

  it("camera-cursor steps[1]: the region of camera [r1, r2] is the same whether the view last drew step 0 or nothing", () => {
    const engine = engineOf(fixture("test/fixtures/review-range/camera-cursor.json"));
    const view = viewOf(engine, [1280, 720]);
    const fresh = view.bounds(region, { step: 1, frame: null }).rect;
    view.draw(engine.leaving(0, 0, "full"), CAMERA);
    const afterStep0 = view.bounds(region, { step: 1, frame: null }).rect;
    expect(show(afterStep0)).toBe(show(fresh));
  });

  it("camera-cursor steps[1]: after the camera action (0 to 800 ms) the region stays put while the cursor moves (800 to 2000 ms)", () => {
    const engine = engineOf(fixture("test/fixtures/review-range/camera-cursor.json"));
    const view = viewOf(engine, [1280, 720]);
    const regionAt = (t: number) => {
      const frame = engine.frame(1, t, timeline(engine, 1), "full");
      view.draw(frame, CAMERA);
      return show(view.bounds(region, { step: 1, frame }).rect);
    };
    expect(regionAt(1100)).toBe(regionAt(2000));
  });
});

describe("review V14 range, B2: a camera on some bands cuts no tick label at the edge of the picture and keeps the value axis in view (SPEC 13 'The camera directs attention', 'Text is never cut'; chart section 7 'Regions'; V5 B2)", () => {
  const sizes: Size[] = [
    [1280, 720],
    [640, 720],
  ];

  it.each([[1280, 720]] as Size[])("camera-bands steps[1], camera [r8, r9], in %i × %i: no tick label straddles the edge of the picture", (w, h) => {
    const engine = engineOf(fixture("test/fixtures/review-range/camera-bands.json"));
    const view = viewOf(engine, [w, h]);
    const { camera, viewport } = cameraAt(engine, view, 1, [w, h]);
    const ticks = tickRects(view);
    const cut = [...ticks.x, ...ticks.value].map((rect) => onScreen(rect, camera, viewport)).filter((r) => (r.x < -0.5 && r.x + r.width > 0.5) || (r.x < w - 0.5 && r.x + r.width > w + 0.5) || (r.y < -0.5 && r.y + r.height > 0.5) || (r.y < h - 0.5 && r.y + r.height > h + 0.5));
    expect(cut.map(show)).toEqual([]);
  });

  it.each(sizes)("camera-bands steps[1], camera [r8, r9], in %i × %i: the tick labels of the value axis are in view, so the heights of r8 and r9 can be read", (w, h) => {
    const engine = engineOf(fixture("test/fixtures/review-range/camera-bands.json"));
    const view = viewOf(engine, [w, h]);
    const { camera, viewport } = cameraAt(engine, view, 1, [w, h]);
    const out = tickRects(view)
      .value.map((rect) => onScreen(rect, camera, viewport))
      .filter((r) => r.x < -0.5 || r.x + r.width > w + 0.5 || r.y < -0.5 || r.y + r.height > h + 0.5);
    expect(out.map(show)).toEqual([]);
  });
});

describe("review V14 range, B3: a band label never lies on a tick label of the value axis (SPEC 13 'Text is never cut, never overlaps'; section 8: band labels on lines that never overlap)", () => {
  it("edge-labels: the label 'cached' of the narrow first band r0 is clear of the top tick '3500'", () => {
    const engine = engineOf(fixture("test/fixtures/review-range/edge-labels.json"));
    const view = viewOf(engine, [1280, 720]);
    const ticks = tickRects(view).value;
    const hits: string[] = [];
    for (const [id, box] of view.layout.plot.bands) {
      if (!box.extent) continue;
      for (const [i, tick] of ticks.entries()) if (overlapArea(box.extent, tick) > 1) hits.push(`${id} over "${view.layout.plot.valueTicks[i]?.text ?? ""}"`);
    }
    expect(hits).toEqual([]);
  });
});
