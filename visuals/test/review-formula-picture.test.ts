// Review V13 of the formula template, round 1: focus on a term must not keep the rest of its line bright.
// SPEC 3.4: "A container that is dimmed by these rules but has a bright part draws its frame and label bright.
// This does not brighten its other parts." formula.md section 5: a term without an id "belongs, for visibility and
// focus, to the nearest object that holds it". Dimmed is DIM_OPACITY (0.72 in this build). See visuals/reviews/V13-formula-round-1.md, B3.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIM_OPACITY } from "../src/render/facts.js";
import { example, type Json } from "./helpers.js";
import { rig } from "./selection-rig.js";

function opacityOf(el: Element | null): number {
  let out = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden") return 0;
    const value = node.getAttribute("opacity");
    if (value !== null) out *= Number(value);
  }
  return out;
}

function textOpacity(scene: Json, step: number, text: string, nth = 0): number {
  const r = rig(scene, step);
  r.viz.seek(step, 5000);
  r.host.frame();
  const el = [...r.root.querySelectorAll("text.rv-fm-t")].filter((t) => t.textContent === text)[nth] ?? null;
  if (!el) throw new Error(`no text ${text}`);
  return opacityOf(el);
}

describe("review V13 formula, B3: a line that is bright only because one of its terms is listed dims its other parts (SPEC 3.4, section 5)", () => {
  it("formula-block-window step 2, focus [base, tb]: W, = and the numerator of the cap are dimmed, t_block is not", () => {
    const scene = example("formula-block-window");
    expect(textOpacity(scene, 2, "2")).toBe(1);
    for (const text of ["W", "24", "3,600"]) expect(textOpacity(scene, 2, text), text).toBeCloseTo(DIM_OPACITY, 2);
  });

  it("formula-retry-budget step 4, focus [over, six-result]: = 0.5 s × 63 of the line n = 6 is dimmed", () => {
    const scene = example("formula-retry-budget");
    expect(textOpacity(scene, 4, "63")).toBeCloseTo(DIM_OPACITY, 2);
  });

  it("edge-formula step 5 (an open edge), focus [rate, after]: F = of the line fee is no brighter than its term 1,000 USDC", () => {
    const scene = JSON.parse(readFileSync("test/fixtures/graph-walk/edge-formula.json", "utf8")) as Json;
    expect(textOpacity(scene, 5, "1,000", 0)).toBeCloseTo(DIM_OPACITY, 2);
    expect(textOpacity(scene, 5, "F", 0)).toBeCloseTo(DIM_OPACITY, 2);
  });
});
