import type { AnMetrics } from "./metrics.js";
import { formOf, isEquals, isOperator, operatorText } from "./terms.js";
import type { Term, TermObject } from "./types.js";

export interface MathBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type MathItem =
  | { kind: "text"; x: number; y: number; w: number; text: string; style: "math" | "mathItalic" | "script" | "scriptItalic" | "mathResult"; owner: string | null; slot: { figure: string } | { total: true } | null; result: boolean }
  | { kind: "bar"; x: number; y: number; w: number; owner: string | null }
  | { kind: "paren"; x: number; y: number; h: number; side: "left" | "right"; owner: string | null };

export interface MathRow {
  w: number;
  h: number;
  axis: number;
  left: number | null;
  items: MathItem[];
  boxes: Map<string, MathBox>;
}

export interface MathContext {
  metrics: AnMetrics;
  figureTexts(id: string): string[];
  marked(id: string): boolean;
  totalTexts: string[] | null;
}

interface Piece {
  w: number;
  h: number;
  axis: number;
  operator: boolean;
  emit(x: number, top: number, out: MathItem[], boxes: Map<string, MathBox>): void;
}

const GAP = 0.3;
const OP_PAD = 0.8;
const MARK_PAD = 0.8;
const UNIT_GAP = 0.25;
const TEXT_H = 1.8;
const SCRIPT_H = 0.5;

function widest(values: readonly string[], measure: (value: string) => number, fallback: string): number {
  const list = values.length > 0 ? values : [fallback];
  return Math.max(...list.map(measure));
}

function longest(values: readonly string[], measure: (value: string) => number, fallback: string): string {
  const list = values.length > 0 ? values : [fallback];
  return list.reduce((best, value) => (measure(value) > measure(best) ? value : best), list[0] as string);
}

function rowOf(pieces: readonly Piece[]): { w: number; h: number; axis: number; xs: number[] } {
  let axis = 0;
  let below = 0;
  let x = 0;
  const xs: number[] = [];
  pieces.forEach((piece, i) => {
    const previous = pieces[i - 1];
    if (previous && !previous.operator && !piece.operator) x += GAP;
    xs.push(x);
    x += piece.w;
    axis = Math.max(axis, piece.axis);
    below = Math.max(below, piece.h - piece.axis);
  });
  return { w: x, h: axis + below, axis, xs };
}

function emitRow(pieces: readonly Piece[], x: number, top: number, out: MathItem[], boxes: Map<string, MathBox>): { w: number; h: number; axis: number; xs: number[] } {
  const row = rowOf(pieces);
  pieces.forEach((piece, i) => piece.emit(x + (row.xs[i] as number), top + row.axis - piece.axis, out, boxes));
  return row;
}

export interface Mode {
  evaluated: boolean;
}

function wrapId(piece: Piece, term: TermObject, ctx: MathContext): Piece {
  const id = term.id;
  const marked = id !== undefined && ctx.marked(id);
  if (id === undefined && !marked) return piece;
  const pad = marked ? MARK_PAD : 0;
  return {
    w: piece.w + pad,
    h: piece.h,
    axis: piece.axis,
    operator: piece.operator,
    emit(x, top, out, boxes) {
      piece.emit(x + pad / 2, top, out, boxes);
      if (id !== undefined) boxes.set(id, { x, y: top, w: piece.w + pad, h: piece.h });
    },
  };
}

function ownerOf(term: TermObject, owner: string | null): string | null {
  return term.id ?? owner;
}

function textPiece(term: TermObject, text: { value: string; style: "math" | "mathItalic" }, ctx: MathContext, owner: string | null, slot: { figure: string } | null, reserve: string[] | null, unit: boolean): Piece {
  const m = ctx.metrics;
  const base = reserve !== null ? widest(reserve, (v) => m.math(v, text.style), "—") : m.math(text.value, text.style);
  const subStyle = text.style === "math" ? "script" : "scriptItalic";
  const sub = term.sub !== undefined && slot === null ? m.math(term.sub, subStyle) : 0;
  const sup = term.sup !== undefined && slot === null ? m.math(term.sup, subStyle) : 0;
  const unitW = unit && term.unit !== undefined ? UNIT_GAP + m.math(term.unit, "math") : 0;
  const w = base + Math.max(sub, sup) + unitW;
  const hasSub = sub > 0;
  const hasSup = sup > 0;
  const h = TEXT_H + (hasSub ? SCRIPT_H : 0) + (hasSup ? SCRIPT_H : 0);
  const axis = TEXT_H / 2 + (hasSup ? SCRIPT_H : 0);
  const id = ownerOf(term, owner);
  return {
    w,
    h,
    axis,
    operator: false,
    emit(x, top, out) {
      out.push({ kind: "text", x, y: top + axis, w: base, text: text.value, style: text.style, owner: id, slot: slot === null ? null : slot, result: false });
      if (hasSub && term.sub !== undefined) out.push({ kind: "text", x: x + base, y: top + axis + 0.55, w: sub, text: term.sub, style: subStyle, owner: id, slot: null, result: false });
      if (hasSup && term.sup !== undefined) out.push({ kind: "text", x: x + base, y: top + axis - 0.55, w: sup, text: term.sup, style: subStyle, owner: id, slot: null, result: false });
      if (unitW > 0 && term.unit !== undefined) out.push({ kind: "text", x: x + base + Math.max(sub, sup) + UNIT_GAP, y: top + axis, w: unitW - UNIT_GAP, text: term.unit, style: "math", owner: id, slot: null, result: false });
    },
  };
}

function operatorPiece(value: string, ctx: MathContext, owner: string | null): Piece {
  const text = operatorText(value);
  const w = ctx.metrics.math(text, "math") + OP_PAD;
  return {
    w,
    h: TEXT_H,
    axis: TEXT_H / 2,
    operator: true,
    emit(x, top, out) {
      out.push({ kind: "text", x: x + OP_PAD / 2, y: top + TEXT_H / 2, w: w - OP_PAD, text, style: "math", owner, slot: null, result: false });
    },
  };
}

function plainPiece(value: string, ctx: MathContext, owner: string | null): Piece {
  const w = ctx.metrics.math(value, "math");
  return {
    w,
    h: TEXT_H,
    axis: TEXT_H / 2,
    operator: false,
    emit(x, top, out) {
      out.push({ kind: "text", x, y: top + TEXT_H / 2, w, text: value, style: "math", owner, slot: null, result: false });
    },
  };
}

function piecesOf(terms: readonly Term[], ctx: MathContext, mode: Mode, owner: string | null): Piece[] {
  return terms.map((term) => pieceOf(term, ctx, mode, owner));
}

function pieceOf(term: Term, ctx: MathContext, mode: Mode, owner: string | null): Piece {
  if (typeof term === "string") return isOperator(term) ? operatorPiece(term, ctx, owner) : plainPiece(term, ctx, owner);
  const form = formOf(term);
  const here = ownerOf(term, owner);
  let piece: Piece;
  if (form === "fraction") {
    const num = piecesOf(term.num ?? [], ctx, mode, here);
    const den = piecesOf(term.den ?? [], ctx, mode, here);
    const n = rowOf(num);
    const d = rowOf(den);
    const wide = Math.max(n.w, d.w) + 0.6;
    piece = {
      w: wide,
      h: n.h + d.h + 0.6,
      axis: n.h + 0.3,
      operator: false,
      emit(x, top, out, boxes) {
        emitRow(num, x + (wide - n.w) / 2, top, out, boxes);
        out.push({ kind: "bar", x, y: top + n.h + 0.3, w: wide, owner: here });
        emitRow(den, x + (wide - d.w) / 2, top + n.h + 0.6, out, boxes);
      },
    };
  } else if (form === "group") {
    const inner = piecesOf(term.terms ?? [], ctx, mode, here);
    const r = rowOf(inner);
    const paren = term.paren === true;
    const extra = paren ? 1.0 : 0;
    const taller = paren ? 0.4 : 0;
    piece = {
      w: r.w + extra,
      h: r.h + taller,
      axis: r.axis + taller / 2,
      operator: false,
      emit(x, top, out, boxes) {
        const pad = extra / 2;
        if (paren) out.push({ kind: "paren", x, y: top, h: r.h + taller, side: "left", owner: here });
        emitRow(inner, x + pad, top + taller / 2, out, boxes);
        if (paren) out.push({ kind: "paren", x: x + r.w + extra - 0.4, y: top, h: r.h + taller, side: "right", owner: here });
      },
    };
  } else if (mode.evaluated && term.figure !== undefined && form === "symbol") {
    const texts = ctx.figureTexts(term.figure);
    piece = textPiece({}, { value: longest(texts, (v) => ctx.metrics.math(v, "math"), "—"), style: "math" }, ctx, here, { figure: term.figure }, texts, false);
  } else if (form === "symbol") {
    piece = textPiece(term, { value: term.sym ?? "", style: "mathItalic" }, ctx, here, null, null, false);
  } else {
    piece = textPiece(term, { value: term.text ?? "", style: "math" }, ctx, here, null, null, true);
  }
  return wrapId(piece, term, ctx);
}

export function layoutRow(terms: readonly Term[], ctx: MathContext, mode: Mode, owner: string | null): MathRow {
  const pieces = piecesOf(terms, ctx, mode, owner);
  if (mode.evaluated && ctx.totalTexts !== null) {
    pieces.push(operatorPiece("=", ctx, owner));
    const reserve = ctx.totalTexts;
    const w = widest(reserve, (v) => ctx.metrics.math(v, "mathResult"), "—") + MARK_PAD;
    pieces.push({
      w,
      h: TEXT_H + 0.4,
      axis: (TEXT_H + 0.4) / 2,
      operator: false,
      emit(x, top, out) {
        out.push({ kind: "text", x: x + MARK_PAD / 2, y: top + (TEXT_H + 0.4) / 2, w: w - MARK_PAD, text: "", style: "mathResult", owner, slot: { total: true }, result: true });
      },
    });
  }
  const items: MathItem[] = [];
  const boxes = new Map<string, MathBox>();
  const row = emitRow(pieces, 0, 0, items, boxes);
  let left: number | null = null;
  const at = terms.findIndex((term) => isEquals(term));
  if (at >= 0) left = row.xs[at] ?? null;
  return { w: row.w, h: row.h, axis: row.axis, left, items, boxes };
}
