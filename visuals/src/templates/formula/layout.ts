import type { Measure } from "../../core/template.js";
import type { Rect } from "../../layout/geometry.js";
import { badgeWidthFor } from "../../render/facts.js";
import type { TextStyle } from "../../render/fonts.js";
import { formOf, formulaFacts, isObject, type Form, type StepFacts } from "./facts.js";
import { L, mathColumn, sizeLine, U, type Ctx, type Node, type PieceSize, type RowSize } from "./size.js";
import type { FormulaContent } from "./types.js";

export { L, MATH_PX, SCRIPT_PX } from "./size.js";

export const LABEL_STYLE: TextStyle = { size: L, weight: 500, family: "sans", line: 17 };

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


export function layoutFormula(content: FormulaContent, steps: readonly StepFacts[], measure: Measure): FormulaGeo {
  const facts = formulaFacts(content, steps);
  const ctx: Ctx = { measure, facts };
  const sized = content.lines.map((line) => sizeLine(ctx, line));
  const column = mathColumn(sized, content.align);
  const mathWidth = column.width;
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
    const x = mathX + column.start(entry);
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
