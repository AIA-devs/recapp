import type { Measure } from "../../core/template.js";
import type { TextStyle } from "../../render/fonts.js";
import { formOf, isObject, type FormulaFacts } from "./facts.js";
import { EQUALS, isOperator, operatorText, type Align } from "./limits.js";
import type { FormulaLine, Term, TermObject } from "./types.js";

export const MATH = 1.25;
export const SCRIPT = 0.9;

export const EST = {
  operator: 0.8,
  gap: 0.25,
  between: 0.3,
  result: 0.8,
  resultHeight: 0.4,
  mark: 0.8,
  markBar: 1.2,
  paren: 1.0,
  parenHeight: 0.4,
  margin: 2.4,
  label: 1.2,
  lineGap: 1.2,
  badge: 1.2,
  callout: 16.6,
  side: 6.2,
  vertical: 6.0,
  band: 2.9,
  bandLong: 4.5,
  chipChar: 0.55,
  chipWidth: 6.25,
} as const;

export const L = 13;

export const MATH_PX = MATH * L;
export const SCRIPT_PX = SCRIPT * L;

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

export interface Base {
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

export interface OpNode extends Base {
  kind: "op";
  text: string;
  textW: number;
}

export interface Part {
  text: string;
  dx: number;
  dy: number;
  size: PieceSize;
  italic: boolean;
  bold: boolean;
}

export interface LookNode {
  key: string;
  w: number;
  parts: Part[];
}

export interface TextNode extends Base {
  kind: "text";
  looks: LookNode[];
  content: number;
}

export interface FractionNode extends Base {
  kind: "fraction";
  num: RowSize;
  den: RowSize;
  content: number;
}

export interface GroupNode extends Base {
  kind: "group";
  row: RowSize;
  paren: boolean;
  content: number;
}

export type Node = OpNode | TextNode | FractionNode | GroupNode;

export interface RowSize {
  nodes: Node[];
  w: number;
  a: number;
  d: number;
}

export interface Ctx {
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

export function sizeRow(ctx: Ctx, terms: readonly Term[], bold: boolean): RowSize {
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

export function sizeTerm(ctx: Ctx, term: Term, boldIn: boolean): Node {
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

export interface LineSize {
  line: FormulaLine;
  row: RowSize;
  left: number | null;
}

export function sizeLine(ctx: Ctx, line: FormulaLine): LineSize {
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

export interface MathColumn {
  width: number;
  start(entry: LineSize): number;
}

export function mathColumn(sized: readonly LineSize[], align: Align): MathColumn {
  const equals = align === "equals" && sized.some((entry) => entry.left !== null);
  const maxLeft = Math.max(0, ...sized.map((entry) => entry.left ?? 0));
  const maxRight = Math.max(0, ...sized.filter((entry) => entry.left !== null).map((entry) => entry.row.w - (entry.left ?? 0)));
  const start = (entry: LineSize): number => (equals && entry.left !== null ? maxLeft - entry.left : 0);
  const width = equals ? Math.max(maxLeft + maxRight, ...sized.map((entry) => start(entry) + entry.row.w)) : Math.max(0, ...sized.map((entry) => entry.row.w));
  return { width, start };
}
