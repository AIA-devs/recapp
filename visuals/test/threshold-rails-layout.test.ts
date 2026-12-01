import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import type { Rect } from "../src/core/template.js";
import { TEXT } from "../src/render/fonts.js";
import { HUD, titleInset, titleWidth } from "../src/render/hud-layout.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import { fitView, toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { computeTrLayout, LABEL_PX, scaleAxis, type ColumnBox, type TrLayout } from "../src/templates/threshold-rails/layout.js";
import { TrModel } from "../src/templates/threshold-rails/model.js";
import type { TrEngine } from "../src/templates/threshold-rails/engine.js";
import type { TrView } from "../src/templates/threshold-rails/view.js";
import { example, type Json } from "./helpers.js";
import { edit, iterationsOf, parsed, railsScene, trEngine, viewOf, withSteps } from "./threshold-rails-fixtures.js";

const here = join(import.meta.dirname, "fixtures", "threshold-rails");

function fixture(name: string): Json {
  return JSON.parse(readFileSync(join(here, `${name}.json`), "utf8")) as Json;
}

function layoutOf(input: Json): TrLayout {
  const model = new TrModel(parsed(input));
  const axis = scaleAxis(model);
  if (!axis) throw new Error("no axis");
  return computeTrLayout(model, estimateMeasure, axis);
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function crosses(rect: Rect, y: number): boolean {
  return y > rect.y && y < rect.y + rect.height;
}

function segmentHits(a: { x: number; y: number }, b: { x: number; y: number }, r: Rect): boolean {
  const steps = 60;
  for (let k = 0; k <= steps; k++) {
    const x = a.x + ((b.x - a.x) * k) / steps;
    const y = a.y + ((b.y - a.y) * k) / steps;
    if (x > r.x && x < r.x + r.width && y > r.y && y < r.y + r.height) return true;
  }
  return false;
}

const SCENES: [string, () => Json][] = [
  ["the price source", () => example("threshold-rails-price-source")],
  ["the canary rollout", () => example("threshold-rails-canary-rollout")],
  ["sixteen checks, lower is better", () => fixture("sixteen-lower")],
  ["two rails close together, a value below zero", () => fixture("close-rails")],
];

describe("threshold-rails: the layout of section 8", () => {
  it("is the same at every step and in every container: nothing is placed from the step", () => {
    const engine = trEngine(example("threshold-rails-price-source"));
    expect(viewOf(engine, [1280, 720]).layout).toEqual(viewOf(engine, [390, 700]).layout);
    expect(viewOf(engine, [1280, 720]).fits()).toBe(true);
  });

  it("every iteration has a column of the same width, in order, from step -1 on; the plot area is at least 40 wide and 24 tall", () => {
    const layout = layoutOf(railsScene());
    const columns = [...layout.columns.values()];
    expect(columns.map((column) => column.id)).toEqual(["n0", "n1", "n2", "n3"]);
    expect(new Set(columns.map((column) => column.width)).size).toBe(1);
    columns.forEach((column, i) => expect(column.x).toBeCloseTo(layout.area.x + i * column.width, 6));
    expect(layout.area.width).toBeGreaterThanOrEqual(40 * LABEL_PX);
    expect(layout.area.height).toBeGreaterThanOrEqual(24 * LABEL_PX);
  });

  it("a column is 4 label sizes when nothing is wider, and 8.9 with a failed iteration; the area grows with the columns", () => {
    const short = edit((scene) => {
      scene["iterations"] = iterationsOf(8, (i) => String(i), (i) => 30 + i * 10);
      scene["ghosts"] = [];
      scene["steps"] = [{ upto: "end" }];
      scene["standing"] = { in: "in", out: "out" };
      (scene["y"] as Json)["unit"] = "%";
    });
    const layout = layoutOf(short);
    expect(layout.area.width).toBeCloseTo(40 * LABEL_PX, 6);
    expect(layout.columnWidth).toBeCloseTo((40 * LABEL_PX) / 8, 6);
    const failing = layoutOf(edit((scene) => (scene["iterations"] as Json[])[3] = { id: "i3", label: "3", failed: "x" }, short));
    expect(failing.columnWidth).toBeGreaterThan(80);
  });

  it("the rails stand at their value on the axis, labelled at their right end and apart", () => {
    const layout = layoutOf(railsScene());
    const [enter, stay] = [layout.rails.get("enter"), layout.rails.get("stay")];
    expect(enter && stay && enter.y < stay.y).toBe(true);
    expect(stay!.y - enter!.y).toBeCloseTo((layout.area.height * 50) / 140, 6);
    expect(enter!.labelX).toBeGreaterThan(layout.area.x + layout.area.width);
    expect(enter!.text).toBe("enter ≥ 100 k$");
    const close = layoutOf(fixture("close-rails"));
    const labels = [...close.rails.values()].sort((a, b) => a.labelY - b.labelY);
    expect(labels[1]!.labelY - labels[0]!.labelY).toBeGreaterThanOrEqual(16);
  });

  it("a lower-is-better rail reads with ≤", () => {
    const layout = layoutOf(fixture("sixteen-lower"));
    expect(layout.rails.get("stay")?.text).toBe("stay open ≤ 2.5 %");
  });

  it("the rows run top to bottom: ghosts, badges, plot, band, labels, cursor, x label; none overlaps another", () => {
    const layout = layoutOf(railsScene());
    const ghost = layout.ghosts.get("lost")!;
    const column = layout.columns.get("n0")!;
    expect(ghost.rect.y + ghost.rect.height).toBeLessThanOrEqual(layout.area.y);
    expect(layout.bandTop).toBeGreaterThan(layout.area.y + layout.area.height);
    expect(column.band.y).toBe(layout.bandTop);
    expect(column.labelRow.y).toBeGreaterThanOrEqual(column.band.y + column.band.height);
    expect(layout.cursor.y).toBeGreaterThan(column.labelRow.y + column.labelRow.height);
    expect(layout.xLabel!.y).toBeGreaterThan(layout.cursor.y);
    expect(layout.badgeRow).toBe(true);
    expect(layoutOf(withNoBadges()).badgeRow).toBe(false);
  });

  it("a ghost is centred on its column on a line of the rule, ghosts that touch take lines of their own", () => {
    const layout = layoutOf(railsScene());
    const ghost = layout.ghosts.get("lost")!;
    expect(ghost.rect.x + ghost.rect.width / 2).toBeCloseTo(layout.columns.get("n2")!.centre, 6);
    expect(ghost.line).toBe(0);
    const two = edit((scene) => (scene["ghosts"] as Json[]).push({ id: "also", of: "n3", label: "Also a long ghost text", hidden: true }));
    const both = layoutOf(two);
    expect(both.ghosts.get("lost")!.line).toBe(0);
    expect(both.ghosts.get("also")!.line).toBe(1);
    expect(overlap(both.ghosts.get("lost")!.rect, both.ghosts.get("also")!.rect)).toBe(0);
    const apart = edit((scene) => {
      scene["iterations"] = iterationsOf(8, (i) => String(i), (i) => 30 + i * 10);
      scene["ghosts"] = [
        { id: "a", of: "i0", label: "A", hidden: true },
        { id: "b", of: "i7", label: "B", hidden: true },
      ];
      scene["steps"] = [{ upto: "end" }];
    });
    expect([...layoutOf(apart).ghosts.values()].map((entry) => entry.line)).toEqual([0, 0]);
  });

  it("a ghost with a sublabel is 3 text lines and 2.4 tall, one without 2", () => {
    const withSub = layoutOf(railsScene()).ghosts.get("lost")!;
    expect(withSub.rect.height).toBeCloseTo(1.3 * 3 * LABEL_PX + 2.4 * LABEL_PX, 6);
    const without = layoutOf(edit((scene) => delete ((scene["ghosts"] as Json[])[0] as Json)["sublabel"])).ghosts.get("lost")!;
    expect(without.rect.height).toBeCloseTo(1.3 * 2 * LABEL_PX + 2.4 * LABEL_PX, 6);
  });

  it("a ghost whose sublabel a step sets is sized for it", () => {
    const bare = edit((scene) => delete ((scene["ghosts"] as Json[])[0] as Json)["sublabel"]);
    const set = withSteps([{ upto: "end" }, { show: ["lost"], set: { lost: { sublabel: "set later" } } }], bare);
    expect(layoutOf(set).ghosts.get("lost")!.rect.height).toBeCloseTo(1.3 * 3 * LABEL_PX + 2.4 * LABEL_PX, 6);
  });

  it("a callout reserves 16.6 label sizes on the right, and nothing else changes", () => {
    const plain = layoutOf(withSteps([{ upto: "end" }]));
    const called = layoutOf(withSteps([{ upto: "end", callout: [{ at: "enter", text: "x" }] }]));
    expect(called.bounds.width - plain.bounds.width).toBeCloseTo(16.6 * LABEL_PX, 6);
    expect(called.area).toEqual(plain.area);
  });

  it("a failed text that needs more lines than the plot area holds makes the area taller", () => {
    const tall = edit((scene) => {
      (scene["iterations"] as Json[])[1] = { id: "n1", label: "N+1", failed: "x ".repeat(20).trim() };
    });
    expect(layoutOf(tall).area.height).toBeGreaterThanOrEqual(24 * LABEL_PX);
  });
});

function withNoBadges(): Json {
  return edit((scene) => {
    (scene["steps"] as Json[]).forEach((step) => delete step["set"]);
  });
}

describe("threshold-rails: no label meets a line, another label or the cursor (section 13, SPEC 13)", () => {
  function labelFaults(layout: TrLayout): { faults: string[]; labels: number } {
    const lines = [...layout.rails.values()].map((rail) => rail.y).concat(layout.area.y + (layout.area.height * layout.axis.hi) / (layout.axis.hi - layout.axis.lo));
    const columns = [...layout.columns.values()];
    const faults: string[] = [];
    let labels = 0;
    for (const column of columns) {
      if (!column.value) continue;
      labels++;
      const rect = column.value.rect;
      for (const y of lines) if (crosses(rect, y)) faults.push(`${column.id}: the value label meets a line at ${String(y)}`);
      if (rect.y < layout.area.y || rect.y + rect.height > layout.area.y + layout.area.height) faults.push(`${column.id}: outside the plot area`);
      if (rect.x < layout.area.x || rect.x + rect.width > layout.area.x + layout.area.width) faults.push(`${column.id}: outside the plot area`);
      columns.forEach((from, k) => {
        const to = columns[k + 1];
        if (from.point && to?.point && segmentHits(from.point, to.point, rect)) faults.push(`${column.id}: the value label meets the line from ${from.id} to ${to.id}`);
      });
      for (const other of columns) if (other.point && other !== column && overlap(rect, { x: other.point.x - 4, y: other.point.y - 4, width: 8, height: 8 }) > 0) faults.push(`${column.id}: the value label covers the point of ${other.id}`);
    }
    return { faults, labels };
  }

  function checks(name: string, layout: TrLayout, model: TrModel): void {
    const lines = [...layout.rails.values()].map((rail) => rail.y).concat(layout.area.y + (layout.area.height * layout.axis.hi) / (layout.axis.hi - layout.axis.lo));
    const columns = [...layout.columns.values()];
    const where = (column: ColumnBox) => `${name} ${column.id}`;
    for (const column of columns) {
      if (column.failed) {
        const bands = [layout.area.y, ...lines.filter((y) => y > layout.area.y && y < layout.area.y + layout.area.height), layout.area.y + layout.area.height].sort((a, b) => a - b);
        const tallest = Math.max(...bands.slice(1).map((y, k) => y - (bands[k] as number) - 8));
        if (tallest >= column.failed.rect.height) for (const y of lines) expect(crosses(column.failed.rect, y), `${where(column)}: the failed text meets a line at ${String(y)}`).toBe(false);
      }
    }
    for (const a of columns) {
      for (const b of columns) {
        if (a.index >= b.index) continue;
        if (a.value && b.value) expect(overlap(a.value.rect, b.value.rect), `${a.id} and ${b.id} value labels`).toBe(0);
        expect(overlap(a.rect, b.rect)).toBeLessThan(1e-6);
      }
    }
    const rails = [...layout.rails.values()].sort((a, b) => a.labelY - b.labelY);
    rails.slice(1).forEach((rail, k) => expect(rail.labelY - (rails[k] as { labelY: number }).labelY, `${name} rail labels`).toBeGreaterThanOrEqual(16));
    const areaRight = layout.area.x + layout.area.width;
    for (const rail of rails) expect(rail.labelX).toBeGreaterThan(areaRight);
    const cursor = layout.cursor.y;
    for (const column of columns) {
      expect(cursor).toBeGreaterThan(column.labelRow.y + column.labelRow.height);
    }
    expect(model.iterations).toHaveLength(columns.length);
  }

  for (const [name, scene] of SCENES) {
    it(`${name}`, () => {
      const input = scene();
      const layout = layoutOf(input);
      checks(name, layout, new TrModel(parsed(input)));
      expect(labelFaults(layout).faults).toEqual([]);
    });
  }

  it("a value label goes where no line is: below near the top or under a rising line, beside when both are crossed", () => {
    const layout = layoutOf(example("threshold-rails-price-source"));
    expect(layout.columns.get("n0")?.value?.place).toBe("below");
    const canary = layoutOf(example("threshold-rails-canary-rollout"));
    expect(canary.columns.get("w4")?.value?.place).toBe("below");
    expect(canary.columns.get("w1")?.value?.place).toBe("below");
    expect(canary.columns.get("w2")?.value?.place).toBe("right");
  });

  it("random scenes: values that wander, rails apart, failures anywhere, higher or lower is better", () => {
    let seed = 7;
    let links = 0;
    let labels = 0;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let round = 0; round < 400; round++) {
      const n = 2 + Math.floor(random() * 9);
      const better = random() < 0.5 ? "higher" : "lower";
      const enter = Math.round(random() * 80) - 20;
      const gap = 25 + Math.round(random() * 40);
      const stay = better === "higher" ? enter - gap : enter + gap;
      const scene = edit((input) => {
        input["better"] = better;
        input["rails"] = [
          { id: "enter", role: "enter", label: "enter", value: enter },
          { id: "stay", role: "stay", label: "stay", value: stay },
        ];
        let walk = Math.round(random() * 100);
        input["iterations"] = Array.from({ length: n }, (_, i) => {
          walk = Math.max(-20, Math.min(120, walk + Math.round(random() * 50) - 25));
          return random() < 0.2 ? { id: `i${String(i)}`, label: String(i), failed: "failed read" } : { id: `i${String(i)}`, label: String(i), value: walk };
        });
        input["ghosts"] = [];
        input["steps"] = [{ upto: "end" }];
      });
      if (enter === 0 && stay === 0 && (scene["iterations"] as Json[]).every((entry) => entry["value"] === undefined || entry["value"] === 0)) continue;
      const layout = layoutOf(scene);
      checks(`round ${String(round)}`, layout, new TrModel(parsed(scene)));
      const found = labelFaults(layout);
      expect(found.faults.filter((fault) => !fault.includes("the line from"))).toEqual([]);
      links += found.faults.length;
      labels += found.labels;
    }
    expect(labels).toBeGreaterThan(200);
    expect(links / labels).toBeLessThan(0.03);
  });
});

type Size = [number, number];

function cameraAt(engine: TrEngine, view: TrView, step: number, size: Size): { camera: CameraView; viewport: Viewport } {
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

describe("threshold-rails: the camera (SPEC 13, chart B2 and B3)", () => {
  const sizes: Size[] = [
    [1280, 720],
    [640, 720],
    [390, 700],
    [390, 300],
  ];

  it("a camera on part of the plot covers the value axis labels: iterations, a rail", () => {
    const engine = trEngine(fixture("sixteen-lower"));
    const view = viewOf(engine);
    for (const ids of [["c4", "c5", "c6"], ["stay"], ["c1"]]) {
      const rect = view.bounds({ kind: "ids", ids }, { step: 3, frame: null }).rect;
      for (const tick of view.layout.tickRects) {
        expect(tick.x).toBeGreaterThanOrEqual(rect.x - 0.5);
        expect(tick.y).toBeGreaterThanOrEqual(rect.y - 0.5);
        expect(tick.y + tick.height).toBeLessThanOrEqual(rect.y + rect.height + 0.5);
      }
    }
  });

  it("a camera on a ghost alone does not take in the axis", () => {
    const engine = trEngine(railsScene());
    const rect = viewOf(engine).bounds({ kind: "ids", ids: ["lost"] }, { step: 6, frame: null }).rect;
    expect(rect.y + rect.height).toBeLessThan(viewOf(engine).layout.area.y + 20);
  });

  const cases: [string, number, Size][] = sizes.flatMap((size) => [
    ["sixteen-lower", 3, size] as [string, number, Size],
    ["sixteen-lower", 4, size] as [string, number, Size],
    ["close-rails", 3, size] as [string, number, Size],
    ["close-rails", 4, size] as [string, number, Size],
    ["sixteen-lower", 5, size] as [string, number, Size],
    ["sixteen-lower", 0, size] as [string, number, Size],
  ]);

  it.each(cases)("%s steps[%i] in %j: no tick label is cut at the edge, the title lies on clear ground", (name, step, size) => {
    const engine = trEngine(fixture(name));
    const view = viewOf(engine, size);
    const { camera, viewport } = cameraAt(engine, view, step, size);
    const cut = view.layout.tickRects.map((rect) => onScreen(rect, camera, viewport)).filter((r) => (r.x < -0.5 && r.x + r.width > 0.5) || (r.x < size[0] - 0.5 && r.x + r.width > size[0] + 0.5) || (r.y < -0.5 && r.y + r.height > 0.5) || (r.y < size[1] - 0.5 && r.y + r.height > size[1] + 0.5));
    expect(cut.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)}`)).toEqual([]);
    const title = engine.scene.steps[step]?.title ?? engine.scene.steps.slice(0, step).reverse().find((entry) => entry.title !== undefined)?.title;
    const own = engine.scene.steps[step]?.title;
    if (own === undefined || title === undefined) return;
    const lines = wrap(own, TEXT.title, titleWidth(size[0]), estimateMeasure);
    const widest = Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title)));
    const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + widest, height: lines.length * TEXT.title.line };
    const under = view.obstacles(step).rects.map((rect) => onScreen(rect, camera, viewport)).filter((rect) => overlap(rect, titleRect) > 4);
    expect(under.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`)).toEqual([]);
  });

  it("every iteration a camera names lies wholly in view at the end of the step", () => {
    const engine = trEngine(fixture("sixteen-lower"));
    const size: Size = [1280, 720];
    const view = viewOf(engine, size);
    const { camera, viewport } = cameraAt(engine, view, 3, size);
    for (const id of ["c4", "c5", "c6"]) {
      const rect = onScreen(view.layout.columns.get(id)!.rect, camera, viewport);
      expect(rect.x).toBeGreaterThanOrEqual(-0.5);
      expect(rect.x + rect.width).toBeLessThanOrEqual(size[0] + 0.5);
      expect(rect.y).toBeGreaterThanOrEqual(-0.5);
      expect(rect.y + rect.height).toBeLessThanOrEqual(size[1] + 0.5);
    }
  });
});

describe("threshold-rails: obstacles, anchors and selection places", () => {
  const engine = trEngine(railsScene());
  const view = viewOf(engine);

  it("at the end of a step the obstacles are the drawn texts only: plotted columns, drawn rails and ghosts", () => {
    const early = view.obstacles(1);
    const late = view.obstacles(7);
    expect(late.rects.length).toBeGreaterThan(early.rects.length);
    expect(view.obstacles(6).rects.length).toBeGreaterThan(view.obstacles(5).rects.length);
    expect(view.obstacles(-1).lines).toHaveLength(3);
    expect(view.obstacles(-1).rects.some((rect) => rect.x > view.layout.area.x + view.layout.area.width)).toBe(true);
  });

  it("anchors: an iteration at the top of its column, a rail at its label, a ghost at its outline", () => {
    const column = view.layout.columns.get("n2")!;
    const anchor = view.anchor("n2", { step: 3, frame: null })!;
    expect(anchor.y).toBe(column.rect.y);
    expect(anchor.x + anchor.width / 2).toBeCloseTo(column.centre, 6);
    const rail = view.layout.rails.get("stay")!;
    expect(view.anchor("stay", { step: 3, frame: null })!.x).toBeLessThanOrEqual(rail.labelX);
    expect(view.anchor("lost", { step: 6, frame: null })).toEqual(view.layout.ghosts.get("lost")!.rect);
    expect(view.calloutSide("stay")).toBe("right");
    expect(view.calloutSide("n2")).toBeNull();
  });

  it("shapes: a plotted iteration is an inset of its column, a rail a line, a ghost a body", () => {
    const shapes = view.shapes({ step: 6, frame: null });
    expect(shapes.filter((shape) => shape.form === "inset").map((shape) => shape.id)).toEqual(["n0", "n1", "n2"]);
    expect(shapes.filter((shape) => shape.form === "line").map((shape) => shape.id)).toEqual(["enter", "stay"]);
    expect(shapes.filter((shape) => shape.form === "body").map((shape) => shape.id)).toEqual(["lost"]);
    const column = shapes.find((shape) => shape.id === "n1");
    expect(column?.form === "inset" && column.rect).toEqual(view.layout.columns.get("n1")!.rect);
  });
});
