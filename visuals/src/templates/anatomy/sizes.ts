import { layoutRow, type MathContext, type MathRow } from "./math.js";
import type { AnFacts } from "./facts.js";
import type { AnMetrics } from "./metrics.js";
import type { AnInstance } from "./state.js";
import type { FigureName } from "./limits.js";

export const U = {
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  title: 2.5,
  bar: 0.6,
  readout: 5.0,
  arrow: 2.4,
  margin: 16.6,
  side: 6.2,
  vertical: 6.0,
  bandShort: 2.9,
  bandLong: 4.5,
  chipChar: 0.55,
  chipWidth: 6.25,
  ghostGap: 1.2,
} as const;

export interface Dim {
  w: number;
  h: number;
}

export interface PartSkeleton extends Dim {
  inner: number;
  lines: FigureName[];
  sublabel: boolean;
  caption: number;
  figure: number;
}

export interface RuleSkeleton extends Dim {
  caption: number;
  symbolic: MathRow;
  evaluated: MathRow | null;
  left: number;
  symbolicAt: number;
  evaluatedAt: number;
  text: number;
  bar: number;
}

export interface ReadoutSkeleton extends Dim {
  value: number;
}

export interface Skeleton {
  part: PartSkeleton | null;
  parts: Dim;
  rule: RuleSkeleton | null;
  readouts: { items: Map<string, ReadoutSkeleton>; w: number; h: number; arrow: boolean } | null;
  decision: Dim | null;
  card: Dim & { need: number };
  ghosts: Map<string, Dim>;
  ghostColumn: Dim | null;
  margin: number;
  picture: Dim;
}

function widest(values: readonly string[], measure: (value: string) => number): number {
  return Math.max(0, ...values.map(measure));
}

export function figureWidth(instance: AnInstance, id: string, mono: (value: string) => number): number {
  let out = widest(instance.allTexts(id), mono);
  for (const [before, after] of instance.changes(id)) out = Math.max(out, mono(before) + 1.2 + mono(after));
  return out;
}

function mathContext(instance: AnInstance, facts: AnFacts, m: AnMetrics): MathContext {
  const model = instance.model;
  return {
    metrics: m,
    figureTexts: (id) => instance.allTexts(id),
    marked: (id) => facts.marked(id),
    totalTexts: model.totalId === null ? null : instance.allTexts(model.totalId),
  };
}

export function skeletonOf(instance: AnInstance, facts: AnFacts, m: AnMetrics): Skeleton {
  const model = instance.model;
  const text = (value: string) => m.text(value, "label");
  const lines = facts.lines;
  let part: PartSkeleton | null = null;
  if (model.parts.length > 0) {
    const caption = Math.max(0, ...lines.map((name) => m.text(model.caption(name), "caption")));
    const figure = Math.max(0, ...model.parts.flatMap((id) => model.figureIds(id)).map((id) => figureWidth(instance, id, (value) => m.mono(value, "figure"))));
    const sublabel = model.parts.some((id) => facts.sublabels(id).length > 0);
    let inner = 0;
    for (const id of model.parts) {
      const badge = facts.badges(id);
      const head = U.glyph + widest(facts.labels(id), (value) => m.text(value, "label")) + (badge.length > 0 ? widest(badge, (value) => m.text(value, "badge")) + 1.2 : 0);
      inner = Math.max(inner, head, widest(facts.sublabels(id), (value) => m.text(value, "sublabel")));
    }
    inner = Math.max(inner, U.glyph + caption + 1.2 + figure);
    part = { w: 2.4 + inner, h: U.pad + U.line + (sublabel ? U.line : 0) + U.line * lines.length + U.pad, inner, lines, sublabel, caption, figure };
  }
  const parts: Dim = part ? { w: part.w * model.parts.length + 1.2 * (model.parts.length - 1), h: part.h } : { w: 0, h: 0 };

  let rule: RuleSkeleton | null = null;
  if (model.rule) {
    const ctx = mathContext(instance, facts, m);
    const symbolic = layoutRow(model.rule.terms, ctx, { evaluated: false }, model.rule.id);
    const evaluated = instance.everEvaluated() ? layoutRow(model.rule.terms, ctx, { evaluated: true }, model.rule.id) : null;
    const rows = evaluated ? [symbolic, evaluated] : [symbolic];
    const left = Math.max(0, ...rows.map((row) => row.left ?? 0));
    const at = (row: MathRow) => (row.left === null ? 0 : left - row.left);
    const aligned = Math.max(...rows.map((row) => at(row) + row.w));
    const caption = model.rule.label !== undefined ? U.line : 0;
    const bar = facts.marked(model.rule.id) ? U.bar : 0;
    const textW = model.rule.label !== undefined ? widest(facts.labels(model.rule.id), (value) => m.text(value, "rule")) : 0;
    rule = {
      w: Math.max(textW, aligned) + bar,
      h: caption + symbolic.h + (evaluated ? U.bar + evaluated.h : 0),
      caption,
      symbolic,
      evaluated,
      left,
      symbolicAt: at(symbolic),
      evaluatedAt: evaluated ? at(evaluated) : 0,
      text: textW,
      bar,
    };
  }

  let readouts: Skeleton["readouts"] = null;
  const present = [model.storedId, model.totalId, model.thresholdId].filter((id): id is string => id !== null);
  if (present.length > 0) {
    const items = new Map<string, ReadoutSkeleton>();
    for (const id of present) {
      const value = figureWidth(instance, id, (text) => m.mono(text, "readoutValue"));
      const label = widest(facts.labels(id), (text) => m.text(text, "readoutLabel"));
      const w = 2.4 + Math.max(label, value) + (id === model.thresholdId ? U.glyph : 0) + (facts.hasStatus(id) ? U.glyph : 0);
      items.set(id, { w, h: U.readout, value });
    }
    const arrow = model.storedId !== null && model.totalId !== null;
    readouts = { items, w: [...items.values()].reduce((a, item) => a + item.w, 0) + 1.2 * (items.size - 1) + (arrow ? U.arrow : 0), h: U.readout, arrow };
  }

  let decision: Dim | null = null;
  if (model.decision) {
    const badge = facts.badges(model.decision.id);
    const head = widest(facts.labels(model.decision.id), (value) => m.text(value, "decisionLabel")) + (badge.length > 0 ? widest(badge, (value) => m.text(value, "badge")) + 1.2 : 0);
    const outcomes = Math.max(0, ...model.outcomes.flatMap((outcome) => [m.text(outcome.label, "outcome"), outcome.sublabel !== undefined ? m.text(outcome.sublabel, "sublabel") : 0]));
    const sub = model.outcomes.some((outcome) => outcome.sublabel !== undefined);
    decision = { w: 2.4 + U.glyph + Math.max(head, outcomes), h: U.pad + U.line + U.line + (sub ? U.line : 0) + U.pad };
  }

  const bands = [parts.h > 0 ? parts : null, rule, readouts, decision].filter((band): band is Dim => band !== null);
  const widestBand = Math.max(0, ...bands.map((band) => band.w));
  const wholeId = model.wholeId;
  const badge = facts.badges(wholeId);
  const need = U.glyph + widest(facts.labels(wholeId), text) + widest(facts.sublabels(wholeId), (value) => m.text(value, "sublabel")) + U.glyph + (badge.length > 0 ? widest(badge, (value) => m.text(value, "badge")) + 1.2 : 0) + 2.4;
  const cardW = Math.max(widestBand + 2.4, need);
  const cardH = U.title + U.pad + bands.reduce((a, band) => a + band.h, 0) + U.pad * Math.max(0, bands.length - 1) + U.pad;
  const card = { w: cardW, h: cardH, need };

  const ghosts = new Map<string, Dim>();
  for (const id of model.ghosts) {
    const labels = widest(facts.labels(id), (value) => m.text(value, "ghost"));
    const subs = widest(facts.sublabels(id), (value) => m.text(value, "ghost"));
    const word = m.text("otherwise", "ghostWord");
    ghosts.set(id, { w: 2.4 + Math.max(labels, subs, word), h: U.line * (facts.sublabels(id).length > 0 ? 3 : 2) + 2.4 });
  }
  let ghostColumn: Dim | null = null;
  if (ghosts.size > 0) {
    const list = [...ghosts.values()];
    ghostColumn = { w: U.ghostGap + Math.max(...list.map((ghost) => ghost.w)), h: list.reduce((a, ghost) => a + ghost.h, 0) + U.ghostGap * (list.length - 1) };
  }
  const margin = facts.callouts ? U.margin : 0;
  return { part, parts, rule, readouts, decision, card, ghosts, ghostColumn, margin, picture: { w: cardW + (ghostColumn?.w ?? 0) + margin, h: Math.max(cardH, ghostColumn?.h ?? 0) } };
}
