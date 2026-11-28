import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { motionCurve } from "../src/core/curve.js";
import type { Point } from "../src/layout/geometry.js";
import { buildPassage, PASSAGE, passageAt, passagePosition, type PassageTrack } from "../src/templates/flow/passage.js";

const W = 40;
const H = 20;

function roomIn(rects: Map<string, Rect>): (node: string, from: Point, inward: Point) => number {
  return (node, from, inward) => {
    const r = rects.get(node);
    if (!r) return 0;
    let depth = 0;
    const at = (d: number) => ({ x: from.x + inward.x * d, y: from.y + inward.y * d });
    const inside = (p: Point) => p.x >= r.x - 0.5 && p.x <= r.x + r.width + 0.5 && p.y >= r.y - 0.5 && p.y <= r.y + r.height + 0.5;
    while (depth < 600 && inside(at(depth + 1))) depth += 1;
    return depth;
  };
}

const BOXES = new Map<string, Rect>([
  ["a", { x: 0, y: -25, width: 100, height: 50 }],
  ["b", { x: 200, y: -25, width: 100, height: 50 }],
  ["c", { x: 400, y: -25, width: 100, height: 50 }],
]);

function straight(): PassageTrack {
  const track = buildPassage({
    path: ["a", "b", "c"],
    lines: [
      [{ x: 100, y: 0 }, { x: 200, y: 0 }],
      [{ x: 300, y: 0 }, { x: 400, y: 0 }],
    ],
    width: W,
    height: H,
    room: roomIn(BOXES),
  });
  if (!track) throw new Error("no track");
  return track;
}

function xAt(track: PassageTrack, fraction: number): number {
  return passageAt(track, fraction, 1, 1).point.x;
}

function lightAt(track: PassageTrack, x: number, node: string): number {
  for (let f = 0; f <= 1; f += 1 / 20000) {
    if (Math.abs(xAt(track, f) - x) < 0.05) return passageAt(track, f, 1, 1).lights.get(node) ?? 0;
  }
  throw new Error(`never at ${String(x)}`);
}

describe("where a packet is on a path through a node (the soft passage)", () => {
  const track = straight();

  it("starts wholly inside its first node and ends wholly inside its last, a little deeper than needed so the ends of the curve are hidden", () => {
    const start = xAt(track, 0);
    const end = xAt(track, 1);
    expect(start + W / 2).toBeLessThanOrEqual(100);
    expect(start + W / 2).toBeGreaterThan(100 - 30);
    expect(end - W / 2).toBeGreaterThanOrEqual(400);
    expect(end - W / 2).toBeLessThan(400 + 30);
    expect(passageAt(track, 0, 1, 1).opacity).toBe(1);
    expect(passageAt(track, 1, 1, 1).opacity).toBe(1);
  });

  it("moves forward without a jump, through the node in the middle", () => {
    let previous = xAt(track, 0);
    let biggest = 0;
    for (let i = 1; i <= 2000; i++) {
      const x = xAt(track, i / 2000);
      expect(x).toBeGreaterThanOrEqual(previous - 1e-9);
      biggest = Math.max(biggest, x - previous);
      previous = x;
    }
    expect(biggest).toBeLessThan(1);
    expect(xAt(track, 0.5)).toBeGreaterThan(200);
    expect(xAt(track, 0.5)).toBeLessThan(300);
  });

  it("counts the part where the packet is wholly hidden in a node it passes at half its length", () => {
    const hidden = 300 - W / 2 - (200 + W / 2);
    expect(track.weighted).toBeCloseTo(track.end - track.start - hidden * (1 - PASSAGE.inside), 6);
    expect(passagePosition(track, 0)).toBe(track.start);
    const fractionAt = (x: number) => {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (xAt(track, mid) < x) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const inside = fractionAt(280) - fractionAt(220);
    const outside = fractionAt(180) - fractionAt(120);
    expect(inside / outside).toBeCloseTo(PASSAGE.inside, 3);
  });

  it("lights the node it passes as the packet goes in, fully while it is wholly inside, and dims it as the packet comes out", () => {
    expect(lightAt(track, 175, "b")).toBe(0);
    expect(lightAt(track, 180, "b")).toBeCloseTo(0, 4);
    expect(lightAt(track, 190, "b")).toBeCloseTo(0.15625, 2);
    expect(lightAt(track, 200, "b")).toBeCloseTo(0.5, 2);
    expect(lightAt(track, 220, "b")).toBeCloseTo(1, 4);
    expect(lightAt(track, 250, "b")).toBe(1);
    expect(lightAt(track, 300, "b")).toBeCloseTo(0.5, 2);
    expect(lightAt(track, 320, "b")).toBeCloseTo(0, 4);
  });

  it("lights the first node from nothing as the flight starts, and the last node until the light fades after the arrival", () => {
    expect(passageAt(track, 0, 0, 1).lights.get("a") ?? 0).toBe(0);
    expect(passageAt(track, 0, 0.5, 1).lights.get("a")).toBeCloseTo(0.5, 9);
    expect(passageAt(track, 0, 1, 1).lights.get("a")).toBe(1);
    expect(passageAt(track, 1, 1, 1).lights.get("c")).toBe(1);
    const landing = passageAt(track, 1, 1, 0.25);
    expect(landing.lights.get("c")).toBe(0.25);
    expect(landing.opacity).toBe(0);
    expect(passageAt(track, 0.5, 1, 1).lights.get("a") ?? 0).toBe(0);
    expect(passageAt(track, 0.5, 1, 1).lights.get("c") ?? 0).toBe(0);
  });

  it("at the time of a flight is at e(u) of its weighted length", () => {
    for (const u of [0.1, 0.3, 0.5, 0.9]) {
      const s = passagePosition(track, motionCurve(u));
      const weightedSoFar = track.stretches.filter((x) => x.from <= s).reduce((sum, x) => sum + (Math.min(s, x.to) - x.from) * x.weight, 0);
      expect(weightedSoFar / track.weighted).toBeCloseTo(motionCurve(u), 6);
    }
  });
});

describe("a node narrower than the packet at an end of the path", () => {
  it("starts with its back at the far side of the node and fades in over the part that sticks out", () => {
    const rects = new Map<string, Rect>([
      ["p", { x: 70, y: -25, width: 30, height: 50 }],
      ["b", { x: 200, y: -25, width: 100, height: 50 }],
    ]);
    const track = buildPassage({ path: ["p", "b"], lines: [[{ x: 100, y: 0 }, { x: 200, y: 0 }]], width: W, height: H, room: roomIn(rects) })!;
    const start = passageAt(track, 0, 1, 1);
    expect(start.point.x - W / 2).toBeCloseTo(70, 0);
    expect(track.fadeIn).toBeCloseTo(W / 2 - (30 - W / 2), 0);
    expect(start.opacity).toBe(0);
    let f = 0;
    while (passagePosition(track, f) - track.start < track.fadeIn / 2) f += 1e-4;
    expect(passageAt(track, f, 1, 1).opacity).toBeCloseTo(0.5, 1);
    expect(passageAt(track, 0.5, 1, 1).opacity).toBe(1);
    expect(track.fadeOut).toBe(0);
  });
});

describe("a path that turns round in a node", () => {
  it("goes into the node, lights it fully, and comes back out the way it went in", () => {
    const track = buildPassage({
      path: ["a", "b", "a"],
      lines: [
        [{ x: 100, y: 0 }, { x: 200, y: 0 }],
        [{ x: 200, y: 0 }, { x: 100, y: 0 }],
      ],
      width: W,
      height: H,
      room: roomIn(BOXES),
    })!;
    let deepest = 0;
    let light = 0;
    let previous = passageAt(track, 0, 1, 1).point;
    for (let i = 1; i <= 4000; i++) {
      const at = passageAt(track, i / 4000, 1, 1);
      expect(Math.hypot(at.point.x - previous.x, at.point.y - previous.y)).toBeLessThan(1);
      previous = at.point;
      deepest = Math.max(deepest, at.point.x);
      light = Math.max(light, at.lights.get("b") ?? 0);
    }
    expect(deepest - W / 2).toBeGreaterThanOrEqual(200);
    expect(deepest + W / 2).toBeLessThanOrEqual(300);
    expect(light).toBe(1);
    expect(passageAt(track, 1, 1, 1).point.x + W / 2).toBeLessThanOrEqual(100);
  });
});
