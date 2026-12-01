import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import type { TextStyle } from "../src/render/fonts.js";
import { computeChecklistLayout, NARROWING, STYLE, type ChecklistLayout } from "../src/templates/checklist/layout.js";
import { NOT_ASKED } from "../src/templates/checklist/estimate.js";
import { example, type Json } from "./helpers.js";
import { checklistEngine } from "./checklist-fixtures.js";
import { capsScene, close, noWorkScene, show, smallScene, tallScene, unaskedScene, zoomOf } from "./review-checklist-fixtures.js";

const ASPECTS: [string, number][] = [
  ["1280x720", 1280 / 720],
  ["640x720", 640 / 720],
  ["390x700", 390 / 700],
];

function layoutOf(input: Json, aspect: number): { layout: ChecklistLayout; engine: ReturnType<typeof checklistEngine> } {
  const engine = checklistEngine(input);
  return { layout: computeChecklistLayout({ model: engine.model, measure: estimateMeasure, tallies: engine.tallies() }, aspect), engine };
}

function wordsOf(input: Json, aspect: number): { id: string; word: string; width: number; room: number }[] {
  const { layout, engine } = layoutOf(input, aspect);
  const model = engine.model;
  const out: { id: string; word: string; width: number; room: number }[] = [];
  for (const [id, box] of layout.items) {
    const texts: [string, TextStyle][] = [...model.labels(id).map((label): [string, TextStyle] => [label, STYLE.label]), ...model.details(id).map((detail): [string, TextStyle] => [detail, STYLE.detail])];
    const outcome = box.section === "ask" ? model.outcome(id) : null;
    if (outcome !== null) texts.push([outcome, STYLE.outcome]);
    if (box.section === "work" && model.unasked(id)) texts.push([NOT_ASKED, STYLE.detail]);
    for (const [text, style] of texts) {
      for (const word of text.split(/\s+/).filter(Boolean)) {
        const width = estimateMeasure.width(word, style);
        if (width > box.textWidth + 1) out.push({ id, word, width: Math.round(width), room: Math.round(box.textWidth) });
      }
    }
  }
  return out;
}

describe("review checklist: text wraps inside the box and is never cut (section 7, SPEC section 13)", () => {
  it.each(ASPECTS)("risks below a narrow ask column, without work items, at %s: every word fits its box", (_name, aspect) => {
    expect(wordsOf(noWorkScene(), aspect)).toEqual([]);
  });

  it.each(ASPECTS)("the examples and the stress scenes at %s: every word fits its box", (_name, aspect) => {
    for (const input of [example("checklist-order-emails"), example("checklist-dark-mode"), capsScene(), tallScene(true), smallScene()]) expect(wordsOf(input, aspect)).toEqual([]);
  });
});

describe("review checklist: narrowing the columns only when it draws the text larger (section 7, SPEC 3.7)", () => {
  it.each([
    ["one ask and work nobody asked for", unaskedScene],
    ["two asks and two work items", smallScene],
  ])("%s, drawn at the cap of 1.35 in 1280 by 720: the natural widths are kept and no label wraps", (_name, scene) => {
    const input = scene();
    const shown = show(input);
    const zoom = zoomOf(shown);
    close(shown);
    expect(zoom).toBeCloseTo(PICTURE.maxScale, 5);
    const { layout } = layoutOf(input, 1280 / 720);
    expect(layout.share).toBe(NARROWING.shares[0]);
    expect([...layout.items.values()].filter((box) => box.labelLines > 1).map((box) => box.id)).toEqual([]);
  });

  it("only asks and a risk in 1280 by 720: the risk is not wrapped while the picture is drawn at the cap", () => {
    const { layout, engine } = layoutOf(noWorkScene(), 1280 / 720);
    const risk = layout.items.get("nightly");
    expect(risk).toBeDefined();
    if (!risk) return;
    const natural = wrap(engine.model.labels("nightly")[0] ?? "", STYLE.label, 10000, estimateMeasure).length;
    expect(natural).toBe(1);
    const shown = show(noWorkScene());
    const zoom = zoomOf(shown);
    close(shown);
    expect(zoom).toBeCloseTo(PICTURE.maxScale, 5);
    expect(risk.labelLines).toBe(1);
  });

  it("control: the order-emails example in 1280 by 720 keeps its natural widths", () => {
    expect(layoutOf(example("checklist-order-emails"), 1280 / 720).layout.share).toBe(1);
  });
});
