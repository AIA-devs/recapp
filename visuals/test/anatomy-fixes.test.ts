import { describe, expect, it } from "vitest";
import { estimateMeasure } from "../src/render/measure.js";
import { L, STYLE } from "../src/templates/anatomy/metrics.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { rig } from "./selection-rig.js";
import { edited, engineOf, errorsOf, invoiceScene, poolScene } from "./anatomy-fixtures.js";

function opacityOf(el: Element | null): number {
  let out = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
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

describe("anatomy: the fixes of review round 1", () => {
  it("the callout of a figure goes right, whichever part holds it", () => {
    const view = engineOf(poolScene()).createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 });
    expect(view.calloutSide("a.price")).toBe("right");
    expect(view.calloutSide("b.price")).toBe("right");
  });

  it("a threshold in error is hatched, and one that is off loses its fill", () => {
    const hatched = settled(invoiceScene(), 3).querySelector('.rv-an-readout[data-id="limit"] .rv-hatch-fill');
    expect(opacityOf(hatched)).toBe(1);
    const off = settled(poolScene(), 4);
    expect(opacityOf(off.querySelector('.rv-an-readout[data-id="floor"] .rv-body'))).toBe(0);
  });

  it("the labels of the readouts, the decision, the ghosts and the rule's caption are drawn at the label size", () => {
    for (const key of ["readoutLabel", "decisionLabel", "ghost", "rule"] as const) expect(STYLE[key].size).toBe(L);
  });

  it("a figure that a step names with an empty text is refused with a message that says it once", () => {
    const [message] = errorsOf(edited(poolScene(), (s) => (((s["steps"] as Json[])[1] as Json)["figures"] = { "b.price": "" })));
    expect(message).toMatch(/"figures" gives "b\.price" an empty text\./);
  });
});
