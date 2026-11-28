import { describe, expect, it } from "vitest";
import { motionCurve } from "../src/core/curve.js";
import { programFrom } from "../src/scenes.js";
import type { Rect } from "../src/core/template.js";
import { estimateMeasure } from "../src/render/measure.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import { PACKET, packetWidth } from "../src/templates/flow/layout.js";
import type { FlowView } from "../src/templates/flow/view.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

interface Point {
  x: number;
  y: number;
}

interface ViewInside {
  edges: Map<string, { geometry: { samples: Point[] } }>;
  layout: { rects: Map<string, Rect> };
}

function chain(direction: "right" | "down", path: string[], labels = false): Json {
  return {
    version: 1,
    template: "flow",
    title: "Chain",
    direction,
    nodes: [
      { id: "a", kind: "service", label: "Alpha" },
      { id: "b", kind: "service", label: "Beta" },
      { id: "c", kind: "service", label: "Gamma" },
    ],
    edges: labels ? [{ from: "a", to: "b", label: "POST /orders" }, { from: "b", to: "c", label: "INSERT rows" }] : [{ from: "a", to: "b" }, { from: "b", to: "c" }],
    steps: [{ send: [{ path, label: "order" }] }, {}, {}, {}],
  };
}

function project(p: Point, line: Point[]): { distance: number; s: number } {
  let best = { distance: Infinity, s: 0 };
  let along = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i] as Point;
    const b = line[i + 1] as Point;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const k = len > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len))) : 0;
    const q = { x: a.x + dx * k, y: a.y + dy * k };
    const distance = Math.hypot(p.x - q.x, p.y - q.y);
    if (distance < best.distance) best = { distance, s: along + k * len };
    along += len;
  }
  return best;
}

function gap(box: Rect, rect: Rect): number {
  const dx = Math.max(rect.x - (box.x + box.width), box.x - (rect.x + rect.width), 0);
  const dy = Math.max(rect.y - (box.y + box.height), box.y - (rect.y + rect.height), 0);
  const overlapX = Math.min(box.x + box.width, rect.x + rect.width) - Math.max(box.x, rect.x);
  const overlapY = Math.min(box.y + box.height, rect.y + rect.height) - Math.max(box.y, rect.y);
  if (overlapX > 0 && overlapY > 0) return -Math.min(overlapX, overlapY);
  return Math.hypot(dx, dy);
}

function flight(input: Json): { samples: { u: number; hop: number; s: number; off: number; box: Rect }[]; rects: Map<string, Rect>; lines: Point[][] } {
  const program = programFrom(input);
  const engine = program.scenes[0]!.engine as unknown as FlowEngine;
  const host = new FakeHost();
  const view = engine.createView({ document: host.document, measure: estimateMeasure, idPrefix: "rv1s0", aspect: 16 / 9 }) as FlowView;
  host.document.body.appendChild(host.document.createElementNS("http://www.w3.org/2000/svg", "svg")).appendChild(view.element);
  const inside = view as unknown as ViewInside;
  const timeline = program.timeline(0);
  const action = timeline.byId.get("packet:0")!;
  const path = ((input["steps"] as Json[])[0]!["send"] as Json[])[0]!["path"] as string[];
  const lines = path.slice(1).map((to, i) => {
    const from = path[i] ?? "";
    const forward = inside.edges.get(`${from}->${to}`);
    if (forward) return forward.geometry.samples;
    return [...(inside.edges.get(`${to}->${from}`)?.geometry.samples ?? [])].reverse();
  });
  const w = packetWidth("order", "request", estimateMeasure);
  const samples: { u: number; hop: number; s: number; off: number; box: Rect }[] = [];
  for (let t = action.start; t < action.start + action.duration; t += 1) {
    const frame = engine.frame(0, t, timeline, "full") as FlowFrame;
    view.draw(frame, { zoom: 1, fromZoom: 1, toZoom: 1, p: 1 });
    const root = view.element.querySelector(".rv-packet");
    const match = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(root?.getAttribute("transform") ?? "");
    if (!match) throw new Error(`no packet at ${String(t)}`);
    const p = { x: Number(match[1]), y: Number(match[2]) };
    const fits = lines.map((line) => project(p, line));
    const hop = fits.reduce((best, fit, i) => (fit.distance < (fits[best]?.distance ?? Infinity) ? i : best), 0);
    samples.push({ u: (t - action.start) / action.duration, hop, s: fits[hop]?.s ?? 0, off: fits[hop]?.distance ?? Infinity, box: { x: p.x - w / 2, y: p.y - PACKET.height / 2, width: w, height: PACKET.height } });
  }
  host.window.close();
  return { samples, rects: inside.layout.rects, lines };
}

describe("review 3: a labelled packet on a chain of three boxes with unlabelled edges (3.8, section 13)", () => {
  it("is seen to leave its first node and to arrive at its last: it moves along both hops", { timeout: 60000 }, () => {
    const { samples, rects } = flight(chain("right", ["a", "b", "c"]));
    const first = samples[0]!.box;
    const last = samples[samples.length - 1]!.box;
    const a = rects.get("a")!;
    const c = rects.get("c")!;
    expect(new Set(samples.map((x) => x.hop))).toEqual(new Set([0, 1]));
    expect(first.x).toBeLessThan(a.x + a.width + PACKET.clear + 1);
    expect(last.x + last.width).toBeGreaterThan(c.x - PACKET.clear - 1);
  });
});

describe("review 3: where a packet is on its path at a time (3.8, 0.21)", () => {
  const cases: [string, Json][] = [
    ["right, along labelled edges", chain("right", ["a", "b", "c"], true)],
    ["right, against labelled edges", chain("right", ["c", "b", "a"], true)],
    ["right, along the arrows", chain("right", ["a", "b", "c"])],
    ["down, along the arrows", chain("down", ["a", "b", "c"])],
    ["right, against the arrows", chain("right", ["c", "b", "a"])],
  ];

  it.each(cases)("%s: on its line, never over a node, at e(u) of the visible length, through the middle node in no time", { timeout: 60000 }, (_name, input) => {
    const { samples, rects } = flight(input);
    const path = ((input["steps"] as Json[])[0]!["send"] as Json[])[0]!["path"] as string[];
    expect(Math.max(...samples.map((x) => x.off))).toBeLessThan(0.5);
    for (const id of path) {
      const rect = rects.get(id)!;
      expect(Math.min(...samples.map((x) => gap(x.box, rect))), id).toBeGreaterThanOrEqual(-0.5);
    }
    const hops = [0, 1].map((hop) => samples.filter((x) => x.hop === hop));
    expect(hops.map((h) => h.length > 0)).toEqual([true, true]);
    const first = hops[0]!;
    const second = hops[1]!;
    expect(Math.max(...first.map((x) => x.u))).toBeLessThan(Math.min(...second.map((x) => x.u)));
    const lo = [Math.min(...first.map((x) => x.s)), Math.min(...second.map((x) => x.s))];
    const hi = [Math.max(...first.map((x) => x.s)), Math.max(...second.map((x) => x.s))];
    const total = hi[0]! - lo[0]! + (hi[1]! - lo[1]!);
    const worst = Math.max(
      ...samples.map((x) => {
        const d = x.hop === 0 ? x.s - lo[0]! : hi[0]! - lo[0]! + (x.s - lo[1]!);
        return Math.abs(d - motionCurve(x.u) * total);
      }),
    );
    expect(worst).toBeLessThan(1.5);
    const touch = (box: Rect, id: string) => gap(box, rects.get(id)!);
    const start = first[0]!.box;
    const before = first[first.length - 1]!.box;
    const after = second[0]!.box;
    const end = second[second.length - 1]!.box;
    expect(touch(start, path[0]!)).toBeLessThanOrEqual(PACKET.clear + 1);
    expect(touch(before, path[1]!)).toBeLessThanOrEqual(PACKET.clear + 1.5);
    expect(touch(after, path[1]!)).toBeLessThanOrEqual(PACKET.clear + 1.5);
    expect(touch(end, path[2]!)).toBeLessThanOrEqual(PACKET.clear + 1.5);
  });
});
