// Review V4 of the timeline template, round 1: what a viewer sees, checked on the drawn SVG (happy-dom, estimated text).
// See visuals/reviews/V4-timeline-round-1.md. Each failing test is one finding there.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GLYPH_HALF } from "../src/render/facts.js";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { barRange, BOX, TL_TEXT } from "../src/templates/timeline/layout.js";
import type { TimelineView } from "../src/templates/timeline/view.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const EVENT_GLYPH = 0.75;

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`fixtures/review-timeline/${name}.json`, import.meta.url), "utf8")) as Json;
}

interface Drawn {
  viz: Viz;
  root: HTMLElement;
  view: TimelineView;
}

function draw(scene: Json, step: number, size: [number, number] = [1280, 720]): Drawn {
  const host = new FakeHost(size[0], size[1]);
  const root = host.container();
  const viz = createVizWithHost(host, root, scene, { step: -1, motion: "full" });
  host.frame();
  void viz.setStep(step, { animate: false });
  host.frame();
  const view = (viz as unknown as { views: Map<number, { view: TimelineView }> }).views.get(0)?.view;
  if (!view) throw new Error("no view");
  return { viz, root, view };
}

function shown(el: Element | null): boolean {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden" || node.getAttribute("opacity") === "0") return false;
  }
  return el !== null;
}

function lastDrawnLaneBottom(view: TimelineView, lanes: readonly string[]): number {
  return Math.max(...lanes.map((id) => {
    const box = view.layout.lanes.get(id);
    if (!box) throw new Error(id);
    return box.top + box.height;
  }));
}

describe("review V4 timeline: S4, a done span narrower than 4 px is drawn done", () => {
  const scene: Json = {
    version: 1,
    template: "timeline",
    title: "An acknowledgement that takes one millisecond",
    unit: "ms",
    lanes: [{ id: "q", label: "Queue" }, { id: "w", label: "Worker" }],
    spans: [
      { id: "ack", lane: "q", label: "ack", start: 0, end: 1 },
      { id: "work", lane: "w", label: "work", start: 1, end: 1000 },
    ],
    steps: [{ now: 1 }, { now: 0.5 }, {}, {}],
  };

  it("with the now line at its end, the 4 px bar has no pending part (section 5: done when end <= now)", () => {
    const { root, viz } = draw(scene, 0);
    const bar = root.querySelector('.rv-tl-span[data-id="ack"]');
    const pending = [...(bar?.querySelectorAll("rect.rv-tl-faint") ?? [])].filter(shown);
    expect(pending).toHaveLength(0);
    viz.destroy();
  });
});

describe("review V4 timeline: S1, lines that run into the room of a hidden group", () => {
  const drawnLanes = ["b-backup", "b-reindex", "b-report"];

  it("the now line ends at the bottom of the last drawn lane, not 240 px lower in empty space (nightly-jobs, step 1)", () => {
    const { root, view, viz } = draw(example("timeline-nightly-jobs"), 1);
    const line = [...root.querySelectorAll(".rv-tl-now line")].find(shown);
    expect(line).toBeDefined();
    expect(Number(line?.getAttribute("y2"))).toBeLessThanOrEqual(lastDrawnLaneBottom(view, drawnLanes) + 1);
    viz.destroy();
  });

  it("the tick guides and the guide of a global event end there too", () => {
    const { root, view, viz } = draw(example("timeline-nightly-jobs"), 1);
    const bottom = lastDrawnLaneBottom(view, drawnLanes) + 1;
    const guides = [...root.querySelectorAll(".rv-tl-tick-guide, .rv-tl-guide-line")].filter(shown);
    expect(guides.length).toBeGreaterThan(0);
    for (const guide of guides) expect(Number(guide.getAttribute("y2"))).toBeLessThanOrEqual(bottom);
    viz.destroy();
  });
});

describe("review V4 timeline: S2, the room under the axis for a global event's diamond and its signs", () => {
  it("the frame of the first group does not run along the axis through the diamonds of global events", () => {
    const { view, viz } = draw(fixture("facts"), 0);
    const frame = view.layout.groups.get("calls")?.rect;
    expect(frame).toBeDefined();
    expect((frame?.y ?? 0) - view.layout.axisY).toBeGreaterThanOrEqual(BOX.diamond / 2);
    viz.destroy();
  });

  it("the mark glyph on the bottom-left corner of a global diamond does not reach the first text line of the first lane", () => {
    const { view, viz } = draw(fixture("ends"), 2);
    const glyphBottom = view.layout.axisY + BOX.diamond / 2 + GLYPH_HALF.mark().h * EVENT_GLYPH;
    const text = view.layout.texts.get("compile");
    expect(text).toBeDefined();
    expect((text?.y ?? 0) - TL_TEXT.span.line / 2).toBeGreaterThanOrEqual(glyphBottom);
    viz.destroy();
  });
});

describe("review V4 timeline: N3, a global event that moves with reduced motion", () => {
  it("its guide line cross-fades with its diamond instead of standing at the new time from 0 ms", () => {
    const scene: Json = {
      version: 1,
      template: "timeline",
      title: "The page is ready sooner",
      unit: "ms",
      lanes: [{ id: "a", label: "API" }],
      spans: [{ id: "call", lane: "a", label: "call", start: 0, end: 280 }],
      events: [{ id: "ready", label: "ready", time: 500 }],
      steps: [{ times: { ready: { time: 300 } } }, {}, {}, {}],
    };
    const host = new FakeHost();
    const root = host.container();
    const viz = createVizWithHost(host, root, scene, { step: -1, motion: "reduced" });
    host.frame();
    viz.seek(0, 50);
    host.frame();
    const view = (viz as unknown as { views: Map<number, { view: TimelineView }> }).views.get(0)?.view;
    if (!view) throw new Error("no view");
    const oldX = view.layout.x0 + (500 / view.layout.end) * view.layout.length;
    const diamonds = [...(root.querySelector('.rv-tl-event[data-id="ready"]')?.children ?? [])].filter(shown);
    expect(diamonds).toHaveLength(2);
    const guides = [...root.querySelectorAll(".rv-tl-guide-line")].filter(shown).map((line) => Number(line.getAttribute("x1")));
    expect(guides.some((x) => Math.abs(x - oldX) < 0.5)).toBe(true);
    viz.destroy();
  });
});

describe("review V4 timeline: the builder's flag, texts at the ends of the axis (N1, judged acceptable)", () => {
  it("a span text pushed in from an end still covers its bar's midpoint and stays inside the picture", () => {
    const scene = fixture("ends");
    for (let step = -1; step < 4; step++) {
      const { view, viz } = draw(scene, step);
      for (const id of ["compile", "unit", "upload"]) {
        const rect = view.anchor(id, { step, frame: null });
        const time = view.engine.model.lasting(step).spans.get(id);
        if (!rect || !time) throw new Error(id);
        const bar = barRange(view.layout, time.start, time.end);
        const mid = (bar.left + bar.right) / 2;
        expect(rect.x).toBeLessThanOrEqual(mid);
        expect(rect.x + rect.width).toBeGreaterThanOrEqual(mid);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(view.layout.bounds.width);
      }
      viz.destroy();
    }
  });
});
