import { Polyline, sampleCubics, segmentHitsRect, type Cubic, type Point, type Rect } from "../../layout/geometry.js";
import { MONO, SANS, TEXT, type TextStyle } from "../../render/fonts.js";
import type { Measure } from "../../core/template.js";
import type { GwModel } from "./model.js";
import { planOf, type Plan } from "./plan.js";
import { skeletonOf, U, type ColumnSize, type EdgeSize, type Skeleton, type TextKind, type TextMetrics } from "./sizes.js";
import type { StepMachine } from "../../core/machine.js";
import type { GwStep } from "./types.js";
import { formulaFields, type GwLasting, type GwMoment } from "./state.js";
import { countText } from "./sizes.js";
import { layoutFormula, type FormulaGeo } from "../formula/layout.js";

export const S = 13;

export const STYLE = {
  label: TEXT.label,
  sublabel: TEXT.sublabel,
  plate: { size: 12, weight: 500, family: "mono", line: 15 },
  taint: { size: 12, weight: 400, family: "sans", line: 15, italic: true },
  edge: TEXT.edgeLabel,
  failure: { size: 12, weight: 400, family: "sans", line: 15, italic: true },
  ghost: { size: 12, weight: 400, family: "sans", line: 15, italic: true },
  ghostWord: { size: 11, weight: 400, family: "sans", line: 14 },
  chip: { size: 12, weight: 600, family: "sans", line: 15 },
  panel: { size: 13, weight: 600, family: "sans", line: 17 },
  header: { size: 12, weight: 500, family: "sans", line: 15 },
  hop: { size: 12, weight: 600, family: "mono", line: 15 },
  tab: { size: 12, weight: 700, family: "sans", line: 14 },
} as const satisfies Record<string, TextStyle>;

const KIND_STYLE: Readonly<Record<TextKind, TextStyle>> = {
  label: STYLE.label,
  sublabel: STYLE.sublabel,
  plate: STYLE.taint,
  failure: STYLE.failure,
  ghost: STYLE.ghost,
  ghostWord: STYLE.ghostWord,
  chip: STYLE.chip,
  panel: STYLE.panel,
  edge: STYLE.edge,
};

export function realMetrics(measure: Measure): TextMetrics {
  return {
    text: (value, kind = "label") => measure.width(value, KIND_STYLE[kind]) / S,
    mono: (value) => measure.width(value, STYLE.plate) / S,
  };
}

export const PLACEHOLDER: Readonly<Record<string, { w: number; h: number }>> = {
  anatomy: { w: 30, h: 24 },
  formula: { w: 24, h: 10 },
  table: { w: 26, h: 13 },
  code: { w: 30, h: 14 },
};

export interface NodeGeo {
  id: string;
  layer: number;
  col: Rect;
  body: Rect;
  tab: Rect | null;
  plate: Rect | null;
  ghost: Rect | null;
  entry: { dot: Point; tip: Point } | null;
  size: ColumnSize;
}

export interface EdgeGeo {
  id: string;
  from: string;
  to: string;
  segments: Cubic[];
  poly: Point[];
  length: number;
  end: Point;
  endDirection: Point;
  mid: Point;
  axis: "horizontal" | "vertical";
  label: Rect | null;
  failure: Rect | null;
  ghost: Rect | null;
  place: Rect | null;
  size: EdgeSize;
  within: boolean;
}

export interface PanelGeo {
  rect: Rect;
  title: Rect;
  header: Rect | null;
  queue: Rect[];
  visited: Rect[];
  chip: { w: number; h: number };
  rule: { x: number; y0: number; y1: number } | null;
}

export interface StubGeo {
  edge: string;
  node: string;
  side: "start" | "end";
  text: string;
  line: { a: Point; b: Point };
  at: Rect;
}

export interface OpenGeo {
  id: string;
  kind: "node" | "edge";
  place: Rect;
  scale: number;
  origin: Point;
  full: { w: number; h: number };
  frame: Rect;
  title: Rect;
  inside: Rect;
  template: string;
  formula: FormulaGeo | null;
  stubs: StubGeo[];
  ends: { from: Rect; to: Rect; fromLine: { a: Point; b: Point }; toLine: { a: Point; b: Point } } | null;
  bounds: Rect;
}

export interface GwLayout {
  plan: Plan;
  skeleton: Skeleton;
  nodes: Map<string, NodeGeo>;
  edges: Map<string, EdgeGeo>;
  ghosts: Map<string, Rect>;
  panel: PanelGeo | null;
  opens: Map<string, OpenGeo>;
  graph: Rect;
  bounds: Rect;
  direction: "right" | "down";
}

function seg(a: Point, b: Point): Cubic {
  return [a, { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 }, { x: a.x + (2 * (b.x - a.x)) / 3, y: a.y + (2 * (b.y - a.y)) / 3 }, b];
}

function reverse(segments: readonly Cubic[]): Cubic[] {
  return [...segments].reverse().map((s) => [s[3], s[2], s[1], s[0]] as Cubic);
}

function sCurve(a: Point, b: Point, vertical: boolean): Cubic {
  if (vertical) {
    const m = (a.y + b.y) / 2;
    return [a, { x: a.x, y: m }, { x: b.x, y: m }, b];
  }
  const m = (a.x + b.x) / 2;
  return [a, { x: m, y: a.y }, { x: m, y: b.y }, b];
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inflate(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, width: r.width + 2 * by, height: r.height + 2 * by };
}

function rectHitsPoly(rect: Rect, poly: readonly Point[]): boolean {
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1] as Point;
    const b = poly[i] as Point;
    if (segmentHitsRect(a.x, a.y, b.x, b.y, rect)) return true;
  }
  return false;
}

function pickNormal(t: Point): Point {
  return { x: t.y, y: -t.x };
}

function beside(poly: Polyline, s: number, w: number, h: number, side: number, offset: number): Rect {
  const at = poly.at(Math.max(0, Math.min(1, s / Math.max(1, poly.length))));
  const t = { x: Math.cos(at.angle), y: Math.sin(at.angle) };
  const n = pickNormal(t);
  const d = offset + (Math.abs(n.x) * w) / 2 + (Math.abs(n.y) * h) / 2;
  return { x: at.point.x + side * n.x * d - w / 2, y: at.point.y + side * n.y * d - h / 2, width: w, height: h };
}

export function computeGwLayout(model: GwModel, machine: Pick<StepMachine<never, GwStep, GwLasting, GwMoment>, "states" | "steps">, measure: Measure): GwLayout {
  const plan = planOf(model, machine);
  const direction = model.scene.direction;
  const m = realMetrics(measure);
  const layers = model.layers().layers;
  const sk = skeletonOf(plan, layers, direction, model.scene.queue.label, m);
  const down = direction === "down";
  const nodes = new Map<string, NodeGeo>();
  const gw = sk.graph.w * S;
  const gh = sk.graph.h * S;

  const layerStart: number[] = [];
  let along = 0;
  sk.layers.forEach((layer, k) => {
    layerStart.push(along);
    along += (down ? layer.h : layer.w) * S + (down ? (sk.spaces[k]?.h ?? 0) : (sk.spaces[k]?.w ?? 0)) * S;
  });

  sk.layers.forEach((layer, k) => {
    const hasSeed = layer.seeds > 0;
    let cursor = 0;
    layer.columns.forEach((col, i) => {
      const id = layers[k]?.[i] ?? col.id;
      const seed = plan.nodes.get(id)?.seed === true;
      let x: number;
      let y: number;
      if (!down) {
        const contentH = gh - 2.4 * S;
        const top = 1.2 * S + (contentH - layer.h * S) / 2;
        x = (layerStart[k] as number) + (hasSeed ? U.entry * S : 0) + (layer.w * S - (hasSeed ? U.entry * S : 0) - col.w * S) / 2;
        y = top + cursor;
        cursor += (col.h + U.layerGap) * S;
      } else {
        const left = (gw - layer.w * S) / 2;
        x = left + cursor + (seed ? U.entry * S : 0);
        y = layerStart[k] as number;
        cursor += (col.w + U.layerGap + (seed ? U.entry : 0)) * S;
      }
      const w = col.w * S;
      const bodyW = col.body.w * S;
      const bodyH = col.body.h * S;
      const bodyX = x + (w - bodyW) / 2;
      const tabH = col.tab * S;
      const bodyY = y + tabH;
      const body: Rect = { x: bodyX, y: bodyY, width: bodyW, height: bodyH };
      const tab: Rect | null = col.tab > 0 ? { x: bodyX + bodyW / 2 - 0.85 * S, y: bodyY - 0.7 * S, width: 1.7 * S, height: 1.4 * S } : null;
      const plateW = col.plate.w * S;
      const plate: Rect | null = col.plate.h > 0 ? { x: x + w / 2 - plateW / 2, y: bodyY + bodyH, width: plateW, height: col.plate.h * S } : null;
      const ghostBox: Rect | null = col.ghost ? { x: x + w / 2 - (col.ghost.w * S) / 2, y: bodyY + bodyH + col.plate.h * S, width: col.ghost.w * S, height: col.ghost.h * S } : null;
      const entry = seed ? { dot: { x: bodyX - 1.9 * S, y: bodyY + bodyH / 2 }, tip: { x: bodyX, y: bodyY + bodyH / 2 } } : null;
      nodes.set(id, { id, layer: k, col: { x, y, width: w, height: col.h * S }, body, tab, plate, ghost: ghostBox, entry, size: col });
    });
  });

  const edges = new Map<string, EdgeGeo>();
  const placed: Rect[] = [];
  const blocks: Rect[] = [];
  for (const node of nodes.values()) {
    blocks.push(inflate(node.col, 2));
    if (node.entry) blocks.push({ x: node.entry.dot.x - 4, y: node.entry.dot.y - 4, width: node.entry.tip.x - node.entry.dot.x + 4, height: 8 });
  }

  const layerRight = (k: number): number => (layerStart[k] as number) + (sk.layers[k]?.w ?? 0) * S;
  const withinLanes = new Map<string, number>();
  for (const k of sk.layers.keys()) {
    const group = [...plan.edges.values()].filter((e) => e.fromLayer === k && e.toLayer === k);
    const taken: { lo: number; hi: number; lane: number }[] = [];
    for (const edge of group) {
      const a = nodes.get(edge.from);
      const b = nodes.get(edge.to);
      if (!a || !b) continue;
      const lo = down ? Math.min(a.body.x, b.body.x) : Math.min(a.body.y, b.body.y);
      const hi = down ? Math.max(a.body.x, b.body.x) : Math.max(a.body.y, b.body.y);
      let lane = 0;
      while (taken.some((t) => t.lane === lane && t.lo < hi && lo < t.hi)) lane++;
      taken.push({ lo, hi, lane });
      withinLanes.set(edge.id, lane);
    }
  }

  const ports = new Map<string, number>();
  const sideOf = new Map<string, { edge: string; other: string }[]>();
  const addSide = (node: string, side: string, edge: string, other: string): void => {
    const key = `${node}|${side}`;
    sideOf.set(key, [...(sideOf.get(key) ?? []), { edge, other }]);
  };
  for (const edge of plan.edges.values()) {
    if (!nodes.has(edge.from) || !nodes.has(edge.to)) continue;
    if (edge.fromLayer === edge.toLayer) {
      addSide(edge.from, down ? "bottom" : "right", edge.id, edge.to);
      addSide(edge.to, down ? "bottom" : "right", edge.id, edge.from);
      continue;
    }
    const lowIsFrom = edge.fromLayer < edge.toLayer;
    const lo = lowIsFrom ? edge.from : edge.to;
    const hi = lowIsFrom ? edge.to : edge.from;
    addSide(lo, down ? "bottom" : "right", edge.id, hi);
    addSide(hi, down ? "top" : "left", edge.id, lo);
  }
  for (const [key, list] of sideOf) {
    const node = nodes.get(key.split("|")[0] as string) as NodeGeo;
    const along = (id: string): number => {
      const g = nodes.get(id) as NodeGeo;
      return down ? g.body.x + g.body.width / 2 : g.body.y + g.body.height / 2;
    };
    const sorted = [...list].sort((a, b) => along(a.other) - along(b.other));
    const lo = down ? node.body.x + node.body.width * 0.15 : node.body.y + node.body.height * 0.18;
    const span = down ? node.body.width * 0.7 : node.body.height * 0.64;
    sorted.forEach((entry, i) => ports.set(`${key}|${entry.edge}`, sorted.length === 1 ? lo + span / 2 : lo + (span * i) / (sorted.length - 1)));
  }
  const port = (node: string, side: string, edge: string): number => ports.get(`${node}|${side}|${edge}`) ?? 0;

  const raw = new Map<string, { segments: Cubic[]; flip: boolean; within: boolean }>();
  for (const edge of plan.edges.values()) {
    const a = nodes.get(edge.from);
    const b = nodes.get(edge.to);
    const size = sk.edges.get(edge.id);
    if (!a || !b || !size) continue;
    if (edge.fromLayer === edge.toLayer) {
      const lane = withinLanes.get(edge.id) ?? 0;
      let segments: Cubic[];
      if (!down) {
        const x1 = a.body.x + a.body.width;
        const x2 = b.body.x + b.body.width;
        const y1 = port(edge.from, "right", edge.id);
        const y2 = port(edge.to, "right", edge.id);
        const apex = layerRight(edge.fromLayer) + 0.8 * S + lane * 1.1 * S;
        const d = (apex - Math.max(x1, x2)) / 0.75;
        segments = [[{ x: x1, y: y1 }, { x: x1 + d + Math.max(0, x2 - x1), y: y1 }, { x: x2 + d + Math.max(0, x1 - x2), y: y2 }, { x: x2, y: y2 }]];
      } else {
        const x1 = port(edge.from, "bottom", edge.id);
        const x2 = port(edge.to, "bottom", edge.id);
        const y1 = a.col.y + a.col.height;
        const y2 = b.col.y + b.col.height;
        const apex = (layerStart[edge.fromLayer] as number) + (sk.layers[edge.fromLayer]?.h ?? 0) * S + 0.8 * S + lane * 1.1 * S;
        const d = (apex - Math.max(y1, y2)) / 0.75;
        segments = [[{ x: x1, y: y1 }, { x: x1, y: y1 + d + Math.max(0, y2 - y1) }, { x: x2, y: y2 + d + Math.max(0, y1 - y2) }, { x: x2, y: y2 }]];
      }
      raw.set(edge.id, { segments, flip: false, within: true });
      continue;
    }
    const lowIsFrom = edge.fromLayer < edge.toLayer;
    const lo = lowIsFrom ? a : b;
    const hi = lowIsFrom ? b : a;
    const k = Math.min(edge.fromLayer, edge.toLayer);
    const space = sk.spaces[k];
    let segments: Cubic[];
    if (!down) {
      const x0 = lo.body.x + lo.body.width;
      const x1 = hi.body.x;
      const bx0 = layerRight(k) + (space?.withinPart ?? 0) * S + 0.6 * S;
      const bx1 = (layerStart[k + 1] as number) - 0.6 * S;
      const y0 = port(lo.id, "right", edge.id);
      const y1 = port(hi.id, "left", edge.id);
      const s0 = Math.min(bx0, bx1 - 1);
      segments = [seg({ x: x0, y: y0 }, { x: s0, y: y0 }), sCurve({ x: s0, y: y0 }, { x: bx1, y: y1 }, false), seg({ x: bx1, y: y1 }, { x: x1, y: y1 })];
    } else {
      const x0 = port(lo.id, "bottom", edge.id);
      const x1 = port(hi.id, "top", edge.id);
      const by0 = (layerStart[k] as number) + (sk.layers[k]?.h ?? 0) * S + (space?.withinPart ?? 0) * S + 0.6 * S;
      const by1 = (layerStart[k + 1] as number) - 0.6 * S;
      const y0 = lo.col.y + lo.col.height;
      const y1 = hi.col.y;
      const s0 = Math.min(by0, by1 - 1);
      segments = [seg({ x: x0, y: y0 }, { x: x0, y: s0 }), sCurve({ x: x0, y: s0 }, { x: x1, y: by1 }, true), seg({ x: x1, y: by1 }, { x: x1, y: y1 })];
    }
    raw.set(edge.id, { segments, flip: !lowIsFrom, within: false });
  }

  const polys = new Map<string, Point[]>();
  for (const [id, entry] of raw) polys.set(id, sampleCubics(entry.segments, 14));

  const distTo = (rect: Rect, poly: readonly Point[]): number => {
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    let best = Infinity;
    for (const p of poly) best = Math.min(best, Math.hypot(p.x - cx, p.y - cy));
    return best;
  };
  for (const edge of plan.edges.values()) {
    const entry = raw.get(edge.id);
    const size = sk.edges.get(edge.id);
    if (!entry || !size) continue;
    const poly = new Polyline(polys.get(edge.id) ?? []);
    const labelW = size.label * S;
    const labelH = U.plate * S;
    const failW = size.failure * S;
    const failH = U.plate * S;
    const ghostW = (size.ghost?.w ?? 0) * S;
    const ghostH = (size.ghost?.h ?? 0) * S;
    const others = [...polys.entries()].filter(([id]) => id !== edge.id).map(([, p]) => p);
    const mine: Rect[] = [];
    const cost = (rect: Rect, bias: number): number => {
      const grown = inflate(rect, 2);
      let c = bias;
      for (const block of blocks) if (overlaps(grown, block)) c += 8;
      for (const other of placed) if (overlaps(grown, other)) c += 8;
      for (const other of mine) if (overlaps(grown, other)) c += 8;
      for (const line of others) if (rectHitsPoly(grown, line)) c += 3;
      if (rectHitsPoly(inflate(rect, 1), poly.points)) c += 8;
      const own = distTo(rect, poly.points);
      for (const line of others) if (distTo(rect, line) < own) c += 1.5;
      return c + own * 0.004;
    };
    const fractions = entry.within ? [0.5, 0.42, 0.58, 0.34, 0.66] : [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];
    let label: Rect | null = null;
    let labelSide = 1;
    let labelAt = 0.5;
    if (labelW > 0) {
      let bestCost = Infinity;
      for (const f of fractions) {
        for (const side of [1, -1]) {
          const rect = beside(poly, poly.length * f, labelW, labelH, side, 5);
          const c = cost(rect, (side === 1 ? 0 : 0.8) + Math.abs(f - 0.5) * 0.8);
          if (c < bestCost) {
            bestCost = c;
            label = rect;
            labelSide = side;
            labelAt = f;
          }
        }
      }
      if (label) mine.push(label);
    }
    let failure: Rect | null = null;
    if (failW > 0) {
      let bestCost = Infinity;
      for (const f of [labelAt, labelAt - 0.06, labelAt + 0.06, labelAt - 0.12, labelAt + 0.12]) {
        const rect = beside(poly, poly.length * Math.max(0.1, Math.min(0.9, f)), failW, failH, -labelSide, 5);
        const c = cost(rect, Math.abs(f - labelAt) * 3);
        if (c < bestCost) {
          bestCost = c;
          failure = rect;
        }
      }
      if (failure) mine.push(failure);
    }
    let ghost: Rect | null = null;
    if (ghostW > 0) {
      let bestCost = Infinity;
      const base = (label ? labelH + 5 : 0) + 6;
      for (const side of [labelSide, -labelSide]) {
        for (const shift of [0, -0.12, 0.12, -0.24, 0.24, -0.36, 0.36]) {
          for (let step = 0; step < 14; step++) {
            const rect = beside(poly, poly.length * Math.max(0.1, Math.min(0.9, labelAt + shift)), ghostW, ghostH, side, base + step * 10);
            const c = cost(rect, Math.abs(shift) * 2 + step * 0.1 + (side === labelSide ? 0 : 0.5));
            if (c < bestCost) {
              bestCost = c;
              ghost = rect;
            }
          }
        }
      }
      if (ghost) mine.push(ghost);
    }
    const mid = poly.at(labelAt).point;
    const placeW = Math.max(size.room * S, labelW, 40);
    const placeH = U.insidePlace * S;
    const place = edge.inside ? { x: mid.x - placeW / 2, y: mid.y - placeH / 2, width: placeW, height: placeH } : null;
    for (const rect of mine) placed.push(rect);
    if (place) placed.push(place);
    let segments = entry.segments;
    if (entry.flip) segments = reverse(segments);
    const finalPoly = entry.flip ? [...poly.points].reverse() : poly.points;
    const last = segments[segments.length - 1] as Cubic;
    const dirVec = { x: last[3].x - last[2].x, y: last[3].y - last[2].y };
    const len = Math.hypot(dirVec.x, dirVec.y) || 1;
    edges.set(edge.id, {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      segments,
      poly: finalPoly,
      length: poly.length,
      end: last[3],
      endDirection: { x: dirVec.x / len, y: dirVec.y / len },
      mid,
      axis: down ? "vertical" : "horizontal",
      label,
      failure,
      ghost,
      place,
      size,
      within: entry.within,
    });
  }

  const ghosts = new Map<string, Rect>();
  for (const node of nodes.values()) {
    const ghost = plan.nodes.get(node.id)?.ghost;
    if (ghost && node.ghost) ghosts.set(ghost.id, inflate(node.ghost, -0.6 * S));
  }
  for (const edge of edges.values()) {
    const ghost = plan.edges.get(edge.id)?.ghost;
    if (ghost && edge.ghost) ghosts.set(ghost.id, edge.ghost);
  }

  let panel: PanelGeo | null = null;
  const spec = sk.panel;
  if (spec) {
    const x0 = gw + U.gap * S;
    const pw = spec.w * S;
    const ph = spec.h * S;
    const chip = { w: spec.chip * S, h: 1.5 * S };
    const hasVisited = plan.queue.hasVisited;
    const top = (U.title + (hasVisited ? U.header : 0)) * S;
    const slot = (col: number, k: number): Rect => ({ x: x0 + U.panelPad * S + col * (spec.chip + U.panelGap) * S, y: top + k * U.slot * S + (U.slot * S - chip.h) / 2, width: chip.w, height: chip.h });
    panel = {
      rect: { x: x0, y: 0, width: pw, height: ph },
      title: { x: x0, y: 0, width: pw, height: U.title * S },
      header: hasVisited ? { x: x0 + (U.panelPad + spec.chip + U.panelGap) * S, y: U.title * S, width: chip.w, height: U.header * S } : null,
      queue: Array.from({ length: spec.slots }, (_, k) => slot(0, k)),
      visited: hasVisited ? Array.from({ length: spec.slots }, (_, k) => slot(1, k)) : [],
      chip,
      rule: hasVisited ? { x: x0 + (U.panelPad + spec.chip + U.panelGap / 2) * S, y0: U.title * S + 4, y1: ph - 6 } : null,
    };
  }

  const opens = new Map<string, OpenGeo>();
  for (const id of model.holders) {
    const open = openGeometry(model, plan, nodes, edges, id, m, direction, measure, machine.steps);
    if (open) opens.set(id, open);
  }

  const graph: Rect = { x: 0, y: 0, width: gw, height: gh };
  const bounds = panel ? { x: 0, y: 0, width: panel.rect.x + panel.rect.width, height: Math.max(gh, panel.rect.height) } : graph;
  return { plan, skeleton: sk, nodes, edges, ghosts, panel, opens, graph, bounds, direction };
}

function formulaOf(model: GwModel, id: string, measure: Measure, steps: readonly GwStep[]): FormulaGeo | null {
  const content = model.formulas.get(id);
  if (!content) return null;
  return layoutFormula(content, steps.map((step) => ({ ...formulaFields(step), mark: step.mark, set: step.set })), measure);
}

function openGeometry(model: GwModel, plan: Plan, nodes: Map<string, NodeGeo>, edges: Map<string, EdgeGeo>, id: string, m: TextMetrics, direction: "right" | "down", measure: Measure, steps: readonly GwStep[]): OpenGeo | null {
  const inside = model.insideOf(id);
  if (!inside) return null;
  const template = typeof inside.template === "string" ? inside.template : "table";
  const formula = formulaOf(model, id, measure, steps);
  const card = formula ? { w: formula.width / S, h: formula.height / S } : (PLACEHOLDER[template] ?? { w: 26, h: 13 });
  const frameW = (card.w + 2 * U.pad) * S;
  const frameH = (U.title + card.h + U.pad) * S;
  const edge = edges.get(id);
  const node = nodes.get(id);
  const stubs: StubGeo[] = [];
  let full: { w: number; h: number };
  let frame: Rect;
  let ends: OpenGeo["ends"] = null;
  let place: Rect;
  const gap = U.gap * S;
  if (edge) {
    const a = nodes.get(edge.from) as NodeGeo;
    const b = nodes.get(edge.to) as NodeGeo;
    const sa = { w: a.size.w * S, h: (a.size.body.h + a.size.plate.h) * S };
    const sb = { w: b.size.w * S, h: (b.size.body.h + b.size.plate.h) * S };
    if (direction === "right") {
      const h = Math.max(frameH, sa.h, sb.h);
      full = { w: sa.w + gap + frameW + gap + sb.w, h };
      frame = { x: sa.w + gap, y: (h - frameH) / 2, width: frameW, height: frameH };
      const mid = h / 2;
      const ra: Rect = { x: 0, y: mid - (a.size.body.h * S) / 2, width: sa.w, height: sa.h };
      const rb: Rect = { x: full.w - sb.w, y: mid - (b.size.body.h * S) / 2, width: sb.w, height: sb.h };
      ends = { from: ra, to: rb, fromLine: { a: { x: sa.w, y: mid }, b: { x: frame.x, y: mid } }, toLine: { a: { x: frame.x + frame.width, y: mid }, b: { x: rb.x, y: mid } } };
    } else {
      const w = Math.max(frameW, sa.w, sb.w);
      full = { w, h: sa.h + gap + frameH + gap + sb.h };
      frame = { x: (w - frameW) / 2, y: sa.h + gap, width: frameW, height: frameH };
      const mid = w / 2;
      const ra: Rect = { x: mid - sa.w / 2, y: 0, width: sa.w, height: sa.h };
      const rb: Rect = { x: mid - sb.w / 2, y: full.h - sb.h, width: sb.w, height: sb.h };
      ends = { from: ra, to: rb, fromLine: { a: { x: mid, y: (a.size.body.h * S) }, b: { x: mid, y: frame.y } }, toLine: { a: { x: mid, y: frame.y + frame.height }, b: { x: mid, y: rb.y } } };
    }
    const pw = Math.max(edge.place?.width ?? 0, 40);
    const ph = edge.place?.height ?? U.insidePlace * S;
    place = edge.place ?? { x: edge.mid.x - pw / 2, y: edge.mid.y - ph / 2, width: pw, height: ph };
  } else if (node) {
    const mine = model.edgesAt(id);
    const entries = mine.map((e) => {
      const other = model.other(e, id) ?? "";
      const def = model.edge(e);
      const near = plan.nodes.get(other)?.layer ?? 0;
      const own = plan.nodes.get(id)?.layer ?? 0;
      const label = def?.label ?? (def !== undefined && def.count > 1 ? countText(def.count) : "");
      const text = `${label}${label !== "" ? " · " : ""}${model.label(other)}`;
      return { edge: e, other, side: near < own ? ("start" as const) : ("end" as const), text };
    });
    const startList = entries.filter((e) => e.side === "start");
    const endList = entries.filter((e) => e.side === "end");
    const widthOf = (list: typeof entries) => Math.max(0, ...list.map((e) => m.text(e.text, "sublabel") * S)) + gap;
    const sw = widthOf(startList);
    const ew = widthOf(endList);
    const rows = Math.max(startList.length, endList.length, 1);
    const h = Math.max(frameH, rows * 2.4 * S + 2 * S);
    full = { w: sw + frameW + ew, h };
    frame = { x: sw, y: (h - frameH) / 2, width: frameW, height: frameH };
    const place1 = (list: typeof entries, side: "start" | "end") => {
      list.forEach((entry, i) => {
        const y = frame.y + ((i + 1) * frame.height) / (list.length + 1);
        const x0 = side === "start" ? frame.x : frame.x + frame.width;
        const x1 = side === "start" ? frame.x - gap + 4 : frame.x + frame.width + gap - 4;
        const width = m.text(entry.text, "sublabel") * S;
        stubs.push({ edge: entry.edge, node: entry.other, side, text: entry.text, line: { a: { x: x0, y }, b: { x: x1, y } }, at: { x: side === "start" ? x1 - width - 4 : x1 + 4, y: y - 8, width, height: 16 } });
      });
    };
    place1(startList, "start");
    place1(endList, "end");
    place = node.body;
  } else return null;
  const k = Math.min(place.width / full.w, place.height / full.h);
  const origin = { x: place.x + place.width / 2 - (full.w * k) / 2, y: place.y + place.height / 2 - (full.h * k) / 2 };
  const bounds: Rect = { x: origin.x, y: origin.y, width: full.w * k, height: full.h * k };
  return {
    id,
    kind: edge ? "edge" : "node",
    place,
    scale: k,
    origin,
    full,
    frame,
    title: { x: frame.x, y: frame.y, width: frame.width, height: U.title * S },
    inside: { x: frame.x + U.pad * S, y: frame.y + U.title * S, width: card.w * S, height: card.h * S },
    template,
    formula,
    stubs,
    ends,
    bounds,
  };
}

export { SANS, MONO };
