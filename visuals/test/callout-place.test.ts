import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { overlapArea } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { Hud, type Placement } from "../src/runtime/hud.js";
import { FakeHost } from "./host.js";

// Where a callout goes (section 13; the core's finding at 390 px): over no node or label when a place without
// them exists in the picture; otherwise over as little as possible, and never over its own object or an
// object its step focuses on.

const TEXT = "Rows from before the migration have no created_at; PostgreSQL puts them first";

function hud(): Hud {
  const host = new FakeHost(390, 700);
  const svg = host.document.createElementNS("http://www.w3.org/2000/svg", "svg");
  host.document.body.appendChild(svg);
  return new Hud(host.document, svg, estimateMeasure);
}

function box(anchor: Rect, p: Placement): Rect {
  return { x: anchor.x + anchor.width / 2 + p.dx, y: anchor.y + anchor.height / 2 + p.dy, width: p.width, height: p.height };
}

// A column of nodes down a phone-width picture, the anchor in the middle.
function column(bounds: Rect, gapAt: number | null): Rect[] {
  const rects: Rect[] = [];
  for (let y = bounds.y; y < bounds.y + bounds.height; y += 60) {
    if (gapAt !== null && y >= gapAt && y < gapAt + 120) continue;
    rects.push({ x: bounds.x, y, width: bounds.width, height: 44 });
  }
  return rects;
}

describe("callouts in a narrow picture", () => {
  const bounds = { x: 8, y: 8, width: 374, height: 684 };

  it("take the one free place when there is one, however far it is", () => {
    const rects = column(bounds, 500);
    const anchor = rects[2] as Rect;
    const p = hud().place(TEXT, anchor, { rects: rects.filter((r) => r !== anchor), lines: [] }, [], bounds);
    const b = box(anchor, p);
    for (const r of rects) expect(overlapArea(b, r)).toBe(0);
  });

  it("wrap narrower when only a narrow place is free", () => {
    const narrowBounds = { x: 8, y: 8, width: 374, height: 400 };
    const rects: Rect[] = [];
    for (let y = 8; y < 408; y += 50) rects.push({ x: 8, y, width: 374, height: 40 });
    const anchor = rects[0] as Rect;
    // A free slot 150 wide and 120 high on the right, nothing wider.
    const holed = rects.flatMap((r) => (r.y > 150 && r.y < 300 ? [{ ...r, width: 220 }] : [r]));
    const p = hud().place(TEXT, anchor, { rects: holed.filter((r) => r !== anchor), lines: [] }, [], narrowBounds);
    const b = box(anchor, p);
    expect(p.wrap).toBeLessThan(236);
    for (const r of holed) if (r !== anchor) expect(overlapArea(b, r)).toBe(0);
  });

  it("with no free place, cover the fewest objects and never the focused one", () => {
    const rects = column(bounds, null);
    const anchor = rects[5] as Rect;
    // Focused: the rows above the anchor, so the callout has to go below it, over rows that are not focused.
    const focused = [rects[3] as Rect, rects[4] as Rect];
    const p = hud().place(TEXT, anchor, { rects: rects.filter((r) => r !== anchor), lines: [] }, [], bounds, focused);
    const b = box(anchor, p);
    expect(overlapArea(b, anchor)).toBe(0);
    for (const r of focused) expect(overlapArea(b, r)).toBe(0);
    expect(b.y).toBeGreaterThan(anchor.y);
    const covered = rects.filter((r) => overlapArea(b, r) > 0).length;
    expect(covered).toBeLessThanOrEqual(2);
  });
});
