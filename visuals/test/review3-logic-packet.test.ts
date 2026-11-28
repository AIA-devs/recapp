import { describe, expect, it } from "vitest";
import { programFrom } from "../src/scenes.js";
import type { Rect } from "../src/core/template.js";
import { estimateMeasure } from "../src/render/measure.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import { translate } from "../src/render/svg.js";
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

interface Sample {
  u: number;
  hop: number;
  s: number;
  off: number;
  box: Rect;
  centre: Point;
  lights: Map<string, number>;
}

function lightOf(root: Element, id: string): number {
  const light = root.querySelector(`.rv-node[data-id="${id}"] .rv-pass`);
  if (!light || light.getAttribute("visibility") === "hidden") return 0;
  const opacity = light.getAttribute("opacity");
  return opacity === null ? 1 : Number(opacity);
}

function flight(input: Json): { samples: Sample[]; rects: Map<string, Rect>; lines: Point[][]; masks: string[] } {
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
  const samples: Sample[] = [];
  const masks = new Set<string>();
  for (let t = action.start; t < action.start + action.duration; t += 1) {
    const frame = engine.frame(0, t, timeline, "full") as FlowFrame;
    view.draw(frame, { zoom: 1, fromZoom: 1, toZoom: 1, p: 1 });
    const root = view.element.querySelector(".rv-packet");
    const match = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(root?.getAttribute("transform") ?? "");
    if (!match) throw new Error(`no packet at ${String(t)}`);
    const p = { x: Number(match[1]), y: Number(match[2]) };
    const fits = lines.map((line) => project(p, line));
    const hop = fits.reduce((best, fit, i) => (fit.distance < (fits[best]?.distance ?? Infinity) ? i : best), 0);
    const lights = new Map<string, number>();
    for (const id of new Set(path)) lights.set(id, lightOf(view.element, id));
    for (const mask of view.element.querySelectorAll("mask path")) masks.add(mask.getAttribute("transform") ?? "");
    samples.push({ u: (t - action.start) / action.duration, hop, s: fits[hop]?.s ?? 0, off: fits[hop]?.distance ?? Infinity, box: { x: p.x - w / 2, y: p.y - PACKET.height / 2, width: w, height: PACKET.height }, centre: p, lights });
  }
  host.window.close();
  return { samples, rects: inside.layout.rects, lines, masks: [...masks] };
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

function within(box: Rect, rect: Rect): boolean {
  return box.x >= rect.x - 0.5 && box.y >= rect.y - 0.5 && box.x + box.width <= rect.x + rect.width + 0.5 && box.y + box.height <= rect.y + rect.height + 0.5;
}

function inside(p: Point, rect: Rect): boolean {
  return p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height;
}

describe("a packet passes through the node in the middle of its path softly (playground NOTES, change to 3.8 and section 13)", () => {
  const cases: [string, Json][] = [
    ["right, along labelled edges", chain("right", ["a", "b", "c"], true)],
    ["right, against labelled edges", chain("right", ["c", "b", "a"], true)],
    ["right, along the arrows", chain("right", ["a", "b", "c"])],
    ["down, along the arrows", chain("down", ["a", "b", "c"])],
    ["right, against the arrows", chain("right", ["c", "b", "a"])],
  ];

  it.each(cases)("%s: one continuous motion through every node, hidden by the nodes it is in, lighting the node it passes", { timeout: 60000 }, (_name, input) => {
    const { samples, rects, masks } = flight(input);
    const path = ((input["steps"] as Json[])[0]!["send"] as Json[])[0]!["path"] as string[];
    const [from, middle, to] = path.map((id) => rects.get(id)!) as [Rect, Rect, Rect];
    for (const rect of [from, middle, to]) expect(masks).toContain(translate(rect.x, rect.y));
    const steps = samples.slice(1).map((x, i) => Math.hypot(x.centre.x - samples[i]!.centre.x, x.centre.y - samples[i]!.centre.y));
    expect(Math.max(...steps)).toBeLessThan(2);
    expect(within(samples[0]!.box, from)).toBe(true);
    expect(within(samples[samples.length - 1]!.box, to)).toBe(true);
    const through = samples.filter((x) => inside(x.centre, middle));
    expect(through.length).toBeGreaterThan(0);
    expect(samples.some((x) => within(x.box, middle))).toBe(true);
    for (const hop of [0, 1]) expect(samples.some((x) => x.hop === hop && x.off < 0.5 && gap(x.box, rects.get(path[hop]!)!) > 0 && gap(x.box, rects.get(path[hop + 1]!)!) > 0)).toBe(true);
    const away = samples.filter((x) => gap(x.box, middle) > 0.5);
    expect(Math.max(...away.map((x) => x.lights.get(path[1]!) ?? 0))).toBe(0);
    const light = samples.map((x) => x.lights.get(path[1]!) ?? 0);
    const peak = Math.max(...light);
    expect(peak).toBeGreaterThan(0.2);
    const top = light.indexOf(peak);
    for (let i = 1; i <= top; i++) expect(light[i]!).toBeGreaterThanOrEqual(light[i - 1]! - 1e-9);
    const last = light.lastIndexOf(peak);
    for (let i = last + 1; i < light.length; i++) expect(light[i]!).toBeLessThanOrEqual(light[i - 1]! + 1e-9);
    expect(samples.filter((x) => within(x.box, middle)).every((x) => x.lights.get(path[1]!) === peak)).toBe(true);
    expect(samples[0]!.lights.get(path[0]!)).toBe(0);
    expect(samples[samples.length - 1]!.lights.get(path[2]!)).toBeGreaterThan(0.2);
  });
});
