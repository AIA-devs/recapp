import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { estimateMeasure } from "../src/render/measure.js";
import { arrowRoute } from "../src/templates/range/arrow.js";
import { BOX, computeRangeLayout, ESTIMATE, LABEL_PX, RANGE_TEXT, realMetrics, type RangeLayout } from "../src/templates/range/layout.js";
import type { RangeEngine } from "../src/templates/range/engine.js";
import type { RangeView } from "../src/templates/range/view.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { engineOf, rangeScene, withPlot } from "./range-fixtures.js";

const L = LABEL_PX;

function layoutOf(engine: RangeEngine, metrics = realMetrics(estimateMeasure)): RangeLayout {
  return computeRangeLayout(engine.model, engine.states, metrics);
}

function viewOf(engine: RangeEngine): RangeView {
  return engine.createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 });
}

function overlap(a: Rect, b: Rect, by = 0): boolean {
  return a.x + by < b.x + b.width && b.x + by < a.x + a.width && a.y + by < b.y + b.height && b.y + by < a.y + a.height;
}

function inside(rect: Rect, outer: Rect, by = 0.5): boolean {
  return rect.x >= outer.x - by && rect.y >= outer.y - by && rect.x + rect.width <= outer.x + outer.width + by && rect.y + rect.height <= outer.y + outer.height + by;
}

function labelled(count: number, long = false): Json {
  const bands = Array.from({ length: count }, (_, i) => ({ id: `n${String(i)}`, from: i * (100 / count), to: (i + 1) * (100 / count), value: 1 + (i % 5), label: long ? `label ${String(i)}${"x".repeat(i % 3)}` : `b${String(i)}` }));
  return withPlot({ bands, cursor: { at: 3, label: "limit" } }, { ...rangeScene(), steps: [{ say: "x" }] });
}

const FIXTURES = readdirSync("test/fixtures/range").map((file) => file.replace(/\.json$/, ""));

const SCENES: [string, () => Json][] = [
  ["pool-gap", () => example("range-pool-gap")],
  ["request-timeouts", () => example("range-request-timeouts")],
  ["base", () => rangeScene()],
  ["labelled", () => labelled(12)],
  ...FIXTURES.map((name): [string, () => Json] => [name, () => JSON.parse(readFileSync(`test/fixtures/range/${name}.json`, "utf8")) as Json]),
];

describe("range: ticks and axes (section 8)", () => {
  it("pool-gap: the ticks stand at the multiples of 50 inside the axis, the value axis runs 0.0 to 4.0", () => {
    const plot = layoutOf(engineOf(example("range-pool-gap"))).plot;
    expect(plot.xTicks.map((tick) => tick.text)).toEqual(["−100", "−50", "0", "50", "100"]);
    expect(plot.valueTicks.map((tick) => tick.text)).toEqual(["0.0", "0.5", "1.0", "1.5", "2.0", "2.5", "3.0", "3.5", "4.0"]);
  });

  it("request-timeouts: 0 to 1000 with the unit after the last, the value axis 0 to 5000", () => {
    const plot = layoutOf(engineOf(example("range-request-timeouts"))).plot;
    expect(plot.xTicks.map((tick) => tick.text)).toEqual(["0", "200", "400", "600", "800", "1000 ms"]);
    expect(plot.valueTicks.map((tick) => tick.text)).toEqual(["0", "1000", "2000", "3000", "4000", "5000"]);
  });

  it("the axis runs from `from` to `to` exactly, 60 label sizes long, and a tick stands where its value is", () => {
    const plot = layoutOf(engineOf(example("range-pool-gap"))).plot;
    expect(plot.area.width).toBe(60 * L);
    const zero = plot.xTicks.find((tick) => tick.value === 0);
    expect(zero?.x).toBeCloseTo(plot.area.x + (120 / 240) * 60 * L, 6);
    expect(plot.from).toBe(-120);
    expect(plot.to).toBe(120);
  });

  it("the tick step is the smallest 1, 2 or 5 times a power of ten that is at least a eighth of the axis, with decimals shared", () => {
    const fine = withPlot({ axis: { label: "x", from: 0, to: 1 }, bands: [{ id: "a", from: 0.1, to: 0.9, value: 1 }], cursor: { at: 0.5, label: "c" } }, { ...rangeScene(), steps: [{ say: "x" }] });
    expect(layoutOf(engineOf(fine)).plot.xTicks.map((tick) => tick.text)).toEqual(["0.0", "0.2", "0.4", "0.6", "0.8", "1.0"]);
    const shifted = withPlot({ axis: { label: "x", from: -3, to: 5 }, bands: [{ id: "a", from: -2, to: 4, value: 1 }], cursor: { at: 0, label: "c" } }, { ...rangeScene(), steps: [{ say: "x" }] });
    expect(layoutOf(engineOf(shifted)).plot.xTicks.map((tick) => tick.text)).toEqual(["−3", "−2", "−1", "0", "1", "2", "3", "4", "5"]);
  });
});

describe("range: the plot area, the bars and the bands' labels (section 8)", () => {
  it("the plot area is 60 label sizes wide and 20 tall, or 16 tall when the scene has a ghost", () => {
    expect(layoutOf(engineOf(example("range-request-timeouts"))).plot.area.height).toBe(20 * L);
    expect(layoutOf(engineOf(example("range-pool-gap"))).plot.area.height).toBe(16 * L);
  });

  it("bars stand on the baseline as tall as their value over the top tick; a bar narrower than 4 px is drawn 4 px wide, from `from`", () => {
    const narrow = withPlot({ bands: [{ id: "a", from: 10, to: 10.2, value: 2 }, { id: "b", from: 20, to: 60, value: 4 }], cursor: { at: 50, label: "c" } }, { ...rangeScene(), steps: [{ say: "x" }] });
    const plot = layoutOf(engineOf(narrow)).plot;
    expect(plot.bands.get("a")?.bar.width).toBe(4);
    expect(plot.bands.get("a")?.bar.x).toBeCloseTo(plot.area.x + 0.1 * 60 * L, 6);
    expect(plot.bands.get("b")?.bar.width).toBeCloseTo(0.4 * 60 * L, 6);
    expect(plot.axis.hi).toBe(4);
  });

  it("no label: no line of labels; with labels they are on lines that never overlap, centred over their bands, all above the plot area", () => {
    expect(layoutOf(engineOf(example("range-pool-gap"))).plot.labelLines).toBe(0);
    const layout = layoutOf(engineOf(labelled(12, true)));
    const plot = layout.plot;
    expect(plot.labelLines).toBeGreaterThan(0);
    const boxes = [...plot.bands.values()].filter((box) => box.extent !== null);
    expect(boxes).toHaveLength(12);
    for (const box of boxes) {
      const extent = box.extent as Rect;
      expect(extent.x + extent.width / 2).toBeCloseTo(box.centre, 6);
      expect(extent.y + extent.height).toBeLessThanOrEqual(plot.area.y + 1e-6);
      expect(extent.y).toBeGreaterThanOrEqual((plot.tabRow ?? plot.quantity).y);
    }
    for (const a of boxes) for (const b of boxes) if (a.id < b.id) expect(overlap(a.extent as Rect, b.extent as Rect, 1), `${a.id} ${b.id}`).toBe(false);
  });

  it("the lines are those the timeline rule gives: first line where a text overlaps none, in order of the leftmost place", () => {
    const plot = layoutOf(engineOf(labelled(12))).plot;
    const lines = [...plot.bands.values()].map((box) => box.line);
    expect(lines.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(Math.max(...lines)).toBe(plot.labelLines - 1);
  });

  it("every label is at its place over its band whatever its length, and never over a bar, the cursor's line or the value ticks", () => {
    for (const [name, make] of SCENES) {
      const engine = engineOf(make());
      const layout = layoutOf(engine);
      const plot = layout.plot;
      for (const box of plot.bands.values()) {
        if (!box.extent) continue;
        expect(box.extent.y + box.extent.height, name).toBeLessThanOrEqual(plot.area.y + 1e-6);
        const tickRoom: Rect = { x: plot.area.x - BOX.tickGap - plot.tickColumn, y: plot.area.y - 9, width: plot.tickColumn, height: 18 };
        if (box.extent.y + box.extent.height > plot.area.y - 9) expect(overlap(box.extent, tickRoom), `${name} ${box.id} over the top tick`).toBe(false);
      }
    }
  });
});

describe("range: top to bottom (section 8)", () => {
  it("the tiles, the ghosts under them, the comparisons, then the plot; nothing overlaps, everything lies inside the bounds", () => {
    for (const [name, make] of SCENES) {
      const layout = layoutOf(engineOf(make()));
      const rects: [string, Rect][] = [
        ...[...layout.tiles].map(([id, box]): [string, Rect] => [id, box.rect]),
        ...[...layout.ghosts].map(([id, rect]): [string, Rect] => [id, rect]),
        ...[...layout.rows].map(([id, box]): [string, Rect] => [id, box.rect]),
        ["plot", layout.plot.frame],
      ];
      for (const [id, rect] of rects) expect(inside(rect, layout.bounds), `${name} ${id}`).toBe(true);
      for (const [a, ra] of rects) for (const [b, rb] of rects) if (a < b) expect(overlap(ra, rb), `${name} ${a} ${b}`).toBe(false);
    }
  });

  it("a ghost stands directly under its tile with the tile's width; the tile row comes first and the tiles are all the same size", () => {
    const layout = layoutOf(engineOf(example("range-pool-gap")));
    const tile = layout.tiles.get("t0")?.rect as Rect;
    const ghost = layout.ghosts.get("frozen") as Rect;
    expect(ghost.x).toBe(tile.x);
    expect(ghost.width).toBe(tile.width);
    expect(ghost.y).toBeGreaterThan(tile.y + tile.height);
    expect(new Set([...layout.tiles.values()].map((box) => `${String(box.rect.width)}x${String(box.rect.height)}`)).size).toBe(1);
    expect(layout.tiles.get("t0")?.rect.y).toBe(0);
  });

  it("inside the frame, top to bottom: the quantity, the cursor's tab, the readout, the labels, the area, the ticks, the axis label, the sides", () => {
    const plot = layoutOf(engineOf(labelled(12))).plot;
    const rows = [plot.quantity, plot.tabRow, plot.readoutRow ?? plot.tabRow, plot.area] as Rect[];
    for (let i = 1; i < rows.length; i++) expect((rows[i] as Rect).y).toBeGreaterThanOrEqual((rows[i - 1] as Rect).y + (rows[i - 1] as Rect).height - 1e-6);
    const base = plot.area.y + plot.area.height;
    expect(plot.axisLabel.y).toBeGreaterThanOrEqual(base + L - 1e-6);
    expect((plot.sides as { below: Rect }).below.y).toBeGreaterThanOrEqual(plot.axisLabel.y + plot.axisLabel.height - 1e-6);
    expect((plot.sides as { below: Rect }).below.y + L * 1.3 + 1.2 * L).toBeCloseTo(plot.frame.y + plot.frame.height, 6);
  });

  it("every static text lies inside the frame, and none overlaps another", () => {
    for (const [name, make] of SCENES) {
      const plot = layoutOf(engineOf(make())).plot;
      for (const rect of plot.statics) expect(inside(rect, plot.frame, 1), `${name}`).toBe(true);
      for (const a of plot.statics) for (const b of plot.statics) if (a !== b) expect(overlap(a, b, 0.5), `${name} ${JSON.stringify(a)} ${JSON.stringify(b)}`).toBe(false);
    }
  });

  it("hidden objects keep their place: the layout of a scene with everything hidden is that of one with nothing hidden", () => {
    const base = rangeScene();
    const open = clone(base);
    for (const key of ["tiles", "comparisons"]) for (const entry of open[key] as Json[]) delete entry["hidden"];
    for (const band of (open["plot"] as { bands: Json[] }).bands) delete band["hidden"];
    open["steps"] = [{ say: "x" }];
    const closed = clone(base);
    closed["steps"] = [{ say: "x" }];
    expect(layoutOf(engineOf(closed))).toEqual(layoutOf(engineOf(open)));
  });
});

describe("range: the cursor's tab and readout stay inside the frame (section 8)", () => {
  it("at every position of the axis, ends included", () => {
    for (const [name, make] of SCENES) {
      const engine = engineOf(make());
      const view = viewOf(engine);
      const plot = view.layout.plot;
      const cursor = engine.model.plot.cursor;
      if (!cursor) continue;
      for (let at = plot.from; at <= plot.to; at += (plot.to - plot.from) / 20) {
        const tab = view.cursor.placeTab(at, String(at));
        expect(tab && inside(tab, plot.frame, 0.01), `${name} tab at ${String(at)}`).toBe(true);
        const readout = view.cursor.placeReadout(at, String(engine.model.activeValue(at)));
        if (engine.model.plot.active !== undefined) expect(readout && inside(readout, plot.frame, 0.01), `${name} readout at ${String(at)}`).toBe(true);
      }
      view.destroy();
    }
  });
});

describe("range: the drain arrow keeps clear of the text (section 8)", () => {
  const CASES: [string, number][] = [["range-pool-gap", 3], ["range-pool-gap", 4], ["range-request-timeouts", 1], ["range-request-timeouts", 4]];

  it.each(CASES)("%s step %i: the route never crosses a title, a label, the tab or readout, another tile, a drawn comparison or ghost", (name, step) => {
    const engine = engineOf(example(name));
    const view = viewOf(engine);
    const layout = view.layout;
    const state = engine.state(step);
    const side = (["above", "below"] as const).find((s) => engine.state(step - 1).lasting.drains[s] === null && state.lasting.drains[s] !== null);
    expect(side).toBeDefined();
    const tile = state.lasting.drains[side as "above"] as string;
    const cursor = state.lasting.cursor as number;
    const frame = engine.frame(step, 0, { motion: "full", actions: [], byId: new Map(), runEnd: 0, t0: 0, t1: 0, waiting: new Set(), packetSpan: null }, "full");
    void frame;
    const settled = engine.leaving(step, 0, "full");
    const tabs = view.cursor.rects(settled.cursor).length > 0 ? view.cursor.rects(settled.cursor) : [view.cursor.placeTab(cursor, String(cursor)), view.cursor.placeReadout(cursor, String(engine.model.activeValue(cursor)))].filter((rect): rect is Rect => rect !== null);
    const titles: Rect[] = [{ x: 9, y: layout.plot.frame.y + 6, width: estimateMeasure.width(engine.model.plot.label, RANGE_TEXT.title) + 20, height: BOX.titleBar - 12 }];
    const route = arrowRoute(layout, engine.model, side as "above", cursor, tile, tabs, titles, state.drawn);
    expect(route).not.toBeNull();
    const points = route?.points ?? [];
    expect(points.length).toBeGreaterThan(10);
    const avoid: Rect[] = [...titles, ...tabs, layout.plot.quantity];
    for (const box of layout.plot.bands.values()) if (box.extent && state.drawn.has(box.id)) avoid.push(box.extent);
    for (const [id, box] of layout.tiles) if (id !== tile) avoid.push(box.rect);
    for (const [id, box] of layout.rows) if (state.drawn.has(id)) avoid.push(box.rect);
    for (const [id, rect] of layout.ghosts) if (state.drawn.has(id)) avoid.push(rect);
    const above = points.filter((p) => p.y < layout.plot.area.y);
    for (const p of above) for (const rect of avoid) expect(p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height, `${JSON.stringify(p)} in ${JSON.stringify(rect)}`).toBe(false);
    const end = points[points.length - 1];
    const target = layout.tiles.get(tile)?.rect as Rect;
    expect(end?.y).toBeCloseTo(target.y + target.height, 6);
    expect(end?.x).toBeCloseTo(target.x + target.width / 2, 6);
    view.destroy();
  });
});

describe("range: the camera and the step title (section 8, SPEC 13)", () => {
  it("a camera on a band fits the band's bar to the top of the plot area with its label, and the ticks under it", () => {
    const engine = engineOf(labelled(12));
    const view = viewOf(engine);
    const rect = view.bounds({ kind: "ids", ids: ["n3"] }, { step: 0, frame: null }).rect;
    const box = view.layout.plot.bands.get("n3");
    expect(box && inside({ x: box.bar.x, y: view.layout.plot.area.y, width: box.bar.width, height: view.layout.plot.area.height }, rect)).toBe(true);
    expect(box?.extent && inside(box.extent, rect)).toBe(true);
    view.destroy();
  });

  it("at \"all\" the camera fits the whole picture", () => {
    const view = viewOf(engineOf(example("range-pool-gap")));
    expect(view.bounds({ kind: "all" }, { step: 0, frame: null }).rect).toEqual(view.layout.bounds);
    view.destroy();
  });

  it("a scene with a step title: the camera region takes in what lies above it, so no text sits under the title", () => {
    const scene = clone(example("range-pool-gap"));
    (scene["steps"] as Json[])[3] = { ...((scene["steps"] as Json[])[3] as Json), title: "Reading the pool" };
    const titled = viewOf(engineOf(scene));
    const plain = viewOf(engineOf(example("range-pool-gap")));
    const at = { step: 3, frame: null };
    const bare = plain.bounds({ kind: "ids", ids: ["b6"] }, at).rect;
    const lifted = titled.bounds({ kind: "ids", ids: ["b6"] }, at).rect;
    expect(bare.y).toBeGreaterThan(titled.layout.plot.frame.y);
    expect(lifted.y).toBeLessThan(bare.y);
    expect(lifted.y).toBeLessThanOrEqual(titled.layout.plot.frame.y + 6);
    expect(lifted.y).toBeLessThanOrEqual((titled.layout.tiles.get("t0") as { rect: Rect }).rect.y);
    titled.destroy();
    plain.destroy();
  });
});

describe("range: the estimate is a safe bound of what the layout draws (SPEC 3.9)", () => {
  it.each(SCENES.map(([name]) => name))("%s: the layout with the node's measure is no larger than 5 % over the one with the estimate's text constants", (name) => {
    const engine = engineOf((SCENES.find(([scene]) => scene === name) as [string, () => Json])[1]());
    const estimate = layoutOf(engine, ESTIMATE).bounds;
    const real = layoutOf(engine).bounds;
    expect(real.width).toBeLessThanOrEqual(estimate.width * 1.05);
    expect(real.height).toBeLessThanOrEqual(estimate.height * 1.05);
  });
});
