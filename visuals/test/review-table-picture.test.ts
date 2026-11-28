// Review V5 of the table template, round 1: the struck old value of an update in the picture.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { estimateMeasure } from "../src/render/measure.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { valueStyle } from "../src/templates/table/layout.js";
import type { CellValue } from "../src/templates/table/types.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-table/${name}.json`, ROOT), "utf8")) as Json;
}

interface Piece {
  text: string;
  left: number;
  right: number;
  opacity: number;
}

function opacityOf(el: Element, stop: Element): number {
  let o = 1;
  for (let e: Element | null = el; e && e !== stop.parentElement; e = e.parentElement) {
    if (e.getAttribute("visibility") === "hidden") return 0;
    const v = e.getAttribute("opacity");
    if (v !== null) o *= Number(v);
  }
  return o;
}

function cellOf(container: HTMLElement, id: string): { left: number; right: number; pieces: Piece[] } {
  const root = container.querySelector(`g.rv-table-cell[data-id="${id}"]`);
  if (!root) throw new Error(`no cell ${id}`);
  const d = root.querySelector("path.rv-table-cellmark")?.getAttribute("d") ?? "";
  const m = /^M(-?[\d.]+) (-?[\d.]+)H(-?[\d.]+)/.exec(d);
  if (!m) throw new Error(`no outline for ${id}`);
  const left = Number(m[1]) - 4 - 2;
  const right = Number(m[3]) + 4 + 2;
  const pieces: Piece[] = [];
  for (const text of root.querySelectorAll("text.rv-table-value")) {
    const content = text.textContent ?? "";
    const opacity = opacityOf(text, root);
    if (content === "" || opacity <= 0.01) continue;
    const value: CellValue = content === "null" && (text.getAttribute("class") ?? "").includes("rv-table-null") ? null : content;
    const width = estimateMeasure.width(content, valueStyle(value));
    const x = Number(text.getAttribute("x"));
    const end = text.getAttribute("text-anchor") === "end";
    pieces.push({ text: content, left: end ? x - width : x, right: end ? x : x + width, opacity });
  }
  return { left, right, pieces };
}

function seekAt(scene: Json, step: number, ms: number, motion: "full" | "reduced" = "full"): { container: HTMLElement; destroy: () => void } {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const viz = createVizWithHost(host, container, scene, { step: -1, motion });
  host.frame();
  viz.seek(step, ms);
  host.frame();
  return { container, destroy: () => viz.destroy() };
}

const MEET = fixture("meet");

describe("review V5: the struck old value of the step before, when the same cell is updated again", () => {
  it("stays where it was at the end of that step when the next step starts (3.8: the step starts from the picture of step N-1)", () => {
    const end = seekAt(MEET, 1, 800);
    const before = cellOf(end.container, "t#r1.state").pieces.find((p) => p.text === "waiting-for-upstream-ack");
    end.destroy();
    const start = seekAt(MEET, 2, 0);
    const after = cellOf(start.container, "t#r1.state").pieces.find((p) => p.text === "waiting-for-upstream-ack");
    start.destroy();
    expect(before).toBeDefined();
    expect(after).toBeDefined();
    expect(after?.left).toBeCloseTo(before?.left ?? NaN, 0);
  });

  it.each([0, 100, 250])("lies inside its own cell at %i ms into the step (full motion)", (ms) => {
    const at = seekAt(MEET, 2, ms);
    const out: string[] = [];
    for (const id of ["t#r1.state", "t#r2.amount", "t#r1.amount"]) {
      const cell = cellOf(at.container, id);
      for (const p of cell.pieces) if (p.left < cell.left - 0.5 || p.right > cell.right + 0.5) out.push(`${id} "${p.text}" spans ${p.left.toFixed(0)}..${p.right.toFixed(0)}, the cell ${cell.left.toFixed(0)}..${cell.right.toFixed(0)}`);
    }
    at.destroy();
    expect(out).toEqual([]);
  });

  it("does not lie on the value that is moving aside in a right-aligned column (step 2 of meet, r2.amount at 0 ms)", () => {
    const at = seekAt(MEET, 2, 0);
    const cell = cellOf(at.container, "t#r2.amount");
    at.destroy();
    const overlapping = cell.pieces.flatMap((a, i) => cell.pieces.slice(i + 1).filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1).map((b) => `${a.text} x ${b.text}`));
    expect(overlapping).toEqual([]);
  });

  it("lies inside its own cell with reduced motion as well", () => {
    const at = seekAt(MEET, 2, 50, "reduced");
    const cell = cellOf(at.container, "t#r1.state");
    at.destroy();
    for (const p of cell.pieces) expect(p.right, p.text).toBeLessThanOrEqual(cell.right + 0.5);
  });
});

describe("review V5: values inside their cells at the end of every step of the review scenes", () => {
  it.each(["meet", "marks-combined", "show-insert", "limits-stacked"])("%s", (name) => {
    const scene = fixture(name);
    const steps = (scene["steps"] as Json[]).length;
    const out: string[] = [];
    for (let s = 0; s < steps; s++) {
      const at = seekAt(scene, s, 5000);
      for (const root of at.container.querySelectorAll("g.rv-table-cell")) {
        const id = root.getAttribute("data-id") ?? "";
        const cell = cellOf(at.container, id);
        for (const p of cell.pieces) if (p.left < cell.left - 0.5 || p.right > cell.right + 0.5) out.push(`step ${String(s)} ${id} "${p.text}"`);
      }
      at.destroy();
    }
    expect(out).toEqual([]);
  });
});
