import { EQUALS, isOperator } from "./limits.js";
import { formOf, formulaFacts, isObject, type FormulaFacts, type StepFacts } from "./facts.js";
import type { FormulaContent, Term, TermObject } from "./types.js";

export const MATH = 1.25;
export const SCRIPT = 0.9;

export const EST = {
  operator: 0.8,
  gap: 0.25,
  between: 0.3,
  height: 1.8,
  scriptHeight: 0.5,
  bar: 0.6,
  paren: 1.0,
  parenHeight: 0.4,
  result: 0.8,
  resultHeight: 0.4,
  mark: 0.8,
  markBar: 0.6,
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

export function textUnits(value: string): number {
  let sum = 0;
  for (const ch of value) sum += wide(ch.codePointAt(0) ?? 0) ? 1.1 : /[A-Z0-9]/.test(ch) ? 0.7 : 0.55;
  return sum;
}

export interface Extent {
  w: number;
  h: number;
}

interface Item extends Extent {
  op: boolean;
}

function scriptWidth(term: TermObject): number {
  return Math.max(term.sub !== undefined ? SCRIPT * textUnits(term.sub) : 0, term.sup !== undefined ? SCRIPT * textUnits(term.sup) : 0);
}

function scriptHeight(term: TermObject): number {
  return EST.height + (term.sub !== undefined ? EST.scriptHeight : 0) + (term.sup !== undefined ? EST.scriptHeight : 0);
}

function withUnit(width: number, unit: string | undefined): number {
  return unit === undefined ? width : width + EST.gap + MATH * textUnits(unit);
}

function termItem(term: Term, facts: FormulaFacts): Item {
  if (!isObject(term)) {
    if (isOperator(term)) return { w: MATH * textUnits(term) + EST.operator, h: 0, op: true };
    return { w: MATH * textUnits(term), h: EST.height, op: false };
  }
  let w = 0;
  let h: number = EST.height;
  switch (formOf(term)) {
    case "text":
      w = withUnit(MATH * textUnits(term.text ?? "") + scriptWidth(term), term.unit);
      h = scriptHeight(term);
      break;
    case "symbol": {
      const symbol = MATH * textUnits(term.sym ?? "") + scriptWidth(term);
      const values = (term.id !== undefined ? (facts.looks.get(term.id) ?? []) : []).map((value) => withUnit(MATH * textUnits(value), term.unit));
      w = Math.max(symbol, ...values);
      h = scriptHeight(term);
      break;
    }
    case "fraction": {
      const num = rowExtent(term.num ?? [], facts);
      const den = rowExtent(term.den ?? [], facts);
      w = Math.max(num.w, den.w) + EST.bar;
      h = num.h + den.h + EST.bar;
      break;
    }
    case "group": {
      const row = rowExtent(term.terms ?? [], facts);
      w = row.w + (term.paren === true ? EST.paren : 0);
      h = row.h + (term.paren === true ? EST.parenHeight : 0);
      break;
    }
    default:
      break;
  }
  if (term.result === true) {
    w += EST.result;
    h += EST.resultHeight;
  }
  if (term.id !== undefined && facts.marked.has(term.id)) w += EST.mark;
  return { w, h, op: false };
}

function rowItems(terms: readonly Term[], facts: FormulaFacts): Item[] {
  return terms.map((term) => termItem(term, facts));
}

function extentOf(items: readonly Item[]): Extent {
  let w = 0;
  let h = 0;
  items.forEach((item, i) => {
    w += item.w;
    h = Math.max(h, item.h);
    const next = items[i + 1];
    if (next && !item.op && !next.op) w += EST.between;
  });
  return { w, h };
}

export function rowExtent(terms: readonly Term[], facts: FormulaFacts): Extent {
  return extentOf(rowItems(terms, facts));
}

export interface LineExtent extends Extent {
  left: number | null;
  right: number;
}

export function lineExtent(terms: readonly Term[], facts: FormulaFacts): LineExtent {
  const items = rowItems(terms, facts);
  const whole = extentOf(items);
  const at = terms.findIndex((term) => typeof term === "string" && EQUALS.has(term));
  if (at < 0) return { ...whole, left: null, right: whole.w };
  const left = extentOf(items.slice(0, at));
  return { ...whole, left: left.w, right: whole.w - left.w };
}

export interface FormulaSize {
  width: number;
  height: number;
  labels: number;
  math: number;
  top: number;
}

export interface SizeOptions {
  runtime: boolean;
  titles: readonly string[];
  illustrative: boolean;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formulaSize(content: FormulaContent, steps: readonly StepFacts[], options: SizeOptions): FormulaSize {
  const facts = formulaFacts(content, steps);
  const extents = content.lines.map((line) => lineExtent(line.terms, facts));
  const equals = content.align === "equals" && extents.some((extent) => extent.left !== null);
  const math = equals ? Math.max(0, ...extents.map((e) => e.left ?? 0)) + Math.max(0, ...extents.filter((e) => e.left !== null).map((e) => e.right)) : Math.max(0, ...extents.map((e) => e.w));
  const longestLabel = Math.max(0, ...[...facts.labels.values()].flat().map(textUnits));
  const labels = facts.labels.size > 0 ? longestLabel + EST.label : 0;
  const bar = content.lines.some((line) => facts.marked.has(line.id)) ? EST.markBar : 0;
  const badge = Math.max(0, ...[...facts.badges.values()].map((values) => EST.badge + Math.max(...values.map(textUnits)) + EST.badge));
  const callout = facts.callouts ? EST.callout : 0;
  const longest = Math.max(0, ...options.titles.map((title) => [...title].length));
  let top = options.titles.length === 0 ? 0 : longest <= 60 ? EST.band : EST.bandLong;
  if (options.illustrative) top = Math.max(top, EST.band);
  let width = EST.margin + labels + bar + math + badge + callout + (options.runtime ? EST.side : 0);
  if (options.runtime && options.illustrative) width = Math.max(width, EST.chipChar * longest + EST.chipWidth + EST.side);
  const lines = extents.reduce((sum, e) => sum + e.h, 0) + EST.lineGap * Math.max(0, extents.length - 1);
  const height = EST.margin + lines + (options.runtime ? EST.vertical + top : 0);
  return { width: round(width), height: round(height), labels: round(labels), math: round(math), top };
}
