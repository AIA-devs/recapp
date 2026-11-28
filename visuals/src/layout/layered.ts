import { PICTURE } from "../core/picture.js";
import type { Cubic, Point, Rect } from "./geometry.js";

export type LayoutDirection = "right" | "down";

export interface Attach {
  near(cross: number, size: number): number;
  far(cross: number, size: number): number;
  centre(size: number): number;
}

export interface Reserve {
  nearStart: number;
  nearEnd: number;
  farStart: number;
  farEnd: number;
}

export interface LayoutNode {
  id: string;
  width: number;
  height: number;
  group: string | null;
  attach?: Attach;
  reserve?: Reserve;
  span?(side: "near" | "far", size: number): [number, number];
}

export interface LayoutEdge {
  id: string;
  from: string;
  to: string;
  label: { width: number; height: number } | null;
  labelGap: number;
  statusRoom: number;
  corridor: number;
  /** The least length of the line between the outlines of its two ends, along the main direction (packets). */
  run?: number;
}

export interface LayoutGroup {
  id: string;
  labelWidth: number;
}

export interface LayoutInput {
  direction: LayoutDirection;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  groups: LayoutGroup[];
  aspect?: number;
  readable?: number;
}

export interface EdgeRoute {
  id: string;
  segments: Cubic[];
  mid: Point;
  axis: "horizontal" | "vertical";
  label: Rect | null;
  labelAside: Rect | null;
  start: Point;
  end: Point;
  endDirection: Point;
}

export interface LevelLayout {
  direction: LayoutDirection;
  width: number;
  height: number;
  nodes: Map<string, Rect>;
  groups: Map<string, Rect>;
  groupParts: Map<string, Rect[]>;
  edges: Map<string, EdgeRoute>;
  bands: number;
}

export const SPACING = {
  nodeGap: 20,
  dummyGap: 10,
  blockGap: 20,
  groupPad: 10,
  groupHeader: 22,
  layerGap: 12,
  minRankGapRight: 48,
  minRankGapDown: 36,
  thin: 10,
  lineHalf: 7,
  labelPadMain: 4,
  frameClear: 10,
  margin: 12,
  portSpread: 28,
  portGap: 20,
  portCorridorMax: 24,
  portEdge: 4,
  laneGap: 11,
  gutterLaneMax: 40,
  gutterLabelClear: 4,
  corridorShare: 1.2,
  lanePad: 20,
  gutterPad: 18,
  bendClear: 6,
  startClear: 6,
  endClear: 12,
  corner: 8,
  snap: 6,
  straightReach: 90,
  foldGain: 1.08,
  foldMax: 6,
  foldTie: 1.02,
  foldUnitShare: 0.6,
  bandSlack: 0.5,
  foldTry: 4,
  foldTieClose: 1.05,
  textMuchSmaller: 0.67,
  balancePasses: 8,
  lineUnit: 13,
  scoreSamples: 6,
  scoreLong: 40,
  scoreCrossing: 10,
  scoreSplit: 80,
  scoreEmptyFrame: 0.15,
  scoreTie: 1.05,
  scoreTieAbs: 4,
  frameFill: 3,
  foldTryNodes: 20,
  foldEstimateSlack: 0.85,
  readableDefault: 0.85,
} as const;

interface AP {
  m: number;
  c: number;
}

interface AR {
  m: number;
  c: number;
  mw: number;
  cw: number;
}

type ACubic = [AP, AP, AP, AP];

type ElKind = "node" | "dummy" | "label" | "hold" | "title" | "anchor";

interface El {
  key: string;
  kind: ElKind;
  layer: number;
  c: number;
  m: number;
  anchor: number;
  group: string | null;
  node?: LayoutNode;
  pos: number;
  offset: number;
  pin?: "first" | "last";
}

interface Chain {
  id: string;
  edge: LayoutEdge;
  elements: El[];
  labelEl: El | null;
  midEl: El;
}

interface Block {
  group: string;
  first: number;
  last: number;
  members: El[];
  size: number;
  top: number;
}

type Item = { kind: "el"; el: El; top: number } | { kind: "block"; block: Block; top: number };

interface Arc {
  id: string;
  from: string;
  to: string;
}

function rankGraph(ids: readonly string[], arcs: readonly Arc[]): { rank: Map<string, number>; reversed: Set<string> } {
  const out = new Map<string, Arc[]>();
  for (const id of ids) out.set(id, []);
  for (const arc of arcs) out.get(arc.from)?.push(arc);
  const reversed = new Set<string>();
  const state = new Map<string, number>();
  for (const root of ids) {
    if (state.get(root)) continue;
    const stack: { id: string; next: number }[] = [{ id: root, next: 0 }];
    state.set(root, 1);
    while (stack.length > 0) {
      const top = stack[stack.length - 1] as { id: string; next: number };
      const list = out.get(top.id) ?? [];
      if (top.next >= list.length) {
        state.set(top.id, 2);
        stack.pop();
        continue;
      }
      const arc = list[top.next++] as Arc;
      const seen = state.get(arc.to) ?? 0;
      if (seen === 1) reversed.add(arc.id);
      else if (seen === 0) {
        state.set(arc.to, 1);
        stack.push({ id: arc.to, next: 0 });
      }
    }
  }
  const succ = new Map<string, string[]>();
  const pred = new Map<string, string[]>();
  for (const id of ids) {
    succ.set(id, []);
    pred.set(id, []);
  }
  for (const arc of arcs) {
    const [a, b] = reversed.has(arc.id) ? [arc.to, arc.from] : [arc.from, arc.to];
    succ.get(a)?.push(b);
    pred.get(b)?.push(a);
  }
  const indegree = new Map(ids.map((id) => [id, pred.get(id)?.length ?? 0]));
  const queue = ids.filter((id) => indegree.get(id) === 0);
  const topo: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift() as string;
    topo.push(id);
    for (const next of succ.get(id) ?? []) {
      const d = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, d);
      if (d === 0) queue.push(next);
    }
  }
  const seen = new Set(topo);
  for (const id of ids) if (!seen.has(id)) topo.push(id);
  const rank = new Map<string, number>();
  for (const id of topo) {
    let r = 0;
    for (const p of pred.get(id) ?? []) r = Math.max(r, (rank.get(p) ?? 0) + 1);
    rank.set(id, r);
  }
  for (let pass = 0; pass < SPACING.balancePasses; pass++) {
    const order = pass % 2 === 0 ? topo.slice().reverse() : topo;
    for (const id of order) {
      const preds = pred.get(id) ?? [];
      const succs = succ.get(id) ?? [];
      if (preds.length === 0 && succs.length === 0) continue;
      const lo = preds.length > 0 ? Math.max(...preds.map((p) => rank.get(p) ?? 0)) + 1 : -Infinity;
      const hi = succs.length > 0 ? Math.min(...succs.map((q) => rank.get(q) ?? 0)) - 1 : Infinity;
      if (lo > hi) continue;
      const wanted = [...preds.map((p) => (rank.get(p) ?? 0) + 1), ...succs.map((q) => (rank.get(q) ?? 0) - 1)].sort((a, b) => a - b);
      const median = wanted[Math.floor((wanted.length - 1) / 2)] ?? 0;
      rank.set(id, Math.min(hi, Math.max(lo, median)));
    }
  }
  const min = Math.min(0, ...rank.values());
  for (const [id, r] of rank) rank.set(id, r - min);
  return { rank, reversed };
}

interface Ranking {
  rank: Map<string, number>;
  reversed: Set<string>;
  breaks: number[];
  maxRank: number;
}

type RankMode = "units" | "global";

function rankNodes(input: LayoutInput, mode: RankMode = "units"): Ranking {
  const ids = input.nodes.map((n) => n.id);
  const known = new Set(ids);
  const groupIds = new Set(input.groups.map((g) => g.id));
  const unitOf = new Map<string, string>();
  for (const node of input.nodes) unitOf.set(node.id, mode === "units" && node.group !== null && groupIds.has(node.group) ? `g:${node.group}` : `n:${node.id}`);
  const edges = input.edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);
  const units: string[] = [];
  const unitSeen = new Set<string>();
  for (const node of input.nodes) {
    const unit = unitOf.get(node.id) as string;
    if (!unitSeen.has(unit)) {
      unitSeen.add(unit);
      units.push(unit);
    }
  }
  const unitArcs: Arc[] = [];
  for (const edge of edges) {
    const a = unitOf.get(edge.from) as string;
    const b = unitOf.get(edge.to) as string;
    if (a !== b) unitArcs.push({ id: edge.id, from: a, to: b });
  }
  const unitRanks = rankGraph(units, unitArcs);
  const linked = new Set<string>();
  for (const arc of unitArcs) {
    linked.add(arc.from);
    linked.add(arc.to);
  }
  const isolated = units.filter((u) => !linked.has(u));
  if (isolated.length > 1) {
    const used = Math.max(0, ...[...unitRanks.rank].filter(([u]) => linked.has(u)).map(([, r]) => r)) + 1;
    const spread = linked.size > 0 ? used : Math.ceil(Math.sqrt(isolated.length * 1.6));
    isolated.forEach((unit, i) => unitRanks.rank.set(unit, i % Math.max(1, spread)));
  }
  const depth = new Map<string, number>();
  const inner = new Map<string, number>();
  for (const unit of units) {
    const members = input.nodes.filter((n) => unitOf.get(n.id) === unit).map((n) => n.id);
    const memberSet = new Set(members);
    const arcs = edges.filter((e) => memberSet.has(e.from) && memberSet.has(e.to)).map((e) => ({ id: e.id, from: e.from, to: e.to }));
    const local = rankGraph(members, arcs);
    let deepest = 0;
    for (const id of members) {
      const r = local.rank.get(id) ?? 0;
      inner.set(id, r);
      deepest = Math.max(deepest, r);
    }
    depth.set(unit, deepest + 1);
  }
  const width = new Map<number, number>();
  for (const unit of units) {
    const r = unitRanks.rank.get(unit) ?? 0;
    width.set(r, Math.max(width.get(r) ?? 1, depth.get(unit) ?? 1));
  }
  const offset = new Map<number, number>();
  const breaks: number[] = [];
  let cursor = 0;
  for (const r of [...width.keys()].sort((a, b) => a - b)) {
    offset.set(r, cursor);
    if (cursor > 0) breaks.push(cursor);
    cursor += width.get(r) ?? 1;
  }
  const rank = new Map<string, number>();
  for (const id of ids) {
    const unit = unitOf.get(id) as string;
    rank.set(id, (offset.get(unitRanks.rank.get(unit) ?? 0) ?? 0) + (inner.get(id) ?? 0));
  }
  const reversed = new Set<string>();
  for (const edge of edges) if ((rank.get(edge.from) ?? 0) > (rank.get(edge.to) ?? 0)) reversed.add(edge.id);
  const maxRank = Math.max(0, cursor - 1);
  if (mode === "units") return { rank, reversed, breaks, maxRank };
  const spans = new Map<string, [number, number]>();
  for (const node of input.nodes) {
    if (node.group === null || !groupIds.has(node.group)) continue;
    const r = rank.get(node.id) ?? 0;
    const known = spans.get(node.group);
    spans.set(node.group, known ? [Math.min(known[0], r), Math.max(known[1], r)] : [r, r]);
  }
  const whole: number[] = [];
  for (let r = 1; r <= maxRank; r++) if (![...spans.values()].some(([a, b]) => a < r && r <= b)) whole.push(r);
  return { rank, reversed, breaks: whole, maxRank };
}

function sep(a: El, b: El): number {
  const big = (e: El) => e.kind === "node" || e.kind === "title";
  if (big(a) && big(b)) return SPACING.nodeGap;
  if (big(a) || big(b)) return (SPACING.nodeGap + SPACING.dummyGap) / 2;
  return SPACING.dummyGap;
}

interface BandEdge {
  edge: LayoutEdge;
  from: string;
  to: string;
  labelled: boolean;
}

interface BandSpec {
  right: boolean;
  flip?: boolean;
  nodes: { node: LayoutNode; layer: number }[];
  anchors: { key: string; layer: number; corridor: number; pin?: "first" | "last" }[];
  edges: BandEdge[];
  groups: LayoutGroup[];
}

interface BandChain {
  cubics: ACubic[];
  first: AP;
  last: AP;
  label: AR | null;
  labelAside: AR | null;
  mid: AP;
}

interface BandResult {
  nodes: Map<string, AR>;
  groups: Map<string, AR>;
  chains: Map<string, BandChain>;
  extent: { m0: number; m1: number; c0: number; c1: number };
}

interface RoutePoint {
  layer: number;
  m: number;
  c: number;
  el: El;
  side: "start" | "end" | "through";
}

interface Bend {
  chain: string;
  index: number;
  layer: number;
  a: RoutePoint;
  b: RoutePoint;
  lo: number;
  hi: number;
  lane: number;
}

function layoutBand(spec: BandSpec): BandResult {
  const right = spec.right;
  const elements: El[] = [];
  const byKey = new Map<string, El>();
  const groupIds = new Set(spec.groups.map((g) => g.id));
  for (const { node, layer } of spec.nodes) {
    const c = right ? node.height : node.width;
    const el: El = { key: `n:${node.id}`, kind: "node", layer, c, m: right ? node.width : node.height, anchor: c / 2, group: node.group !== null && groupIds.has(node.group) ? node.group : null, node, pos: 0, offset: 0 };
    elements.push(el);
    byKey.set(el.key, el);
  }
  for (const anchor of spec.anchors) {
    const c = Math.max(SPACING.thin, SPACING.corridorShare * anchor.corridor);
    const el: El = { key: anchor.key, kind: "anchor", layer: anchor.layer, c, m: 0, anchor: c / 2, group: null, pos: 0, offset: 0, ...(anchor.pin ? { pin: anchor.pin } : {}) };
    elements.push(el);
    byKey.set(el.key, el);
  }
  const span = new Map<string, { first: number; last: number }>();
  for (const el of elements) {
    if (el.group === null) continue;
    const s = span.get(el.group);
    span.set(el.group, s ? { first: Math.min(s.first, el.layer), last: Math.max(s.last, el.layer) } : { first: el.layer, last: el.layer });
  }
  const firstLayer = Math.min(0, ...elements.map((e) => e.layer));
  for (const group of spec.groups) {
    if (span.has(group.id)) continue;
    elements.push({ key: `h:${group.id}:${String(firstLayer)}`, kind: "hold", layer: firstLayer, c: 0, m: 0, anchor: 0, group: group.id, pos: 0, offset: 0 });
    span.set(group.id, { first: firstLayer, last: firstLayer });
  }

  const chains: Chain[] = [];
  for (const bandEdge of spec.edges) {
    const u = byKey.get(bandEdge.from);
    const v = byKey.get(bandEdge.to);
    if (!u || !v || u.layer >= v.layer) continue;
    const edge = bandEdge.edge;
    const gu = u.group;
    const gv = v.group;
    const a = u.layer;
    const b = v.layer;
    const mid = (a + b) / 2;
    let labelLayer = a + 1;
    for (let L = a + 1; L < b; L += 2) if (Math.abs(L - mid) < Math.abs(labelLayer - mid)) labelLayer = L;
    const chainEls: El[] = [u];
    let labelEl: El | null = null;
    let midEl: El | null = null;
    const corridor = Math.max(SPACING.lineHalf, SPACING.corridorShare * 0.5 * edge.corridor);
    for (let L = a + 1; L < b; L++) {
      let group: string | null = null;
      const su = gu !== null ? span.get(gu) : undefined;
      const sv = gv !== null ? span.get(gv) : undefined;
      if (gu !== null && gu === gv) group = gu;
      else {
        const inU = su !== undefined && L <= su.last;
        const inV = sv !== undefined && L >= sv.first;
        if (inU && inV) group = L - a <= b - L ? gu : gv;
        else if (inU) group = gu;
        else if (inV) group = gv;
      }
      let el: El;
      if (L === labelLayer && bandEdge.labelled && edge.label) {
        const gap = edge.labelGap + edge.statusRoom;
        el = right
          ? { key: `l:${edge.id}`, kind: "label", layer: L, c: edge.label.height + gap + corridor, m: edge.label.width + 2 * SPACING.labelPadMain, anchor: edge.label.height + gap, group, pos: 0, offset: 0 }
          : { key: `l:${edge.id}`, kind: "label", layer: L, c: corridor + gap + edge.label.width, m: edge.label.height + 2 * SPACING.labelPadMain, anchor: corridor, group, pos: 0, offset: 0 };
        labelEl = el;
      } else {
        const c = Math.max(SPACING.thin, SPACING.corridorShare * edge.corridor);
        el = { key: `d:${edge.id}:${String(L)}`, kind: "dummy", layer: L, c, m: 0, anchor: c / 2, group, pos: 0, offset: 0 };
      }
      if (L === labelLayer) midEl = el;
      elements.push(el);
      chainEls.push(el);
    }
    chainEls.push(v);
    chains.push({ id: edge.id, edge, elements: chainEls, labelEl, midEl: midEl ?? u });
  }

  const groupLabel = new Map(spec.groups.map((g) => [g.id, g.labelWidth]));
  const flip = spec.flip === true && !right;
  const headerAtStart = right ? 0 : flip ? 0 : SPACING.groupHeader;
  const headerAtEnd = flip ? SPACING.groupHeader : 0;
  if (!right) {
    for (const [group, s] of span) {
      const crossing = flip
        ? chains.some((chain) => chain.elements.some((el, i) => i + 1 < chain.elements.length && el.layer === s.last && el.group === group && (chain.elements[i + 1] as El).group !== group))
        : chains.some((chain) => chain.elements.some((el, i) => i > 0 && el.layer === s.first && el.group === group && (chain.elements[i - 1] as El).group !== group));
      const layer = flip ? s.last : s.first;
      if (crossing) elements.push({ key: `t:${group}`, kind: "title", layer, c: groupLabel.get(group) ?? 0, m: 0, anchor: 0, group, pos: 0, offset: 0 });
    }
  }

  const minLayer = Math.min(...elements.map((e) => e.layer));
  const maxLayer = Math.max(...elements.map((e) => e.layer));
  for (const [group, s] of span) {
    for (let L = s.first; L <= s.last; L++) {
      if (!elements.some((e) => e.layer === L && e.group === group)) elements.push({ key: `h:${group}:${String(L)}`, kind: "hold", layer: L, c: 0, m: 0, anchor: 0, group, pos: 0, offset: 0 });
    }
  }
  const layers: El[][] = Array.from({ length: maxLayer - minLayer + 1 }, () => []);
  for (const el of elements) layers[el.layer - minLayer]?.push(el);
  const at = (layer: number) => layer - minLayer;

  const up = new Map<El, El[]>();
  const down = new Map<El, El[]>();
  const weight = new Map<El, Map<El, number>>();
  const setWeight = (a: El, b: El, w: number) => {
    let row = weight.get(a);
    if (!row) {
      row = new Map();
      weight.set(a, row);
    }
    row.set(b, w);
  };
  for (const chain of chains) {
    for (let i = 0; i + 1 < chain.elements.length; i++) {
      const a = chain.elements[i] as El;
      const b = chain.elements[i + 1] as El;
      down.set(a, [...(down.get(a) ?? []), b]);
      up.set(b, [...(up.get(b) ?? []), a]);
      const w = a.kind !== "node" && b.kind !== "node" ? 8 : a.kind !== "node" || b.kind !== "node" ? 2 : 1;
      setWeight(a, b, w);
      setWeight(b, a, w);
    }
  }

  const nodeEls = spec.nodes.map(({ node }) => byKey.get(`n:${node.id}`)).filter((e): e is El => e !== undefined);
  orderLayers(layers, up, down, nodeEls, chains);

  const blocks = new Map<string, Block>();
  for (const [group, s] of span) blocks.set(group, { group, first: s.first, last: s.last, members: elements.filter((e) => e.group === group), size: 0, top: 0 });
  keepSides(layers, chains, blocks, at);
  growForPorts(chains);

  for (const block of blocks.values()) layoutBlock(block, layers, at, up, down, weight, right, groupLabel.get(block.group) ?? 0);
  placeCross(layers, blocks, up, down, weight);
  const crossOf = (el: El): number => {
    if (el.group !== null) {
      const block = blocks.get(el.group);
      if (block) return block.top + el.offset;
    }
    return el.pos;
  };
  straighten(chains, layers, at, blocks, crossOf);

  const ports = assignPorts(chains, crossOf);
  const routes = new Map<string, RoutePoint[]>();
  for (const chain of chains) {
    const first = chain.elements[0] as El;
    const last = chain.elements[chain.elements.length - 1] as El;
    const pts: RoutePoint[] = [{ layer: first.layer, m: 0, c: ports.get(`out:${chain.id}`) ?? crossOf(first) + first.anchor, el: first, side: "start" }];
    for (let i = 1; i + 1 < chain.elements.length; i++) {
      const el = chain.elements[i] as El;
      const cross = crossOf(el) + el.anchor;
      if (el.kind === "label") {
        pts.push({ layer: el.layer, m: 0, c: cross, el, side: "start" }, { layer: el.layer, m: 0, c: cross, el, side: "end" });
      } else pts.push({ layer: el.layer, m: 0, c: cross, el, side: "through" });
    }
    pts.push({ layer: last.layer, m: 0, c: ports.get(`in:${chain.id}`) ?? crossOf(last) + last.anchor, el: last, side: "end" });
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i] as RoutePoint;
      const q = pts[i - 1] as RoutePoint;
      if ((p.el.kind === "dummy" && Math.abs(p.c - q.c) < SPACING.snap) || Math.abs(p.c - q.c) < 0.5) p.c = q.c;
    }
    for (let i = pts.length - 2; i > 0; i--) {
      const p = pts[i] as RoutePoint;
      const q = pts[i + 1] as RoutePoint;
      if (p.el.kind === "dummy" && Math.abs(p.c - q.c) < SPACING.snap) p.c = q.c;
    }
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i] as RoutePoint;
      const q = pts[i - 1] as RoutePoint;
      if (p.el.kind === "node" && Math.abs(p.c - q.c) < 2) p.c = q.c;
    }
    routes.set(chain.id, pts);
  }

  const bends: Bend[] = [];
  for (const [id, pts] of routes) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i] as RoutePoint;
      const b = pts[i + 1] as RoutePoint;
      if (a.layer === b.layer || Math.abs(a.c - b.c) < 0.5) continue;
      bends.push({ chain: id, index: i, layer: a.layer, a, b, lo: 0, hi: 0, lane: 0 });
    }
  }
  const byGap = new Map<number, Bend[]>();
  for (const bend of bends) byGap.set(bend.layer, [...(byGap.get(bend.layer) ?? []), bend]);
  const gapNeed = new Map<number, number>();
  const clearOf = (point: RoutePoint, side: "start" | "end") => (point.el.kind === "node" ? (side === "start" ? SPACING.startClear : SPACING.endClear) : point.el.kind === "label" ? SPACING.corner : 0);
  for (const [layer, list] of byGap) {
    const lanes = maxOverlap(list.map((b) => [Math.min(b.a.c, b.b.c) - SPACING.laneGap / 2, Math.max(b.a.c, b.b.c) + SPACING.laneGap / 2]));
    let need = Math.max(...list.map((b) => clearOf(b.a, "start") + clearOf(b.b, "end"))) + 2 * SPACING.corner + (lanes - 1) * SPACING.laneGap;
    for (const block of blocks.values()) {
      if (block.last === layer) need += SPACING.groupPad + SPACING.bendClear + headerAtEnd;
      if (block.first === layer + 1) need += SPACING.groupPad + SPACING.bendClear + headerAtStart;
    }
    gapNeed.set(at(layer + 1), need);
  }

  const layerSize = layers.map((layer) => Math.max(0, ...layer.map((e) => e.m)));
  const padStart = new Map<string, number>();
  const padEnd = new Map<string, number>();
  for (const block of blocks.values()) {
    padStart.set(block.group, SPACING.groupPad + headerAtStart);
    padEnd.set(block.group, SPACING.groupPad + headerAtEnd);
  }
  const relBlocks = [...blocks.values()].map((b) => ({ ...b, first: at(b.first), last: at(b.last) }));
  const runs: Run[] = [];
  for (const chain of chains) {
    const first = chain.elements[0] as El;
    const last = chain.elements[chain.elements.length - 1] as El;
    const run = chain.edge.run ?? 0;
    if (run > 0 && first.kind === "node" && last.kind === "node") runs.push({ a: at(first.layer), b: at(last.layer), half: (first.m + last.m) / 2, run });
  }
  let positions = mainPositions(layers, layerSize, relBlocks, padStart, padEnd, right, gapNeed, runs);
  if (right) {
    let changed = false;
    for (const block of relBlocks) {
      const width = frameEnd(block, positions, layerSize, padEnd) - frameStart(block, positions, layerSize, padStart);
      const need = (groupLabel.get(block.group) ?? 0) + 2 * SPACING.groupPad;
      if (width < need) {
        const extra = (need - width) / 2;
        padStart.set(block.group, (padStart.get(block.group) ?? 0) + extra);
        padEnd.set(block.group, (padEnd.get(block.group) ?? 0) + extra);
        changed = true;
      }
    }
    if (changed) positions = mainPositions(layers, layerSize, relBlocks, padStart, padEnd, right, gapNeed, runs);
  }
  const posOf = (el: El) => positions[at(el.layer)] ?? 0;

  const nodes = new Map<string, AR>();
  for (const el of nodeEls) nodes.set(el.node?.id ?? el.key, { m: posOf(el) - el.m / 2, c: crossOf(el), mw: el.m, cw: el.c });
  const groups = new Map<string, AR>();
  for (const block of relBlocks) {
    const outerStart = frameStart(block, positions, layerSize, padStart);
    const outerEnd = frameEnd(block, positions, layerSize, padEnd);
    let lo = Infinity;
    let hi = -Infinity;
    for (const el of block.members) {
      if (el.kind === "hold" || el.kind === "title") continue;
      const main = positions[at(el.layer)] ?? 0;
      lo = Math.min(lo, main - el.m / 2);
      hi = Math.max(hi, main + el.m / 2);
    }
    let start = lo === Infinity ? outerStart : lo - SPACING.groupPad - headerAtStart;
    let end = hi === -Infinity ? outerEnd : hi + SPACING.groupPad + headerAtEnd;
    const need = right ? (groupLabel.get(block.group) ?? 0) + 2 * SPACING.groupPad : 0;
    if (end - start < need) {
      const extra = (need - (end - start)) / 2;
      start = Math.max(outerStart, start - extra);
      end = Math.min(outerEnd, Math.max(end + extra, start + need));
    }
    groups.set(block.group, { m: start, c: block.top, mw: end - start, cw: block.size });
  }

  for (const pts of routes.values()) {
    for (const p of pts) {
      const el = p.el;
      const centre = posOf(el);
      const attach = el.node?.attach;
      const local = p.c - crossOf(el);
      if (el.kind === "node") p.m = p.side === "start" ? centre + el.m / 2 - (attach?.far(local, el.c) ?? 0) : centre - el.m / 2 + (attach?.near(local, el.c) ?? 0);
      else if (el.kind === "label") p.m = p.side === "start" ? centre - el.m / 2 : centre + el.m / 2;
      else p.m = centre;
    }
  }

  const ownChain = new Map<El, string>();
  for (const chain of chains) for (const el of chain.elements) if (el.kind !== "node") ownChain.set(el, chain.id);
  const frameList = [...groups.values()];
  for (const bend of bends) {
    const cmin = Math.min(bend.a.c, bend.b.c) - SPACING.bendClear;
    const cmax = Math.max(bend.a.c, bend.b.c) + SPACING.bendClear;
    const overlaps = (c0: number, c1: number) => c1 > cmin && c0 < cmax;
    let lo = bend.a.m;
    let hi = bend.b.m;
    if (bend.a.el.kind === "node") lo = posOf(bend.a.el) + bend.a.el.m / 2 + SPACING.startClear;
    else if (bend.a.el.kind === "label") lo = bend.a.m + SPACING.corner;
    if (bend.b.el.kind === "node") hi = posOf(bend.b.el) - bend.b.el.m / 2 - SPACING.endClear;
    else if (bend.b.el.kind === "label") hi = bend.b.m - SPACING.corner;
    for (const el of layers[at(bend.a.layer)] ?? []) {
      if (el === bend.a.el || (el.kind !== "node" && el.kind !== "label") || ownChain.get(el) === bend.chain) continue;
      if (overlaps(crossOf(el), crossOf(el) + el.c)) lo = Math.max(lo, posOf(el) + el.m / 2 + SPACING.bendClear);
    }
    for (const el of layers[at(bend.b.layer)] ?? []) {
      if (el === bend.b.el || (el.kind !== "node" && el.kind !== "label") || ownChain.get(el) === bend.chain) continue;
      if (overlaps(crossOf(el), crossOf(el) + el.c)) hi = Math.min(hi, posOf(el) - el.m / 2 - SPACING.bendClear);
    }
    for (const frame of frameList) {
      if (!overlaps(frame.c, frame.c + frame.cw)) continue;
      const m0 = frame.m;
      const m1 = frame.m + frame.mw;
      if (m0 > bend.a.m && m0 < bend.b.m) hi = Math.min(hi, m0 - SPACING.bendClear);
      if (m1 > bend.a.m && m1 < bend.b.m) lo = Math.max(lo, m1 + SPACING.bendClear);
    }
    if (hi - lo < 2) {
      const layerEnd = (positions[at(bend.a.layer)] ?? 0) + (layerSize[at(bend.a.layer)] ?? 0) / 2;
      const layerStart = (positions[at(bend.b.layer)] ?? 0) - (layerSize[at(bend.b.layer)] ?? 0) / 2;
      const middle = Math.min(bend.b.m - 1, Math.max(bend.a.m + 1, (layerEnd + layerStart) / 2));
      lo = middle - 1;
      hi = middle + 1;
    }
    bend.lo = lo;
    bend.hi = hi;
  }
  for (const list of byGap.values()) assignLanes(list);

  const out = new Map<string, BandChain>();
  for (const chain of chains) {
    const pts = routes.get(chain.id) ?? [];
    const laneOf = new Map<number, number>();
    for (const bend of bends) if (bend.chain === chain.id) laneOf.set(bend.index, bend.lane);
    const poly: AP[] = [];
    pts.forEach((p, i) => {
      poly.push({ m: p.m, c: p.c });
      const lane = laneOf.get(i);
      const next = pts[i + 1];
      if (lane !== undefined && next) poly.push({ m: lane, c: p.c }, { m: lane, c: next.c });
    });
    const cubics = polylineCubics(simplify(poly));
    let label: AR | null = null;
    let labelAside: AR | null = null;
    const size = chain.edge.label;
    if (size && chain.labelEl) {
      const labelMain = posOf(chain.labelEl);
      const line = crossOf(chain.labelEl) + chain.labelEl.anchor;
      if (right) {
        label = { m: labelMain - size.width / 2, c: line - chain.edge.labelGap - size.height, mw: size.width, cw: size.height };
        labelAside = { ...label, c: label.c - chain.edge.statusRoom };
      } else {
        label = { m: labelMain - size.height / 2, c: line + chain.edge.labelGap, mw: size.height, cw: size.width };
        labelAside = { ...label, c: label.c + chain.edge.statusRoom };
      }
    }
    const firstPoint = pts[0] as RoutePoint;
    const lastPoint = pts[pts.length - 1] as RoutePoint;
    const midEl = chain.midEl;
    const midPoint = pts.find((p) => p.el === midEl);
    const mid: AP = midEl === chain.elements[0] || !midPoint ? { m: firstPoint.m, c: firstPoint.c } : { m: posOf(midEl), c: midPoint.c };
    out.set(chain.id, { cubics, first: { m: firstPoint.m, c: firstPoint.c }, last: { m: lastPoint.m, c: lastPoint.c }, label, labelAside, mid });
  }

  let m0 = Infinity;
  let m1 = -Infinity;
  let c0 = Infinity;
  let c1 = -Infinity;
  const grow = (r: AR) => {
    m0 = Math.min(m0, r.m);
    m1 = Math.max(m1, r.m + r.mw);
    c0 = Math.min(c0, r.c);
    c1 = Math.max(c1, r.c + r.cw);
  };
  for (const r of nodes.values()) grow(r);
  for (const r of groups.values()) grow(r);
  for (const chain of out.values()) {
    for (const s of chain.cubics) for (const p of s) grow({ m: p.m, c: p.c, mw: 0, cw: 0 });
    if (chain.label) grow(chain.label);
    if (chain.labelAside) grow(chain.labelAside);
  }
  for (const layer of layers) for (const el of layer) if (el.kind === "anchor") grow({ m: posOf(el), c: crossOf(el), mw: 0, cw: el.c });
  if (m0 === Infinity) {
    m0 = 0;
    m1 = 0;
    c0 = 0;
    c1 = 0;
  }
  return { nodes, groups, chains: out, extent: { m0, m1, c0, c1 } };
}

function maxOverlap(intervals: [number, number][]): number {
  const events: [number, number][] = [];
  for (const [a, b] of intervals) events.push([a, 1], [b, -1]);
  events.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let current = 0;
  let best = 0;
  for (const [, d] of events) {
    current += d;
    best = Math.max(best, current);
  }
  return Math.max(1, best);
}

function assignLanes(list: Bend[]): void {
  const range = (b: Bend): [number, number] => [Math.min(b.a.c, b.b.c), Math.max(b.a.c, b.b.c)];
  const sorted = list.slice().sort((x, y) => range(x)[0] - range(y)[0]);
  const components: Bend[][] = [];
  let reach = -Infinity;
  for (const bend of sorted) {
    const [lo, hi] = range(bend);
    const last = components[components.length - 1];
    if (last && lo < reach + SPACING.laneGap) {
      last.push(bend);
      reach = Math.max(reach, hi);
    } else {
      components.push([bend]);
      reach = hi;
    }
  }
  for (const component of components) {
    const mid = (b: Bend) => (b.a.c + b.b.c) / 2;
    const ups = component.filter((b) => b.b.c < b.a.c).sort((x, y) => mid(x) - mid(y));
    const downs = component.filter((b) => b.b.c > b.a.c).sort((x, y) => mid(y) - mid(x));
    const order = [...ups, ...downs];
    const lo = Math.max(...order.map((b) => b.lo));
    const hi = Math.min(...order.map((b) => b.hi));
    const n = order.length;
    if (n === 1 || hi - lo >= 0) {
      const room = Math.max(0, hi - lo);
      const step = n > 1 ? Math.min(SPACING.laneGap * 1.5, room / (n - 1)) : 0;
      const centre = (lo + hi) / 2;
      order.forEach((b, i) => {
        b.lane = n === 1 ? (b.lo + b.hi) / 2 : centre + (i - (n - 1) / 2) * step;
      });
    } else {
      for (const b of order) b.lane = (b.lo + b.hi) / 2;
    }
  }
}

function simplify(points: AP[]): AP[] {
  const out: AP[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.m - p.m) < 0.01 && Math.abs(last.c - p.c) < 0.01) continue;
    out.push(p);
  }
  for (let i = out.length - 2; i > 0; i--) {
    const a = out[i - 1] as AP;
    const b = out[i] as AP;
    const c = out[i + 1] as AP;
    const length = Math.hypot(c.m - a.m, c.c - a.c) || 1;
    const offLine = Math.abs((b.m - a.m) * (c.c - a.c) - (b.c - a.c) * (c.m - a.m)) / length;
    const dot = (b.m - a.m) * (c.m - b.m) + (b.c - a.c) * (c.c - b.c);
    if (offLine < 0.05 && dot >= 0) out.splice(i, 1);
  }
  return out;
}

function frameStart(block: { first: number; group: string }, positions: number[], layerSize: number[], padStart: Map<string, number>): number {
  return (positions[block.first] ?? 0) - (layerSize[block.first] ?? 0) / 2 - (padStart.get(block.group) ?? 0);
}

function frameEnd(block: { last: number; group: string }, positions: number[], layerSize: number[], padEnd: Map<string, number>): number {
  return (positions[block.last] ?? 0) + (layerSize[block.last] ?? 0) / 2 + (padEnd.get(block.group) ?? 0);
}

interface Run {
  a: number;
  b: number;
  half: number;
  run: number;
}

function mainPositions(
  layers: El[][],
  layerSize: number[],
  blocks: { first: number; last: number; group: string }[],
  padStart: Map<string, number>,
  padEnd: Map<string, number>,
  right: boolean,
  gapNeed: Map<number, number>,
  runs: readonly Run[] = [],
): number[] {
  const positions: number[] = [];
  const minRank = right ? SPACING.minRankGapRight : SPACING.minRankGapDown;
  let cursor = 0;
  for (let L = 0; L < layers.length; L++) {
    if (L === 0) {
      positions.push(0);
      continue;
    }
    let gap: number = SPACING.layerGap;
    const odd = layers[L]?.some((e) => e.kind === "node") ? L - 1 : L;
    gap = Math.max(gap, (minRank - (layerSize[odd] ?? 0)) / 2, gapNeed.get(L) ?? 0);
    for (const block of blocks) {
      if (block.first === L) gap = Math.max(gap, (padStart.get(block.group) ?? 0) + SPACING.frameClear);
      if (block.last === L - 1) gap = Math.max(gap, (padEnd.get(block.group) ?? 0) + SPACING.frameClear);
    }
    cursor += (layerSize[L - 1] ?? 0) / 2 + gap + (layerSize[L] ?? 0) / 2;
    for (const r of runs) if (r.b === L && r.a < L) cursor = Math.max(cursor, (positions[r.a] ?? 0) + r.half + r.run);
    positions.push(cursor);
  }
  return positions;
}

function crossings(layers: El[][], down: Map<El, El[]>, L: number): number {
  const a = layers[L];
  const b = layers[L + 1];
  if (!a || !b || a.length === 0 || b.length === 0) return 0;
  const posB = new Map(b.map((e, i) => [e, i]));
  const targets: number[] = [];
  for (const el of a) {
    const list: number[] = [];
    for (const next of down.get(el) ?? []) {
      const j = posB.get(next);
      if (j !== undefined) list.push(j);
    }
    list.sort((x, y) => x - y);
    targets.push(...list);
  }
  const tree = new Array<number>(b.length + 1).fill(0);
  let count = 0;
  let seen = 0;
  for (const j of targets) {
    let le = 0;
    for (let k = j + 1; k > 0; k -= k & -k) le += tree[k] ?? 0;
    count += seen - le;
    for (let k = j + 1; k <= b.length; k += k & -k) tree[k] = (tree[k] ?? 0) + 1;
    seen++;
  }
  return count;
}

function totalCrossings(layers: El[][], down: Map<El, El[]>): number {
  let total = 0;
  for (let L = 0; L + 1 < layers.length; L++) total += crossings(layers, down, L);
  return total;
}

function pairCrossings(left: readonly number[], right: readonly number[]): number {
  let count = 0;
  for (const p of left) for (const q of right) if (p > q) count++;
  return count;
}

function orderLayers(layers: El[][], up: Map<El, El[]>, down: Map<El, El[]>, nodeEls: El[], chains: Chain[]): void {
  const discovery = new Map<El, number>();
  let counter = 0;
  const visit = (start: El) => {
    const stack = [start];
    while (stack.length > 0) {
      const el = stack.pop() as El;
      if (discovery.has(el)) continue;
      discovery.set(el, counter++);
      const next = down.get(el) ?? [];
      for (let i = next.length - 1; i >= 0; i--) stack.push(next[i] as El);
    }
  };
  for (const layer of layers) for (const el of layer) if (el.kind === "anchor" && (up.get(el)?.length ?? 0) === 0) visit(el);
  for (const el of nodeEls) if ((up.get(el)?.length ?? 0) === 0) visit(el);
  for (const el of nodeEls) visit(el);
  for (const chain of chains) for (const el of chain.elements) if (!discovery.has(el)) discovery.set(el, counter++);
  for (const layer of layers) for (const el of layer) if (!discovery.has(el)) discovery.set(el, counter++);

  const groupKey = new Map<string, number>();
  const recomputeGroupKeys = (key: (el: El) => number) => {
    const sums = new Map<string, { sum: number; n: number }>();
    for (const layer of layers) {
      for (const el of layer) {
        if (el.group === null) continue;
        const s = sums.get(el.group) ?? { sum: 0, n: 0 };
        s.sum += key(el);
        s.n += 1;
        sums.set(el.group, s);
      }
    }
    for (const [g, s] of sums) groupKey.set(g, s.sum / s.n);
  };
  const discoveryKey = (el: El) => discovery.get(el) ?? 0;
  recomputeGroupKeys(discoveryKey);
  for (let L = 0; L < layers.length; L++) layers[L] = arrange(layers[L] ?? [], discoveryKey, groupKey);

  let best = layers.map((l) => l.slice());
  let bestCount = totalCrossings(layers, down);
  let stale = 0;
  for (let iter = 0; iter < 24 && bestCount > 0 && stale < 4; iter++) {
    const downward = iter % 2 === 0;
    const positions = new Map<El, number>();
    for (const layer of layers) layer.forEach((el, i) => positions.set(el, layer.length > 1 ? i / (layer.length - 1) : 0.5));
    const range = downward ? [...Array(layers.length).keys()].slice(1) : [...Array(layers.length).keys()].reverse().slice(1);
    for (const L of range) {
      const layer = layers[L] ?? [];
      const keyOf = (el: El): number => {
        const neighbours = (downward ? up.get(el) : down.get(el)) ?? [];
        const known = neighbours.map((n) => positions.get(n)).filter((p): p is number => p !== undefined);
        if (known.length === 0) return positions.get(el) ?? 0;
        return known.reduce((a, b) => a + b, 0) / known.length;
      };
      const keys = new Map(layer.map((el) => [el, keyOf(el)]));
      layers[L] = arrange(layer, (el) => keys.get(el) ?? 0, groupKey);
      layers[L]?.forEach((el, i, arr) => positions.set(el, arr.length > 1 ? i / (arr.length - 1) : 0.5));
    }
    const pos = new Map<El, number>();
    for (const layer of layers) layer.forEach((el, i) => pos.set(el, layer.length > 1 ? i / (layer.length - 1) : 0.5));
    recomputeGroupKeys((el) => pos.get(el) ?? 0);
    transpose(layers, up, down);
    const count = totalCrossings(layers, down);
    if (count < bestCount) {
      bestCount = count;
      best = layers.map((l) => l.slice());
      stale = 0;
    } else stale++;
  }
  for (let L = 0; L < layers.length; L++) layers[L] = best[L] ?? [];
}

function transpose(layers: El[][], up: Map<El, El[]>, down: Map<El, El[]>): void {
  const index = new Map<El, number>();
  for (const layer of layers) layer.forEach((el, i) => index.set(el, i));
  const near = (el: El, map: Map<El, El[]>) => (map.get(el) ?? []).map((n) => index.get(n) ?? 0);
  for (let pass = 0; pass < 6; pass++) {
    let improved = false;
    for (let L = 0; L < layers.length; L++) {
      const layer = layers[L];
      if (!layer) continue;
      for (let i = 0; i + 1 < layer.length; i++) {
        const a = layer[i] as El;
        const b = layer[i + 1] as El;
        if (a.group !== b.group || a.kind === "title" || b.kind === "title" || a.pin || b.pin) continue;
        const ua = near(a, up);
        const ub = near(b, up);
        const da = near(a, down);
        const db = near(b, down);
        const before = pairCrossings(ua, ub) + pairCrossings(da, db);
        const after = pairCrossings(ub, ua) + pairCrossings(db, da);
        if (after < before) {
          layer[i] = b;
          layer[i + 1] = a;
          index.set(a, i + 1);
          index.set(b, i);
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
}

function arrange(layer: El[], rawKey: (el: El) => number, groupKey: Map<string, number>): El[] {
  const key = (el: El) => (el.pin === "first" ? -1e9 : el.pin === "last" ? 1e9 : rawKey(el));
  type Entry = { key: number; els: El[]; group: string | null };
  const entries: Entry[] = [];
  const blockEntries = new Map<string, Entry>();
  for (const el of layer) {
    if (el.group === null) {
      entries.push({ key: key(el), els: [el], group: null });
      continue;
    }
    let entry = blockEntries.get(el.group);
    if (!entry) {
      entry = { key: 0, els: [], group: el.group };
      blockEntries.set(el.group, entry);
      entries.push(entry);
    }
    entry.els.push(el);
  }
  const sortKey = (el: El) => (el.kind === "title" ? -Infinity : key(el));
  for (const entry of blockEntries.values()) {
    entry.els.sort((a, b) => sortKey(a) - sortKey(b));
    const counted = entry.els.filter((e) => e.kind !== "title");
    entry.key = counted.length > 0 ? counted.reduce((s, e) => s + key(e), 0) / counted.length : 0;
  }
  const stable = entries.map((entry, index) => ({ entry, index }));
  stable.sort((a, b) => a.entry.key - b.entry.key || a.index - b.index);
  const sorted = stable.map((s) => s.entry);
  const slots = sorted.map((entry, i) => (entry.group !== null ? i : -1)).filter((i) => i >= 0);
  const blocksInOrder = sorted.filter((entry) => entry.group !== null).sort((a, b) => (groupKey.get(a.group ?? "") ?? 0) - (groupKey.get(b.group ?? "") ?? 0) || (a.group ?? "").localeCompare(b.group ?? ""));
  slots.forEach((slot, i) => {
    sorted[slot] = blocksInOrder[i] as Entry;
  });
  return sorted.flatMap((entry) => entry.els);
}

function keepSides(layers: El[][], chains: Chain[], blocks: Map<string, Block>, at: (layer: number) => number): void {
  for (const block of blocks.values()) {
    for (const chain of chains) {
      const inside = chain.elements.filter((el) => el.group !== block.group && el.layer >= block.first && el.layer <= block.last && el.kind !== "node");
      if (inside.length < 2) continue;
      const side = (el: El): "before" | "after" | null => {
        const layer = layers[at(el.layer)] ?? [];
        const index = layer.indexOf(el);
        const firstMember = layer.findIndex((e) => e.group === block.group);
        if (firstMember < 0 || index < 0) return null;
        return index < firstMember ? "before" : "after";
      };
      const target = side(inside[0] as El);
      if (target === null) continue;
      for (const el of inside.slice(1)) {
        const current = side(el);
        if (current === target || current === null) continue;
        const layer = layers[at(el.layer)] ?? [];
        layer.splice(layer.indexOf(el), 1);
        if (target === "before") layer.splice(layer.findIndex((e) => e.group === block.group), 0, el);
        else {
          let lastMember = -1;
          layer.forEach((e, i) => {
            if (e.group === block.group) lastMember = i;
          });
          layer.splice(lastMember + 1, 0, el);
        }
      }
    }
  }
}

function sideReserve(node: LayoutNode | undefined, side: "near" | "far"): [number, number] {
  const r = node?.reserve;
  if (!r) return [SPACING.portEdge, SPACING.portEdge];
  return side === "near" ? [Math.max(SPACING.portEdge, r.nearStart), Math.max(SPACING.portEdge, r.nearEnd)] : [Math.max(SPACING.portEdge, r.farStart), Math.max(SPACING.portEdge, r.farEnd)];
}

function portStep(a: number, b: number): number {
  return Math.max(SPACING.portGap, Math.min(SPACING.portCorridorMax, a + b));
}

function growForPorts(chains: Chain[]): void {
  const sides = new Map<El, { near: number[]; far: number[] }>();
  const add = (el: El, side: "near" | "far", corridor: number) => {
    const entry = sides.get(el) ?? { near: [], far: [] };
    entry[side].push(corridor);
    sides.set(el, entry);
  };
  for (const chain of chains) {
    const first = chain.elements[0] as El;
    const last = chain.elements[chain.elements.length - 1] as El;
    if (first.kind === "node") add(first, "far", chain.edge.corridor);
    if (last.kind === "node") add(last, "near", chain.edge.corridor);
  }
  for (const [el, entry] of sides) {
    let need = el.c;
    for (const side of ["near", "far"] as const) {
      const list = entry[side];
      const k = list.length;
      if (k < 1 || el.node?.span) continue;
      const [a, b] = sideReserve(el.node, side);
      const widest = Math.max(0, ...list);
      need = Math.max(need, a + b + (k - 1) * portStep(widest, widest) + (k > 1 ? 0 : 2 * SPACING.portEdge));
    }
    if (need > el.c + 0.01) {
      el.c = Math.ceil(need / 2) * 2;
      el.anchor = el.c / 2;
    }
  }
}

function layoutBlock(block: Block, layers: El[][], at: (layer: number) => number, up: Map<El, El[]>, down: Map<El, El[]>, weight: Map<El, Map<El, number>>, right: boolean, labelWidth: number): void {
  const member = new Set(block.members);
  const perLayer: El[][] = [];
  for (let L = block.first; L <= block.last; L++) perLayer.push((layers[at(L)] ?? []).filter((e) => member.has(e)));
  for (const layer of perLayer) {
    let cursor = 0;
    layer.forEach((el, i) => {
      if (i > 0) cursor += sep(layer[i - 1] as El, el);
      el.offset = cursor;
      cursor += el.c;
    });
  }
  for (let iter = 0; iter < 30; iter++) {
    const order = iter % 2 === 0 ? perLayer : perLayer.slice().reverse();
    for (const layer of order) {
      layer.forEach((el, i) => {
        if (el.kind === "title") return;
        const neighbours = [...(up.get(el) ?? []), ...(down.get(el) ?? [])].filter((n) => member.has(n));
        let desired = el.offset;
        if (neighbours.length > 0) {
          let sum = 0;
          let wsum = 0;
          for (const n of neighbours) {
            const w = weight.get(el)?.get(n) ?? 1;
            sum += w * (n.offset + n.anchor);
            wsum += w;
          }
          desired = sum / wsum - el.anchor;
        }
        const prev = layer[i - 1];
        const next = layer[i + 1];
        const lo = prev ? prev.offset + prev.c + sep(prev, el) : -Infinity;
        const hi = next ? next.offset - el.c - sep(el, next) : Infinity;
        el.offset = Math.min(Math.max(desired, lo), Math.max(lo, hi));
      });
    }
  }
  const titleLayer = perLayer.find((layer) => layer.some((e) => e.kind === "title"));
  const title = titleLayer?.find((e) => e.kind === "title");
  if (titleLayer && title) {
    const others = block.members.filter((e) => e.kind !== "hold" && e.kind !== "title");
    title.offset = others.length > 0 ? Math.min(...others.map((e) => e.offset)) : 0;
    let cursor = title.offset + title.c;
    let prev = title;
    for (const el of titleLayer) {
      if (el === title || el.kind === "hold") continue;
      el.offset = Math.max(el.offset, cursor + sep(prev, el));
      cursor = el.offset + el.c;
      prev = el;
    }
  }
  let min = Infinity;
  let max = -Infinity;
  for (const el of block.members) {
    if (el.kind === "hold") continue;
    min = Math.min(min, el.offset);
    max = Math.max(max, el.offset + el.c);
  }
  if (min === Infinity) {
    min = 0;
    max = 0;
  }
  const padTop = SPACING.groupPad + (right ? SPACING.groupHeader : 0);
  let inner = max - min;
  const minCross = right ? SPACING.groupHeader : labelWidth;
  let extra = 0;
  if (inner < minCross) {
    extra = (minCross - inner) / 2;
    inner = minCross;
  }
  for (const el of block.members) el.offset = el.kind === "hold" ? padTop + extra : el.offset - min + padTop + extra;
  block.size = padTop + inner + SPACING.groupPad;
}

function placeCross(layers: El[][], blocks: Map<string, Block>, up: Map<El, El[]>, down: Map<El, El[]>, weight: Map<El, Map<El, number>>): void {
  const items: Item[] = [];
  const itemOfEl = new Map<El, Item>();
  for (const block of blocks.values()) {
    const item: Item = { kind: "block", block, top: 0 };
    items.push(item);
    for (const el of block.members) itemOfEl.set(el, item);
  }
  for (const layer of layers) {
    for (const el of layer) {
      if (itemOfEl.has(el)) continue;
      const item: Item = { kind: "el", el, top: 0 };
      items.push(item);
      itemOfEl.set(el, item);
    }
  }
  const extent = (item: Item) => (item.kind === "el" ? item.el.c : item.block.size);
  const preds = new Map<Item, Map<Item, number>>();
  const succs = new Map<Item, Map<Item, number>>();
  for (const item of items) {
    preds.set(item, new Map());
    succs.set(item, new Map());
  }
  for (const layer of layers) {
    for (let i = 0; i + 1 < layer.length; i++) {
      const ea = layer[i] as El;
      const eb = layer[i + 1] as El;
      const a = itemOfEl.get(ea) as Item;
      const b = itemOfEl.get(eb) as Item;
      if (a === b) continue;
      const g = a.kind === "block" || b.kind === "block" ? SPACING.blockGap : sep(ea, eb);
      const current = succs.get(a)?.get(b) ?? -Infinity;
      if (g > current) {
        succs.get(a)?.set(b, g);
        preds.get(b)?.set(a, g);
      }
    }
  }
  const indegree = new Map(items.map((item) => [item, preds.get(item)?.size ?? 0]));
  const queue = items.filter((item) => indegree.get(item) === 0);
  const topo: Item[] = [];
  while (queue.length > 0) {
    const item = queue.shift() as Item;
    topo.push(item);
    for (const next of succs.get(item)?.keys() ?? []) {
      const d = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, d);
      if (d === 0) queue.push(next);
    }
  }
  if (topo.length < items.length) {
    const seen = new Set(topo);
    for (const item of items) if (!seen.has(item)) topo.push(item);
  }
  for (const item of topo) {
    let top = 0;
    for (const [p, g] of preds.get(item) ?? []) top = Math.max(top, p.top + extent(p) + g);
    item.top = top;
  }
  const rel = new Map<El, number>();
  for (const [el, item] of itemOfEl) rel.set(el, item.kind === "block" ? el.offset + el.anchor : el.anchor);
  type Pull = { own: number; other: Item; otherRel: number; w: number };
  const pulls = new Map<Item, Pull[]>();
  for (const item of items) {
    const list: Pull[] = [];
    const members = item.kind === "el" ? [item.el] : item.block.members;
    for (const el of members) {
      for (const n of [...(up.get(el) ?? []), ...(down.get(el) ?? [])]) {
        const other = itemOfEl.get(n);
        if (!other || other === item) continue;
        list.push({ own: rel.get(el) ?? 0, other, otherRel: rel.get(n) ?? 0, w: weight.get(el)?.get(n) ?? 1 });
      }
    }
    pulls.set(item, list);
  }
  const bounds = new Map<Item, { preds: [Item, number][]; succs: [Item, number][] }>();
  for (const item of items) bounds.set(item, { preds: [...(preds.get(item) ?? [])], succs: [...(succs.get(item) ?? [])] });
  const reversed = topo.slice().reverse();
  for (let iter = 0; iter < 60; iter++) {
    const order = iter % 2 === 0 ? topo : reversed;
    let moved = 0;
    for (const item of order) {
      const list = pulls.get(item) ?? [];
      if (list.length === 0) continue;
      let sum = 0;
      let wsum = 0;
      for (const pull of list) {
        sum += pull.w * (pull.other.top + pull.otherRel - pull.own);
        wsum += pull.w;
      }
      const desired = sum / wsum;
      let lo = -Infinity;
      let hi = Infinity;
      const b = bounds.get(item);
      for (const [p, g] of b?.preds ?? []) lo = Math.max(lo, p.top + extent(p) + g);
      for (const [q, g] of b?.succs ?? []) hi = Math.min(hi, q.top - extent(item) - g);
      if (lo > hi) hi = lo;
      const next = Math.min(Math.max(desired, lo), hi);
      moved = Math.max(moved, Math.abs(next - item.top));
      item.top = next;
    }
    if (moved < 0.05 && iter > 4) break;
  }
  for (const item of items) {
    if (item.kind === "el") item.el.pos = item.top;
    else item.block.top = item.top;
  }
}

function straighten(chains: Chain[], layers: El[][], at: (layer: number) => number, blocks: Map<string, Block>, crossOf: (el: El) => number): void {
  const lowEdge = (other: El, el: El): number => {
    const block = other.group !== null && other.group !== el.group ? blocks.get(other.group) : undefined;
    return block ? block.top + block.size + SPACING.blockGap : crossOf(other) + other.c + sep(other, el);
  };
  const highEdge = (other: El, el: El): number => {
    const block = other.group !== null && other.group !== el.group ? blocks.get(other.group) : undefined;
    return block ? block.top - SPACING.blockGap : crossOf(other) - sep(el, other);
  };
  const move = (el: El, delta: number): boolean => {
    const layer = layers[at(el.layer)] ?? [];
    const index = layer.indexOf(el);
    const prev = layer[index - 1];
    const next = layer[index + 1];
    const top = crossOf(el) + delta;
    if (prev && lowEdge(prev, el) > top + 0.01) return false;
    if (next && top + el.c > highEdge(next, el) + 0.01) return false;
    const block = el.group !== null ? blocks.get(el.group) : undefined;
    if (block) {
      const offset = el.offset + delta;
      if (offset < SPACING.groupPad - 0.01 || offset + el.c > block.size - SPACING.groupPad + 0.01) return false;
      el.offset = offset;
    } else el.pos += delta;
    return true;
  };
  const target = (el: El): number => (el.kind === "node" ? crossOf(el) + (el.node?.attach?.centre(el.c) ?? el.c / 2) : crossOf(el) + el.anchor);
  for (let pass = 0; pass < 3; pass++) {
    for (const chain of chains) {
      for (let i = 1; i + 1 < chain.elements.length; i++) {
        const el = chain.elements[i] as El;
        if (el.kind !== "dummy" && el.kind !== "label") continue;
        const here = crossOf(el) + el.anchor;
        const options = [target(chain.elements[i - 1] as El) - here, target(chain.elements[i + 1] as El) - here].filter((d) => Math.abs(d) > 0.01 && Math.abs(d) < SPACING.straightReach).sort((a, b) => Math.abs(a) - Math.abs(b));
        for (const delta of options) if (move(el, delta)) break;
      }
    }
  }
}

function assignPorts(chains: Chain[], crossOf: (el: El) => number): Map<string, number> {
  const out = new Map<string, number>();
  const bySide = new Map<El, Map<"near" | "far", { key: string; other: number; corridor: number }[]>>();
  const add = (el: El, side: "near" | "far", key: string, other: number, corridor: number) => {
    let sides = bySide.get(el);
    if (!sides) {
      sides = new Map();
      bySide.set(el, sides);
    }
    sides.set(side, [...(sides.get(side) ?? []), { key, other, corridor }]);
  };
  for (const chain of chains) {
    const first = chain.elements[0] as El;
    const last = chain.elements[chain.elements.length - 1] as El;
    const second = chain.elements[1] as El;
    const beforeLast = chain.elements[chain.elements.length - 2] as El;
    if (first.kind === "node") add(first, "far", `out:${chain.id}`, crossOf(second) + second.anchor, chain.edge.corridor);
    if (last.kind === "node") add(last, "near", `in:${chain.id}`, crossOf(beforeLast) + beforeLast.anchor, chain.edge.corridor);
  }
  for (const [el, sides] of bySide) {
    for (const [side, list] of sides) {
      list.sort((a, b) => a.other - b.other || a.key.localeCompare(b.key));
      const top = crossOf(el);
      const [ra, rb] = sideReserve(el.node, side);
      const fixed = el.node?.span?.(side, el.c);
      const lo = top + (fixed ? fixed[0] : ra);
      const hi = top + (fixed ? fixed[1] : el.c - rb);
      const centre = Math.min(Math.max(lo, top + (el.node?.attach?.centre(el.c) ?? el.c / 2)), Math.max(lo, hi));
      const k = list.length;
      if (k === 1) {
        const only = list[0] as { key: string; other: number };
        out.set(only.key, centre);
        continue;
      }
      const gaps: number[] = [];
      for (let i = 0; i + 1 < k; i++) gaps.push(Math.max(SPACING.portSpread, portStep((list[i] as { corridor: number }).corridor, (list[i + 1] as { corridor: number }).corridor)));
      const wanted = gaps.reduce((a, b) => a + b, 0);
      const scale = wanted > 0 ? Math.min(1, Math.max(0, hi - lo) / wanted) : 0;
      const span = wanted * scale;
      let first = centre - span / 2;
      if (first < lo) first = lo;
      if (first + span > hi) first = Math.max(lo, hi - span);
      let at = first;
      list.forEach((entry, i) => {
        out.set(entry.key, at);
        at += (gaps[i] ?? 0) * scale;
      });
    }
  }
  return out;
}

function lineCubic(a: AP, b: AP): ACubic {
  return [a, { m: a.m + (b.m - a.m) / 3, c: a.c + (b.c - a.c) / 3 }, { m: a.m + (2 * (b.m - a.m)) / 3, c: a.c + (2 * (b.c - a.c)) / 3 }, b];
}

const KAPPA = 0.5523;

function polylineCubics(points: readonly AP[]): ACubic[] {
  const out: ACubic[] = [];
  if (points.length < 2) return out;
  let cursor = points[0] as AP;
  for (let i = 1; i < points.length; i++) {
    const corner = points[i] as AP;
    const next = points[i + 1];
    if (!next) {
      if (Math.hypot(corner.m - cursor.m, corner.c - cursor.c) > 0.01) out.push(lineCubic(cursor, corner));
      break;
    }
    const prev = points[i - 1] as AP;
    const inLen = Math.hypot(corner.m - prev.m, corner.c - prev.c);
    const outLen = Math.hypot(next.m - corner.m, next.c - corner.c);
    const r = Math.min(SPACING.corner, inLen / 2, outLen / 2);
    const din = { m: (corner.m - prev.m) / (inLen || 1), c: (corner.c - prev.c) / (inLen || 1) };
    const dout = { m: (next.m - corner.m) / (outLen || 1), c: (next.c - corner.c) / (outLen || 1) };
    const a = { m: corner.m - din.m * r, c: corner.c - din.c * r };
    const b = { m: corner.m + dout.m * r, c: corner.c + dout.c * r };
    if (Math.hypot(a.m - cursor.m, a.c - cursor.c) > 0.01) out.push(lineCubic(cursor, a));
    if (r > 0.01) out.push([a, { m: a.m + din.m * r * KAPPA, c: a.c + din.c * r * KAPPA }, { m: b.m - dout.m * r * KAPPA, c: b.c - dout.c * r * KAPPA }, b]);
    cursor = b;
  }
  return out;
}

interface Plan {
  bands: [number, number][];
}

function bandOfRank(plan: Plan, rank: number): number {
  return Math.max(0, plan.bands.findIndex(([a, b]) => rank >= a && rank <= b));
}

interface Assembled {
  layout: LevelLayout;
  rankExtent: Map<number, { m0: number; m1: number; c0: number; c1: number }>;
}

function mirrorBand(result: BandResult): BandResult {
  const M = result.extent.m0 + result.extent.m1;
  const point = (q: AP): AP => ({ m: M - q.m, c: q.c });
  const box = (q: AR): AR => ({ ...q, m: M - q.m - q.mw });
  const chains = new Map<string, BandChain>();
  for (const [id, chain] of result.chains) {
    chains.set(id, {
      cubics: chain.cubics.map((s) => s.map(point) as ACubic),
      first: point(chain.first),
      last: point(chain.last),
      label: chain.label ? box(chain.label) : null,
      labelAside: chain.labelAside ? box(chain.labelAside) : null,
      mid: point(chain.mid),
    });
  }
  return {
    nodes: new Map([...result.nodes].map(([id, r]) => [id, box(r)])),
    groups: new Map([...result.groups].map(([id, r]) => [id, box(r)])),
    chains,
    extent: result.extent,
  };
}

function layoutBands(input: LayoutInput, ranking: Ranking, plan: Plan): Assembled {
  const right = input.direction === "right";
  const known = new Set(input.nodes.map((n) => n.id));
  const edges = input.edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);
  type Oriented = { edge: LayoutEdge; u: string; v: string; reversed: boolean; bu: number; bv: number };
  const oriented: Oriented[] = edges.map((edge) => {
    const reversed = ranking.reversed.has(edge.id);
    const u = reversed ? edge.to : edge.from;
    const v = reversed ? edge.from : edge.to;
    return { edge, u, v, reversed, bu: bandOfRank(plan, ranking.rank.get(u) ?? 0), bv: bandOfRank(plan, ranking.rank.get(v) ?? 0) };
  });
  const wraps = oriented.filter((o) => o.bu !== o.bv);
  const serpentineDrop = (o: Oriented) => o.bv === o.bu + 1;
  const results: BandResult[] = [];
  plan.bands.forEach(([start, end], b) => {
    const shift = wraps.some((w) => w.bv === b) ? 1 : 0;
    const spec: BandSpec = { right, flip: plan.bands.length > 1 && b % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] };
    const inBand = new Set<string>();
    for (const node of input.nodes) {
      const r = ranking.rank.get(node.id) ?? 0;
      if (r < start || r > end) continue;
      inBand.add(node.id);
      spec.nodes.push({ node, layer: 2 * (r - start + shift) });
    }
    const groupsHere = new Set(input.nodes.filter((n) => inBand.has(n.id) && n.group !== null).map((n) => n.group as string));
    spec.groups = input.groups.filter((g) => groupsHere.has(g.id) || (b === 0 && !input.nodes.some((n) => n.group === g.id)));
    const exitLayer = 2 * (end - start + shift + 1);
    const layerOf = (id: string) => 2 * ((ranking.rank.get(id) ?? 0) - start + shift);
    for (const o of oriented) {
      if (o.bu === b && o.bv === b) spec.edges.push({ edge: o.edge, from: `n:${o.u}`, to: `n:${o.v}`, labelled: true });
      else if (o.bu === b) {
        const key = `x:${o.edge.id}`;
        const drop = serpentineDrop(o);
        spec.anchors.push({ key, layer: drop ? layerOf(o.u) + 2 : exitLayer, corridor: o.edge.corridor, ...(drop ? { pin: "last" as const } : {}) });
        spec.edges.push({ edge: o.edge, from: `n:${o.u}`, to: key, labelled: true });
      } else if (o.bv === b) {
        const key = `e:${o.edge.id}`;
        const drop = serpentineDrop(o);
        spec.anchors.push({ key, layer: drop ? layerOf(o.v) - 2 : 0, corridor: o.edge.corridor, ...(drop ? { pin: "first" as const } : {}) });
        spec.edges.push({ edge: o.edge, from: key, to: `n:${o.v}`, labelled: false });
      }
    }
    results.push(layoutBand(spec));
  });

  const serpentine = plan.bands.length > 1;
  for (let b = 1; b < results.length; b += 2) if (serpentine) results[b] = mirrorBand(results[b] as BandResult);
  const endSide = (b: number): "high" | "low" => (b % 2 === 0 ? "high" : "low");
  const startSide = (b: number): "high" | "low" => (b % 2 === 0 ? "low" : "high");
  const joining = (o: Oriented) => endSide(o.bu) === startSide(o.bv) && !serpentineDrop(o);
  const laneStep = Math.min(SPACING.gutterLaneMax, Math.max(SPACING.laneGap, ...wraps.map((w) => SPACING.corridorShare * w.edge.corridor)));
  const gutterOf = new Map<number, Oriented[]>();
  for (const w of wraps) {
    if (joining(w)) continue;
    const k = w.bv - 1;
    gutterOf.set(k, [...(gutterOf.get(k) ?? []), w]);
  }
  const maxMain = Math.max(0, ...results.map((r) => r.extent.m1 - r.extent.m0));
  const offsets: { dm: number; dc: number }[] = [];
  let cursor = 0;
  results.forEach((result, b) => {
    const dm = b % 2 === 1 && serpentine ? maxMain - result.extent.m1 : -result.extent.m0;
    offsets.push({ dm, dc: cursor - result.extent.c0 });
    const lanes = gutterOf.get(b)?.length ?? 0;
    cursor += result.extent.c1 - result.extent.c0 + 2 * SPACING.gutterPad + Math.max(0, lanes - 1) * laneStep;
  });
  const shiftPoint = (b: number, p: AP): AP => ({ m: p.m + (offsets[b]?.dm ?? 0), c: p.c + (offsets[b]?.dc ?? 0) });
  const shiftRect = (b: number, r: AR): AR => ({ ...r, m: r.m + (offsets[b]?.dm ?? 0), c: r.c + (offsets[b]?.dc ?? 0) });
  const exitOf = (o: Oriented) => {
    const chain = results[o.bu]?.chains.get(o.edge.id);
    return chain ? shiftPoint(o.bu, chain.last) : { m: 0, c: 0 };
  };
  const entryOf = (o: Oriented) => {
    const chain = results[o.bv]?.chains.get(o.edge.id);
    return chain ? shiftPoint(o.bv, chain.first) : { m: 0, c: 0 };
  };
  const laneOn = new Map<string, number>();
  for (const side of ["high", "low"] as const) {
    const users = wraps.filter((o) => !serpentineDrop(o) && (endSide(o.bu) === side || startSide(o.bv) === side));
    const span = (o: Oriented) => (joining(o) ? Math.abs(entryOf(o).c - exitOf(o).c) : Infinity);
    users.sort((a, b) => span(a) - span(b) || exitOf(a).c - exitOf(b).c || a.edge.id.localeCompare(b.edge.id));
    users.forEach((o, i) => laneOn.set(`${side}|${o.edge.id}`, side === "high" ? maxMain + SPACING.lanePad + i * SPACING.laneGap : -SPACING.lanePad - i * SPACING.laneGap));
  }
  const gutterLane = new Map<Oriented, number>();
  for (const [k, list] of gutterOf) {
    const order = (o: Oriented) => (serpentineDrop(o) ? Math.abs(entryOf(o).m - exitOf(o).m) : 1e9 + exitOf(o).c);
    const ordered = list.slice().sort((a, b) => order(b) - order(a) || a.edge.id.localeCompare(b.edge.id));
    const above = results[k];
    const top = (offsets[k]?.dc ?? 0) + (above?.extent.c1 ?? 0) + SPACING.gutterPad;
    ordered.forEach((o, j) => gutterLane.set(o, top + (ordered.length - 1 - j) * laneStep));
  }

  const point = (p: AP): Point => (right ? { x: p.m, y: p.c } : { x: p.c, y: p.m });
  const rect = (r: AR): Rect => (right ? { x: r.m, y: r.c, width: r.mw, height: r.cw } : { x: r.c, y: r.m, width: r.cw, height: r.mw });
  const nodes = new Map<string, Rect>();
  const groups = new Map<string, Rect>();
  const groupParts = new Map<string, Rect[]>();
  const rankExtent = new Map<number, { m0: number; m1: number; c0: number; c1: number }>();
  results.forEach((result, b) => {
    for (const [id, r] of result.nodes) {
      const s = shiftRect(b, r);
      nodes.set(id, rect(s));
      const rank = ranking.rank.get(id) ?? 0;
      const e = rankExtent.get(rank);
      rankExtent.set(rank, e ? { m0: Math.min(e.m0, s.m), m1: Math.max(e.m1, s.m + s.mw), c0: Math.min(e.c0, s.c), c1: Math.max(e.c1, s.c + s.cw) } : { m0: s.m, m1: s.m + s.mw, c0: s.c, c1: s.c + s.cw });
    }
    for (const [id, r] of result.groups) {
      const part = rect(shiftRect(b, r));
      if (!groups.has(id)) groups.set(id, part);
      groupParts.set(id, [...(groupParts.get(id) ?? []), part]);
    }
  });

  const shiftCubic = (b: number, s: ACubic): ACubic => s.map((p) => shiftPoint(b, p)) as ACubic;
  const edgesOut = new Map<string, EdgeRoute>();
  for (const o of oriented) {
    const own = results[o.bu]?.chains.get(o.edge.id);
    if (!own) continue;
    let cubics: ACubic[] = own.cubics.map((s) => shiftCubic(o.bu, s));
    let mid = shiftPoint(o.bu, own.mid);
    const label = own.label ? shiftRect(o.bu, own.label) : null;
    const labelAside = own.labelAside ? shiftRect(o.bu, own.labelAside) : null;
    if (o.bu !== o.bv) {
      const entry = results[o.bv]?.chains.get(o.edge.id);
      if (!entry) continue;
      const exit = shiftPoint(o.bu, own.last);
      const start = shiftPoint(o.bv, entry.first);
      const out = laneOn.get(`${endSide(o.bu)}|${o.edge.id}`) ?? maxMain;
      if (serpentineDrop(o)) {
        const g = gutterLane.get(o) ?? (exit.c + start.c) / 2;
        cubics.push(...polylineCubics(simplify([exit, { m: exit.m, c: g }, { m: start.m, c: g }, start])));
        if (!own.label) mid = { m: (exit.m + start.m) / 2, c: g };
      } else if (joining(o)) {
        cubics.push(...polylineCubics(simplify([exit, { m: out, c: exit.c }, { m: out, c: start.c }, start])));
        if (!own.label) mid = { m: out, c: (exit.c + start.c) / 2 };
      } else {
        const back = laneOn.get(`${startSide(o.bv)}|${o.edge.id}`) ?? 0;
        const g = gutterLane.get(o) ?? exit.c;
        cubics.push(...polylineCubics(simplify([exit, { m: out, c: exit.c }, { m: out, c: g }, { m: back, c: g }, { m: back, c: start.c }, start])));
        if (!own.label) mid = { m: out, c: (exit.c + g) / 2 };
      }
      cubics.push(...entry.cubics.map((s) => shiftCubic(o.bv, s)));
    }
    if (o.reversed) cubics = cubics.slice().reverse().map((s) => [s[3], s[2], s[1], s[0]] as ACubic);
    if (cubics.length === 0) continue;
    const segments = cubics.map((s) => s.map(point) as Cubic);
    const tail = segments[segments.length - 1] as Cubic;
    let dir = { x: tail[3].x - tail[2].x, y: tail[3].y - tail[2].y };
    if (Math.hypot(dir.x, dir.y) < 0.01) dir = { x: tail[3].x - tail[0].x, y: tail[3].y - tail[0].y };
    const len = Math.hypot(dir.x, dir.y) || 1;
    edgesOut.set(o.edge.id, {
      id: o.edge.id,
      segments,
      mid: point(mid),
      axis: right ? "horizontal" : "vertical",
      label: label ? rect(label) : null,
      labelAside: labelAside ? rect(labelAside) : null,
      start: (segments[0] as Cubic)[0],
      end: tail[3],
      endDirection: { x: dir.x / len, y: dir.y / len },
    });
  }

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const grow = (r: Rect) => {
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.width);
    y1 = Math.max(y1, r.y + r.height);
  };
  for (const r of nodes.values()) grow(r);
  for (const list of groupParts.values()) for (const r of list) grow(r);
  for (const route of edgesOut.values()) {
    if (route.label) grow(route.label);
    if (route.labelAside) grow(route.labelAside);
    for (const s of route.segments) for (const p of s) grow({ x: p.x, y: p.y, width: 0, height: 0 });
  }
  if (x0 === Infinity) {
    x0 = 0;
    y0 = 0;
    x1 = 0;
    y1 = 0;
  }
  const dx = SPACING.margin - x0;
  const dy = SPACING.margin - y0;
  const move = (r: Rect): Rect => ({ x: r.x + dx, y: r.y + dy, width: r.width, height: r.height });
  const movePoint = (p: Point): Point => ({ x: p.x + dx, y: p.y + dy });
  for (const [id, r] of nodes) nodes.set(id, move(r));
  for (const [id, r] of groups) groups.set(id, move(r));
  for (const [id, list] of groupParts) groupParts.set(id, list.map(move));
  for (const [id, route] of edgesOut) {
    edgesOut.set(id, {
      ...route,
      segments: route.segments.map((s) => s.map(movePoint) as Cubic),
      mid: movePoint(route.mid),
      label: route.label ? move(route.label) : null,
      labelAside: route.labelAside ? move(route.labelAside) : null,
      start: movePoint(route.start),
      end: movePoint(route.end),
    });
  }
  return {
    layout: { direction: input.direction, width: x1 - x0 + 2 * SPACING.margin, height: y1 - y0 + 2 * SPACING.margin, nodes, groups, groupParts, edges: edgesOut, bands: plan.bands.length },
    rankExtent,
  };
}

export function fitZoom(width: number, height: number, aspect: number): number {
  const h = PICTURE.height - 2 * PICTURE.pad;
  const w = PICTURE.height * aspect - 2 * PICTURE.pad;
  return Math.min(PICTURE.maxScale, w / Math.max(1, width), h / Math.max(1, height));
}

interface Scored {
  plan: Plan;
  zoom: number;
  wraps: number;
  inner: number;
}

function candidatePlans(ranking: Ranking, width: (a: number, b: number) => number): Plan[] {
  const last = ranking.maxRank;
  const unitCut = new Set(ranking.breaks);
  const targets = new Set<number>();
  for (let r = 0; r < last; r++) targets.add(Math.round(width(0, r)));
  const seen = new Set<string>();
  const plans: Plan[] = [];
  for (const target of [...targets].sort((x, y) => x - y)) {
    const bands: [number, number][] = [];
    let start = 0;
    while (start <= last) {
      let end = start;
      while (end + 1 <= last && width(start, end + 1) <= target + 0.5) end++;
      if (end < last) {
        for (let e = end; e > start; e--) {
          if (unitCut.has(e + 1) && width(start, e) >= SPACING.foldUnitShare * target) {
            end = e;
            break;
          }
        }
      }
      bands.push([start, end]);
      start = end + 1;
    }
    if (bands.length < 2 || bands.length > SPACING.foldMax) continue;
    const key = bands.map((band) => band.join("-")).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    plans.push({ bands });
  }
  return plans;
}

function estimatePlan(whole: Assembled, ranking: Ranking, input: LayoutInput, readable: number): { plan: Plan; zoom: number }[] {
  const right = input.direction === "right";
  const aspect = input.aspect ?? 1;
  const extentOf = (a: number, b: number) => {
    let m0 = Infinity;
    let m1 = -Infinity;
    let c0 = Infinity;
    let c1 = -Infinity;
    for (let r = a; r <= b; r++) {
      const e = whole.rankExtent.get(r);
      if (!e) continue;
      m0 = Math.min(m0, e.m0);
      m1 = Math.max(m1, e.m1);
      c0 = Math.min(c0, e.c0);
      c1 = Math.max(c1, e.c1);
    }
    return m0 === Infinity ? { main: 0, cross: 0 } : { main: m1 - m0, cross: c1 - c0 };
  };
  const single = whole.layout;
  const singleMain = right ? single.width : single.height;
  const singleCross = right ? single.height : single.width;
  const total = extentOf(0, ranking.maxRank);
  const slackMain = Math.max(0, singleMain - total.main);
  const slackCross = Math.max(0, singleCross - total.cross);
  const zoomOf = (main: number, cross: number) => (right ? fitZoom(main, cross, aspect) : fitZoom(cross, main, aspect));
  const known = new Set(input.nodes.map((n) => n.id));
  const groupOf = new Map(input.nodes.map((n) => [n.id, n.group]));
  const edges = input.edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);
  const singleZoom = zoomOf(singleMain, singleCross);
  const scoredPlans: Scored[] = [];
  const better = (a: Scored, b: Scored | null): boolean => {
    if (!b) return true;
    const tie = SPACING.foldTie;
    if (a.zoom > b.zoom * tie) return true;
    if (b.zoom > a.zoom * tie) return false;
    if (a.wraps !== b.wraps) return a.wraps < b.wraps;
    if (a.inner !== b.inner) return a.inner < b.inner;
    return a.plan.bands.length < b.plan.bands.length;
  };
  for (const plan of candidatePlans(ranking, (a, b) => extentOf(a, b).main)) {
    let main = 0;
    let cross = 0;
    for (const [a, b] of plan.bands) {
      const e = extentOf(a, b);
      main = Math.max(main, e.main);
      cross += e.cross + slackCross * SPACING.bandSlack;
    }
    const rows = plan.bands.length;
    cross += slackCross * (1 - SPACING.bandSlack) + (rows - 1) * (2 * SPACING.gutterPad + SPACING.laneGap);
    main += slackMain + 2 * SPACING.lanePad + 2 * SPACING.laneGap;
    const band = (node: string) => bandOfRank(plan, ranking.rank.get(node) ?? 0);
    let wraps = 0;
    let inner = 0;
    for (const edge of edges) {
      if (band(edge.from) === band(edge.to)) continue;
      wraps++;
      const g = groupOf.get(edge.from) ?? null;
      if (g !== null && g === (groupOf.get(edge.to) ?? null)) inner++;
    }
    scoredPlans.push({ plan, zoom: zoomOf(main, cross), wraps, inner });
  }
  scoredPlans.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
  void readable;
  return scoredPlans.filter((p) => p.zoom > singleZoom * SPACING.foldEstimateSlack).slice(0, SPACING.foldTry).map((p) => ({ plan: p.plan, zoom: p.zoom }));
}

// Each route as the polyline through the ends of its pieces: straight runs and corners of 8 px, whose chord
// is close enough for counting length and crossings.
function routeLines(layout: LevelLayout): Point[][] {
  const out: Point[][] = [];
  for (const route of layout.edges.values()) {
    const points: Point[] = [];
    route.segments.forEach((segment, i) => {
      if (i === 0) points.push({ x: segment[0].x, y: segment[0].y });
      points.push({ x: segment[3].x, y: segment[3].y });
    });
    out.push(points);
  }
  return out;
}

function properCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (Math.abs(det) < 1e-9) return false;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
}

export interface LineQuality {
  length: number;
  long: number;
  crossings: number;
  split: number;
  emptyFrame: number;
}

export function lineQuality(layout: LevelLayout): LineQuality {
  const lines = routeLines(layout);
  let length = 0;
  let long = 0;
  const limit = (layout.width + layout.height) / 2;
  const boxes = lines.map((line) => {
    let len = 0;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    line.forEach((p, i) => {
      if (i > 0) len += Math.hypot(p.x - (line[i - 1] as Point).x, p.y - (line[i - 1] as Point).y);
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    });
    length += len;
    if (len > limit) long++;
    return { x0, y0, x1, y1 };
  });
  let crossings = 0;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const bi = boxes[i] as { x0: number; y0: number; x1: number; y1: number };
      const bj = boxes[j] as { x0: number; y0: number; x1: number; y1: number };
      if (bi.x1 < bj.x0 || bj.x1 < bi.x0 || bi.y1 < bj.y0 || bj.y1 < bi.y0) continue;
      const a = lines[i] as Point[];
      const b = lines[j] as Point[];
      for (let p = 1; p < a.length; p++) {
        const a0 = a[p - 1] as Point;
        const a1 = a[p] as Point;
        const ax0 = Math.min(a0.x, a1.x);
        const ax1 = Math.max(a0.x, a1.x);
        const ay0 = Math.min(a0.y, a1.y);
        const ay1 = Math.max(a0.y, a1.y);
        for (let q = 1; q < b.length; q++) {
          const b0 = b[q - 1] as Point;
          const b1 = b[q] as Point;
          if (Math.max(b0.x, b1.x) < ax0 || Math.min(b0.x, b1.x) > ax1 || Math.max(b0.y, b1.y) < ay0 || Math.min(b0.y, b1.y) > ay1) continue;
          if (properCross(a0, a1, b0, b1)) crossings++;
        }
      }
    }
  }
  const split = [...layout.groupParts.values()].filter((parts) => parts.length > 1).length;
  let emptyFrame = 0;
  for (const parts of layout.groupParts.values()) {
    for (const part of parts) {
      let inside = 0;
      for (const node of layout.nodes.values()) {
        const w = Math.min(part.x + part.width, node.x + node.width) - Math.max(part.x, node.x);
        const h = Math.min(part.y + part.height, node.y + node.height) - Math.max(part.y, node.y);
        if (w > 0 && h > 0) inside += w * h;
      }
      emptyFrame += Math.max(0, part.width * part.height - SPACING.frameFill * inside);
    }
  }
  return { length: length / SPACING.lineUnit, long, crossings, split, emptyFrame: emptyFrame / (SPACING.lineUnit * SPACING.lineUnit) };
}

function lineScore(q: LineQuality): number {
  return q.length + SPACING.scoreLong * q.long + SPACING.scoreCrossing * q.crossings + SPACING.scoreSplit * q.split + SPACING.scoreEmptyFrame * q.emptyFrame;
}

export interface Candidate {
  layout: LevelLayout;
  mode: RankMode;
  bands: [number, number][];
  zoom: number;
  quality: LineQuality;
  score: number;
}

export function layoutCandidates(input: LayoutInput): Candidate[] {
  const aspect = input.aspect ?? 16 / 9;
  const readable = input.readable ?? SPACING.readableDefault;
  const zoomOf = (l: LevelLayout) => fitZoom(l.width, l.height, aspect);
  // Above 20 nodes one rank mode only, so that a level at the hard limits is laid out in reasonable time.
  const large = input.nodes.length > SPACING.foldTryNodes;
  const modes: RankMode[] = input.groups.length === 0 ? ["global"] : large ? ["units"] : ["global", "units"];
  const out: Candidate[] = [];
  const add = (layout: LevelLayout, mode: RankMode, bands: [number, number][]) => {
    const quality = lineQuality(layout);
    out.push({ layout, mode, bands, zoom: zoomOf(layout), quality, score: lineScore(quality) });
  };
  for (const mode of modes) {
    const ranking = rankNodes(input, mode);
    const whole = layoutBands(input, ranking, { bands: [[0, ranking.maxRank]] });
    add(whole.layout, mode, [[0, ranking.maxRank]]);
    if (ranking.maxRank === 0) continue;
    const single = zoomOf(whole.layout);
    const plans = estimatePlan(whole, ranking, input, readable);
    const tries = input.nodes.length <= SPACING.foldTryNodes ? plans : plans.slice(0, 1);
    for (const plan of tries) {
      if (single >= readable && plan.zoom < single / SPACING.textMuchSmaller) continue;
      add(layoutBands(input, ranking, plan.plan).layout, mode, plan.plan.bands);
    }
  }
  return out;
}

export function chooseCandidate(candidates: readonly Candidate[], readable: number): Candidate | undefined {
  const passing = candidates.filter((c) => c.zoom >= readable);
  if (passing.length > 0) {
    const most = Math.max(...passing.map((c) => c.zoom));
    const eligible = passing.filter((c) => c.zoom >= most * SPACING.textMuchSmaller);
    // Lines that are about as easy are not easier: among those, the larger text wins.
    const easiest = Math.min(...eligible.map((c) => c.score));
    const near = eligible.filter((c) => c.score <= easiest * SPACING.scoreTie + SPACING.scoreTieAbs);
    return near.slice().sort((a, b) => b.zoom - a.zoom || a.score - b.score)[0];
  }
  return candidates.slice().sort((a, b) => (Math.abs(a.zoom - b.zoom) <= Math.max(a.zoom, b.zoom) * (1 - 1 / SPACING.foldTieClose) ? a.score - b.score : b.zoom - a.zoom))[0];
}

export function layoutLevel(input: LayoutInput): LevelLayout {
  if (input.aspect === undefined) {
    const ranking = rankNodes(input);
    return layoutBands(input, ranking, { bands: [[0, ranking.maxRank]] }).layout;
  }
  const readable = input.readable ?? SPACING.readableDefault;
  const candidates = layoutCandidates(input);
  return (chooseCandidate(candidates, readable) ?? (candidates[0] as Candidate)).layout;
}
