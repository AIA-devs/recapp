import { describe, expect, it } from "vitest";
import type { FontSpec, Measure, Rect } from "../src/core/template.js";
import { TEXT } from "../src/render/fonts.js";
import { HUD } from "../src/render/hud-layout.js";
import { drawnMeasure, estimateMeasure } from "../src/render/measure.js";
import { SVG_NS } from "../src/render/svg.js";
import { Hud } from "../src/runtime/hud.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { example } from "./helpers.js";
import { FakeHost } from "./host.js";
import { sequenceEngine } from "./sequence-fixtures.js";
import { flowEngine } from "./flow-fixtures.js";

const PAGE_FONT_SCALE = 1.12;

function pageWidth(text: string, font: FontSpec): number {
  return estimateMeasure.width(text, font) * PAGE_FONT_SCALE;
}

function fontOf(style: string | null): FontSpec | null {
  const match = /font:\s*(?:italic\s+)?(\d+)\s+([\d.]+)px\s+(.*)$/.exec(style ?? "");
  if (!match) return null;
  return { weight: Number(match[1]), size: Number(match[2]), family: (match[3] ?? "").includes("monospace") ? "mono" : "sans" };
}

function withPageFont(host: FakeHost): () => void {
  let proto: object | null = host.document.createElementNS(SVG_NS, "text");
  while (proto && !Object.prototype.hasOwnProperty.call(proto, "getComputedTextLength")) proto = Object.getPrototypeOf(proto) as object | null;
  if (!proto) throw new Error("No getComputedTextLength in the test DOM.");
  const target = proto as { getComputedTextLength(this: SVGTextContentElement): number };
  const original = target.getComputedTextLength;
  target.getComputedTextLength = function (this: SVGTextContentElement) {
    const font = fontOf(this.getAttribute("style"));
    return font ? pageWidth(this.textContent ?? "", font) : 0;
  };
  return () => {
    target.getComputedTextLength = original;
  };
}

function fakeText(connected: boolean, length: (text: string, style: string | null) => number) {
  const calls: string[] = [];
  const text = {
    textContent: "",
    style: null as string | null,
    setAttribute(name: string, value: string) {
      if (name === "style") this.style = value;
    },
    getComputedTextLength() {
      calls.push(this.textContent);
      return length(this.textContent, this.style);
    },
  };
  const svg = {
    isConnected: connected,
    setAttribute() {},
    appendChild() {},
  };
  const doc = {
    createElementNS(_ns: string, tag: string) {
      return tag === "svg" ? svg : text;
    },
  } as unknown as Document;
  return { doc, svg, text, calls };
}

const half: Measure = { width: (text) => text.length * 5 };

describe("text is measured as the page draws it", () => {
  it("measures with the drawn font once the drawing is in the page, and remembers the width", () => {
    const fake = fakeText(true, (value, style) => (style?.includes("12.5px") ? value.length * 9 : -1));
    const measure = drawnMeasure(fake.doc, half);
    expect(measure.width("abcd", TEXT.callout)).toBe(36);
    expect(measure.width("abcd", TEXT.callout)).toBe(36);
    expect(fake.calls).toEqual(["abcd"]);
    expect(fake.text.style).toContain(`${String(TEXT.callout.weight)} ${String(TEXT.callout.size)}px`);
  });

  it("falls back to the host's measure while the drawing is not in the page", () => {
    const fake = fakeText(false, () => 99);
    const measure = drawnMeasure(fake.doc, half);
    expect(measure.width("abcd", TEXT.callout)).toBe(20);
    expect(fake.calls).toEqual([]);
  });

  it("falls back when the page gives no width for a text that has letters, and does not remember that", () => {
    let drawn = 0;
    const fake = fakeText(true, () => drawn);
    const measure = drawnMeasure(fake.doc, half);
    expect(measure.width("abcd", TEXT.label)).toBe(20);
    drawn = 50;
    expect(measure.width("abcd", TEXT.label)).toBe(50);
    expect(measure.width(" ", TEXT.label)).toBe(50);
  });
});

const CASES: [string, string, number][] = [
  ["sequence", "sequence-login", 1],
  ["flow", "flow-order-emails", 4],
  ["flow", "flow-two-databases", 4],
  ["pipeline", "pipeline-recapp", 5],
  ["table", "table-order-status", 4],
];

describe("callout text is never wider than its bubble when the page's font differs from the canvas", () => {
  for (const [template, name, step] of CASES) {
    for (const theme of ["light", "dark"] as const) {
      it(`${template}: ${name} step ${String(step)}, ${theme}`, () => {
        const host = new FakeHost(1280, 720);
        const restore = withPageFont(host);
        try {
          const container = host.container();
          createVizWithHost(host, container, example(name), { step, motion: "full", theme });
          host.run(4000);
          const notes = [...container.querySelectorAll(".rv-note")];
          expect(notes.length).toBeGreaterThan(0);
          for (const note of notes) {
            const box = Number(note.querySelector(".rv-note-box")?.getAttribute("width"));
            const lines = [...note.querySelectorAll(".rv-note-text tspan")].map((span) => span.textContent ?? "");
            expect(lines.length).toBeGreaterThan(0);
            for (const line of lines) expect(pageWidth(line, TEXT.callout)).toBeLessThanOrEqual(box - 2 * HUD.notePadX + 0.01);
          }
        } finally {
          restore();
        }
      });
    }
  }
});

function distanceToRect(x: number, y: number, r: Rect): number {
  const dx = Math.max(r.x - x, 0, x - (r.x + r.width));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.height));
  return Math.hypot(dx, dy);
}

function dotClearOf(anchor: Rect, label: Rect): void {
  const hud = new Hud(new FakeHost().document, new FakeHost().document.createElementNS(SVG_NS, "svg"), estimateMeasure);
  for (const [dx, dy] of [
    [0, -120],
    [0, 120],
    [-300, 0],
    [300, 0],
    [-200, -90],
    [200, 90],
  ] as const) {
    const [, , ax, ay] = hud.leader(anchor, { dx, dy, width: 120, height: 40, wrap: HUD.noteMax });
    expect(distanceToRect(ax, ay, label)).toBeGreaterThanOrEqual(HUD.noteDot);
  }
}

describe("the dot of a callout's leader stays off the label it points at", () => {
  it("sequence: a message's anchor leaves room around its label", () => {
    const input = example("sequence-login");
    const engine = sequenceEngine(input);
    const host = new FakeHost();
    const view = engine.createView({ document: host.document, measure: estimateMeasure, idPrefix: "t", aspect: 16 / 9 }) as unknown as {
      anchor(id: string, at: { step: number; frame: null }): Rect | undefined;
      messages: Map<string, { labelRect(status: undefined): Rect | null }>;
    };
    let checked = 0;
    for (const [id, message] of view.messages) {
      const label = message.labelRect(undefined);
      const anchor = view.anchor(id, { step: -1, frame: null });
      if (!label || !anchor) continue;
      dotClearOf(anchor, label);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("flow: an edge's anchor leaves room around its label", () => {
    const engine = flowEngine(example("flow-order-emails"));
    const host = new FakeHost();
    const view = engine.createView({ document: host.document, measure: estimateMeasure, idPrefix: "t", aspect: 16 / 9 }) as unknown as {
      anchor(id: string, at: { step: number; frame: null }): Rect | undefined;
      edges: Map<string, { labelRect(status: undefined): Rect | null }>;
    };
    let checked = 0;
    for (const [id, edge] of view.edges) {
      const label = edge.labelRect(undefined);
      const anchor = view.anchor(id, { step: -1, frame: null });
      if (!label || !anchor) continue;
      dotClearOf(anchor, label);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
