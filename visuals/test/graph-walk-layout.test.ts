import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { computeGwLayout, S, type GwLayout } from "../src/templates/graph-walk/layout.js";
import { example, type Json } from "./helpers.js";
import { engineOf, walkScene } from "./graph-walk-fixtures.js";

function layoutOf(input: unknown): GwLayout {
  const engine = engineOf(input);
  return computeGwLayout(engine.model, engine.machine, estimateMeasure);
}

function fixture(name: string): Json {
  return JSON.parse(readFileSync(`test/fixtures/graph-walk/${name}.json`, "utf8")) as Json;
}

const SCENES: [string, () => Json][] = [
  ["token-prices", () => example("graph-walk-token-prices")],
  ["settings-race", () => example("graph-walk-settings-race")],
  ["package-resolution", () => example("graph-walk-package-resolution")],
  ["walk", () => walkScene()],
  ...readdirSync("test/fixtures/graph-walk").map((file): [string, () => Json] => [file.replace(".json", ""), () => fixture(file.replace(".json", ""))]),
];

function overlap(a: Rect, b: Rect, by = 0): boolean {
  return a.x + by < b.x + b.width && b.x + by < a.x + a.width && a.y + by < b.y + b.height && b.y + by < a.y + a.height;
}

function inside(rect: Rect, p: { x: number; y: number }, by = 0): boolean {
  return p.x > rect.x + by && p.x < rect.x + rect.width - by && p.y > rect.y + by && p.y < rect.y + rect.height - by;
}

describe.each(SCENES)("graph-walk layout: %s", (_name, make) => {
  const input = make();
  const layout = layoutOf(input);
  const nodes = [...layout.nodes.values()];

  it("is the same picture for the same scene", () => {
    expect(JSON.stringify(layoutOf(make()))).toBe(JSON.stringify(layout));
  });

  it("columns of nodes never overlap", () => {
    for (const a of nodes) for (const b of nodes) if (a.id < b.id) expect(overlap(a.col, b.col), `${a.id} and ${b.id}`).toBe(false);
  });

  it("layers run across the picture in the direction of the walk", () => {
    const axis = layout.direction === "right" ? (r: Rect) => r.x : (r: Rect) => r.y;
    for (const a of nodes) for (const b of nodes) if (a.layer < b.layer) expect(axis(a.col)).toBeLessThan(axis(b.col));
  });

  it("an edge runs from its start to its end, outside every body but its own ends", () => {
    for (const edge of layout.edges.values()) {
      const from = layout.nodes.get(edge.from);
      const to = layout.nodes.get(edge.to);
      expect(from && to).toBeTruthy();
      const first = edge.poly[0];
      const last = edge.poly[edge.poly.length - 1];
      const touches = (rect: Rect, p: { x: number; y: number } | undefined) => p !== undefined && p.x >= rect.x - 1.5 && p.x <= rect.x + rect.width + 1.5 && p.y >= rect.y - 1.5 && p.y <= rect.y + rect.height + 1.5;
      expect(touches(layout.direction === "right" ? (from?.body as Rect) : (from?.col as Rect), first), `${edge.id} start`).toBe(true);
      expect(touches(layout.direction === "right" ? (to?.body as Rect) : (to?.col as Rect), last), `${edge.id} end`).toBe(true);
      for (const node of nodes) {
        for (const p of edge.poly.slice(1, -1)) expect(inside(node.body, p, 1), `${edge.id} through ${node.id}`).toBe(false);
      }
    }
  });

  it("plates, failure texts and ghosts cover no node column", () => {
    for (const edge of layout.edges.values()) {
      for (const rect of [edge.label, edge.failure, edge.ghost]) {
        if (!rect) continue;
        for (const node of nodes) expect(overlap(rect, node.col, 1), `${edge.id} plate over ${node.id}`).toBe(false);
      }
    }
  });

  it("the queue panel stands right of the graph, 2.4 label sizes away, with its top at the graph's top", () => {
    if (!layout.panel) return;
    expect(layout.panel.rect.x).toBeCloseTo(layout.graph.width + 2.4 * S, 5);
    expect(layout.panel.rect.y).toBe(0);
    for (const rect of [...layout.panel.queue, ...layout.panel.visited]) {
      expect(rect.x).toBeGreaterThanOrEqual(layout.panel.rect.x);
      expect(rect.x + rect.width).toBeLessThanOrEqual(layout.panel.rect.x + layout.panel.rect.width + 0.5);
      expect(rect.y + rect.height).toBeLessThanOrEqual(layout.panel.rect.y + layout.panel.rect.height);
    }
    const slots = [...layout.panel.queue, ...layout.panel.visited];
    for (const a of slots) for (const b of slots) if (a !== b) expect(overlap(a, b)).toBe(false);
  });

  it("the entry arrow of a seed enters its body from the left", () => {
    for (const node of nodes) {
      if (!node.entry) continue;
      expect(node.entry.dot.x).toBeLessThan(node.entry.tip.x);
      expect(node.entry.tip.x).toBeCloseTo(node.body.x, 5);
    }
  });

  it("every node has the parts it needs: a tab place when queued, a plate when it holds a value", () => {
    for (const node of nodes) {
      expect(node.tab !== null).toBe(node.size.tab > 0);
      expect(node.plate !== null).toBe(node.size.plate.h > 0);
      if (node.plate) expect(node.plate.y).toBeCloseTo(node.body.y + node.body.height, 5);
    }
  });
});

describe("graph-walk layout: an edge with an inside (section 5.6)", () => {
  it("has a place centred on its label point, 2.5 label sizes tall, and an opened picture scaled into it", () => {
    const layout = layoutOf(example("graph-walk-token-prices"));
    const edge = layout.edges.get("wbnb-x");
    const open = layout.opens.get("wbnb-x");
    expect(edge?.place).toBeTruthy();
    expect(edge?.place?.height).toBeCloseTo(2.5 * S, 5);
    expect(open).toBeTruthy();
    if (!open || !edge?.place) return;
    expect(open.scale).toBeLessThan(1);
    expect(Math.abs(open.place.x + open.place.width / 2 - (edge.place.x + edge.place.width / 2))).toBeLessThan(0.5);
    expect(open.bounds.width).toBeLessThanOrEqual(open.place.width + 0.5);
    expect(open.bounds.height).toBeLessThanOrEqual(open.place.height + 0.5);
  });

  it("its end stubs stand on the two sides, on the middle line of the frame", () => {
    const layout = layoutOf(example("graph-walk-token-prices"));
    const open = layout.opens.get("wbnb-x");
    const ends = open?.ends;
    expect(ends).toBeTruthy();
    if (!open || !ends) return;
    const mid = open.frame.y + open.frame.height / 2;
    expect(ends.from.x + ends.from.width).toBeLessThan(open.frame.x);
    expect(ends.to.x).toBeGreaterThan(open.frame.x + open.frame.width);
    expect(ends.fromLine.a.y).toBeCloseTo(mid, 5);
    expect(ends.toLine.b.y).toBeCloseTo(mid, 5);
  });

  it("in a down walk the end stubs stand above and under the frame", () => {
    const scene = example("graph-walk-token-prices");
    scene["direction"] = "down";
    const open = layoutOf(scene).opens.get("wbnb-x");
    expect(open?.ends?.from.y).toBeLessThan(open?.frame.y ?? 0);
    expect(open?.ends?.to.y).toBeGreaterThan((open?.frame.y ?? 0) + (open?.frame.height ?? 0));
  });

  it("a node with an inside is opened into its body, with a stub for each of its edges", () => {
    const layout = layoutOf(example("graph-walk-package-resolution"));
    const open = layout.opens.get("json");
    expect(open?.kind).toBe("node");
    expect(open?.stubs.length).toBe(2);
    expect(open?.place).toEqual(layout.nodes.get("json")?.body);
  });
});
