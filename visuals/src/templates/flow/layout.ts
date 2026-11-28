import { PICTURE } from "../../core/picture.js";
import type { Measure } from "../../core/template.js";
import { BADGE, badgeWidthFor } from "../../render/facts.js";
import { TEXT } from "../../render/fonts.js";
import { union, type Point, type Rect } from "../../layout/geometry.js";
import { layoutLevel, type Attach, type LayoutInput, type LevelLayout, type Reserve } from "../../layout/layered.js";
import type { LineRoute } from "../../render/line.js";
import { prefetch, prefetchWraps, wrap } from "../../render/measure.js";
import { levelKey, type FlowModel } from "./model.js";
import { EDGE, NODE, sizeEdgeLabel, sizeNode, sizingTexts, type EdgeLabelBox, type NodeBox } from "./sizing.js";

export const FRAME = {
  title: 30,
  radius: 12,
  padX: 8,
  statusGap: 16,
  textGap: 7,
  markGap: 14,
  badgeInset: 10,
  minWidth: 240,
  markRoom: 14,
  endRoom: 12,
} as const;

export const STUB = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8,
} as const;

export const PERSON = {
  headCy: 15,
  headR: 7,
  shoulderTop: 24.5,
  shoulderBottom: 38,
  shoulderHalf: 15,
  curveY: 33,
  curveCtrlY: 26.5,
  curveCtrlX: 9,
  figureTop: 8,
  portInset: 3,
  figureSize: 30,
  statusDx: -19,
  statusY: 9,
  markY: 36,
  badgeDx: 24,
  openDx: 19,
} as const;

export const CLOUD = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62,
} as const;

export const GLYPH_ROOM = 11;
export const PORT_CLEAR = 3;
export const PORT_EDGE = 6;
export const GROUP_TITLE_ROOM = { mark: 24, badgeGap: 16, end: 8 } as const;
export const BADGE_ROOM = 13;
export const PACKET = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 } as const;
export const SMALLEST_LABEL = Math.min(TEXT.label.size, TEXT.edgeLabel.size, TEXT.groupLabel.size, TEXT.packet.size, TEXT.frameTitle.size, TEXT.stubName.size);
export const READABLE_ZOOM = PICTURE.minText / SMALLEST_LABEL;
export const ASPECT_STEP = 1.25;
export const REFERENCE_ASPECT = 16 / 9;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export interface PlacedLevel {
  key: string;
  owner: string | null;
  layout: LevelLayout;
  x: number;
  y: number;
}

export interface OpenFrame {
  id: string;
  rect: Rect;
  title: number;
  prefix: string;
  bounds: Rect;
}

export type Side = "left" | "right" | "top" | "bottom";

export interface Stub {
  edge: string;
  owner: string;
  other: string;
  side: Side;
  route: LineRoute;
  name: { x: number; y: number; anchor: "start" | "middle" | "end" };
  nameRect: Rect;
  bounds: Rect;
}

export interface FlowLayout {
  aspect: number;
  levels: Map<string, PlacedLevel>;
  nodes: Map<string, NodeBox>;
  edgeLabels: Map<string, EdgeLabelBox>;
  rects: Map<string, Rect>;
  frames: Map<string, OpenFrame>;
  parts: Map<string, Rect[]>;
  stubs: Map<string, Map<string, Stub>>;
  top: Rect;
}

export const STUB_NAME = TEXT.stubName;

export function packetWidth(label: string | null, tone: string, measure: Measure): number {
  const crossRoom = tone === "error" ? PACKET.errorRoom : 0;
  if (label === null) return (tone === "event" ? PACKET.eventDot : PACKET.dotWidth) + crossRoom;
  return Math.ceil(measure.width(label, TEXT.packet)) + PACKET.pad + crossRoom;
}

// What the packets riding an edge need: room across the line for the packet beside its neighbours
// (`across` for right, `along` for down, where the packet lies across the line), and `run`, the length
// between the two outlines on which the whole packet is seen and still travels (section 13, Packets).
function corridors(model: FlowModel, measure: Measure): Map<string, { across: number; along: number; run: number }> {
  const out = new Map<string, { across: number; along: number; run: number }>();
  for (const step of model.scene.steps) {
    for (const packet of step.send ?? []) {
      const width = packetWidth(packet.label ?? null, packet.tone, measure);
      for (let i = 0; i + 1 < packet.path.length; i++) {
        for (const id of model.edgesJoining(packet.path[i] ?? "", packet.path[i + 1] ?? "")) {
          const right = model.level(model.get(id)?.level ?? null)?.direction !== "down";
          const known = out.get(id) ?? { across: 0, along: 0, run: 0 };
          const run = (right ? width : PACKET.height) + 2 * PACKET.clear + PACKET.travel;
          out.set(id, { across: Math.max(known.across, PACKET.height / 2 + PACKET.clear), along: Math.max(known.along, width / 2 + PACKET.clear), run: Math.max(known.run, run) });
        }
      }
    }
  }
  return out;
}

function ellipseInset(offset: number, half: number, radius: number): number {
  const t = Math.min(1, Math.abs(offset) / Math.max(1, half));
  return radius * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
}

function cloudTop(x: number, w: number): number {
  const span = w - 2 * CLOUD.side;
  const bumps = Math.max(2, Math.round(span / CLOUD.bumpWidth));
  const bw = span / bumps;
  if (x < CLOUD.side || x > w - CLOUD.side) return CLOUD.base;
  const i = Math.min(bumps - 1, Math.floor((x - CLOUD.side) / bw));
  const cx = CLOUD.side + (i + 0.5) * bw;
  const r = bw * CLOUD.bumpRadius;
  const cy = CLOUD.base + Math.sqrt(Math.max(0, r * r - (bw / 2) ** 2));
  return Math.max(0, cy - Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)));
}

function cloudSide(y: number, h: number): number {
  const c = h - CLOUD.base;
  const r = c * CLOUD.lobe;
  const cy = (h + CLOUD.base) / 2;
  const d = Math.sqrt(Math.max(0, r * r - (c / 2) ** 2));
  const dy = y - cy;
  if (Math.abs(dy) >= r) return CLOUD.side;
  return Math.max(0, CLOUD.side + d - Math.sqrt(r * r - dy * dy));
}

function attachFor(box: NodeBox, right: boolean): Attach | undefined {
  const w = box.width;
  switch (box.shape) {
    case "cylinder":
      if (right) return undefined;
      return { near: (c, size) => ellipseInset(c - size / 2, size / 2, NODE.capRy), far: (c, size) => ellipseInset(c - size / 2, size / 2, NODE.capRy), centre: (size) => size / 2 };
    case "pipe":
      if (!right) return undefined;
      return { near: (c, size) => ellipseInset(c - size / 2, size / 2, NODE.pipeRx), far: (c, size) => ellipseInset(c - size / 2, size / 2, NODE.pipeRx), centre: (size) => size / 2 };
    case "person": {
      if (!right) return { near: () => PERSON.headCy - PERSON.headR - 1, far: () => 2, centre: (size) => size / 2 };
      const side = (c: number) => {
        if (c < PERSON.shoulderTop) return w / 2 - PERSON.headR - 1;
        if (c <= PERSON.shoulderBottom) return w / 2 - PERSON.shoulderHalf - 1;
        return Math.max(0, (w - box.textWidth) / 2 - 3);
      };
      return { near: side, far: side, centre: () => (PERSON.shoulderTop + PERSON.shoulderBottom) / 2 };
    }
    case "cloud":
      if (right) return { near: (c, size) => Math.max(0, cloudSide(c, size) - 1), far: (c, size) => Math.max(0, cloudSide(c, size) - 1), centre: (size) => (size + CLOUD.base) / 2 };
      return { near: (c) => Math.max(0, cloudTop(c, w) - 1), far: () => 0, centre: (size) => size / 2 };
    default:
      return undefined;
  }
}

function personSpan(box: NodeBox, right: boolean): (side: "near" | "far", size: number) => [number, number] {
  const w = box.width;
  if (right) return () => [PERSON.figureTop + PERSON.portInset, PERSON.shoulderBottom - PERSON.portInset];
  return (side, size) => (side === "near" ? [size / 2 - PERSON.shoulderHalf + PERSON.portInset, size / 2 + PERSON.shoulderHalf - PERSON.portInset] : [Math.max(0, (w - box.textWidth) / 2), Math.min(w, (w + box.textWidth) / 2)]);
}

function badgeWidth(model: FlowModel, id: string, measure: Measure): number {
  let widest = 0;
  const values = new Set<string>();
  for (const step of model.scene.steps) {
    const badge = step.set?.[id]?.badge;
    if (typeof badge === "string") values.add(badge);
  }
  for (const value of values) widest = Math.max(widest, badgeWidthFor(value, measure));
  return widest;
}

function reserveFor(model: FlowModel, box: NodeBox, right: boolean, measure: Measure): Reserve {
  const badge = badgeWidth(model, box.id, measure);
  const opens = model.get(box.id)?.hasInside ?? false;
  if (box.shape === "person") return { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 };
  if (right) return { nearStart: GLYPH_ROOM, nearEnd: GLYPH_ROOM, farStart: badge > 0 ? BADGE_ROOM : PORT_EDGE, farEnd: opens ? GLYPH_ROOM : PORT_EDGE };
  return { nearStart: GLYPH_ROOM + PORT_CLEAR, nearEnd: badge > 0 ? Math.max(BADGE_ROOM, badge - BADGE.overhang + PORT_CLEAR) : PORT_EDGE, farStart: GLYPH_ROOM, farEnd: opens ? GLYPH_ROOM : PORT_EDGE };
}

function groupTitleWidth(model: FlowModel, id: string, measure: Measure): number {
  const object = model.get(id);
  const labels = new Set<string>([object?.label ?? ""]);
  let badge = 0;
  let marked = object?.change !== null && object?.change !== undefined;
  for (const step of model.scene.steps) {
    const patch = step.set?.[id];
    if (typeof patch?.label === "string") labels.add(patch.label);
    if (typeof patch?.badge === "string") badge = Math.max(badge, badgeWidthFor(patch.badge, measure));
    if (step.mark?.[id] !== undefined && step.mark[id] !== "none") marked = true;
  }
  let label = 0;
  for (const text of labels) label = Math.max(label, measure.width(text, TEXT.groupLabel));
  return Math.ceil(label + (marked ? GROUP_TITLE_ROOM.mark : 0) + (badge > 0 ? badge + GROUP_TITLE_ROOM.badgeGap : 0) + GROUP_TITLE_ROOM.end);
}

function labelVariants(model: FlowModel, id: string): string[] {
  const out = new Set<string>();
  const base = model.get(id)?.label;
  if (typeof base === "string") out.add(base);
  for (const step of model.scene.steps) {
    const value = step.set?.[id]?.label;
    if (typeof value === "string") out.add(value);
  }
  return [...out];
}

function widestLabel(model: FlowModel, id: string, measure: Measure, font: typeof TEXT.frameTitle | typeof STUB_NAME): number {
  let widest = 0;
  for (const label of labelVariants(model, id)) widest = Math.max(widest, measure.width(label, font));
  return Math.ceil(widest);
}

export const PATH_JOIN = " › ";

function sideOf(point: Point, rect: Rect): Side {
  const d: [Side, number][] = [
    ["left", Math.abs(point.x - rect.x)],
    ["right", Math.abs(point.x - rect.x - rect.width)],
    ["top", Math.abs(point.y - rect.y)],
    ["bottom", Math.abs(point.y - rect.y - rect.height)],
  ];
  d.sort((a, b) => a[1] - b[1]);
  return (d[0] as [Side, number])[0];
}

interface StubPlan {
  edge: string;
  other: string;
  side: Side;
  incoming: boolean;
  order: number;
  label: EdgeLabelBox | undefined;
  nameWidth: number;
}

interface Sized {
  nodes: Map<string, NodeBox>;
  edgeLabels: Map<string, EdgeLabelBox>;
  inputs: Map<string, LayoutInput>;
}

export function flowLevelInputs(model: FlowModel, measure: Measure, aspect: number): Sized {
  const nodes = new Map<string, NodeBox>();
  const edgeLabels = new Map<string, EdgeLabelBox>();
  prefetchWraps(measure, sizingTexts(model));
  prefetch(measure, model.scene.steps.flatMap((step) => [
    ...(step.send ?? []).flatMap((packet) => (packet.label ? [[packet.label, TEXT.packet] as const] : [])),
    ...Object.values(step.set ?? {}).flatMap((patch) => (typeof patch?.badge === "string" ? [[patch.badge, TEXT.badge] as const] : [])),
  ]));
  for (const object of model.objects.values()) {
    if (object.type === "node") nodes.set(object.id, sizeNode(model, object.id, measure));
    if (object.type === "edge") {
      const label = sizeEdgeLabel(model, object.id, measure);
      if (label) edgeLabels.set(object.id, label);
    }
  }
  const room = corridors(model, measure);
  const inputs = new Map<string, LayoutInput>();
  for (const [key, info] of model.levels) {
    const right = info.direction === "right";
    const input: LayoutInput = {
      direction: info.direction,
      aspect,
      readable: READABLE_ZOOM,
      nodes: info.nodes.map((id) => {
        const box = nodes.get(id);
        const group = model.get(id)?.group ?? null;
        const base = { id, width: box?.width ?? NODE.minWidth, height: box?.height ?? NODE.minHeight, group: group !== null && info.groups.includes(group) ? group : null };
        if (!box) return base;
        const attach = attachFor(box, right);
        const span = box.shape === "person" ? personSpan(box, right) : undefined;
        return { ...base, reserve: reserveFor(model, box, right, measure), ...(attach ? { attach } : {}), ...(span ? { span } : {}) };
      }),
      edges: info.edges
        .map((id) => model.get(id))
        .filter((edge): edge is NonNullable<typeof edge> => edge !== undefined && edge.ends !== null)
        .map((edge) => {
          const label = edgeLabels.get(edge.id);
          const corridor = room.get(edge.id);
          return {
            id: edge.id,
            from: edge.ends?.[0] ?? "",
            to: edge.ends?.[1] ?? "",
            label: label ? { width: label.width, height: label.height } : null,
            labelGap: EDGE.labelGap,
            statusRoom: label?.statusRoom ?? 0,
            corridor: corridor ? (right ? corridor.across : corridor.along) : 0,
            ...(corridor ? { run: corridor.run } : {}),
          };
        }),
      groups: info.groups.map((id) => ({ id, labelWidth: groupTitleWidth(model, id, measure) })),
    };
    inputs.set(key, input);
  }
  return { nodes, edgeLabels, inputs };
}

export function computeFlowLayout(model: FlowModel, measure: Measure, aspect: number): FlowLayout {
  const { nodes, edgeLabels, inputs } = flowLevelInputs(model, measure, aspect);
  const raw = new Map<string, LevelLayout>();
  for (const [key, input] of inputs) raw.set(key, layoutLevel(input));
  const top = raw.get(levelKey(null));
  if (!top) throw new Error("The scene has no top level.");
  const levels = new Map<string, PlacedLevel>();
  const rects = new Map<string, Rect>();
  const frames = new Map<string, OpenFrame>();
  const stubs = new Map<string, Map<string, Stub>>();
  const parts = new Map<string, Rect[]>();
  const placeLevel = (key: string, owner: string | null, layout: LevelLayout, x: number, y: number) => {
    levels.set(key, { key, owner, layout, x, y });
    for (const [id, r] of layout.nodes) rects.set(id, { x: r.x + x, y: r.y + y, width: r.width, height: r.height });
    for (const [id, list] of layout.groupParts) {
      const moved = list.map((r) => ({ x: r.x + x, y: r.y + y, width: r.width, height: r.height }));
      parts.set(id, moved);
      rects.set(id, union(moved));
    }
  };
  placeLevel(levelKey(null), null, top, 0, 0);

  const place = (owner: string | null) => {
    const parent = levels.get(levelKey(owner));
    const info = model.level(owner);
    if (!parent || !info) return;
    for (const id of info.nodes) {
      const inner = raw.get(levelKey(id));
      const local = parent.layout.nodes.get(id);
      const box = nodes.get(id);
      if (!inner || !local || !box) continue;
      const world = { x: local.x + parent.x, y: local.y + parent.y, width: local.width, height: local.height };
      const ancestors = model.ancestors(id);
      const prefix = ancestors.map((a) => model.get(a)?.label ?? a).join(PATH_JOIN);
      const titleLines = Math.max(1, ...labelVariants(model, id).map((label) => wrap(label, TEXT.label, box.textWidth, measure).length));
      const titleH = FRAME.title + (titleLines - 1) * TEXT.frameTitle.line;
      const scaleTitle = TEXT.frameTitle.size / TEXT.label.size;
      const titleText = (prefix ? measure.width(prefix + PATH_JOIN, TEXT.frameTitle) : 0) + box.textWidth * scaleTitle;
      const titleNeed = FRAME.padX + FRAME.statusGap + FRAME.textGap + titleText + FRAME.markGap + FRAME.markRoom + badgeWidth(model, id, measure) + FRAME.badgeInset + FRAME.endRoom;

      const plans: StubPlan[] = [];
      for (const edgeId of info.edges) {
        const edge = model.get(edgeId);
        const route = parent.layout.edges.get(edgeId);
        if (!edge?.ends || !route || (edge.ends[0] !== id && edge.ends[1] !== id)) continue;
        const incoming = edge.ends[1] === id;
        const other = incoming ? edge.ends[0] : edge.ends[1];
        const at = incoming ? route.end : route.start;
        const otherRect = parent.layout.nodes.get(other);
        const side = sideOf(at, local);
        const order = side === "left" || side === "right" ? (otherRect ? otherRect.y + otherRect.height / 2 : at.y) * 1000 + at.y : (otherRect ? otherRect.x + otherRect.width / 2 : at.x) * 1000 + at.x;
        plans.push({ edge: edgeId, other, side, incoming, order, label: edgeLabels.get(edgeId), nameWidth: widestLabel(model, other, measure, STUB_NAME) });
      }
      const bySide = new Map<Side, StubPlan[]>();
      for (const plan of plans) bySide.set(plan.side, [...(bySide.get(plan.side) ?? []), plan]);
      for (const list of bySide.values()) list.sort((a, b) => a.order - b.order || a.edge.localeCompare(b.edge));
      const pitchOf = (plan: StubPlan, side: Side) =>
        side === "left" || side === "right" ? Math.max(STUB.pitchSide, (plan.label?.height ?? 0) + EDGE.labelGap + STUB_NAME.line + STUB.pitchPad) : Math.max(plan.nameWidth, 2 * ((plan.label?.width ?? 0) + EDGE.labelGap)) + STUB.pitchEnd;
      const need = (side: Side) => (bySide.get(side) ?? []).reduce((sum, plan) => sum + pitchOf(plan, side), 0) + 2 * STUB.margin;
      const width = Math.max(inner.width, titleNeed, FRAME.minWidth, need("top"), need("bottom"));
      const height = titleH + Math.max(inner.height, need("left"), need("right"));
      const rect = { x: world.x + world.width / 2 - width / 2, y: world.y + world.height / 2 - height / 2, width, height };
      const innerX = rect.x + (width - inner.width) / 2;
      const innerY = rect.y + titleH + (height - titleH - inner.height) / 2;

      const boundsParts: Rect[] = [rect];
      for (const [side, list] of bySide) {
        const vertical = side === "left" || side === "right";
        const total = list.reduce((sum, plan) => sum + pitchOf(plan, side), 0);
        let cursor = vertical ? rect.y + titleH + (height - titleH) / 2 - total / 2 : rect.x + width / 2 - total / 2;
        for (const plan of list) {
          const pitch = pitchOf(plan, side);
          const along = cursor + pitch / 2;
          cursor += pitch;
          const labelW = plan.label?.width ?? 0;
          const labelH = plan.label?.height ?? 0;
          const length = Math.max(STUB.length, vertical ? labelW + STUB.labelRoom : labelH + STUB.labelRoom);
          const sign = side === "right" || side === "bottom" ? 1 : -1;
          const inside: Point = vertical ? { x: side === "right" ? rect.x + width : rect.x, y: along } : { x: along, y: side === "bottom" ? rect.y + height : rect.y };
          const outside: Point = vertical ? { x: inside.x + sign * length, y: along } : { x: along, y: inside.y + sign * length };
          const start = plan.incoming ? outside : inside;
          const end = plan.incoming ? inside : outside;
          const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const len = Math.hypot(dx, dy) || 1;
          let label: Rect | null = null;
          let labelAside: Rect | null = null;
          if (plan.label) {
            if (vertical) {
              label = { x: mid.x - labelW / 2, y: mid.y - EDGE.labelGap - labelH, width: labelW, height: labelH };
              labelAside = { ...label, y: label.y - plan.label.statusRoom };
            } else {
              label = { x: mid.x + EDGE.labelGap, y: mid.y - labelH / 2, width: labelW, height: labelH };
              labelAside = { ...label, x: label.x + plan.label.statusRoom };
            }
          }
          const route: LineRoute = {
            segments: [[start, { x: start.x + dx / 3, y: start.y + dy / 3 }, { x: start.x + (2 * dx) / 3, y: start.y + (2 * dy) / 3 }, end]],
            mid,
            axis: vertical ? "horizontal" : "vertical",
            label,
            labelAside,
            start,
            end,
            endDirection: { x: dx / len, y: dy / len },
          };
          const nameH = STUB_NAME.line;
          let name: Stub["name"];
          let nameRect: Rect;
          if (vertical) {
            const x = outside.x + sign * STUB.nameGap;
            name = { x, y: along - nameH / 2, anchor: side === "right" ? "start" : "end" };
            nameRect = { x: side === "right" ? x : x - plan.nameWidth, y: along - nameH / 2, width: plan.nameWidth, height: nameH };
          } else {
            const y = side === "bottom" ? outside.y + STUB.nameGap : outside.y - STUB.nameGap - nameH;
            name = { x: along, y, anchor: "middle" };
            nameRect = { x: along - plan.nameWidth / 2, y, width: plan.nameWidth, height: nameH };
          }
          const bounds = union([
            { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(dx), height: Math.abs(dy) },
            nameRect,
            ...(labelAside ? [labelAside] : []),
            ...(label ? [label] : []),
          ]);
          boundsParts.push(bounds);
          const stub: Stub = { edge: plan.edge, owner: id, other: plan.other, side, route, name, nameRect, bounds };
          let byOwner = stubs.get(plan.edge);
          if (!byOwner) {
            byOwner = new Map();
            stubs.set(plan.edge, byOwner);
          }
          byOwner.set(id, stub);
        }
      }
      frames.set(id, { id, rect, title: titleH, prefix, bounds: union(boundsParts) });
      placeLevel(levelKey(id), id, inner, innerX, innerY);
      place(id);
    }
  };
  place(null);
  return { aspect, levels, nodes, edgeLabels, rects, frames, parts, stubs, top: { x: 0, y: 0, width: top.width, height: top.height } };
}

export function levelRect(level: PlacedLevel, r: Rect): Rect {
  return { x: level.x + r.x, y: level.y + r.y, width: r.width, height: r.height };
}
