import { PICTURE } from "../../core/picture.js";
import type { Measure, Rect } from "../../core/template.js";
import type { Cubic, Point } from "../../layout/geometry.js";
import { TEXT } from "../../render/fonts.js";
import { prefetch, prefetchWraps, widest, wrap } from "../../render/measure.js";
import type { LineRoute } from "../../render/line.js";
import type { SequenceModel } from "./model.js";
import { HEAD_STYLES, sizeHead, type HeadBox, type HeadStyle } from "./shapes.js";

export const COLUMN = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 } as const;

export const MESSAGE = {
  labelGap: 5,
  statusRoom: 8,
  markRoom: 17,
  pad: 14,
  narrowPad: 9,
  rowGap: 15,
  firstGap: 22,
  lastGap: 24,
  loopWidth: 32,
  loopHeight: 22,
  loopLabelGap: 9,
  corner: 6,
  emptyLifeline: 60,
} as const;

export const WRAPS = [60, 80, 110, 150, 200, 260] as const;
export const EDGE_ROOM = 10;
export const SMALLEST_LABEL = Math.min(TEXT.label.size, TEXT.edgeLabel.size);
export const READABLE_ZOOM = PICTURE.minText / SMALLEST_LABEL;
export const ASPECT_STEP = 1.25;
export const REFERENCE_ASPECT = 16 / 9;
const TIE = 0.95;
const TIE_BELOW = 0.99;

export function layoutAspect(aspect: number): number {
  const k = Math.round(Math.log(Math.max(0.05, aspect) / REFERENCE_ASPECT) / Math.log(ASPECT_STEP));
  return REFERENCE_ASPECT * ASPECT_STEP ** Math.max(-8, Math.min(8, k));
}

export interface MessageLabel {
  width: number;
  height: number;
  textWidth: number;
  markRoom: number;
  statusRoom: number;
}

export interface PlacedHead {
  box: HeadBox;
  rect: Rect;
  x: number;
  lifeline: { top: number; bottom: number };
}

export interface PlacedMessage {
  id: string;
  self: boolean;
  from: number;
  to: number;
  gap: number | null;
  y: number;
  route: LineRoute;
  label: MessageLabel;
  band: Rect;
}

export interface SequenceLayout {
  aspect: number;
  wrap: number;
  style: PlanStyle;
  heads: Map<string, PlacedHead>;
  messages: Map<string, PlacedMessage>;
  top: Rect;
}

function variants(model: SequenceModel, id: string): string[] {
  const out = new Set<string>();
  const base = model.get(id)?.label;
  if (typeof base === "string") out.add(base);
  for (const step of model.scene.steps) {
    const value = step.set?.[id]?.label;
    if (typeof value === "string") out.add(value);
  }
  return [...out];
}

function marked(model: SequenceModel, id: string): boolean {
  return model.get(id)?.change !== null || model.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
}

function statused(model: SequenceModel, id: string): boolean {
  return model.scene.steps.some((step) => {
    const status = step.set?.[id]?.status;
    return typeof status === "string" && status !== "idle";
  });
}

export function sizeMessageLabel(model: SequenceModel, id: string, wrapWidth: number, measure: Measure): MessageLabel {
  let width = 0;
  let lines = 1;
  for (const label of variants(model, id)) {
    const wrapped = wrap(label, TEXT.edgeLabel, wrapWidth, measure);
    lines = Math.max(lines, wrapped.length);
    width = Math.max(width, widest(wrapped, TEXT.edgeLabel, measure));
  }
  const markRoom = marked(model, id) ? MESSAGE.markRoom : 0;
  const textWidth = Math.ceil(width);
  return { width: textWidth + markRoom + 2, height: lines * TEXT.edgeLabel.line, textWidth, markRoom, statusRoom: statused(model, id) ? MESSAGE.statusRoom : 0 };
}

function straight(a: Point, b: Point): Cubic {
  return [a, { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 }, { x: a.x + (2 * (b.x - a.x)) / 3, y: a.y + (2 * (b.y - a.y)) / 3 }, b];
}

function corner(a: Point, c: Point, b: Point): Cubic {
  const k = 0.5523;
  return [a, { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k }, { x: b.x + (c.x - b.x) * k, y: b.y + (c.y - b.y) * k }, b];
}

function selfLoopExtent(label: MessageLabel, pad: number): number {
  return MESSAGE.loopWidth + MESSAGE.loopLabelGap + label.statusRoom + label.width + pad;
}

function rowHeight(self: boolean, label: MessageLabel): number {
  if (self) return Math.max(MESSAGE.loopHeight, label.height);
  return label.statusRoom + label.height + MESSAGE.labelGap;
}

export type PlanStyle = keyof typeof HEAD_STYLES;

const STYLES: readonly { name: PlanStyle; gap: number; pad: number }[] = [
  { name: "narrow", gap: COLUMN.narrowGap, pad: MESSAGE.narrowPad },
  { name: "compact", gap: COLUMN.compactGap, pad: MESSAGE.pad },
  { name: "normal", gap: COLUMN.gap, pad: MESSAGE.pad },
];

interface Plan {
  width: number;
  height: number;
  layout: SequenceLayout;
}

function badgesOf(model: SequenceModel, id: string): string[] {
  const out = new Set<string>();
  for (const step of model.scene.steps) {
    const value = step.set?.[id]?.badge;
    if (typeof value === "string") out.add(value);
  }
  return [...out];
}

function chooseGaps(model: SequenceModel, labels: ReadonlyMap<string, MessageLabel>, columns: ReadonlyMap<string, number>, need: number[], pad: number): Map<string, number> {
  const gaps = new Map<string, number>();
  const raise = (gap: number, distance: number) => {
    need[gap] = Math.max(need[gap] ?? 0, distance);
  };
  const wide: { id: string; from: number; to: number; width: number }[] = [];
  for (const message of model.scene.messages) {
    const a = columns.get(message.from);
    const b = columns.get(message.to);
    const label = labels.get(message.id);
    if (a === undefined || b === undefined || !label || a === b || gaps.has(message.id)) continue;
    const width = label.width + 2 * pad;
    if (Math.abs(b - a) === 1) {
      const gap = Math.min(a, b);
      gaps.set(message.id, gap);
      raise(gap, width);
    } else wide.push({ id: message.id, from: a, to: b, width });
  }
  for (const message of wide) {
    const lo = Math.min(message.from, message.to);
    const hi = Math.max(message.from, message.to);
    const order = Array.from({ length: hi - lo }, (_, i) => (message.from < message.to ? lo + i : hi - 1 - i));
    let chosen = order[0] ?? lo;
    for (const gap of order) if ((need[gap] ?? 0) > (need[chosen] ?? 0)) chosen = gap;
    gaps.set(message.id, chosen);
    raise(chosen, message.width);
  }
  return gaps;
}

function plan(model: SequenceModel, measure: Measure, wrapWidth: number, planStyle: (typeof STYLES)[number], aspect: number): Plan {
  const scene = model.scene;
  const style: HeadStyle = HEAD_STYLES[planStyle.name];
  const pad = planStyle.pad;
  prefetchWraps(measure, [
    ...scene.participants.flatMap((participant) => variants(model, participant.id).map((label) => [label, TEXT.label, style.maxText] as const)),
    ...scene.messages.flatMap((message) => variants(model, message.id).map((label) => [label, TEXT.edgeLabel, wrapWidth] as const)),
  ]);
  prefetch(measure, scene.participants.flatMap((participant) => badgesOf(model, participant.id).map((badge) => [badge, TEXT.badge] as const)));
  const boxes = scene.participants.map((participant) => sizeHead(participant.kind, variants(model, participant.id), measure, style, badgesOf(model, participant.id)));
  const labels = new Map(scene.messages.map((message) => [message.id, sizeMessageLabel(model, message.id, wrapWidth, measure)]));
  const columns = new Map<string, number>();
  scene.participants.forEach((participant, index) => {
    if (!columns.has(participant.id)) columns.set(participant.id, index);
  });
  const count = boxes.length;
  const badged = scene.participants.map((participant) => badgesOf(model, participant.id).length > 0);
  const need = Array.from({ length: Math.max(0, count - 1) }, (_, i) => ((boxes[i]?.width ?? 0) + (boxes[i + 1]?.width ?? 0)) / 2 + Math.max(planStyle.gap, badged[i] ? COLUMN.badgeClear : 0));
  const right = new Array<number>(count).fill(0);
  for (const message of scene.messages) {
    const a = columns.get(message.from);
    const label = labels.get(message.id);
    if (a === undefined || !label || message.from !== message.to) continue;
    const extent = selfLoopExtent(label, pad);
    if (a + 1 < count) need[a] = Math.max(need[a] ?? 0, extent);
    right[a] = Math.max(right[a] ?? 0, extent);
  }
  const gaps = chooseGaps(model, labels, columns, need, pad);
  const xs: number[] = [];
  for (let j = 0; j < count; j++) xs.push(j === 0 ? (boxes[0]?.width ?? 0) / 2 : (xs[j - 1] ?? 0) + (need[j - 1] ?? 0));
  const headHeight = Math.max(0, ...boxes.map((box) => box.height));
  const heads = new Map<string, PlacedHead>();
  scene.participants.forEach((participant, index) => {
    const box = boxes[index];
    if (!box || heads.has(participant.id)) return;
    const x = xs[index] ?? 0;
    const rect = { x: x - box.width / 2, y: headHeight - box.height, width: box.width, height: box.height };
    heads.set(participant.id, { box, rect, x, lifeline: { top: headHeight, bottom: headHeight } });
  });
  let y = headHeight + MESSAGE.firstGap;
  const messages = new Map<string, PlacedMessage>();
  let lastLine = headHeight;
  for (const message of scene.messages) {
    const label = labels.get(message.id);
    const a = columns.get(message.from);
    const b = columns.get(message.to);
    if (!label || a === undefined || b === undefined || messages.has(message.id)) continue;
    const xa = xs[a] ?? 0;
    const xb = xs[b] ?? 0;
    const height = rowHeight(a === b, label);
    if (a === b) {
      const top = y + (height - MESSAGE.loopHeight) / 2;
      const bottom = top + MESSAGE.loopHeight;
      const outer = xa + MESSAGE.loopWidth;
      const r = MESSAGE.corner;
      const segments: Cubic[] = [
        straight({ x: xa, y: top }, { x: outer - r, y: top }),
        corner({ x: outer - r, y: top }, { x: outer, y: top }, { x: outer, y: top + r }),
        straight({ x: outer, y: top + r }, { x: outer, y: bottom - r }),
        corner({ x: outer, y: bottom - r }, { x: outer, y: bottom }, { x: outer - r, y: bottom }),
        straight({ x: outer - r, y: bottom }, { x: xa, y: bottom }),
      ];
      const labelRect = { x: outer + MESSAGE.loopLabelGap, y: top + MESSAGE.loopHeight / 2 - label.height / 2, width: label.width, height: label.height };
      messages.set(message.id, {
        id: message.id,
        self: true,
        from: xa,
        to: xa,
        gap: a + 1 < count ? a : null,
        y: top,
        route: {
          segments,
          mid: { x: outer, y: (top + bottom) / 2 },
          axis: "vertical",
          label: labelRect,
          labelAside: { ...labelRect, x: labelRect.x + label.statusRoom },
          end: { x: xa, y: bottom },
          endDirection: { x: -1, y: 0 },
          start: { x: xa, y: top },
        },
        label,
        band: { x: xa, y: Math.min(top, labelRect.y), width: selfLoopExtent(label, pad), height: Math.max(bottom, labelRect.y + labelRect.height) - Math.min(top, labelRect.y) },
      });
      lastLine = Math.max(bottom, labelRect.y + labelRect.height);
    } else {
      const lineY = y + height;
      const gap = gaps.get(message.id) ?? Math.min(a, b);
      const mid = { x: ((xs[gap] ?? xa) + (xs[gap + 1] ?? xb)) / 2, y: lineY };
      const labelRect = { x: mid.x - label.width / 2, y: lineY - MESSAGE.labelGap - label.height, width: label.width, height: label.height };
      messages.set(message.id, {
        id: message.id,
        self: false,
        from: xa,
        to: xb,
        gap,
        y: lineY,
        route: {
          segments: [straight({ x: xa, y: lineY }, { x: xb, y: lineY })],
          mid,
          axis: "horizontal",
          label: labelRect,
          labelAside: { ...labelRect, y: labelRect.y - label.statusRoom },
          end: { x: xb, y: lineY },
          endDirection: { x: Math.sign(xb - xa), y: 0 },
          start: { x: xa, y: lineY },
        },
        label,
        band: { x: Math.min(xa, xb), y, width: Math.abs(xb - xa), height },
      });
      lastLine = lineY;
    }
    y += height + MESSAGE.rowGap;
  }
  const bottom = messages.size > 0 ? lastLine + MESSAGE.lastGap : headHeight + MESSAGE.emptyLifeline;
  for (const head of heads.values()) head.lifeline = { top: head.rect.y + head.rect.height, bottom };
  let minX = Infinity;
  let maxX = -Infinity;
  for (const head of heads.values()) {
    minX = Math.min(minX, head.rect.x);
    maxX = Math.max(maxX, head.rect.x + head.rect.width);
  }
  right.forEach((extent, index) => {
    if (extent > 0) maxX = Math.max(maxX, (xs[index] ?? 0) + extent);
  });
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 0;
  }
  const top = { x: minX - EDGE_ROOM, y: -EDGE_ROOM, width: maxX - minX + 2 * EDGE_ROOM, height: bottom + EDGE_ROOM };
  return { width: top.width, height: top.height, layout: { aspect, wrap: wrapWidth, style: planStyle.name, heads, messages, top } };
}

export function predictedZoom(width: number, height: number, aspect: number): number {
  const wide = aspect >= PICTURE.width / PICTURE.height;
  const w = wide ? PICTURE.width : PICTURE.height * aspect;
  const h = wide ? PICTURE.width / aspect : PICTURE.height;
  return Math.min(PICTURE.maxScale, (w - 2 * PICTURE.pad) / Math.max(1, width), (h - 2 * PICTURE.pad) / Math.max(1, height));
}

export function computeSequenceLayout(model: SequenceModel, measure: Measure, aspect: number): SequenceLayout {
  const plans = STYLES.flatMap((style) => WRAPS.map((wrapWidth) => plan(model, measure, wrapWidth, style, aspect)));
  const zooms = plans.map((p) => predictedZoom(p.width, p.height, aspect));
  const best = Math.max(...zooms);
  const floor = best >= READABLE_ZOOM ? Math.max(READABLE_ZOOM, best * TIE) : best * TIE_BELOW;
  let chosen = plans[0] as Plan;
  plans.forEach((p, i) => {
    if ((zooms[i] ?? 0) >= floor) chosen = p;
  });
  return chosen.layout;
}
