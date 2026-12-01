// Review V9 of the graph-walk template, round 1: faults of the picture that the screenshots showed, checked on
// the layout the view gives the runtime. Each block names its finding in visuals/reviews/V9-graph-walk-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { Polyline, type Point } from "../src/layout/geometry.js";
import { estimateMeasure } from "../src/render/measure.js";
import { hopSize } from "../src/templates/graph-walk/hops.js";
import type { GwView } from "../src/templates/graph-walk/view.js";
import { engineOf } from "./graph-walk-fixtures.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

function viewOf(input: Json): GwView {
  const engine = engineOf(input);
  return engine.createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 }) as GwView;
}

function inside(rect: Rect, p: Point, inset = 1): boolean {
  return p.x > rect.x + inset && p.x < rect.x + rect.width - inset && p.y > rect.y + inset && p.y < rect.y + rect.height - inset;
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function distance(rect: Rect, p: Point): number {
  const dx = Math.max(rect.x - p.x, 0, p.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - p.y, 0, p.y - (rect.y + rect.height));
  return Math.hypot(dx, dy);
}

function lineDistance(poly: readonly Point[], p: Point): number {
  let best = Infinity;
  const line = new Polyline([...poly]);
  for (let f = 0; f <= 1; f += 0.005) {
    const q = line.at(f).point;
    best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y));
  }
  return best;
}

// Every plate (label plate and failure text) that a foreign line runs through, and every two plates that overlap.
function plateFaults(view: GwView): string[] {
  const out: string[] = [];
  const plates: { owner: string; kind: string; rect: Rect }[] = [];
  for (const [id, edge] of view.layout.edges) {
    if (edge.label) plates.push({ owner: id, kind: "label", rect: edge.label });
    if (edge.failure) plates.push({ owner: id, kind: "failure", rect: edge.failure });
  }
  for (const plate of plates) {
    for (const [id, edge] of view.layout.edges) {
      if (id === plate.owner) continue;
      if (edge.poly.some((p) => inside(plate.rect, p))) out.push(`the ${plate.kind} plate of ${plate.owner} is crossed by ${id}`);
    }
  }
  for (let i = 0; i < plates.length; i++)
    for (let j = i + 1; j < plates.length; j++) {
      const a = plates[i] as (typeof plates)[number];
      const b = plates[j] as (typeof plates)[number];
      if (overlapArea(a.rect, b.rect) > 1) out.push(`the ${a.kind} plate of ${a.owner} overlaps the ${b.kind} plate of ${b.owner}`);
    }
  return out;
}

describe("review V9 graph-walk, B1: plates sit on no other line and on no other plate (section 7.2 requirements 1 and 3; SPEC 13 'Text is never cut, never overlaps')", () => {
  it("graph-walk-token-prices: the failure text of wbnb-x does not lie on the line of wbnb-cake", () => {
    expect(plateFaults(viewOf(example("graph-walk-token-prices")))).toEqual([]);
  });

  it("down-build-order: the failure text of util->cli does not cover the plate ×14 of util->web", () => {
    expect(plateFaults(viewOf(fixture("test/fixtures/graph-walk/down-build-order.json")))).toEqual([]);
  });

  it("wide-layer: no edge from the root runs through the plate of its neighbour", () => {
    expect(plateFaults(viewOf(fixture("test/fixtures/graph-walk/wide-layer.json")))).toEqual([]);
  });
});

// The band a capsule sweeps along its path (its height and its 2.5 px halo on each side) against the label
// plate of the edge it rides. SPEC 13, packets: "A packet with its halo never covers the label of the edge it
// rides ...: that label sits clear of the packet's band."
function bandFaults(input: Json): string[] {
  const engine = engineOf(input);
  const view = engine.createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 16 / 9 }) as GwView;
  const out = new Set<string>();
  for (const state of engine.states)
    for (const hop of state.moment.hops) {
      const geo = view.layout.edges.get(hop.edge);
      const label = geo?.label;
      if (!geo || !label) continue;
      const poly = new Polyline(geo.poly);
      const size = hopSize({ hop, fraction: 0, opacity: 1, refused: 0, still: false }, estimateMeasure);
      const half = size.w / 2 + 4;
      const end = hop.kind === "fail" ? poly.length / 2 : poly.length - half;
      for (let s = half; s <= end; s += 1) {
        const c = poly.at(s / poly.length).point;
        const capsule = { x: c.x - size.w / 2 - 2.5, y: c.y - size.h / 2 - 2.5, width: size.w + 5, height: size.h + 5 };
        if (overlapArea(capsule, label) > 1) {
          out.add(`${hop.id} covers the label plate of its edge`);
          break;
        }
      }
    }
  return [...out];
}

describe("review V9 graph-walk, B2: a hop never covers the label of the edge it rides (SPEC 13 'Packets'; section 7.2 requirement 4)", () => {
  it.each(["graph-walk-token-prices", "graph-walk-package-resolution"])("%s", (name) => {
    expect(bandFaults(example(name))).toEqual([]);
  });
});

describe("review V9 graph-walk, B4: with \"down\" an edge ends at its node, not at the end of the node's reserved column (section 4 'Line'; section 12 'Edge')", () => {
  it("down-build-order: every edge ends at the body or the value plate of its node, not beyond an empty ghost place", () => {
    const view = viewOf(fixture("test/fixtures/graph-walk/down-build-order.json"));
    const far: string[] = [];
    for (const [id, edge] of view.layout.edges) {
      const to = view.layout.nodes.get(edge.to);
      const from = view.layout.nodes.get(edge.from);
      if (!to || !from) continue;
      // The node as drawn: its tab place (reserved above the body), its body and its value plate; not the
      // ghost place under them, which is empty whenever the ghost is hidden.
      const near = (node: typeof to): Rect => {
        const bottom = node.plate ? node.plate.y + node.plate.height : node.body.y + node.body.height;
        const left = Math.min(node.body.x, node.plate?.x ?? node.body.x);
        return { x: left, y: node.col.y, width: Math.max(node.body.x + node.body.width, (node.plate?.x ?? 0) + (node.plate?.width ?? 0)) - left, height: bottom - node.col.y };
      };
      const tip = edge.end;
      const start = edge.poly[0] as Point;
      if (distance(near(to), tip) > 3) far.push(`${id} ends ${distance(near(to), tip).toFixed(0)} px from ${edge.to}`);
      if (distance(near(from), start) > 3) far.push(`${id} starts ${distance(near(from), start).toFixed(0)} px from ${edge.from}`);
    }
    expect(far).toEqual([]);
  });
});

describe("review V9 graph-walk, B6: the ghost of an edge stands beside its label plate, nearer to its own line than to any other (section 7.1 'Edges'; section 7.2 requirement 3)", () => {
  it("graph-walk-token-prices: ghost-pool-x is nearer to wbnb-x than to any other line, and on the side of its label plate", () => {
    const view = viewOf(example("graph-walk-token-prices"));
    const edge = view.layout.edges.get("wbnb-x");
    const ghost = edge?.ghost;
    const label = edge?.label;
    if (!edge || !ghost || !label) throw new Error("no ghost");
    const centre = { x: ghost.x + ghost.width / 2, y: ghost.y + ghost.height / 2 };
    const own = lineDistance(edge.poly, centre);
    const nearer = [...view.layout.edges].filter(([id, other]) => id !== "wbnb-x" && lineDistance(other.poly, centre) < own).map(([id]) => id);
    expect(nearer, `own line at ${own.toFixed(0)} px`).toEqual([]);
    const side = (r: Rect) => Math.sign(r.y + r.height / 2 - edge.mid.y);
    expect(side(ghost)).toBe(side(label));
  });
});
