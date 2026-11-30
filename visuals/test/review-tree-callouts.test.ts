// Review V11 of the tree template, round 1: several callouts of one step on one node. Section 8.1 puts each
// callout of the list look in the margin level with its node's row, and moves the ones that would overlap down
// by whole rows in the order of the step's callout; section 8.2 stacks the callouts of one node in its slot, in
// that order, top-aligned with the body. The view hands every callout to the shared placer instead
// (view.ts:392-396 and :458-460), which spreads them over the picture. Mounted in the fake host at 1280 by 720,
// the step's end; Chromium shows the same (screenshots 03 and 04 in visuals/reviews/V11-tree-round-1/), and at
// 390 by 300 one callout lies on another (05 and 06). See visuals/reviews/V11-tree-round-1.md, B3.
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/layout/geometry.js";
import type { TreeView } from "../src/templates/tree/view.js";
import { example, type Json } from "./helpers.js";
import { close, show, worldToScreen, type Shown } from "./review-checklist-fixtures.js";

const TEXTS = ["Called for each of the fifty orders.", "Each call waits for the one before it.", "Most of the two seconds are spent here."];

function withStack(file: string, at: string): Json {
  const scene = example(file);
  const steps = scene["steps"] as Json[];
  (steps[1] as Json)["callout"] = TEXTS.map((text) => ({ at, text }));
  return scene;
}

function treeView(shown: Shown): TreeView {
  const views = (shown.viz as unknown as { views: Map<number, { view: unknown }> }).views;
  const placed = views.get(0);
  if (!placed) throw new Error("no view");
  return placed.view as TreeView;
}

// The callout boxes on screen, in the order of the step's callout, found by their text.
function boxes(shown: Shown): Rect[] {
  const found = new Map<string, Rect>();
  for (const root of Array.from(shown.container.querySelectorAll(".rv-note"))) {
    if (root.getAttribute("visibility") === "hidden" || root.getAttribute("opacity") === "0") continue;
    const box = root.querySelector(".rv-note-box");
    if (!box) continue;
    const text = Array.from(root.querySelectorAll(".rv-note-text tspan"))
      .map((t) => t.textContent ?? "")
      .join(" ");
    const n = (name: string) => Number(box.getAttribute(name));
    found.set(text, { x: n("x"), y: n("y"), width: n("width"), height: n("height") });
  }
  return TEXTS.map((text) => {
    const hit = [...found].find(([shown]) => shown.startsWith(text.slice(0, 12)));
    if (!hit) throw new Error(`no callout "${text}"`);
    return hit[1];
  });
}

describe("review V11 tree, B3: the callouts of one node stand in the order of the step, where 8.1 and 8.2 put them", () => {
  it("list look, three callouts on refunds.ts at 1280 by 720: each level with the row or lower, one under the other in order (8.1)", () => {
    const shown = show(withStack("tree-refund-files", "refunds-ts"), 1280, 720, 1);
    try {
      const row = worldToScreen(shown)(treeView(shown).anchor("refunds-ts", { step: 1, frame: null }) as Rect);
      const placed = boxes(shown);
      // Today: tops at 272.8, 8 and 66; the row's top is at 271.7.
      placed.forEach((box) => expect(box.y).toBeGreaterThanOrEqual(row.y - 2));
      for (let i = 1; i < placed.length; i++) expect((placed[i] as Rect).y).toBeGreaterThanOrEqual((placed[i - 1] as Rect).y + (placed[i - 1] as Rect).height - 0.5);
      placed.forEach((box) => expect(box.x).toBeGreaterThanOrEqual(row.x + row.width));
    } finally {
      close(shown);
    }
  });

  it("tree look, three callouts on loadCustomer() at 1280 by 720: stacked right of the body, the first top-aligned with it (8.2)", () => {
    const shown = show(withStack("tree-orders-call-tree", "load-customer"), 1280, 720, 1);
    try {
      const layout = treeView(shown).layout;
      if (layout.look !== "tree") throw new Error("not the tree look");
      const body = worldToScreen(shown)((layout.boxes.get("load-customer") as { body: Rect }).body);
      const placed = boxes(shown);
      // Today: tops at 316.5, 479.4 and 533.4 (the body's top is at 298.7), in the order 0, 1, 2 but 130 px apart.
      for (let i = 1; i < placed.length; i++) {
        const above = placed[i - 1] as Rect;
        const gap = (placed[i] as Rect).y - (above.y + above.height);
        expect(gap).toBeGreaterThanOrEqual(-0.5);
        expect(gap).toBeLessThanOrEqual(16);
      }
      placed.forEach((box) => expect(box.x).toBeGreaterThanOrEqual(body.x + body.width));
      expect(Math.abs((placed[0] as Rect).y - body.y)).toBeLessThanOrEqual(4);
    } finally {
      close(shown);
    }
  });
});
