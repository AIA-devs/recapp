import type { Measure } from "../../core/template.js";
import type { Rect } from "../../layout/geometry.js";
import { badgeWidthFor } from "../../render/facts.js";
import type { TextStyle } from "../../render/fonts.js";
import { EST, MATH, SCRIPT } from "./estimate.js";
import { formOf, formulaFacts, isObject, type Form, type FormulaFacts, type StepFacts } from "./facts.js";
import { EQUALS, isOperator, operatorText, type Align } from "./limits.js";
import type { FormulaContent, FormulaLine, Term, TermObject } from "./types.js";

export const L = 13;

export const MATH_PX = MATH * L;
export const SCRIPT_PX = SCRIPT * L;

export const LABEL_STYLE: TextStyle = { size: L, weight: 500, family: "sans", line: 17 };

export const U = {
  ascent: 1.22 * L,
  descent: 0.58 * L,
  scriptAscent: 0.5 * L,
  scriptDescent: 0.5 * L,
  sub: 0.35 * L,
  sup: -0.55 * L,
  axis: 0.31 * L,
  fractionGap: 0.3 * L,
  between: EST.between * L,
  unitGap: EST.gap * L,
  operator: EST.operator * L,
  resultPad: (EST.result / 2) * L,
  resultV: (EST.resultHeight / 2) * L,
  markPad: (EST.mark / 2) * L,
  paren: (EST.paren / 2) * L,
  parenV: (EST.parenHeight / 2) * L,
  margin: (EST.margin / 2) * L,
  lineGap: EST.lineGap * L,
  labelGap: EST.label * L,
  bar: EST.markBar * L,
  badgeGap: EST.badge * L,
  callout: EST.callout * L,
} as const;

export type PieceSize = "math" | "script";

export interface PieceStyle {
  size: PieceSize;
  italic: boolean;
  bold: boolean;
  on: boolean;
}

export interface LookRef {
  symbol: string;
  key: string;
}

export interface TextPiece extends PieceStyle {
  kind: "text";
  owner: string;
  x: number;
  y: number;
  text: string;
  anchor: "start" | "middle";
  look: LookRef | null;
}

export interface BarPiece {
  kind: "bar";
  owner: string;
  x1: number;
  x2: number;
  y: number;
  on: boolean;
}

export interface ParenPiece {
  kind: "paren";
  owner: string;
  x: number;
  y0: number;
  y1: number;
  side: "left" | "right";
  on: boolean;
}

export interface BoxPiece {
  kind: "box";
  owner: string;
  rect: Rect;
}

export type Piece = TextPiece | BarPiece | ParenPiece | BoxPiece;

export interface TermGeo {
  id: string;
  line: string;
  form: Form | null;
  rect: Rect;
  outer: Rect;
  result: boolean;
}

export interface LineGeo {
  id: string;
  index: number;
  top: number;
  baseline: number;
  height: number;
  x: number;
  rect: Rect;
  label: { x: number; y: number } | null;
  bar: Rect;
  badge: { x: number; y: number };
}

export interface FormulaGeo {
  width: number;
  height: number;
  lines: Map<string, LineGeo>;
  terms: Map<string, TermGeo>;
  pieces: Piece[];
  looks: Map<string, string[]>;
  mathX: number;
  mathWidth: number;
  labels: number;
  bounds: Rect;
}

interface Base {
  w: number;
  a: number;
  d: number;
  op: boolean;
  resultPad: number;
  markPad: number;
  term: Term;
  id: string | null;
  result: boolean;
}

interface OpNode extends Base {
  kind: "op";
  text: string;
  textW: number;
}

interface Part {
  text: string;
  dx: number;
  dy: number;
  size: PieceSize;
  italic: boolean;
  bold: boolean;
}

interface LookNode {
  key: string;
  w: number;
  parts: Part[];
}

interface TextNode extends Base {
  kind: "text";
  looks: LookNode[];
  content: number;
}

interface FractionNode extends Base {
  kind: "fraction";
  num: RowSize;
  den: RowSize;
  content: number;
}

interface GroupNode extends Base {
  kind: "group";
  row: RowSize;
  paren: boolean;
  content: number;
}

type Node = OpNode | TextNode | FractionNode | GroupNode;

interface RowSize {
  nodes: Node[];
  w: number;
  a: number;
  d: number;
}

interface Ctx {
  measure: Measure;
  facts: FormulaFacts;
}

function width(ctx: Ctx, text: string, size: PieceSize, italic: boolean, bold: boolean): number {
  const font: TextStyle = { size: size === "math" ? MATH_PX : SCRIPT_PX, weight: bold ? 600 : 400, family: "sans", line: 1, italic };
  return ctx.measure.width(text, font);
}

export function scriptItalic(text: string): boolean {
  return [...text].length === 1 && /^\p{L}$/u.test(text);
}

function scripts(ctx: Ctx, term: TermObject, x: number, bold: boolean): { parts: Part[]; w: number } {
  const parts: Part[] = [];
  let wide = 0;
  for (const [text, dy] of [[term.sub, U.sub], [term.sup, U.sup]] as const) {
    if (text === undefined) continue;
    const italic = scriptItalic(text);
    parts.push({ text, dx: x, dy, size: "script", italic, bold });
    wide = Math.max(wide, width(ctx, text, "script", italic, bold));
  }
  return { parts, w: wide };
}

function withUnit(ctx: Ctx, term: TermObject, x: number, bold: boolean, parts: Part[]): number {
  if (term.unit === undefined) return x;
  const at = x + U.unitGap;
  parts.push({ text: term.unit, dx: at, dy: 0, size: "math", italic: false, bold });
  return at + width(ctx, term.unit, "math", false, bold);
}

function textLook(ctx: Ctx, term: TermObject, bold: boolean): LookNode {
  const base = term.text ?? "";
  const parts: Part[] = [{ text: base, dx: 0, dy: 0, size: "math", italic: false, bold }];
  const baseW = width(ctx, base, "math", false, bold);
  const script = scripts(ctx, term, baseW, bold);
  parts.push(...script.parts);
  const end = withUnit(ctx, term, baseW + script.w, bold, parts);
  return { key: "text", w: end, parts };
}

function symbolLooks(ctx: Ctx, term: TermObject, bold: boolean): LookNode[] {
  const base = term.sym ?? "";
  const parts: Part[] = [{ text: base, dx: 0, dy: 0, size: "math", italic: true, bold }];
  const baseW = width(ctx, base, "math", true, bold);
  const script = scripts(ctx, term, baseW, bold);
  parts.push(...script.parts);
  const looks: LookNode[] = [{ key: "symbol", w: baseW + script.w, parts }];
  for (const value of term.id !== undefined ? (ctx.facts.looks.get(term.id) ?? []) : []) {
    const valueParts: Part[] = [{ text: value, dx: 0, dy: 0, size: "math", italic: false, bold }];
    const end = withUnit(ctx, term, width(ctx, value, "math", false, bold), bold, valueParts);
    looks.push({ key: `v:${value}`, w: end, parts: valueParts });
  }
  return looks;
}

function sizeRow(ctx: Ctx, terms: readonly Term[], bold: boolean): RowSize {
  const nodes = terms.map((term) => sizeTerm(ctx, term, bold));
  let w = 0;
  let a = U.ascent;
  let d = U.descent;
  nodes.forEach((node, i) => {
    w += node.w;
    a = Math.max(a, node.a);
    d = Math.max(d, node.d);
    const next = nodes[i + 1];
    if (next && !node.op && !next.op) w += U.between;
  });
  return { nodes, w, a, d };
}

function sizeTerm(ctx: Ctx, term: Term, boldIn: boolean): Node {
  if (!isObject(term)) {
    if (isOperator(term)) {
      const text = operatorText(term);
      const textW = width(ctx, text, "math", false, boldIn);
      return { kind: "op", w: textW + U.operator, a: U.ascent, d: U.descent, op: true, resultPad: 0, markPad: 0, term, id: null, result: false, text, textW };
    }
    const textW = width(ctx, term, "math", false, boldIn);
    const look: LookNode = { key: "text", w: textW, parts: [{ text: term, dx: 0, dy: 0, size: "math", italic: false, bold: boldIn }] };
    return { kind: "text", w: textW, a: U.ascent, d: U.descent, op: false, resultPad: 0, markPad: 0, term, id: null, result: false, looks: [look], content: textW };
  }
  const result = term.result === true;
  const bold = boldIn || result;
  const resultPad = result ? U.resultPad : 0;
  const markPad = term.id !== undefined && ctx.facts.marked.has(term.id) ? U.markPad : 0;
  const form = formOf(term);
  const base = { op: false, resultPad, markPad, term, id: term.id ?? null, result };
  let node: Node;
  if (form === "fraction") {
    const num = sizeRow(ctx, term.num ?? [], bold);
    const den = sizeRow(ctx, term.den ?? [], bold);
    const content = Math.max(num.w, den.w) + 2 * U.fractionGap;
    node = { ...base, kind: "fraction", num, den, content, w: 0, a: U.axis + U.fractionGap + num.a + num.d, d: den.a + den.d + U.fractionGap - U.axis };
  } else if (form === "group") {
    const row = sizeRow(ctx, term.terms ?? [], bold);
    const paren = term.paren === true;
    const content = row.w + (paren ? 2 * U.paren : 0);
    node = { ...base, kind: "group", row, paren, content, w: 0, a: row.a + (paren ? U.parenV : 0), d: row.d + (paren ? U.parenV : 0) };
  } else {
    const looks = form === "symbol" ? symbolLooks(ctx, term, bold) : [textLook(ctx, term, bold)];
    const content = Math.max(0, ...looks.map((look) => look.w));
    const sub = term.sub !== undefined;
    const sup = term.sup !== undefined;
    node = { ...base, kind: "text", looks, content, w: 0, a: U.ascent + (sup ? U.scriptAscent : 0), d: U.descent + (sub ? U.scriptDescent : 0) };
  }
  node.w = node.content + 2 * (resultPad + markPad);
  node.a += result ? U.resultV : 0;
  node.d += result ? U.resultV : 0;
  return node;
}

interface Emit {
  pieces: Piece[];
  terms: Map<string, TermGeo>;
  looks: Map<string, string[]>;
  line: string;
}

function placeRow(row: RowSize, x: number, base: number, owner: string, on: boolean, out: Emit): void {
  let at = x;
  row.nodes.forEach((node, i) => {
    placeNode(node, at, base, owner, on, out);
    at += node.w;
    const next = row.nodes[i + 1];
    if (next && !node.op && !next.op) at += U.between;
  });
}

function placeNode(node: Node, x: number, base: number, holder: string, onIn: boolean, out: Emit): void {
  const owner = node.id ?? holder;
  const on = onIn || node.result;
  const left = x + node.markPad;
  const x0 = left + node.resultPad;
  const box: Rect = { x: left, y: base - node.a, width: node.w - 2 * node.markPad, height: node.a + node.d };
  if (node.id !== null) {
    const form = isObject(node.term) ? formOf(node.term) : null;
    out.terms.set(node.id, { id: node.id, line: out.line, form, rect: box, outer: { x, y: box.y, width: node.w, height: box.height }, result: node.result });
  }
  if (node.result) out.pieces.push({ kind: "box", owner, rect: box });
  switch (node.kind) {
    case "op":
      out.pieces.push({ kind: "text", owner, x: x + node.w / 2, y: base, text: node.text, size: "math", italic: false, bold: on, on, anchor: "middle", look: null });
      break;
    case "text": {
      const symbol = node.id !== null && isObject(node.term) && formOf(node.term) === "symbol" ? node.id : null;
      if (symbol !== null) out.looks.set(symbol, node.looks.map((look) => look.key));
      for (const look of node.looks) {
        const shift = x0 + (node.content - look.w) / 2;
        for (const part of look.parts) {
          out.pieces.push({ kind: "text", owner, x: shift + part.dx, y: base + part.dy, text: part.text, size: part.size, italic: part.italic, bold: part.bold, on, anchor: "start", look: symbol !== null ? { symbol, key: look.key } : null });
        }
      }
      break;
    }
    case "fraction": {
      const barY = base - U.axis;
      out.pieces.push({ kind: "bar", owner, x1: x0 + U.fractionGap, x2: x0 + node.content - U.fractionGap, y: barY, on });
      const numBase = barY - U.fractionGap - node.num.d;
      const denBase = barY + U.fractionGap + node.den.a;
      placeRow(node.num, x0 + (node.content - node.num.w) / 2, numBase, owner, on, out);
      placeRow(node.den, x0 + (node.content - node.den.w) / 2, denBase, owner, on, out);
      break;
    }
    case "group": {
      const inner = x0 + (node.paren ? U.paren : 0);
      if (node.paren) {
        const y0 = base - node.a + (node.result ? U.resultV : 0);
        const y1 = base + node.d - (node.result ? U.resultV : 0);
        out.pieces.push({ kind: "paren", owner, x: x0, y0, y1, side: "left", on });
        out.pieces.push({ kind: "paren", owner, x: x0 + node.content - U.paren, y0, y1, side: "right", on });
      }
      placeRow(node.row, inner, base, owner, on, out);
      break;
    }
  }
}

interface LineSize {
  line: FormulaLine;
  row: RowSize;
  left: number | null;
}

function sizeLine(ctx: Ctx, line: FormulaLine): LineSize {
  const row = sizeRow(ctx, line.terms, false);
  const at = line.terms.findIndex((term) => typeof term === "string" && EQUALS.has(term));
  if (at < 0) return { line, row, left: null };
  const before = row.nodes.slice(0, at);
  let left = 0;
  before.forEach((node, i) => {
    left += node.w;
    const next = before[i + 1];
    if (next && !node.op && !next.op) left += U.between;
  });
  return { line, row, left };
}

export function layoutFormula(content: FormulaContent, steps: readonly StepFacts[], measure: Measure): FormulaGeo {
  const facts = formulaFacts(content, steps);
  const ctx: Ctx = { measure, facts };
  const sized = content.lines.map((line) => sizeLine(ctx, line));
  const align: Align = content.align;
  const equals = align === "equals" && sized.some((entry) => entry.left !== null);
  const maxLeft = Math.max(0, ...sized.map((entry) => entry.left ?? 0));
  const maxRight = Math.max(0, ...sized.filter((entry) => entry.left !== null).map((entry) => entry.row.w - (entry.left ?? 0)));
  const start = (entry: LineSize): number => (equals && entry.left !== null ? maxLeft - entry.left : 0);
  const mathWidth = equals ? Math.max(maxLeft + maxRight, ...sized.map((entry) => start(entry) + entry.row.w)) : Math.max(0, ...sized.map((entry) => entry.row.w));
  const labelWidth = Math.max(0, ...[...facts.labels.values()].flat().map((text) => measure.width(text, LABEL_STYLE)));
  const labels = facts.labels.size > 0 ? Math.ceil(labelWidth) + U.labelGap : 0;
  const bar = content.lines.some((line) => facts.marked.has(line.id)) ? U.bar : 0;
  const pill = Math.max(0, ...[...facts.badges.values()].flat().map((text) => badgeWidthFor(text, measure)));
  const badge = pill > 0 ? U.badgeGap + pill : 0;
  const callout = facts.callouts ? U.callout : 0;
  const mathX = U.margin + labels + bar;
  const right = mathX + mathWidth + badge;
  const out: Emit = { pieces: [], terms: new Map(), looks: new Map(), line: "" };
  const lines = new Map<string, LineGeo>();
  let top = U.margin;
  sized.forEach((entry, index) => {
    const { line, row } = entry;
    const height = row.a + row.d;
    const baseline = top + row.a;
    out.line = line.id;
    const x = mathX + start(entry);
    placeRow(row, x, baseline, line.id, false, out);
    const labelled = facts.labels.has(line.id);
    lines.set(line.id, {
      id: line.id,
      index,
      top,
      baseline,
      height,
      x,
      rect: { x: U.margin, y: top, width: right - U.margin, height },
      label: labelled ? { x: U.margin, y: baseline } : null,
      bar: { x: mathX - bar, y: top, width: bar, height },
      badge: { x: right - 8, y: top + height / 2 },
    });
    top += height + U.lineGap;
  });
  const height = top - U.lineGap + U.margin;
  const total = right + callout + U.margin;
  return { width: total, height, lines, terms: out.terms, pieces: out.pieces, looks: out.looks, mathX, mathWidth, labels, bounds: { x: 0, y: 0, width: total, height } };
}
