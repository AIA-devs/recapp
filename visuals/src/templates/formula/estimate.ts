import { uiUnits } from "../../core/text-units.js";
import type { Measure } from "../../core/template.js";
import { formulaFacts, type StepFacts } from "./facts.js";
import { EST, L, mathColumn, sizeLine, type Ctx } from "./size.js";
import type { FormulaContent } from "./types.js";

const UNITS: Measure = { width: (text, font) => textUnits(text, true) * font.size };

export function textUnits(value: string, bold = false): number {
  return uiUnits(value, bold);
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
  const ctx: Ctx = { measure: UNITS, facts };
  const sized = content.lines.map((line) => sizeLine(ctx, line));
  const math = mathColumn(sized, content.align).width / L;
  const longestLabel = Math.max(0, ...[...facts.labels.values()].flat().map((value) => textUnits(value)));
  const labels = facts.labels.size > 0 ? longestLabel + EST.label : 0;
  const bar = content.lines.some((line) => facts.marked.has(line.id)) ? EST.markBar : 0;
  const badge = Math.max(0, ...[...facts.badges.values()].map((values) => EST.badge + Math.max(...values.map((value) => textUnits(value, true))) + EST.badge));
  const callout = facts.callouts ? EST.callout : 0;
  const longest = Math.max(0, ...options.titles.map((title) => [...title].length));
  let top = options.titles.length === 0 ? 0 : longest <= 60 ? EST.band : EST.bandLong;
  if (options.illustrative) top = Math.max(top, EST.band);
  let width = EST.margin + labels + bar + math + badge + callout + (options.runtime ? EST.side : 0);
  if (options.runtime && options.illustrative) width = Math.max(width, EST.chipChar * longest + EST.chipWidth + EST.side);
  const lines = sized.reduce((sum, entry) => sum + (entry.row.a + entry.row.d) / L, 0) + EST.lineGap * Math.max(0, sized.length - 1);
  const height = EST.margin + lines + (options.runtime ? EST.vertical + top : 0);
  return { width: round(width), height: round(height), labels: round(labels), math: round(math), top };
}
