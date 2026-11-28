import { PICTURE } from "../../core/picture.js";
import type { Measure, Rect } from "../../core/template.js";
import type { Cubic, Point } from "../../layout/geometry.js";
import { TEXT } from "../../render/fonts.js";
import { widest, wrap } from "../../render/measure.js";
import type { LineRoute } from "../../render/line.js";
import type { SequenceModel } from "./model.js";
import { HEAD_STYLES, sizeHead, type HeadBox, type HeadStyle } from "./shapes.js";

export const COLUMN = { gap: 32, compactGap: 20 } as const;

export const MESSAGE = {
  labelGap: 5,
  statusRoom: 8,
  markRoom: 17,
  pad: 14,
  rowGap: 15,
  firstGap: 22,
  lastGap: 24,
  loopWidth: 32,
  loopHeight: 22,
  loopLabelGap: 9,
  corner: 6,
  emptyLifeline: 60,
} as const;

export const WRAPS = [80, 110, 150, 200, 260] as const;
export const EDGE_ROOM = 10;
export const SMALLEST_LABEL = Math.min(TEXT.label.size, TEXT.edgeLabel.size);
export const READABLE_ZOOM = PICTURE.minText / SMALLEST_LABEL;
export const ASPECT_STEP = 1.25;
export const REFERENCE_ASPECT = 16 / 9;
const TIE = 0.95;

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
  y: number;
  route: LineRoute;
  label: MessageLabel;
  band: Rect;
}

export interface SequenceLayout {
  aspect: number;
  wrap: number;
  compact: boolean;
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

function selfLoopExtent(label: MessageLabel): number {
  return MESSAGE.loopWidth + MESSAGE.loopLabelGap + label.statusRoom + label.width + MESSAGE.pad;
}

function rowHeight(self: boolean, label: MessageLabel): number {
  if (self) return Math.max(MESSAGE.loopHeight, label.height);
  return label.statusRoom + label.height + MESSAGE.labelGap;
}

interface Plan {
  wrap: number;
  width: number;
  height: number;
  layout: SequenceLayout;
}

function plan(model: SequenceModel, measure: Measure, wrapWidth: number, compact: boolean, aspect: number): Plan {
  const scene = model.scene;
  const style: HeadStyle = compact ? HEAD_STYLES.compact : HEAD_STYLES.normal;
  const gap = compact ? COLUMN.compactGap : COLUMN.gap;
  const boxes = scene.participants.map((participant) => sizeHead(participant.kind, variants(model, participant.id), measure, style));
  const labels = new Map(scene.messages.map((message) => [message.id, sizeMessageLabel(model, message.id, wrapWidth, measure)]));
  const columns = new Map(scene.participants.map((participant, index) => [participant.id, index]));
  const count = boxes.length;
  const need: number[][] = Array.from({ length: count }, () => new Array<number>(count).fill(0));
  const require = (i: number, j: number, distance: number) => {
    const row = need[i];
    if (row && distance > (row[j] ?? 0)) row[j] = distance;
  };
  for (let i = 0; i + 1 < count; i++) require(i, i + 1, ((boxes[i]?.width ?? 0) + (boxes[i + 1]?.width ?? 0)) / 2 + gap);
  const right = new Array<number>(count).fill(0);
  for (const message of scene.messages) {
    const a = columns.get(message.from);
    const b = columns.get(message.to);
    const label = labels.get(message.id);
    if (a === undefined || b === undefined || !label) continue;
    if (a === b) {
      const extent = selfLoopExtent(label);
      if (a + 1 < count) require(a, a + 1, extent);
      right[a] = Math.max(right[a] ?? 0, extent);
      continue;
    }
    require(Math.min(a, b), Math.max(a, b), label.width + 2 * MESSAGE.pad);
  }
  const xs: number[] = [];
  for (let j = 0; j < count; j++) {
    let x = (boxes[j]?.width ?? 0) / 2;
    for (let i = 0; i < j; i++) x = Math.max(x, (xs[i] ?? 0) + (need[i]?.[j] ?? 0));
    xs.push(x);
  }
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
        band: { x: xa, y: Math.min(top, labelRect.y), width: selfLoopExtent(label), height: Math.max(bottom, labelRect.y + labelRect.height) - Math.min(top, labelRect.y) },
      });
      lastLine = Math.max(bottom, labelRect.y + labelRect.height);
    } else {
      const lineY = y + height;
      const mid = { x: (xa + xb) / 2, y: lineY };
      const labelRect = { x: mid.x - label.width / 2, y: lineY - MESSAGE.labelGap - label.height, width: label.width, height: label.height };
      messages.set(message.id, {
        id: message.id,
        self: false,
        from: xa,
        to: xb,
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
  return { wrap: wrapWidth, width: top.width, height: top.height, layout: { aspect, wrap: wrapWidth, compact, heads, messages, top } };
}

export function predictedZoom(width: number, height: number, aspect: number): number {
  const wide = aspect >= PICTURE.width / PICTURE.height;
  const w = wide ? PICTURE.width : PICTURE.height * aspect;
  const h = wide ? PICTURE.width / aspect : PICTURE.height;
  return Math.min(PICTURE.maxScale, (w - 2 * PICTURE.pad) / Math.max(1, width), (h - 2 * PICTURE.pad) / Math.max(1, height));
}

export function computeSequenceLayout(model: SequenceModel, measure: Measure, aspect: number): SequenceLayout {
  const plans = [true, false].flatMap((compact) => WRAPS.map((wrapWidth) => plan(model, measure, wrapWidth, compact, aspect)));
  const zooms = plans.map((p) => predictedZoom(p.width, p.height, aspect));
  const best = Math.max(...zooms);
  let chosen = plans[0] as Plan;
  plans.forEach((p, i) => {
    if ((zooms[i] ?? 0) >= best * TIE) chosen = p;
  });
  return chosen.layout;
}
