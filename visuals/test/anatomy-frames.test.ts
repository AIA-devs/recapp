import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { rig } from "./selection-rig.js";
import { edited, invoiceScene, poolScene } from "./anatomy-fixtures.js";

const SCENES: [string, () => Json][] = [
  ["pool", poolScene],
  ["invoice", invoiceScene],
  ...readdirSync("test/fixtures/anatomy").map((file): [string, () => Json] => [file, () => JSON.parse(readFileSync(`test/fixtures/anatomy/${file}`, "utf8")) as Json]),
];

function opacityOf(el: Element | null): number {
  let out = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden") return 0;
    const value = node.getAttribute("opacity");
    if (value !== null) out *= Number(value);
  }
  return out;
}

describe.each(SCENES)("anatomy frames: %s", (_name, make) => {
  for (const motion of ["full", "reduced"] as const) {
    it(`draws every step at four moments with ${motion} motion, with no broken number`, () => {
      const host = new FakeHost();
      const container = host.container();
      const viz = createVizWithHost(host, container, make(), { step: -1, motion });
      host.frame();
      const root = container.querySelector(".rv-root") as Element;
      const count = viz.steps.length;
      for (let step = -1; step < count; step++) {
        const minMs = step >= 0 ? (viz.steps[step]?.minMs ?? 0) : 0;
        for (const f of [0, 0.3, 0.6, 1]) {
          viz.seek(step, Math.round(minMs * f));
          host.frame();
          expect(root.innerHTML).not.toMatch(/NaN|undefined|Infinity/);
        }
      }
      viz.destroy();
    });
  }
});

describe("anatomy frames: what is drawn", () => {
  const at = (scene: Json, step: number, ms: number) => {
    const r = rig(scene, step);
    r.viz.seek(step, ms);
    r.host.frame();
    return r;
  };

  it("the evaluated row is drawn from the step that evaluates the rule, and its figures show the texts of the step", () => {
    const shown = (step: number) => [...at(poolScene(), step, 1000).root.querySelectorAll(".rv-an-evaluated text")].filter((el) => opacityOf(el) > 0.5).map((el) => el.textContent);
    expect(shown(2)).toEqual([]);
    expect(shown(3)).toEqual(["L", "=", "$737k", "+", "?", "=", "?"]);
  });

  it("the decision shows ? without an outcome, and the outcome's label and sublabel after it", () => {
    const labels = (step: number) => [...at(poolScene(), step, 1000).root.querySelectorAll(".rv-an-decision text")].filter((el) => opacityOf(el) > 0.5).map((el) => el.textContent);
    expect(labels(3)).toContain("?");
    expect(labels(4)).toEqual(expect.arrayContaining(["skip write", "keep stored"]));
    expect(labels(4)).not.toContain("?");
  });

  it("a figure that changes draws its old text struck through, and not in the next step", () => {
    const old = (step: number) => [...at(invoiceScene(), step, 1000).root.querySelectorAll(".rv-an-old")].filter((el) => opacityOf(el) > 0.5).map((el) => el.textContent).filter(Boolean);
    expect(old(4).sort()).toEqual(["$0.40 / call", "$480,000", "$480,124.40"].sort());
    expect(old(5)).toEqual([]);
  });

  it("the captions are never dimmed, though their part is", () => {
    const r = at(poolScene(), 3, 1000);
    const part = r.root.querySelector('.rv-an-part[data-id="a"]');
    expect(opacityOf(part)).toBeLessThan(1);
    const captions = [...r.root.querySelectorAll(".rv-an-captions")];
    expect(captions.length).toBe(2);
    for (const group of captions) expect(opacityOf(group)).toBe(1);
  });

  it("a ghost is drawn only while it is shown", () => {
    const ghost = (step: number) => opacityOf(at(poolScene(), step, 1000).root.querySelector('.rv-an-ghost[data-id="zero"]'));
    expect([4, 5, 6].map(ghost)).toEqual([0, 1, 0]);
  });

  it("the status and badge of a part are drawn, and a threshold has a glyph for its verdict", () => {
    const r = at(poolScene(), 4, 1000);
    expect([...r.root.querySelectorAll('.rv-an-part[data-id="a"] .rv-badge-text')].map((el) => el.textContent)).toContain("priced");
    expect(r.root.querySelectorAll('.rv-an-readout[data-id="floor"] .rv-status, .rv-an-readout[data-id="floor"] g').length).toBeGreaterThan(0);
  });

  it("the example chip belongs to the scene", () => {
    expect(rig(poolScene(), 0).root.querySelectorAll(".rv-example-chip").length).toBe(1);
    expect(rig(invoiceScene(), 0).root.querySelectorAll(".rv-example-chip").length).toBe(0);
  });

  it("a part that is shown later is not drawn before, figures included", () => {
    const scene = edited(poolScene(), (s) => ((s["parts"] as Json[])[1] as Json)["hidden"] = true);
    (scene["steps"] as Json[]).forEach((step) => {
      delete (step as Json)["focus"];
      delete (step as Json)["callout"];
      delete (step as Json)["pulse"];
      if (step["set"]) delete (step["set"] as Json)["b"];
    });
    ((scene["steps"] as Json[])[2] as Json)["show"] = ["b"];
    const r1 = at(scene, 1, 1000);
    expect(opacityOf(r1.root.querySelector('.rv-an-part[data-id="b"]'))).toBe(0);
    expect(opacityOf(r1.root.querySelector('.rv-an-figure[data-id="b.price"]'))).toBe(0);
    const r2 = at(scene, 2, 1000);
    expect(opacityOf(r2.root.querySelector('.rv-an-part[data-id="b"]'))).toBe(1);
    expect(opacityOf(r2.root.querySelector('.rv-an-figure[data-id="b.price"]'))).toBe(1);
  });
});
