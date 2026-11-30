// Review V10 of the states template, round 1: faults of the picture that the screenshots showed, checked on
// the geometry the layout and the view give the runtime. Each block names its finding in
// visuals/reviews/V10-states-round-1.md.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import type { Rect } from "../src/core/template.js";
import type { Point } from "../src/layout/geometry.js";
import { TEXT } from "../src/render/fonts.js";
import { HUD, titleInset, titleWidth } from "../src/render/hud-layout.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import { fitView, toScreen, type CameraView, type Viewport } from "../src/runtime/camera.js";
import { validateScene } from "../src/scenes.js";
import type { StatesEngine } from "../src/templates/states/engine.js";
import { polylineHitsRect } from "../src/templates/states/geometry.js";
import { computeStatesLayout, type StatesLayout } from "../src/templates/states/layout.js";
import { StatesModel } from "../src/templates/states/model.js";
import type { StatesScene } from "../src/templates/states/types.js";
import type { StatesView } from "../src/templates/states/view.js";
import { clone, example, examplesDir, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { statesEngine } from "./states-fixtures.js";

type Size = [number, number];

function viewOf(engine: StatesEngine, size: Size): StatesView {
  return engine.createView({ document: new FakeHost(size[0], size[1]).document, measure: estimateMeasure, idPrefix: "rv", aspect: size[0] / size[1] });
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function onScreen(rect: Rect, camera: CameraView, viewport: Viewport): Rect {
  const a = toScreen(camera, viewport, rect.x, rect.y);
  return { x: a.x, y: a.y, width: rect.width * camera.zoom, height: rect.height * camera.zoom };
}

// The texts of the picture as the layout places them: every drawn state's body (its label and sublabel lie
// inside) and every drawn transition's plate that has a label.
function textRects(engine: StatesEngine, view: StatesView, step: number): { id: string; rect: Rect }[] {
  const state = engine.state(step);
  const out: { id: string; rect: Rect }[] = [];
  for (const [id, geo] of view.layout.states) if (state.drawn.has(id)) out.push({ id, rect: geo.rect });
  for (const [id, line] of view.layout.lines) if (state.drawn.has(id) && !line.plate.empty) out.push({ id: `plate of ${id}`, rect: line.plate.rect });
  return out;
}

function underTitle(input: Json, step: number, size: Size): string[] {
  const engine = statesEngine(input);
  const view = viewOf(engine, size);
  const titles = engine.scene.steps.flatMap((entry) => (entry.title !== undefined ? [entry.title] : []));
  const viewport: Viewport = { width: size[0], height: size[1], top: titleInset(titles, size[0], estimateMeasure), pad: PICTURE.pad };
  const value = engine.scene.steps.slice(0, step + 1).reduce<"all" | string[]>((camera, entry) => entry.camera ?? camera, "all");
  const region = value === "all" ? { kind: "all" as const } : { kind: "ids" as const, ids: value };
  const camera = fitView(view.bounds(region, { step, frame: null }), viewport);
  const title = engine.scene.steps[step]?.title ?? "";
  const lines = wrap(title, TEXT.title, titleWidth(size[0]), estimateMeasure);
  const widest = Math.max(...lines.map((line) => estimateMeasure.width(line, TEXT.title)));
  const titleRect: Rect = { x: HUD.titleX, y: HUD.titleY, width: 13 + widest, height: lines.length * TEXT.title.line };
  return textRects(engine, view, step)
    .filter((entry) => overlapArea(onScreen(entry.rect, camera, viewport), titleRect) > 4)
    .map((entry) => entry.id);
}

describe("review V10 states, B3: the step title lies on clear ground at the end of its step (SPEC 13)", () => {
  it("states-order-payment steps[8] in 390 × 300: no text of the picture under the title", () => {
    // The camera on pending, failed and cancelled leaves the plate "charge ok" under "Another order, three failures".
    expect(underTitle(example("states-order-payment"), 8, [390, 300])).toEqual([]);
  });

  it("states-live-socket steps[6] with the camera on reconnecting alone, in 1280 × 720: no text under the title", () => {
    // The state Connecting lies under "The network is gone".
    const input = clone(example("states-live-socket"));
    ((input["steps"] as Json[])[6] as Json)["camera"] = ["reconnecting"];
    expect(underTitle(input, 6, [1280, 720])).toEqual([]);
  });

  it("states-live-socket steps[6] with the camera on try-again alone, in 390 × 700: no text under the title", () => {
    const input = clone(example("states-live-socket"));
    ((input["steps"] as Json[])[6] as Json)["camera"] = ["try-again"];
    expect(underTitle(input, 6, [390, 700])).toEqual([]);
  });
});

function layoutOf(input: unknown): StatesLayout {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return computeStatesLayout(new StatesModel(result.value as StatesScene), estimateMeasure);
}

// Length over which two polylines of horizontal and vertical runs lie closer than 6 px centre to centre,
// running the same way (requirement 4: "Lines that share a stretch run side by side, at least 6 px apart").
function sharedLength(a: readonly Point[], b: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < a.length; i++) {
    for (let j = 1; j < b.length; j++) {
      const p = a[i - 1] as Point;
      const q = a[i] as Point;
      const r = b[j - 1] as Point;
      const s = b[j] as Point;
      if (Math.abs(p.y - q.y) < 0.01 && Math.abs(r.y - s.y) < 0.01 && Math.abs(p.y - r.y) < 6) {
        total += Math.max(0, Math.min(Math.max(p.x, q.x), Math.max(r.x, s.x)) - Math.max(Math.min(p.x, q.x), Math.min(r.x, s.x)));
      }
      if (Math.abs(p.x - q.x) < 0.01 && Math.abs(r.x - s.x) < 0.01 && Math.abs(p.x - r.x) < 6) {
        total += Math.max(0, Math.min(Math.max(p.y, q.y), Math.max(r.y, s.y)) - Math.max(Math.min(p.y, q.y), Math.min(r.y, s.y)));
      }
    }
  }
  return total;
}

// Three states, nine transitions, within every recommended limit of section 11.
const THREE_STATES: Json = {
  version: 1, template: "states", title: "T", direction: "right", item: "Thing", start: "s0",
  states: [{ id: "s0", label: "State s0 " }, { id: "s1", label: "State s1 xxxxx" }, { id: "s2", label: "State s2 xxxxxx" }],
  transitions: [
    { from: "s0", to: "s1", label: "ev y" }, { from: "s0", to: "s2", label: "ev yyyyyyyy" }, { from: "s1", to: "s0", label: "ev yyy" },
    { from: "s2", to: "s1" }, { from: "s1", to: "s2" }, { from: "s0", to: "s0", id: "loop-s0", label: "ev yyyyyyyyy" },
    { from: "s1", to: "s1", id: "loop-s1", label: "ev yyy" }, { from: "s2", to: "s2", id: "loop-s2", label: "ev yyyyyyyyy" }, { from: "s2", to: "s0", label: "ev yy" },
  ],
  steps: [{ at: "s0" }, { at: "s1" }, { at: "s2" }, { at: "s0" }],
};

// Five states, nine transitions, within every recommended limit of section 11.
const FIVE_STATES: Json = {
  version: 1, template: "states", title: "T", direction: "right", item: "Thing", start: "s0",
  states: [
    { id: "s0", label: "State s0 xxxxxxx", sublabel: "sub_s0" }, { id: "s1", label: "State s1 xxx", sublabel: "sub_s1" }, { id: "s2", label: "State s2 xxxxxxx" },
    { id: "s3", label: "State s3 xxxxx" }, { id: "s4", label: "State s4 xxxxxx", sublabel: "sub_s4" },
  ],
  transitions: [
    { from: "s0", to: "s1" }, { from: "s0", to: "s2", label: "ev yyyyyyyyy" }, { from: "s2", to: "s3", label: "ev yyyyyyyyy" },
    { from: "s3", to: "s4", label: "ev yyyyyyyy" }, { from: "s0", to: "s4", label: "ev yyyy" }, { from: "s0", to: "s3", label: "ev yyyyyyy" },
    { from: "s1", to: "s4", label: "ev yyyy" }, { from: "s3", to: "s3", id: "loop-s3", label: "ev " }, { from: "s1", to: "s0" },
  ],
  steps: [{ at: "s0" }, { at: "s2" }, { at: "s3" }, { at: "s4" }],
};

describe("review V10 states, B4: lines never lie on each other and never run through a plate (section 7.2, requirements 1, 3 and 4)", () => {
  it("bare-right (the builder's fixture): conflict->editing and saving->idle do not share a run", () => {
    const input = JSON.parse(readFileSync(join(examplesDir, "..", "test", "fixtures", "states", "bare-right.json"), "utf8")) as unknown;
    const layout = layoutOf(input);
    const a = layout.lines.get("conflict->editing");
    const b = layout.lines.get("saving->idle");
    expect(a && b).toBeTruthy();
    if (!a || !b) return;
    // Both run along y = −20 of the layout; they share 65 px there, where neither can be told from the other.
    expect(sharedLength(a.corners, b.corners)).toBe(0);
  });

  it("three states: s1->s0 and s2->s0 do not share a run", () => {
    const layout = layoutOf(THREE_STATES);
    const a = layout.lines.get("s1->s0");
    const b = layout.lines.get("s2->s0");
    expect(a && b).toBeTruthy();
    if (!a || !b) return;
    // Both run along y = 42 from x = 269 to 156: 113 px on top of each other, into the top of s0.
    expect(sharedLength(a.corners, b.corners)).toBe(0);
  });

  it("five states: no line runs through the text of a plate, and every plate is placed", () => {
    const layout = layoutOf(FIVE_STATES);
    expect(layout.misses).toEqual([]);
    const crossed: string[] = [];
    for (const line of layout.lines.values()) {
      for (const other of layout.lines.values()) {
        if (other === line || other.plate.empty) continue;
        const r = other.plate.rect;
        // The plate's text: the plate less its padding.
        if (polylineHitsRect(line.samples, { x: r.x + 6, y: r.y + 4, width: r.width - 12, height: r.height - 8 })) crossed.push(`${line.id} crosses the label of ${other.id}`);
      }
    }
    // s2->s3 runs down at x ≈ 931 (screen, 1280 × 720) through "ev yyyyyyyy", the label of s3->s4.
    expect(crossed).toEqual([]);
  });
});
