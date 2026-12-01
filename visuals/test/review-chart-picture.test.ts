// Review V5 of the chart template, round 1: faults of the picture that the screenshots showed, checked on
// the geometry the view gives the runtime. Each block names its finding in visuals/reviews/V5-chart-round-1.md.
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { PICTURE } from "../src/core/picture.js";
import { TEXT } from "../src/render/fonts.js";
import { HUD, titleInset, titleWidth } from "../src/render/hud-layout.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import { fitView, toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { listSteps } from "../src/scenes.js";
import type { ChartEngine } from "../src/templates/chart/engine.js";
import type { ChartFrame } from "../src/templates/chart/frame.js";
import { valuePos } from "../src/templates/chart/layout.js";
import type { ValueView } from "../src/templates/chart/values.js";
import type { ChartView } from "../src/templates/chart/view.js";
import { chartEngine, chartScene, withSteps } from "./chart-fixtures.js";
import { example } from "./helpers.js";
import { FakeHost } from "./host.js";

type Size = [number, number];

function timeline(engine: ChartEngine, step: number) {
  const info = listSteps(engine.scene)[step];
  if (!info) throw new Error("no step");
  return { motion: "full" as const, actions: info.actions, byId: new Map(info.actions.map((a) => [a.id, a])), runEnd: info.minMs, t0: 0, t1: 0, waiting: new Set<string>(), packetSpan: null };
}

function settledAt(engine: ChartEngine, step: number): ChartFrame {
  return engine.frame(step, listSteps(engine.scene)[step]?.minMs ?? 0, timeline(engine, step), "full");
}

function viewOf(engine: ChartEngine, size: Size): ChartView {
  return engine.createView({ document: new FakeHost(size[0], size[1]).document, measure: estimateMeasure, idPrefix: "rv", aspect: size[0] / size[1] }) as ChartView;
}

function valueView(view: ChartView, id: string): ValueView {
  const found = (view as unknown as { values: Map<string, ValueView> }).values.get(id);
  if (!found) throw new Error(`no value ${id}`);
  return found;
}

function drawnRow(engine: ChartEngine, view: ChartView, frame: ChartFrame, id: string): Rect {
  const v = frame.values.get(id);
  if (!v) throw new Error(`no frame for ${id}`);
  const info = engine.model.valueOf.get(id);
  const pillFrame = info && engine.model.delta?.after === info.series ? frame.pills.get(info.category) : undefined;
  const rect = valueView(view, id).labelRect(v, pillFrame ? { look: pillFrame.look, opacity: pillFrame.opacity } : null);
  if (!rect) throw new Error(`no label row for ${id}`);
  return rect;
}

function inside(outer: Rect, inner: Rect, slack = 0.5): boolean {
  return inner.x >= outer.x - slack && inner.y >= outer.y - slack && inner.x + inner.width <= outer.x + outer.width + slack && inner.y + inner.height <= outer.y + outer.height + slack;
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function cameraAt(engine: ChartEngine, view: ChartView, step: number, size: Size): { camera: CameraView; viewport: Viewport } {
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

describe("review V5 chart, B4: the ghost of a shrinking bar does not run through the bar's own label row (section 12, SPEC 13)", () => {
  it("chart-api-latency steps[5], horizontal: the ghost line at 260 lies outside the row ✓ 260̶ 180 −88 % of new.search", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const view = viewOf(engine, [1280, 720]);
    const frame = settledAt(engine, 5);
    const ghost = frame.values.get("new.search")?.ghosts[0];
    expect(ghost?.at).toBe(260);
    const plot = view.layout.plot;
    const axis = view.layout.axis;
    if (!plot || !axis || !ghost) throw new Error("no plot");
    const x = valuePos(plot, axis, ghost.at);
    const row = drawnRow(engine, view, frame, "new.search");
    expect(x <= row.x || x >= row.x + row.width, `ghost at x=${x.toFixed(1)}, row from ${row.x.toFixed(1)} to ${(row.x + row.width).toFixed(1)}`).toBe(true);
  });

  it("vertical bars: a bar that shrinks from 120 to 100 keeps its ghost line out of the row above its end", () => {
    const engine = chartEngine(withSteps(chartScene(), [{ say: "One." }, { show: ["new"] }, { values: { "new.item": 100 } }, { say: "Four." }]));
    const view = viewOf(engine, [1280, 720]);
    const frame = settledAt(engine, 2);
    const ghost = frame.values.get("new.item")?.ghosts[0];
    expect(ghost?.at).toBe(120);
    const plot = view.layout.plot;
    const axis = view.layout.axis;
    if (!plot || !axis || !ghost) throw new Error("no plot");
    const y = valuePos(plot, axis, ghost.at);
    const row = drawnRow(engine, view, frame, "new.item");
    expect(y <= row.y || y >= row.y + row.height, `ghost at y=${y.toFixed(1)}, row from ${row.y.toFixed(1)} to ${(row.y + row.height).toFixed(1)}`).toBe(true);
  });
});

describe("review V5 chart, B2: a camera on parts of the plot cuts no tick label at the edge of the picture", () => {
  const cases: [string, number, Size][] = [
    ["chart-ci-duration", 5, [1280, 720]],
    ["chart-ci-duration", 5, [640, 720]],
    ["chart-ci-duration", 5, [390, 700]],
    ["chart-api-latency", 4, [1280, 720]],
    ["chart-api-latency", 4, [390, 300]],
  ];
  it.each(cases)("%s steps[%i] in %j", (name, step, size) => {
    const engine = chartEngine(example(name));
    const view = viewOf(engine, size);
    const { camera, viewport } = cameraAt(engine, view, step, size);
    const ticks = (view as unknown as { tickRects: Rect[] }).tickRects.map((rect) => onScreen(rect, camera, viewport));
    const cut = ticks.filter((r) => (r.x < -0.5 && r.x + r.width > 0.5) || (r.x < size[0] - 0.5 && r.x + r.width > size[0] + 0.5) || (r.y < -0.5 && r.y + r.height > 0.5) || (r.y < size[1] - 0.5 && r.y + r.height > size[1] + 0.5));
    expect(cut.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`)).toEqual([]);
  });
});

describe("review V5 chart, B3: the step title lies on clear ground at the end of its step (SPEC 13)", () => {
  const sizes: Size[] = [
    [1280, 720],
    [640, 720],
    [390, 700],
    [390, 300],
  ];
  it.each(sizes)("chart-ci-duration steps[5] in %i × %i: no text of the picture under the title", (w, h) => {
    const engine = chartEngine(example("chart-ci-duration"));
    const view = viewOf(engine, [w, h]);
    const { camera, viewport } = cameraAt(engine, view, 5, [w, h]);
    const title = engine.scene.steps[5]?.title ?? "";
    const lines = wrap(title, TEXT.title, titleWidth(w), estimateMeasure);
    const widest = Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title)));
    const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + widest, height: lines.length * TEXT.title.line };
    const under = view.obstacles(5).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => overlapArea(rect, titleRect) > 4);
    expect(under.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`)).toEqual([]);
  });
});

describe("review V5 chart, S1: the geometry the view gives the runtime is that of the step as it is drawn, struck numbers and labels of changed points included", () => {
  it("chart-api-latency steps[4]: the obstacles cover the label row of new.search with its struck 180", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const view = viewOf(engine, [1280, 720]);
    const row = drawnRow(engine, view, settledAt(engine, 4), "new.search");
    const covered = view.obstacles(4).rects.some((rect) => inside(rect, { ...row, y: row.y + 2, height: Math.max(1, row.height - 4) }, 1));
    expect(covered, `row ${JSON.stringify(row)}`).toBe(true);
  });

  it("chart-api-latency steps[4]: a camera on new.search fits its whole label row, the struck 180 included", () => {
    const engine = chartEngine(example("chart-api-latency"));
    const view = viewOf(engine, [1280, 720]);
    const row = drawnRow(engine, view, settledAt(engine, 4), "new.search");
    expect(inside(view.bounds({ kind: "ids", ids: ["new.search"] }, { step: 4, frame: null }).rect, row)).toBe(true);
  });

  it("chart-ci-duration steps[5]: a camera on total.b316 fits the label 7.6̶ 9.5 above the changed point", () => {
    const engine = chartEngine(example("chart-ci-duration"));
    const view = viewOf(engine, [1280, 720]);
    const row = drawnRow(engine, view, settledAt(engine, 5), "total.b316");
    expect(inside(view.bounds({ kind: "ids", ids: ["total.b316"] }, { step: 5, frame: null }).rect, row)).toBe(true);
  });

  it("chart-ci-duration steps[5]: the obstacles cover the label of the changed point", () => {
    const engine = chartEngine(example("chart-ci-duration"));
    const view = viewOf(engine, [1280, 720]);
    const row = drawnRow(engine, view, settledAt(engine, 5), "total.b316");
    const covered = view.obstacles(5).rects.some((rect) => overlapArea(rect, row) >= 0.8 * row.width * row.height);
    expect(covered, `row ${JSON.stringify(row)}`).toBe(true);
  });
});

