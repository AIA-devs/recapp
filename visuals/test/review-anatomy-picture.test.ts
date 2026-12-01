// Review V12 of the anatomy template, round 1: faults of the picture that the screenshots showed, checked on
// what the view draws in jsdom. Each block names its finding in visuals/reviews/V12-anatomy-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIM_OPACITY } from "../src/render/facts.js";
import { estimateMeasure } from "../src/render/measure.js";
import { layoutOf } from "../src/templates/anatomy/layout.js";
import { L, STYLE } from "../src/templates/anatomy/metrics.js";
import { edited, engineOf, poolScene } from "./anatomy-fixtures.js";
import type { Json } from "./helpers.js";
import { rig } from "./selection-rig.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function opacityOf(el: Element | null): number {
  let out = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden") return 0;
    const value = node.getAttribute("opacity");
    if (value !== null) out *= Number(value);
  }
  return out;
}

function settled(scene: Json, step: number): Element {
  const r = rig(scene, step);
  r.viz.seek(step, 5000);
  r.host.frame();
  return r.root;
}

// The core dims to DIM_OPACITY (0.72 today; SPEC 13 says 35 %, a matter of the core, not of this template).
const DIMMED = DIM_OPACITY + 0.01;

describe("review V12 anatomy, B1: focus dims a whole object, signs included (SPEC 13 'focus dims a whole object, signs included'; section 5, focus rule 2)", () => {
  it("four-parts-long-rule step 3: the rule is out of focus, and so are the accent outlines of its marked terms p-compute and free", () => {
    const root = settled(fixture("test/fixtures/anatomy/four-parts-long-rule.json"), 3);
    const symbol = [...root.querySelectorAll(".rv-an-rule .rv-an-row:not(.rv-an-evaluated) text")].find((el) => el.textContent === "S");
    expect(opacityOf(symbol ?? null), "the rule's own text is dimmed").toBeLessThanOrEqual(DIMMED);
    for (const id of ["p-compute", "free"]) {
      const signs = [...root.querySelectorAll(`.rv-an-term[data-id="${id}"] path`)];
      expect(signs.length, `the mark outline and glyph of ${id}`).toBeGreaterThan(0);
      expect(Math.max(...signs.map(opacityOf)), `the brightest mark sign of ${id}`).toBeLessThanOrEqual(DIMMED);
    }
  });

  it("a rule marked changed, out of focus: its mark bar is dimmed with it", () => {
    const scene = edited(poolScene(), (s) => {
      const steps = s["steps"] as Json[];
      (steps[1] as Json)["mark"] = { rule: "changed" };
    });
    const root = settled(scene, 1);
    const bar = root.querySelector(".rv-an-rule-bar");
    expect(bar).not.toBeNull();
    expect(opacityOf(bar), "the rule's mark bar while the focus is on part a").toBeLessThanOrEqual(DIMMED);
  });
});

describe("review V12 anatomy, B4: a struck old text has its place, so it never lies on the caption of its line (section 8 'Reserved'; section 6 'Changed figures'; SPEC 13 'Text is never cut, never overlaps')", () => {
  it("null-back step 1: apples.value goes back to no text; the struck $123,456,789.00 beside — ends left of nothing and starts right of the caption", () => {
    const input = fixture("test/fixtures/review-anatomy/null-back.json");
    const engine = engineOf(input);
    const layout = layoutOf({ instance: engine.instance, steps: engine.scene.steps, measure: estimateMeasure });
    const line = layout.parts.get("apples")?.lines.find((entry) => entry.name === "value");
    expect(line).toBeDefined();
    if (!line) return;
    const frame = engine.frame(1, 5000, { byId: new Map(), actions: [], minMs: 0 } as never, "full");
    const struck = frame.paint.texts.get("apples.value")?.struck;
    expect(struck?.text, "the draw strikes the old text at this step").toBe("$123,456,789.00");
    const captionEnd = line.captionX + estimateMeasure.width("estimated value", STYLE.caption);
    const struckStart = line.right - estimateMeasure.width("—", STYLE.figure) - L * 1.2 - estimateMeasure.width(struck?.text ?? "", STYLE.figure);
    expect(struckStart, `struck text from x=${struckStart.toFixed(1)}, caption to x=${captionEnd.toFixed(1)}`).toBeGreaterThanOrEqual(captionEnd);
  });
});
