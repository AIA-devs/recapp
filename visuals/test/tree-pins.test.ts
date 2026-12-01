import { describe, expect, it } from "vitest";
import type { CalloutPin, Rect } from "../src/core/template.js";
import { estimateMeasure } from "../src/render/measure.js";
import { Hud, type Placement } from "../src/runtime/hud.js";
import { pinPlacements, type PinnedNote } from "../src/runtime/pins.js";
import { FakeHost } from "./host.js";

function hud(): Hud {
  const host = new FakeHost(1280, 720);
  const svg = host.document.createElementNS("http://www.w3.org/2000/svg", "svg");
  host.document.body.appendChild(svg);
  return new Hud(host.document, svg, estimateMeasure);
}

const BOUNDS: Rect = { x: 8, y: 8, width: 1264, height: 704 };
const ROW = 30;
const SHORT = "Runs once.";
const LONG = "Runs once on deploy and creates the refunds table, with a foreign key to the orders table.";

function note(text: string, anchor: Rect, pin: Partial<CalloutPin> = {}): PinnedNote {
  return { text, anchor, pin: { x: 700, y: anchor.y, width: 240, stack: "s", rows: 0, ...pin } };
}

function rowAt(index: number): Rect {
  return { x: 100, y: 100 + index * ROW, width: 580, height: ROW };
}

function box(anchor: Rect, p: Placement): Rect {
  return { x: anchor.x + anchor.width / 2 + p.dx, y: anchor.y + anchor.height / 2 + p.dy, width: p.width, height: p.height };
}

describe("tree: callouts pinned by a template (core pins)", () => {
  it("the first note has its top at the pin, its left edge at the pin, and wraps inside the room", () => {
    const anchor = rowAt(2);
    const placed = pinPlacements(hud(), [note(LONG, anchor, { width: 200 })], BOUNDS).get(0) as Placement;
    const rect = box(anchor, placed);
    expect(rect.x).toBe(700);
    expect(rect.y).toBeCloseTo(anchor.y, 6);
    expect(rect.width).toBeLessThanOrEqual(200);
    expect(placed.height).toBeGreaterThan(ROW);
  });

  it("notes of one stack stand one under the other in order, a few pixels apart, whole rows apart in a list", () => {
    const anchor = rowAt(2);
    const free = pinPlacements(hud(), [note(LONG, anchor), note(SHORT, anchor), note(LONG, anchor)], BOUNDS);
    const boxes = [0, 1, 2].map((i) => box(anchor, free.get(i) as Placement));
    for (let i = 1; i < 3; i++) {
      const gap = (boxes[i] as Rect).y - ((boxes[i - 1] as Rect).y + (boxes[i - 1] as Rect).height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(16);
    }
    const rows = pinPlacements(hud(), [note(LONG, anchor, { rows: ROW }), note(SHORT, anchor, { rows: ROW }), note(LONG, anchor, { rows: ROW })], BOUNDS);
    const lined = [0, 1, 2].map((i) => box(anchor, rows.get(i) as Placement));
    lined.forEach((rect, i) => {
      expect((rect.y - anchor.y) / ROW).toBeCloseTo(Math.round((rect.y - anchor.y) / ROW), 6);
      if (i > 0) expect(rect.y).toBeGreaterThanOrEqual((lined[i - 1] as Rect).y + (lined[i - 1] as Rect).height);
    });
  });

  it("a note on a row above the stack of an earlier note stays level with its row when it does not overlap", () => {
    const placed = pinPlacements(hud(), [note(SHORT, rowAt(10), { rows: ROW }), note(SHORT, rowAt(2), { rows: ROW })], BOUNDS);
    expect(box(rowAt(10), placed.get(0) as Placement).y).toBeCloseTo(rowAt(10).y, 6);
    expect(box(rowAt(2), placed.get(1) as Placement).y).toBeCloseTo(rowAt(2).y, 6);
  });

  it("notes of different stacks do not push each other", () => {
    const anchor = rowAt(2);
    const placed = pinPlacements(hud(), [note(LONG, anchor, { stack: "a" }), note(LONG, anchor, { stack: "b" })], BOUNDS);
    expect(box(anchor, placed.get(1) as Placement).y).toBeCloseTo(anchor.y, 6);
  });

  it("notes that would end below the last row move up together, by whole rows, but not above the first row", () => {
    const within = { top: 100, bottom: 100 + 10 * ROW };
    const anchor = rowAt(9);
    const placed = pinPlacements(hud(), [note(LONG, anchor, { rows: ROW, within })], BOUNDS).get(0) as Placement;
    const rect = box(anchor, placed);
    expect(rect.y + rect.height).toBeLessThanOrEqual(within.bottom);
    expect(rect.y + rect.height).toBeGreaterThan(within.bottom - ROW);
    expect(((anchor.y - rect.y) / ROW) % 1).toBeCloseTo(0, 6);
    const short = { top: 100, bottom: 100 + 2 * ROW };
    const high = box(rowAt(1), pinPlacements(hud(), [note(LONG, rowAt(1), { rows: ROW, within: short })], BOUNDS).get(0) as Placement);
    expect(high.y).toBeGreaterThanOrEqual(short.top);
  });

  it("a note stays inside the picture, wrapping narrower, but not under 100 px of text", () => {
    const anchor = rowAt(2);
    const placed = pinPlacements(hud(), [note(LONG, anchor, { x: 1200, width: 40 })], BOUNDS).get(0) as Placement;
    const rect = box(anchor, placed);
    expect(rect.x).toBeGreaterThanOrEqual(BOUNDS.x);
    expect(rect.x + rect.width).toBeLessThanOrEqual(BOUNDS.x + BOUNDS.width);
    expect(placed.wrap).toBeGreaterThanOrEqual(100);
    const low = box(rowAt(2), pinPlacements(hud(), [note(LONG, rowAt(2), { y: 700 })], BOUNDS).get(0) as Placement);
    expect(low.y + low.height).toBeLessThanOrEqual(BOUNDS.y + BOUNDS.height);
  });

  it("a callout that has no pin is not in the result", () => {
    expect([...pinPlacements(hud(), [null, note(SHORT, rowAt(1))], BOUNDS).keys()]).toEqual([1]);
  });
});
