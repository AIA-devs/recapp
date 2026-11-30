import type { Direction } from "./limits.js";
import type { EdgePlan, GhostPlan, NodePlan, Plan } from "./plan.js";

export interface TextMetrics {
  text(value: string, kind?: TextKind): number;
  mono(value: string, kind?: "plate" | "hop"): number;
}

export type TextKind = "label" | "sublabel" | "plate" | "failure" | "ghost" | "ghostWord" | "chip" | "panel" | "edge";

function wide(code: number): boolean {
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x20000 && code <= 0x3fffd)
  );
}

export const ESTIMATE: TextMetrics = {
  text(value) {
    let sum = 0;
    for (const ch of value) {
      const code = ch.codePointAt(0) ?? 0;
      sum += wide(code) ? 1.1 : /[A-Z0-9]/.test(ch) ? 0.7 : 0.55;
    }
    return sum;
  },
  mono(value) {
    let sum = 0;
    for (const ch of value) sum += wide(ch.codePointAt(0) ?? 0) ? 1.1 : 0.6;
    return sum;
  },
};

export const U = {
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  plate: 1.6,
  tab: 1.1,
  bodyMin: 4.4,
  bodyPad: 2.4,
  entry: 2.2,
  gap: 2.4,
  layerGap: 1.2,
  platePad: 1.2,
  itemGap: 0.55,
  hopMin: 1.4,
  hopSlack: 3.0,
  failRoom: 10.0,
  failCapsule: 2.0,
  hopClear: 0.8,
  insideH: 2.9,
  insidePlace: 2.5,
  plateEdgeH: 2.0,
  slot: 1.8,
  title: 2.5,
  header: 1.3,
  panelPad: 1.2,
  panelGap: 1.2,
  side: 6.2,
  vertical: 6.0,
  bandShort: 2.9,
  bandLong: 4.5,
  chipChar: 0.55,
  chipWidth: 6.25,
} as const;

export function countText(count: number): string {
  return `×${String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export function countWidth(count: number): number {
  const digits = String(count).length;
  const commas = Math.floor((digits - 1) / 3);
  return 0.7 * (digits + 1) + 0.55 * commas;
}

function widest(values: readonly string[], measure: (value: string) => number): number {
  let out = 0;
  for (const value of values) out = Math.max(out, measure(value));
  return out;
}

export interface Growth {
  gap: number;
  space: number;
}

export const NO_GROWTH: Growth = { gap: 0, space: 0 };

export interface GhostSize {
  w: number;
  h: number;
}

export function ghostSize(ghost: GhostPlan, m: TextMetrics): GhostSize {
  const inner = Math.max(widest(ghost.labels, (v) => m.text(v, "ghost")), widest(ghost.sublabels, (v) => m.text(v, "ghost")), m.text("otherwise", "ghostWord"));
  return { w: 2.4 + inner, h: U.line * (ghost.sublabels.length > 0 ? 3 : 2) + 2.4 };
}

export interface ColumnSize {
  id: string;
  w: number;
  h: number;
  tab: number;
  body: { w: number; h: number; lines: number };
  plate: { w: number; h: number; value: number; taint: number };
  ghost: GhostSize | null;
}

export function columnSize(node: NodePlan, taintLabel: string, m: TextMetrics): ColumnSize {
  const longer = Math.max(widest(node.labels, (v) => m.text(v, "label")), widest(node.sublabels, (v) => m.text(v, "sublabel")));
  const lines = node.sublabels.length > 0 ? 2 : 1;
  const body = { w: Math.max(U.bodyMin, longer + U.bodyPad), h: U.line * lines + U.pad, lines };
  const value = node.values.length > 0 ? widest(node.values, (v) => m.mono(v)) + U.platePad : 0;
  const taint = node.tainted ? m.text(taintLabel, "plate") : 0;
  const plateW = node.values.length > 0 ? value + (node.tainted ? U.itemGap + taint : 0) : node.tainted ? taint + U.platePad : 0;
  const plate = { w: plateW, h: plateW > 0 ? U.plate : 0, value, taint };
  const ghost = node.ghost ? ghostSize(node.ghost, m) : null;
  const tab = node.queued ? U.tab : 0;
  return { id: node.id, w: Math.max(body.w, plate.w, ghost?.w ?? 0), h: tab + body.h + plate.h + (ghost?.h ?? 0), tab, body, plate, ghost };
}

export interface EdgeSize {
  id: string;
  label: number;
  failure: number;
  ghost: GhostSize | null;
  hop: number;
  room: number;
  plated: boolean;
  widest: number;
  carries: boolean;
  fails: boolean;
  capsule: number;
}

export function edgeSize(edge: EdgePlan, m: TextMetrics): EdgeSize {
  const items: number[] = [];
  const label = widest(edge.labels, (v) => m.text(v, "edge"));
  if (label > 0) items.push(label);
  if (edge.count > 1) items.push(countWidth(edge.count));
  const weight = widest(edge.weights, (v) => m.text(v, "edge"));
  if (weight > 0) items.push(weight);
  const labelW = items.length > 0 ? items.reduce((a, b) => a + b, 0) + U.itemGap * (items.length - 1) + U.platePad : 0;
  const failure = edge.failures.length > 0 ? widest(edge.failures, (v) => m.text(v, "failure")) + U.platePad : 0;
  const ghost = edge.ghost ? ghostSize(edge.ghost, m) : null;
  const capsule = edge.hasHop ? Math.max(U.hopMin, widest(edge.hopValues, (v) => m.mono(v, "hop")) + U.platePad) : 0;
  const hop = Math.max(edge.hasHop ? capsule + U.hopSlack : 0, edge.failHop ? U.failRoom : 0);
  const widestPlate = Math.max(labelW, failure, ghost?.w ?? 0);
  return { id: edge.id, label: labelW, failure, ghost, hop, room: Math.max(widestPlate, hop), plated: labelW > 0, widest: widestPlate, carries: edge.hasHop, fails: edge.failHop, capsule: Math.max(capsule, edge.failHop ? U.failCapsule : 0) };
}

export interface LayerSize {
  index: number;
  columns: ColumnSize[];
  w: number;
  h: number;
  seeds: number;
}

export interface SpaceSize {
  w: number;
  h: number;
  between: EdgeSize[];
  within: EdgeSize[];
  betweenPart: number;
  withinPart: number;
}

export interface PanelSize {
  w: number;
  h: number;
  chip: number;
  columns: number;
  slots: number;
}

export interface Skeleton {
  direction: Direction;
  columns: Map<string, ColumnSize>;
  edges: Map<string, EdgeSize>;
  layers: LayerSize[];
  spaces: SpaceSize[];
  graph: { w: number; h: number };
  panel: PanelSize | null;
  band: number;
  picture: { w: number; h: number };
}

export function panelSize(plan: Plan, m: TextMetrics, queueLabel: string): PanelSize | null {
  if (!plan.queue.drawn) return null;
  const columns = plan.queue.hasVisited ? 2 : 1;
  const chip = widest(plan.queue.labels, (v) => m.text(v, "chip")) + 2.4;
  const badge = plan.queue.badges.length > 0 ? 1.2 + widest(plan.queue.badges, (v) => m.text(v, "panel")) : 0;
  const slots = Math.max(plan.queue.queueSlots, plan.queue.hasVisited ? plan.queue.visitedSlots : 1, 1);
  const w = Math.max(U.panelPad + columns * chip + (columns - 1) * U.panelGap + U.panelPad, widest([queueLabel, ...plan.queue.titles], (v) => m.text(v, "panel")) + 1.1 + 2.4 + badge);
  const h = U.title + (plan.queue.hasVisited ? U.header : 0) + U.slot * slots + U.panelPad;
  return { w, h, chip, columns, slots };
}

export function skeletonOf(plan: Plan, layers: readonly (readonly string[])[], direction: Direction, queueLabel: string, m: TextMetrics, grow: Growth = NO_GROWTH): Skeleton {
  const gapExtra = grow.gap;
  const columns = new Map<string, ColumnSize>();
  for (const node of plan.nodes.values()) columns.set(node.id, columnSize(node, plan.taintLabel, m));
  const edges = new Map<string, EdgeSize>();
  for (const edge of plan.edges.values()) edges.set(edge.id, edgeSize(edge, m));
  const layerSizes: LayerSize[] = layers.map((ids, index) => {
    const cols = ids.map((id) => columns.get(id) as ColumnSize);
    const seeds = ids.filter((id) => plan.nodes.get(id)?.seed).length;
    if (direction === "right") {
      return { index, columns: cols, seeds, w: Math.max(0, ...cols.map((c) => c.w)) + (seeds > 0 ? U.entry : 0), h: cols.reduce((a, c) => a + c.h, 0) + (U.layerGap + gapExtra) * Math.max(0, cols.length - 1) };
    }
    return { index, columns: cols, seeds, w: cols.reduce((a, c) => a + c.w, 0) + (U.layerGap + gapExtra) * Math.max(0, cols.length - 1) + U.entry * seeds, h: Math.max(0, ...cols.map((c) => c.h)) };
  });
  const spaces: SpaceSize[] = layerSizes.map((_layer, k) => {
    const between = [...plan.edges.values()].filter((e) => Math.min(e.fromLayer, e.toLayer) === k && Math.abs(e.fromLayer - e.toLayer) === 1).map((e) => edges.get(e.id) as EdgeSize);
    const within = [...plan.edges.values()].filter((e) => e.fromLayer === k && e.toLayer === k).map((e) => edges.get(e.id) as EdgeSize);
    const hasNext = k + 1 < layerSizes.length;
    const hopOf = (list: EdgeSize[]) => (list.some((e) => e.fails) ? U.failRoom : list.some((e) => e.carries) ? 4.4 : 0);
    const insideOf = (list: EdgeSize[]) => list.some((e) => plan.edges.get(e.id)?.inside);
    let betweenPart = 0;
    let withinPart = 0;
    if (direction === "right") {
      if (hasNext) betweenPart = U.gap + Math.max(U.gap, ...between.map((e) => e.room)) + grow.space;
      if (within.length > 0) withinPart = U.gap + Math.max(0, ...within.map((e) => e.room));
    } else {
      if (hasNext) {
        betweenPart = U.gap + Math.max(U.gap, between.some((e) => e.plated) ? 1.6 : 0, insideOf(between) ? U.insidePlace : 0, ...between.map((e) => e.ghost?.h ?? 0), hopOf(between)) + grow.space;
      }
      if (within.length > 0) withinPart = U.gap + Math.max(1.6, insideOf(within) ? U.insidePlace : 0, hopOf(within));
    }
    const along = betweenPart + withinPart;
    const across = hasNext ? U.platePad + between.reduce((a, e) => a + e.widest + U.platePad + (e.plated && e.capsule > 0 ? e.capsule / 2 + U.hopClear / 2 : 0), 0) : 0;
    return direction === "right" ? { w: along, h: 0, between, within, betweenPart, withinPart } : { w: across, h: along, between, within, betweenPart, withinPart };
  });
  let graph: { w: number; h: number };
  if (direction === "right") {
    let tall = Math.max(0, ...layerSizes.map((l) => l.h));
    spaces.forEach((space, k) => {
      if (k + 1 >= layerSizes.length) return;
      const stack = space.between.reduce((a, e) => a + (plan.edges.get(e.id)?.inside ? U.insideH : e.plated ? U.plateEdgeH + (e.carries || e.fails ? U.hopClear : 0) : 0) + (e.ghost?.h ?? 0), 0);
      tall = Math.max(tall, stack);
    });
    graph = { w: layerSizes.reduce((a, l) => a + l.w, 0) + spaces.reduce((a, s) => a + s.w, 0), h: tall + 2.4 };
  } else {
    const widthOf = Math.max(0, ...layerSizes.map((l) => l.w), ...spaces.map((s) => s.w));
    graph = { w: widthOf + 2.4, h: layerSizes.reduce((a, l) => a + l.h, 0) + spaces.reduce((a, s) => a + s.h, 0) };
  }
  const panel = panelSize(plan, m, queueLabel);
  const longest = Math.max(0, ...plan.titles.map((title) => title.length));
  const band = plan.titles.length === 0 ? (plan.illustrative ? U.bandShort : 0) : longest <= 60 ? U.bandShort : U.bandLong;
  let w = U.side + graph.w + (panel ? U.gap + panel.w : 0);
  if (plan.illustrative) w = Math.max(w, U.chipChar * longest + U.chipWidth + U.side);
  const h = U.vertical + band + Math.max(graph.h, panel?.h ?? 0);
  return { direction, columns, edges, layers: layerSizes, spaces, graph, panel, band, picture: { w, h } };
}
