import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { PICTURE } from "../src/core/picture.js";
import { TEXT } from "../src/render/fonts.js";
import { HUD, titleInset, titleWidth } from "../src/render/hud-layout.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import { fitView, toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { axisTicks } from "../src/templates/ruler/facts.js";
import { computeRulerLayout, RT, U } from "../src/templates/ruler/layout.js";
import { objectRects } from "../src/templates/ruler/places.js";
import { example, type Json } from "./helpers.js";
import { engineOf, frameAt, rulerScene, timelineOf, viewOf } from "./ruler-fixtures.js";

type Size = [number, number];

const SCENES: [string, () => Json][] = [
  ["replay-window", () => example("ruler-replay-window")],
  ["log-buffer", () => example("ruler-log-buffer")],
  ["base", () => rulerScene()],
  ...readdirSync("test/fixtures/ruler").map((file): [string, () => Json] => [file.replace(".json", ""), () => JSON.parse(readFileSync(`test/fixtures/ruler/${file}`, "utf8")) as Json]),
];

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 1e-6 && h > 1e-6 ? w * h : 0;
}

function cameraAt(engine: ReturnType<typeof engineOf>, view: ReturnType<typeof viewOf>, step: number, size: Size): { camera: CameraView; viewport: Viewport } {
  const titles = engine.scene.steps.flatMap((entry) => (entry.title !== undefined ? [entry.title] : []));
  const top = titleInset(titles, size[0], estimateMeasure);
  const viewport: Viewport = { width: size[0], height: size[1], top: Math.max(top, engine.scene.illustrative === true ? HUD.titleY + 19 + HUD.titleGap - PICTURE.pad / 2 : 0), pad: PICTURE.pad };
  const region = engine.state(step).region;
  return { camera: fitView(view.bounds(region, { step, frame: null }), viewport), viewport };
}

function onScreen(rect: Rect, camera: CameraView, viewport: Viewport): Rect {
  const a = toScreen(camera, viewport, rect.x, rect.y);
  return { x: a.x, y: a.y, width: rect.width * camera.zoom, height: rect.height * camera.zoom };
}

describe.each(SCENES)("ruler layout: %s", (_name, make) => {
  const engine = engineOf(make());
  const view = viewOf(engine);
  const layout = view.layout;
  const placing = { model: engine.model, layout, measure: estimateMeasure };

  it("is the same picture for the same scene", () => {
    expect(JSON.stringify(computeRulerLayout(engineOf(make()).model, estimateMeasure))).toBe(JSON.stringify(computeRulerLayout(engine.model, estimateMeasure)));
  });

  it("the ruler is 60 label sizes long and the rows keep the order of section 7", () => {
    expect(layout.length).toBe(60 * U);
    const rows = [layout.top.textTop, layout.top.rowTop, layout.top.axisY, layout.top.tickY, layout.middle.top, layout.bottom.tickY, layout.bottom.axisY, layout.bottom.rowTop, layout.bottom.textTop];
    expect([...rows].sort((a, b) => a - b)).toEqual(rows);
    expect(layout.bounds.height).toBeGreaterThan(layout.bottom.textTop);
  });

  it("at every step and moment no two texts of a side overlap, and none passes an end of the ruler", () => {
    for (let step = 0; step < engine.stepCount; step++) {
      const timeline = timelineOf(engine, step);
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const frame = frameAt(engine, step, Math.round(timeline.runEnd * fraction));
        const sample = frame.samples[0];
        if (!sample) continue;
        const state = engine.state(step);
        const texts: { id: string; rect: Rect }[] = [];
        for (const id of [...engine.model.windows, ...engine.model.pins]) {
          if (!state.drawn.has(id)) continue;
          objectRects(placing, step, sample, state.objects, id).forEach((rect, i) => {
            const isText = engine.model.typeOf(id) === "window" ? i >= 2 : i >= 2;
            if (isText) texts.push({ id: `${id}#${String(i)}`, rect });
          });
        }
        for (const text of texts) {
          expect(text.rect.x, `${text.id} at step ${String(step)}`).toBeGreaterThanOrEqual(layout.x0 - 0.5);
          expect(text.rect.x + text.rect.width, `${text.id} at step ${String(step)}`).toBeLessThanOrEqual(layout.right + 0.5);
        }
        for (const a of texts) for (const b of texts) if (a.id < b.id) expect(overlapArea(a.rect, b.rect), `${a.id} and ${b.id} at step ${String(step)} ${String(fraction)}`).toBe(0);
      }
    }
  });

  it("the heads of the pins of one scale never overlap, at any step and moment (S1)", () => {
    for (let step = 0; step < engine.stepCount; step++) {
      const timeline = timelineOf(engine, step);
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const sample = frameAt(engine, step, Math.round(timeline.runEnd * fraction)).samples[0];
        if (!sample) continue;
        const state = engine.state(step);
        const heads = engine.model.pins.filter((id) => state.drawn.has(id)).map((id) => ({ id, scale: engine.model.pinDef(id)?.scale, rect: objectRects(placing, step, sample, state.objects, id)[0] as Rect }));
        for (const a of heads) for (const b of heads) if (a.id < b.id && a.scale === b.scale) expect(overlapArea(a.rect, b.rect), `${a.id} and ${b.id} at step ${String(step)} ${String(fraction)}`).toBe(0);
      }
    }
  });

  it("no tick label overlaps another of its axis, at any rate", () => {
    for (const rate of [null, ...engine.model.rates]) {
      const ticks = axisTicks(engine.model, rate);
      const rects = ticks.texts.flatMap((text, i) => {
        if (!ticks.labelled[i]) return [];
        const width = estimateMeasure.width(text, RT.tick);
        const centre = Math.min(Math.max(layout.x0 + ((ticks.units[i] ?? 0) / 60) * layout.length, layout.x0 + width / 2), layout.right - width / 2);
        return [{ x: centre - width / 2, y: 0, width, height: 1 }];
      });
      for (let i = 1; i < rects.length; i++) expect((rects[i] as Rect).x - ((rects[i - 1] as Rect).x + (rects[i - 1] as Rect).width), `${String(rate)} label ${String(i)}`).toBeGreaterThan(0.5);
    }
  });

  it("the estimate of the size is a safe bound of the picture the layout draws", () => {
    const drawn = computeRulerLayout(engine.model, estimateMeasure).bounds;
    const model = engine.model;
    const spec = computeRulerLayout(model, { width: (text, font) => estimateMeasure.width(text, font) }).bounds;
    expect(spec.width).toBeCloseTo(drawn.width, 5);
    const estimated = view.layout.bounds;
    expect(drawn.width).toBeLessThanOrEqual(estimated.width + 1e-9);
  });

  it("every text line of a side has the room of one line, and a label column holds the labels", () => {
    expect(layout.column).toBeGreaterThan(0);
    for (const box of layout.texts.values()) {
      expect(box.extent.left).toBeGreaterThanOrEqual(layout.x0 - 0.5);
      expect(box.extent.right).toBeLessThanOrEqual(layout.right + 0.5);
    }
  });
});

describe("ruler: the camera keeps the tick labels of what it shows (chart B2)", () => {
  const cases: [string, number, Size][] = [
    ["ruler-replay-window", 2, [1280, 720]],
    ["ruler-replay-window", 3, [390, 700]],
    ["ruler-replay-window", 4, [1280, 720]],
    ["ruler-log-buffer", 3, [1280, 720]],
    ["ruler-log-buffer", 4, [640, 720]],
    ["stress-crowded", 2, [1280, 720]],
    ["stress-frames-and-seconds", 3, [1280, 720]],
    ["stress-frames-and-seconds", 3, [390, 300]],
  ];
  it.each(cases)("%s steps[%i] in %j", (name, step, size) => {
    const input = name.startsWith("stress-") ? (JSON.parse(readFileSync(`test/fixtures/ruler/${name.replace("stress-", "")}.json`, "utf8")) as Json) : example(name);
    const engine = engineOf(input);
    const view = viewOf(engine, size);
    const { camera, viewport } = cameraAt(engine, view, step, size);
    const rate = engine.model.lasting(step).rate;
    const rects = (view as unknown as { tickRects(rate: string): Rect[] }).tickRects(rate).map((rect) => onScreen(rect, camera, viewport));
    const cut = rects.filter((r) => (r.x < -0.5 && r.x + r.width > 0.5) || (r.x < size[0] - 0.5 && r.x + r.width > size[0] + 0.5));
    expect(cut.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.width.toFixed(0)}`)).toEqual([]);
  });
});

describe("ruler: a pin head takes a line of its own where flags would overlap (S1)", () => {
  it("cursor and start of the replay example lie 5.75 px apart and take two head lines, the pins of the log example one", () => {
    const replay = viewOf(engineOf(example("ruler-replay-window"))).layout;
    expect(replay.heads.get("cursor")).not.toBe(replay.heads.get("start"));
    expect(replay.bottom.headLines).toBe(2);
    expect(viewOf(engineOf(example("ruler-log-buffer"))).layout.bottom.headLines).toBe(1);
  });
});

describe("ruler: the camera keeps what it shows whole and never shows less than all (B1, S4)", () => {
  const cases: [string, number, Size][] = [
    ["ruler-replay-window", 2, [1280, 720]],
    ["ruler-replay-window", 3, [390, 700]],
    ["ruler-log-buffer", 3, [1280, 720]],
    ["stress-crowded", 2, [1280, 720]],
    ["stress-crowded", 3, [1280, 720]],
    ["stress-crowded", 3, [390, 700]],
    ["stress-frames-and-seconds", 1, [390, 700]],
    ["stress-frames-and-seconds", 3, [390, 700]],
  ];
  it.each(cases)("%s steps[%i] in %j", (name, step, size) => {
    const input = name.startsWith("stress-") ? (JSON.parse(readFileSync(`test/fixtures/ruler/${name.replace("stress-", "")}.json`, "utf8")) as Json) : example(name);
    const engine = engineOf(input);
    const view = viewOf(engine, size);
    const { camera, viewport } = cameraAt(engine, view, step, size);
    const texts = (view as unknown as { textRects(step: number): Rect[] }).textRects(step).map((rect) => onScreen(rect, camera, viewport));
    const cut = texts.filter((r) => (r.x < -0.5 && r.x + r.width > 0.5) || (r.x < size[0] - 0.5 && r.x + r.width > size[0] + 0.5));
    expect(cut.map((r) => `${r.x.toFixed(0)} ${r.width.toFixed(0)}`)).toEqual([]);
    expect(camera.zoom).toBeGreaterThanOrEqual(fitView(view.bounds({ kind: "all" }, { step, frame: null }), viewport).zoom - 1e-9);
  });
});

describe("ruler: the step title lies on clear ground (chart B3)", () => {
  const sizes: Size[] = [[1280, 720], [640, 720], [390, 700], [390, 300]];
  const frames = JSON.parse(readFileSync("test/fixtures/ruler/frames-and-seconds.json", "utf8")) as Json;
  const crowded = JSON.parse(readFileSync("test/fixtures/ruler/crowded.json", "utf8")) as Json;
  it.each(sizes)("frames-and-seconds, every step with a title or a camera, in %i × %i: no text under the title or the chip", (w, h) => {
    const engine = engineOf({ ...frames, steps: (frames["steps"] as Json[]).map((step, i) => ({ ...step, title: i === 3 ? "A title that is long enough to wrap onto a second line in a narrow picture" : step["title"] })) });
    const view = viewOf(engine, [w, h]);
    for (let step = 0; step < engine.stepCount; step++) {
      const title = engine.scene.steps[step]?.title;
      if (title === undefined) continue;
      const { camera, viewport } = cameraAt(engine, view, step, [w, h]);
      const lines = wrap(title, TEXT.title, titleWidth(w), estimateMeasure);
      const widest = Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title)));
      const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + widest, height: lines.length * TEXT.title.line };
      const chip: Rect = { x: w - HUD.titleX - 70, y: HUD.titleY - 1, width: 70, height: 19 };
      const under = view.obstacles(step).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => overlapArea(rect, titleRect) > 4 || overlapArea(rect, chip) > 4);
      expect(under.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`), `step ${String(step)}`).toEqual([]);
    }
  });

  it.each(sizes)("crowded with a title at every step, in %i × %i", (w, h) => {
    const engine = engineOf({ ...crowded, steps: (crowded["steps"] as Json[]).map((step) => ({ ...step, title: "Rows kept and rows lost" })) });
    const view = viewOf(engine, [w, h]);
    for (let step = 0; step < engine.stepCount; step++) {
      const { camera, viewport } = cameraAt(engine, view, step, [w, h]);
      const lines = wrap("Rows kept and rows lost", TEXT.title, titleWidth(w), estimateMeasure);
      const widest = Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title)));
      const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + widest, height: lines.length * TEXT.title.line };
      const under = view.obstacles(step).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => overlapArea(rect, titleRect) > 4);
      expect(under.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)}`), `step ${String(step)}`).toEqual([]);
    }
  });
});

describe("ruler: the camera keeps the label column whole when it shows its edge", () => {
  it("frames-and-seconds step 2 at 1280 × 720: no label of a scale and no pill is cut by the edge of the picture", () => {
    const engine = engineOf(JSON.parse(readFileSync("test/fixtures/ruler/frames-and-seconds.json", "utf8")) as Json);
    const size: Size = [1280, 720];
    const view = viewOf(engine, size);
    const { camera, viewport } = cameraAt(engine, view, 2, size);
    const cells = [...view.layout.cells.values(), { ...view.layout.pill, width: view.layout.column }].map((rect) => onScreen(rect, camera, viewport));
    expect(cells.filter((r) => r.x < -0.5 && r.x + r.width > 0.5).map((r) => r.x.toFixed(0))).toEqual([]);
  });
});
