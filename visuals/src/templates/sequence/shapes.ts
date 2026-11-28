import type { Measure, Rect } from "../../core/template.js";
import type { Point } from "../../layout/geometry.js";
import { TEXT } from "../../render/fonts.js";
import { middleTop, type BodySpec } from "../../render/body.js";
import { BADGE, badgeWidthFor, rectPath } from "../../render/facts.js";
import { widest, wrap } from "../../render/measure.js";
import { round } from "../../render/svg.js";
import type { ParticipantKind } from "./schema.js";

export type Shape = "box" | "cylinder" | "pipe" | "person" | "cloud" | "page";

export const HEAD = {
  minWidth: 104,
  maxText: 136,
  minHeight: 46,
  padX: 12,
  padY: 9,
  glyph: 16,
  glyphGap: 6,
  capRy: 6,
  pipeRx: 9,
  fold: 12,
  figure: 30,
  personWidth: 76,
  radius: 9,
  maxLines: 2,
  widen: 4,
  badgeGap: 2,
  badgeClear: 11,
  pipeBadgeClear: 13,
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
  statusDx: -19,
  statusY: 9,
  markY: 36,
  badgeDx: 24,
} as const;

export const CLOUD = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 } as const;

export function shapeOf(kind: ParticipantKind): Shape {
  switch (kind) {
    case "database":
    case "cache":
    case "storage":
      return "cylinder";
    case "queue":
      return "pipe";
    case "user":
      return "person";
    case "external":
      return "cloud";
    case "file":
      return "page";
    default:
      return "box";
  }
}

export interface HeadBox {
  shape: Shape;
  kind: ParticipantKind;
  width: number;
  height: number;
  glyph: boolean;
  textX: number;
  textTop: number;
  textBottom: number;
  textWidth: number;
  centred: boolean;
  badged: boolean;
}

export interface HeadStyle {
  minWidth: number;
  maxText: number;
}

export const HEAD_STYLES = {
  normal: { minWidth: HEAD.minWidth, maxText: HEAD.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 },
} as const satisfies Record<string, HeadStyle>;

const GLYPH_R = 9;

function badgeWidthNeed(shape: Shape, badge: number): number {
  const clear = GLYPH_R + HEAD.badgeGap;
  switch (shape) {
    case "cylinder":
      return badge - 8 + 2 + clear;
    case "pipe":
      return badge - 4.4 + HEAD.pipeRx * 0.7 + clear;
    case "person":
      return 2 * (badge + PERSON.badgeDx - 16);
    case "cloud":
      return badge + CLOUD.side - 8 + CLOUD.side + 8 + clear;
    case "page":
      return badge + HEAD.fold - 8 + clear;
    default:
      return badge - 8 + clear;
  }
}

export function sizeHead(kind: ParticipantKind, labels: readonly string[], measure: Measure, style: HeadStyle = HEAD_STYLES.normal, badges: readonly string[] = []): HeadBox {
  const shape = shapeOf(kind);
  let textWidth = 0;
  let lines = 1;
  for (const label of labels) {
    let wrapped = wrap(label, TEXT.label, style.maxText, measure);
    for (let k = 1; wrapped.length > HEAD.maxLines && k <= HEAD.widen; k++) wrapped = wrap(label, TEXT.label, style.maxText * (1 + k / HEAD.widen), measure);
    lines = Math.max(lines, wrapped.length);
    textWidth = Math.max(textWidth, widest(wrapped, TEXT.label, measure));
  }
  textWidth = Math.ceil(textWidth);
  const textHeight = lines * TEXT.label.line;
  const glyph = shape !== "person";
  const glyphRoom = glyph ? HEAD.glyph + HEAD.glyphGap : 0;
  let left: number = HEAD.padX;
  let right: number = HEAD.padX;
  let top: number = HEAD.padY;
  let bottom: number = HEAD.padY;
  if (shape === "cylinder") {
    top = HEAD.capRy * 2 + 7;
    bottom = 9;
  } else if (shape === "pipe") {
    left = HEAD.pipeRx * 2 + 6;
    right = HEAD.pipeRx + 12;
  } else if (shape === "cloud") {
    left = 22;
    right = 22;
    top = 15;
    bottom = 15;
  } else if (shape === "page") {
    right = HEAD.padX + 4;
  } else if (shape === "person") {
    top = 8 + HEAD.figure + 6;
    bottom = 6;
    left = 8;
    right = 8;
  }
  const badge = Math.max(0, ...badges.map((value) => badgeWidthFor(value, measure)));
  if (badge > 0 && (shape === "box" || shape === "page")) top = Math.max(top, HEAD.badgeClear);
  if (badge > 0 && shape === "pipe") top = Math.max(top, HEAD.pipeBadgeClear);
  let width = left + glyphRoom + textWidth + right;
  let height = top + textHeight + bottom;
  if (shape === "person") width = Math.max(width, HEAD.personWidth);
  else width = Math.max(width, style.minWidth);
  if (badge > 0) width = Math.max(width, Math.ceil(badgeWidthNeed(shape, badge)));
  if (shape !== "person") height = Math.max(height, HEAD.minHeight + (shape === "cylinder" ? 8 : 0));
  width = Math.ceil(width / 2) * 2;
  height = Math.ceil(height / 2) * 2;
  const contentLeft = shape === "person" ? (width - textWidth) / 2 : left + (width - left - right - glyphRoom - textWidth) / 2;
  return {
    shape,
    kind,
    width,
    height,
    glyph,
    textX: shape === "person" ? width / 2 : contentLeft + glyphRoom,
    textTop: top,
    textBottom: height - bottom,
    textWidth,
    centred: shape === "person",
    badged: badge > 0,
  };
}

export interface ShapePaths {
  body: string;
  detail: string | null;
  status: Point;
  mark: Point;
  badge: Point;
  badgeAlign: "start" | "end";
  ring: Rect;
}

export function shapePaths(box: HeadBox): ShapePaths {
  const w = box.width;
  const h = box.height;
  const whole = { x: 0, y: 0, width: w, height: h };
  switch (box.shape) {
    case "cylinder": {
      const ry = HEAD.capRy;
      return {
        body: `M0 ${round(ry)}A${round(w / 2)} ${round(ry)} 0 0 1 ${round(w)} ${round(ry)}V${round(h - ry)}A${round(w / 2)} ${round(ry)} 0 0 1 0 ${round(h - ry)}Z`,
        detail: `M0 ${round(ry)}A${round(w / 2)} ${round(ry)} 0 0 0 ${round(w)} ${round(ry)}`,
        status: { x: 2, y: ry + 1 },
        mark: { x: 2, y: h - ry - 1 },
        badge: { x: w, y: ry },
        badgeAlign: "end",
        ring: whole,
      };
    }
    case "pipe": {
      const rx = HEAD.pipeRx;
      return {
        body: `M${round(rx)} 0H${round(w - rx)}A${round(rx)} ${round(h / 2)} 0 0 1 ${round(w - rx)} ${round(h)}H${round(rx)}A${round(rx)} ${round(h / 2)} 0 0 1 ${round(rx)} 0Z`,
        detail: `M${round(w - rx)} 0A${round(rx)} ${round(h / 2)} 0 0 0 ${round(w - rx)} ${round(h)}`,
        status: { x: rx * 0.7, y: 3 },
        mark: { x: rx * 0.7, y: h - 3 },
        badge: { x: w - rx * 0.4, y: 2 },
        badgeAlign: "end",
        ring: whole,
      };
    }
    case "person": {
      const P = PERSON;
      const cx = w / 2;
      const head = `M${round(cx + P.headR)} ${P.headCy}A${P.headR} ${P.headR} 0 1 1 ${round(cx - P.headR)} ${P.headCy}A${P.headR} ${P.headR} 0 1 1 ${round(cx + P.headR)} ${P.headCy}Z`;
      const l = round(cx - P.shoulderHalf);
      const r = round(cx + P.shoulderHalf);
      const shoulders = `M${l} ${P.shoulderBottom}V${P.curveY}C${l} ${P.curveCtrlY} ${round(cx - P.curveCtrlX)} ${P.shoulderTop} ${round(cx)} ${P.shoulderTop}C${round(cx + P.curveCtrlX)} ${P.shoulderTop} ${r} ${P.curveCtrlY} ${r} ${P.curveY}V${P.shoulderBottom}Z`;
      return {
        body: `${head}${shoulders}`,
        detail: null,
        status: { x: cx + P.statusDx, y: P.statusY },
        mark: { x: cx + P.statusDx, y: P.markY },
        badge: { x: cx + P.badgeDx, y: P.statusY },
        badgeAlign: "start",
        ring: { x: cx - P.shoulderHalf, y: P.figureTop, width: 2 * P.shoulderHalf, height: P.shoulderBottom - P.figureTop },
      };
    }
    case "cloud": {
      const C = CLOUD;
      const lobe = (h - C.base) * C.lobe;
      const span = w - 2 * C.side;
      const bumps = Math.max(2, Math.round(span / C.bumpWidth));
      const bw = span / bumps;
      let d = `M${round(C.side)} ${round(h)}H${round(w - C.side)}A${round(lobe)} ${round(lobe)} 0 0 0 ${round(w - C.side)} ${round(C.base)}`;
      for (let i = 0; i < bumps; i++) {
        const x = w - C.side - (i + 1) * bw;
        d += `A${round(bw * C.bumpRadius)} ${round(bw * C.bumpRadius)} 0 0 0 ${round(x)} ${round(C.base)}`;
      }
      d += `A${round(lobe)} ${round(lobe)} 0 0 0 ${round(C.side)} ${round(h)}Z`;
      return {
        body: d,
        detail: null,
        status: { x: C.side + 8, y: C.base - 3 },
        mark: { x: C.side + 8, y: h },
        badge: { x: w - C.side, y: 0 },
        badgeAlign: "end",
        ring: whole,
      };
    }
    case "page": {
      const f = HEAD.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${round(w - f)}L${round(w)} ${round(f)}V${round(h - 4)}A4 4 0 0 1 ${round(w - 4)} ${round(h)}H4A4 4 0 0 1 0 ${round(h - 4)}Z`,
        detail: `M${round(w - f)} 0V${round(f)}H${round(w)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: h },
        badge: { x: w - f, y: 0 },
        badgeAlign: "end",
        ring: whole,
      };
    }
    default:
      return { body: rectPath(0, 0, w, h, HEAD.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: h }, badge: { x: w, y: 0 }, badgeAlign: "end", ring: whole };
  }
}

export const HEAD_BODY: BodySpec = { radius: HEAD.radius, capRy: HEAD.capRy, pipeRx: HEAD.pipeRx, fold: HEAD.fold, cloud: CLOUD };

export function headTextTop(box: HeadBox, blockHeight: number): number {
  if (box.centred) return box.textTop + (box.textBottom - box.textTop - blockHeight) / 2;
  const glyphRoom = box.glyph ? HEAD.glyph + HEAD.glyphGap : 0;
  const x0 = box.textX - glyphRoom;
  const minTop = box.badged ? shapePaths(box).badge.y + BADGE.height / 2 : 0;
  return middleTop({ shape: box.shape, width: box.width, height: box.height, spec: HEAD_BODY }, x0, x0 + glyphRoom + box.textWidth, blockHeight, minTop);
}
