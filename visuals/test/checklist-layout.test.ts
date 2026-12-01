import { describe, expect, it } from "vitest";
import { uiUnits } from "../src/core/text-units.js";
import { overlapArea, type Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { estimateChecklist, score } from "../src/templates/checklist/estimate.js";
import { arrange, BOX, computeChecklistLayout, containerFor, L, type ChecklistLayout } from "../src/templates/checklist/layout.js";
import { ChecklistModel } from "../src/templates/checklist/model.js";
import { example, type Json } from "./helpers.js";
import { checklistEngine, mailScene, validChecklist } from "./checklist-fixtures.js";

function model(input: unknown): ChecklistModel {
  return new ChecklistModel(validChecklist(input));
}

function layoutOf(input: unknown, aspect = 16 / 9): ChecklistLayout {
  const engine = checklistEngine(input);
  return computeChecklistLayout({ model: engine.model, measure: estimateMeasure, tallies: engine.tallies() }, aspect);
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function sized(size: { width: number; height: number }): [number, number] {
  return [round(size.width), round(size.height)];
}

describe("checklist: the size estimate of section 7, in label sizes", () => {
  it("checklist-order-emails: beside is drawn larger in 1280 by 720", () => {
    const estimate = estimateChecklist(model(example("checklist-order-emails")));
    expect(Object.values(estimate.columns).map(round)).toEqual([30.6, 18.7, 28.1]);
    expect(sized(estimate.beside)).toEqual([88.2, 40.2]);
    expect(sized(estimate.below)).toEqual([57.7, 51.5]);
    expect(estimate.arrangement).toBe("beside");
    expect(sized(estimate)).toEqual([88.2, 40.2]);
  });

  it("checklist-dark-mode: a callout on an ask adds its margin, and below is drawn larger", () => {
    const estimate = estimateChecklist(model(example("checklist-dark-mode")));
    expect(Object.values(estimate.columns).map(round)).toEqual([25.2, 24.65, 31.2]);
    expect(sized(estimate.beside)).toEqual([108.45, 38.9]);
    expect(sized(estimate.below)).toEqual([74.85, 48.9]);
    expect(estimate.arrangement).toBe("below");
  });

  it("an item counts its longest line, the label at its longest over all steps and with \"not asked\", and an ask its outcome line", () => {
    const scene: Json = {
      version: 1,
      template: "checklist",
      title: "Sizes",
      asks: [{ id: "a", label: "Short", outcome: "x".repeat(20) }, { id: "b", label: "Also" }],
      work: [{ id: "w", label: "Nine char", answers: ["a"] }, { id: "u", label: "Unasked" }],
      steps: [{ set: { w: { label: "A label of twenty ch" } } }],
    };
    const estimate = estimateChecklist(model(scene));
    expect(round(estimate.items.get("a")?.width ?? 0)).toBe(round(uiUnits("x".repeat(20)) + 2.4 + 1.1));
    expect(estimate.items.get("b")?.lines).toBe(2);
    expect(round(estimate.items.get("w")?.width ?? 0)).toBe(round(uiUnits("A label of twenty ch", true) + 2.4));
    expect(round(estimate.items.get("u")?.width ?? 0)).toBe(round(uiUnits("Unasked not asked", true) + 2.4));
    const askColumn = 1.3 + 2 * (1.3 * 2 + 1.2) + 1.2;
    expect(round(estimate.beside.height)).toBe(round(2.4 + 2.5 + askColumn));
    expect(round(estimate.beside.width)).toBe(round(2.4 + estimate.columns.ask + 6 + estimate.columns.work));
    expect(estimate.arrangement).toBe("below");
    expect(estimate.below).toEqual(estimate.beside);
  });

  it("without work items there is no work column and no space for links; risks below are as wide as the ask column", () => {
    const scene: Json = {
      version: 1,
      template: "checklist",
      title: "No work",
      asks: [{ id: "a", label: "x".repeat(20) }],
      risks: [{ id: "r", label: "y".repeat(10), details: ["z".repeat(60)] }],
      steps: [{}],
    };
    const estimate = estimateChecklist(model(scene));
    const ask = uiUnits("x".repeat(20), true) + 3.5;
    const risk = uiUnits("z".repeat(60)) + 3.5;
    expect(round(estimate.beside.width)).toBe(round(2.4 + ask + 2.4 + risk));
    expect(round(estimate.below.width)).toBe(round(2.4 + ask));
    const lines = 1 + Math.ceil(uiUnits("z".repeat(60)) / (ask - 3.5));
    expect(round(estimate.below.height)).toBe(round(2.4 + 2.5 + (1.3 + 2.5) + 1.2 + 1.3 + (1.3 * lines + 1.2)));
  });

  it("callout margins: on asks, on work items, and on risks beside; with the risks below a risk's callout shares the work margin", () => {
    const base = mailScene();
    const plain = estimateChecklist(model(base));
    const steps = base["steps"] as Json[];
    (steps[1] as Json)["callout"] = [{ at: "email", text: "Here" }];
    (steps[2] as Json)["callout"] = [{ at: "backoff", text: "There" }];
    (steps[5] as Json)["callout"] = [{ at: "twice", text: "And here" }];
    const marked = estimateChecklist(model(base));
    expect(round(marked.beside.width - plain.beside.width)).toBe(round(3 * 16.6));
    expect(round(marked.below.width - plain.below.width)).toBe(round(2 * 16.6));
    (steps[1] as Json)["callout"] = [{ at: "email->worker", text: "On a link" }];
    (steps[2] as Json)["callout"] = [];
    const link = estimateChecklist(model(base));
    expect(round(link.beside.width - plain.beside.width)).toBe(round(16.6));
  });

  it("the arrangement drawn larger wins, by the smaller of the two ratios", () => {
    const estimate = estimateChecklist(model(example("checklist-dark-mode")));
    expect(score(estimate.below)).toBeGreaterThan(score(estimate.beside));
    expect(score({ width: 110, height: 60 })).toBeCloseTo(Math.min(1280 / 110, 720 / 60));
  });
});

function overlaps(a: Rect, b: Rect): boolean {
  return overlapArea(a, b) > 0;
}

describe("checklist: the layout (section 7)", () => {
  const layout = layoutOf(example("checklist-order-emails"));

  it("two columns, asks on the left and work on the right, boxes of one width per column, the links' space between", () => {
    const asks = ["email", "fast", "retry", "provider", "tests", "unsubscribe"].map((id) => layout.items.get(id)?.rect as Rect);
    const work = ["queue", "worker", "iface", "unit"].map((id) => layout.items.get(id)?.rect as Rect);
    expect(new Set(asks.map((r) => r.width)).size).toBe(1);
    expect(new Set(work.map((r) => r.width)).size).toBe(1);
    expect(new Set(asks.map((r) => r.x)).size).toBe(1);
    const askRight = (asks[0] as Rect).x + (asks[0] as Rect).width;
    expect(round((work[0] as Rect).x - askRight)).toBe(round(6 * L));
    for (let i = 1; i < asks.length; i++) expect(round((asks[i] as Rect).y - ((asks[i - 1] as Rect).y + (asks[i - 1] as Rect).height))).toBe(round(BOX.gap));
  });

  it("array order is kept, hidden items have their places, and nothing overlaps", () => {
    const rects = [...layout.items.values()].map((item) => item.rect);
    expect(layout.items.size).toBe(12);
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(overlaps(rects[i] as Rect, rects[j] as Rect)).toBe(false);
    const ys = ["queue", "worker", "iface", "unit"].map((id) => layout.items.get(id)?.rect.y ?? 0);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });

  it("every ask reserves the same outcome space under its details, whether it has an outcome or not", () => {
    const email = layout.items.get("email");
    const retry = layout.items.get("retry");
    expect(email?.outcomeLines).toBe(1);
    expect(retry?.outcomeLines).toBe(1);
    expect(round((email?.rect.height ?? 0) - BOX.line)).toBe(round(BOX.line + 2 * BOX.padY));
    expect(layout.items.get("queue")?.outcomeLines).toBe(0);
  });

  it("links run from the right edge of the ask to the left edge of the work item, and two links leaving one item start apart", () => {
    for (const route of layout.links.values()) {
      const ask = layout.items.get(route.ask)?.rect as Rect;
      const work = layout.items.get(route.work)?.rect as Rect;
      const [segment] = route.segments;
      expect(segment?.[0].x).toBeCloseTo(ask.x + ask.width);
      expect(segment?.[3].x).toBeCloseTo(work.x);
      expect(segment?.[0].y).toBeGreaterThan(ask.y);
      expect(segment?.[0].y).toBeLessThan(ask.y + ask.height);
      expect(segment?.[3].y).toBeGreaterThan(work.y);
      expect(segment?.[3].y).toBeLessThan(work.y + work.height);
    }
    const start = (id: string) => layout.links.get(id)?.segments[0]?.[0].y;
    const end = (id: string) => layout.links.get(id)?.segments[0]?.[3].y;
    expect(start("email->queue")).not.toBe(start("email->worker"));
    expect(end("fast->queue")).not.toBe(end("email->queue"));
    expect(end("email->worker")).not.toBe(end("retry->worker"));
  });

  it("the tally sits left-aligned with the ask column, the headers above their columns", () => {
    const ask = layout.items.get("email")?.rect as Rect;
    expect(layout.tally.x).toBe(ask.x);
    expect(layout.tally.y + BOX.tally).toBeLessThanOrEqual(ask.y - BOX.header + 0.001);
    const header = layout.headers.get("work");
    expect(header?.text).toBe("Work");
    expect(round((header?.y ?? 0) + BOX.header)).toBe(round(layout.items.get("queue")?.rect.y ?? 0));
    expect([...layout.headers.values()].map((h) => h.text)).toEqual(["Asked", "Work", "Open risks"]);
  });

  it("risks beside: a third column right of the work column; below: under the taller column, as wide as both columns and the gap", () => {
    const engine = checklistEngine(example("checklist-order-emails"));
    const input = { model: engine.model, measure: estimateMeasure, tallies: engine.tallies() };
    const beside = arrange(input, "beside", 16 / 9);
    const below = arrange(input, "below", 16 / 9);
    const work = beside.items.get("queue")?.rect as Rect;
    const risk = beside.items.get("twice")?.rect as Rect;
    expect(risk.x).toBeGreaterThan(work.x + work.width);
    expect(risk.y).toBe(work.y);
    const ask = below.items.get("email")?.rect as Rect;
    const workBelow = below.items.get("queue")?.rect as Rect;
    const riskBelow = below.items.get("twice")?.rect as Rect;
    const lowest = Math.max(...[...below.items.values()].filter((item) => item.section !== "risk").map((item) => item.rect.y + item.rect.height));
    expect(riskBelow.x).toBe(ask.x);
    expect(round(riskBelow.width)).toBe(round(workBelow.x + workBelow.width - ask.x));
    expect(round(riskBelow.y)).toBe(round(lowest + BOX.gap + BOX.header));
  });

  it("a callout on an ask reserves room left of the ask column", () => {
    const scene = mailScene();
    ((scene["steps"] as Json[])[1] as Json)["callout"] = [{ at: "email", text: "A callout of some length" }];
    const plain = layoutOf(mailScene());
    const marked = layoutOf(scene);
    expect(marked.items.get("email")?.rect.x).toBeGreaterThan((plain.items.get("email")?.rect.x ?? 0) + 100);
  });

  it("in 1280 by 720 the text keeps its natural width; in a phone-shaped container the columns wrap to draw the picture larger", () => {
    expect(layout.share).toBe(1);
    const phone = layoutOf(example("checklist-order-emails"), 390 / 700);
    expect(phone.share).toBeLessThan(1);
    const engine = checklistEngine(example("checklist-order-emails"));
    const unwrapped = arrange({ model: engine.model, measure: estimateMeasure, tallies: engine.tallies() }, phone.arrangement, phone.aspect, 1);
    const container = containerFor(phone.aspect, 0);
    expect(score(phone.bounds, container)).toBeGreaterThan(score(unwrapped.bounds, container));
    const ask = phone.items.get("retry");
    expect(ask?.rect.height).toBeGreaterThan(layout.items.get("retry")?.rect.height ?? Infinity);
  });

  it("the layout is computed once: the same scene gives the same layout", () => {
    expect(JSON.stringify([...layoutOf(example("checklist-dark-mode")).items])).toBe(JSON.stringify([...layoutOf(example("checklist-dark-mode")).items]));
  });
});
