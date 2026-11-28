import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { bodySpan, type Body } from "../src/render/body.js";
import { BADGE } from "../src/render/facts.js";
import { baselineOffset, TEXT } from "../src/render/fonts.js";
import { estimateMeasure } from "../src/render/measure.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { CLOUD, computeFlowLayout, PERSON, REFERENCE_ASPECT as FLOW_ASPECT } from "../src/templates/flow/layout.js";
import { FLOW_BODY } from "../src/templates/flow/place.js";
import { NODE } from "../src/templates/flow/sizing.js";
import { computeSequenceLayout, REFERENCE_ASPECT } from "../src/templates/sequence/layout.js";
import { SequenceModel } from "../src/templates/sequence/model.js";
import { HEAD, shapePaths } from "../src/templates/sequence/shapes.js";
import type { SequenceScene } from "../src/templates/sequence/types.js";
import { flowEngine } from "./flow-fixtures.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const SHAPES = [
  ["box", "service"],
  ["cylinder", "database"],
  ["pipe", "queue"],
  ["cloud", "external"],
  ["page", "file"],
  ["person", "user"],
] as const;

type ShapeName = (typeof SHAPES)[number][0];

const LONG = "Reconcile the ledger with the provider";

const VARIANTS = [
  ["label alone", "Email service", null],
  ["label and sublabel", "Email service", "third party"],
  ["wrapped label", LONG, null],
  ["wrapped label and sublabel", LONG, "third party"],
] as const;

interface Block {
  top: number;
  bottom: number;
  left: number;
}

function visible(el: Element): boolean {
  for (let at: Element | null = el; at; at = at.parentElement) if (at.getAttribute("visibility") === "hidden") return false;
  return true;
}

function translation(el: Element | null): { x: number; y: number } {
  const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(el?.getAttribute("transform") ?? "");
  return { x: Number(match?.[1] ?? 0), y: Number(match?.[2] ?? 0) };
}

function drawnBlock(node: Element): Block {
  let top = Infinity;
  let bottom = -Infinity;
  let left = Infinity;
  for (const text of node.querySelectorAll("text.rv-label, text.rv-sublabel")) {
    if (!visible(text)) continue;
    const label = text.classList.contains("rv-label");
    const style = label ? TEXT.label : TEXT.sublabel;
    const group = label ? text.parentElement?.parentElement ?? null : null;
    const shift = translation(group);
    for (const span of text.querySelectorAll("tspan")) {
      const baseline = Number(span.getAttribute("y")) + shift.y;
      top = Math.min(top, baseline - baselineOffset(style.size) - style.line / 2);
      bottom = Math.max(bottom, baseline - baselineOffset(style.size) + style.line / 2);
      left = Math.min(left, Number(span.getAttribute("x")) + shift.x);
    }
  }
  const glyph = node.querySelector(":scope > g.rv-kind");
  if (glyph) {
    const at = translation(glyph);
    top = Math.min(top, at.y);
    bottom = Math.max(bottom, at.y + NODE.glyph);
    left = Math.min(left, at.x);
  }
  return { top, bottom, left };
}

function cylinderBottom(x0: number, x1: number, w: number, ry: number): number {
  const t = Math.min(1, Math.max(Math.abs(x0 - w / 2), Math.abs(x1 - w / 2)) / (w / 2));
  return ry * Math.sqrt(1 - t * t) - ry;
}

function valleys(w: number): number[] {
  const span = w - 2 * CLOUD.side;
  const bumps = Math.max(2, Math.round(span / CLOUD.bumpWidth));
  return Array.from({ length: bumps + 1 }, (_, i) => CLOUD.side + (i * span) / bumps);
}

function visibleBody(shape: ShapeName, w: number, h: number, x0: number, x1: number, capRy: number): { top: number; bottom: number } {
  switch (shape) {
    case "cylinder":
      expect(x0 < w / 2 && x1 > w / 2, "the block spans the middle of the cylinder").toBe(true);
      return { top: 2 * capRy, bottom: h + cylinderBottom(x0, x1, w, capRy) };
    case "cloud":
      expect(valleys(w).some((x) => x > x0 && x < x1), "the block reaches under a valley of the cloud").toBe(true);
      return { top: CLOUD.base, bottom: h };
    default:
      return { top: 0, bottom: h };
  }
}

function flowScene(kind: string): Json {
  return {
    version: 1,
    template: "flow",
    title: "Text in the middle",
    direction: "right",
    nodes: VARIANTS.map(([, label, sub], i) => ({ id: `n${String(i)}`, kind, label, ...(sub ? { sublabel: sub } : {}) })),
    edges: [],
    steps: [{ say: "All." }],
  };
}

function rooms(container: Element, id: string, shape: ShapeName, w: number, h: number, textRight: number, capRy: number): { above: number; below: number; block: Block } {
  const node = container.querySelector(`.rv-node[data-id="${id}"]`);
  if (!node) throw new Error(id);
  const block = drawnBlock(node);
  const body = visibleBody(shape, w, h, block.left, textRight, capRy);
  return { above: block.top - body.top, below: body.bottom - block.bottom, block };
}

describe("the block of text sits in the middle of the visible body of a flow node (section 13)", () => {
  for (const [shape, kind] of SHAPES) {
    describe(shape, () => {
      const input = flowScene(kind);
      const host = new FakeHost(1280, 720);
      const container = host.container();
      const viz = createVizWithHost(host, container, input, { step: 0 });
      host.frame();
      viz.seek(0, viz.steps[0]?.minMs ?? 0);
      const layout = computeFlowLayout(flowEngine(input).model, estimateMeasure, FLOW_ASPECT);
      VARIANTS.forEach(([name], i) => {
        const id = `n${String(i)}`;
        it(name, () => {
          const box = layout.nodes.get(id);
          const rect = layout.rects.get(id);
          if (!box || !rect) throw new Error(id);
          const dx = (rect.width - box.width) / 2;
          const { above, below, block } = rooms(container, id, shape, rect.width, rect.height, dx + box.textX + box.textWidth, NODE.capRy);
          if (shape === "person") {
            expect(block.top - PERSON.shoulderBottom).toBeGreaterThanOrEqual(6);
            expect(Math.abs(block.top - PERSON.shoulderBottom - (rect.height - block.bottom))).toBeLessThan(0.5);
            return;
          }
          expect(Math.abs(above - below), `room above ${above.toFixed(2)}, below ${below.toFixed(2)}`).toBeLessThan(0.5);
          expect(above).toBeGreaterThan(5);
        });
      });
    });
  }

  it("the cloud of the fault: Email service, third party, is no longer pressed into the valleys", () => {
    const box: Body = { shape: "cloud", width: 150, height: 64, spec: FLOW_BODY };
    const span = bodySpan(box, 30, 120);
    expect(span.top).toBeCloseTo(CLOUD.base, 6);
    expect(span.bottom).toBe(64);
  });

  it("the cylinder reads from the front arc of its top to its bottom arc", () => {
    const body: Body = { shape: "cylinder", width: 140, height: 62, spec: FLOW_BODY };
    expect(bodySpan(body, 60, 80).top).toBeCloseTo(2 * NODE.capRy, 6);
    expect(bodySpan(body, 60, 80).bottom).toBeGreaterThan(61.9);
    expect(bodySpan(body, 0, 140).bottom).toBeCloseTo(62 - NODE.capRy, 6);
  });
});

function sequenceScene(labels: readonly [string, string][]): Json {
  return {
    version: 1,
    template: "sequence",
    title: "Text in the middle",
    participants: labels.map(([kind, label], i) => ({ id: `p${String(i)}`, kind, label })),
    messages: [{ id: "m", from: "p0", to: "p1", label: "x" }],
    steps: [{ say: "All." }],
  };
}

describe("the label of a participant sits in the middle of the visible body (section 13)", () => {
  for (const label of ["Mailer", LONG]) {
    describe(label === LONG ? "wrapped label" : "label alone", () => {
      const input = sequenceScene(SHAPES.map(([, kind]) => [kind, label] as [string, string]));
      const host = new FakeHost(1280, 720);
      const container = host.container();
      const viz = createVizWithHost(host, container, input, { step: 0 });
      host.frame();
      viz.seek(0, viz.steps[0]?.minMs ?? 0);
      const result = validateScene(input);
      if (!result.ok) throw new Error("invalid");
      const layout = computeSequenceLayout(new SequenceModel(result.value as SequenceScene), estimateMeasure, REFERENCE_ASPECT);
      SHAPES.forEach(([shape], i) => {
        const id = `p${String(i)}`;
        it(shape, () => {
          const head = layout.heads.get(id);
          if (!head) throw new Error(id);
          const { box } = head;
          const { above, below, block } = rooms(container, id, shape, box.width, box.height, box.textX + box.textWidth, HEAD.capRy);
          if (shape === "person") {
            expect(block.top - PERSON.shoulderBottom).toBeGreaterThanOrEqual(6);
            expect(Math.abs(block.top - PERSON.shoulderBottom - (box.height - block.bottom))).toBeLessThan(0.5);
            return;
          }
          expect(Math.abs(above - below), `room above ${above.toFixed(2)}, below ${below.toFixed(2)}`).toBeLessThan(0.5);
          expect(above).toBeGreaterThan(5);
        });
      });
    });
  }

  it("a wrapped label of a pipe with a badge stays below the badge and within a pixel of the middle", () => {
    const input = sequenceScene([
      ["queue", LONG],
      ["service", "Mailer"],
    ]);
    (input["steps"] as Json[])[0] = { say: "All.", set: { p0: { badge: "retry 3" } } };
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, input, { step: 0 });
    host.frame();
    viz.seek(0, viz.steps[0]?.minMs ?? 0);
    const result = validateScene(input);
    if (!result.ok) throw new Error("invalid");
    const head = computeSequenceLayout(new SequenceModel(result.value as SequenceScene), estimateMeasure, REFERENCE_ASPECT).heads.get("p0");
    if (!head) throw new Error("p0");
    const { box } = head;
    const { above, below, block } = rooms(container, "p0", "pipe", box.width, box.height, box.textX + box.textWidth, HEAD.capRy);
    expect(block.top).toBeGreaterThanOrEqual(shapePaths(box).badge.y + BADGE.height / 2 - 0.01);
    expect(Math.abs(above - below)).toBeLessThan(1.5);
  });
});
