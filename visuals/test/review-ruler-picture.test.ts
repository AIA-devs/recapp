// Review V16 of the ruler template, round 1: faults of the picture that the screenshots showed, checked on the
// picture mounted in the fake host at the end of a step. Each block names its finding in
// visuals/reviews/V16-ruler-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { HUD } from "../src/render/hud-layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { axisTicks } from "../src/templates/ruler/facts.js";
import { RT } from "../src/templates/ruler/layout.js";
import { gapTextRect, type Placing } from "../src/templates/ruler/places.js";
import { settledSample } from "../src/templates/ruler/frame.js";
import type { RulerView } from "../src/templates/ruler/view.js";
import { clone, example, type Json } from "./helpers.js";
import { close, notes, show, worldToScreen, type Shown } from "./review-checklist-fixtures.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function rulerView(shown: Shown): RulerView {
  const views = (shown.viz as unknown as { views: Map<number, { view: unknown }> }).views;
  const placed = views.get(0);
  if (!placed) throw new Error("no view");
  return placed.view as RulerView;
}

// The tick labels and the scale labels as the view draws them at the end of a step, in world units.
function axisTexts(view: RulerView, step: number): { text: string; rect: Rect }[] {
  const layout = view.layout;
  const model = view.engine.model;
  const out: { text: string; rect: Rect }[] = [];
  const ticks = (rate: string | null, y: number) => {
    const set = axisTicks(model, rate);
    set.texts.forEach((text, i) => {
      if (!set.labelled[i]) return;
      const width = estimateMeasure.width(text, RT.tick);
      const x = layout.x0 + ((set.units[i] ?? 0) / 60) * layout.length;
      const centre = Math.min(Math.max(x, layout.x0 + width / 2), layout.right - width / 2);
      out.push({ text, rect: { x: centre - width / 2, y: y - RT.tick.line / 2, width, height: RT.tick.line } });
    });
  };
  ticks(null, layout.top.tickY);
  ticks(model.lasting(step).rate, layout.bottom.tickY);
  for (const id of model.scales) {
    const cell = layout.cells.get(id);
    const label = model.index.get(id)?.label ?? "";
    if (cell) out.push({ text: label, rect: { x: layout.labelX, y: cell.y, width: estimateMeasure.width(label, RT.scale), height: cell.height } });
  }
  return out;
}

// Texts that the edge of the picture cuts: partly inside and partly outside the container.
function cutAtEdge(input: Json, size: [number, number], step: number): string[] {
  const shown = show(input, size[0], size[1], step);
  try {
    const toScreen = worldToScreen(shown);
    return axisTexts(rulerView(shown), step)
      .map(({ text, rect }) => ({ text, box: toScreen(rect) }))
      .filter(({ box }) => box.x + box.width > 0.5 && box.x < size[0] - 0.5 && (box.x < -0.5 || box.x + box.width > size[0] + 0.5))
      .map(({ text, box }) => `"${text}" drawn from ${box.x.toFixed(0)} to ${(box.x + box.width).toFixed(0)} in a container ${String(size[0])} wide`);
  } finally {
    close(shown);
  }
}

describe("review V16 ruler, B1: a camera on part of the ruler cuts no tick label and no scale label at the edge of the picture (SPEC 13 \"Text is never cut\"; section 7, the camera's place)", () => {
  it("crowded steps[3] at 1280 by 720: the derived tick label −2,000,000 is not cut to \",000\"", () => {
    // Today: the camera on report and alert widens its region to the shape of the picture and keeps whole only
    // the tick labels that reach into the region before its margins; −2,000,000 lies in the margin and is cut.
    expect(cutAtEdge(fixture("test/fixtures/ruler/crowded.json"), [1280, 720], 3)).toEqual([]);
  });

  it("frames-and-seconds steps[3] at 390 by 700: the derived tick label 150 is not cut to \"15\"", () => {
    expect(cutAtEdge(fixture("test/fixtures/ruler/frames-and-seconds.json"), [390, 700], 3)).toEqual([]);
  });

  it("frames-and-seconds steps[1] at 390 by 700: the scale labels in the label column are not cut", () => {
    expect(cutAtEdge(fixture("test/fixtures/ruler/frames-and-seconds.json"), [390, 700], 1)).toEqual([]);
  });
});

// The distance from the dot of a callout's leader to a text, in screen pixels.
function dotClearance(input: Json, step: number, id: string): number {
  const shown = show(input, 1280, 720, step);
  try {
    const view = rulerView(shown);
    const model = view.engine.model;
    const p: Placing = { model, layout: view.layout, measure: estimateMeasure };
    const sample = settledSample(model, step);
    const state = view.engine.state(step);
    // The text of the object as drawn: for a gap its label and measures, for a window its own text line.
    const world = model.typeOf(id) === "gap" ? gapTextRect(p, step, sample, id, state.objects.get(id)) : view.anchor(id, { step, frame: null });
    if (!world) throw new Error(`no text for ${id}`);
    const text = worldToScreen(shown)(world);
    const found = notes(shown);
    if (found.length !== 1) throw new Error(`expected one callout, found ${String(found.length)}`);
    const [, , ax, ay] = (found[0] as { leader: [number, number, number, number] }).leader;
    const dx = Math.max(text.x - ax, 0, ax - (text.x + text.width));
    const dy = Math.max(text.y - ay, 0, ay - (text.y + text.height));
    return Math.hypot(dx, dy);
  } finally {
    close(shown);
  }
}

describe("review V16 ruler, B2: the dot of a callout's leader lies off the text it points at (SPEC 13: callouts \"do not cover the object they point at\" and \"their leaders cross no text\"; section 3: a gap's callout sits at its text)", () => {
  it("ruler-replay-window steps[3]: the leader's dot of the callout on the gap skipped does not cover the end of \"≈ 10.6 min\"", () => {
    // Today: the anchor is the text's own box, and the dot of radius 3.2 px sits on its edge, over the last letter.
    expect(dotClearance(example("ruler-replay-window") as Json, 3, "skipped")).toBeGreaterThanOrEqual(HUD.noteDot);
  });

  it("a callout on the window replay at ruler-replay-window steps[1] keeps its dot off the window's text", () => {
    const input = clone(example("ruler-replay-window") as Json);
    const steps = input["steps"] as Json[];
    steps[1] = { ...(steps[1] as Json), callout: [{ at: "replay", text: "Only 2.4 hours now" }] };
    expect(dotClearance(input, 1, "replay")).toBeGreaterThanOrEqual(HUD.noteDot);
  });
});
