import type { Measure } from "../../core/template.js";
import type { Point, Rect } from "../../layout/geometry.js";
import { AnFacts, type StepFacts } from "./facts.js";
import type { FigureName } from "./limits.js";
import type { MathBox, MathRow } from "./math.js";
import { L, realMetrics } from "./metrics.js";
import { skeletonOf, U, type Skeleton } from "./sizes.js";
import type { AnInstance } from "./state.js";

export const RADIUS = { card: 12, body: 9, ghost: 8, term: 4 } as const;

export interface FigureLine {
  id: string;
  name: FigureName;
  rect: Rect;
  baseline: number;
  opX: number;
  captionX: number;
  right: number;
}

export interface PartBox {
  id: string;
  rect: Rect;
  labelX: number;
  labelY: number;
  subY: number;
  lines: FigureLine[];
  width: number;
}

export interface RuleBox {
  rect: Rect;
  caption: Rect | null;
  bar: Rect | null;
  symbolic: { row: MathRow; origin: Point };
  evaluated: { row: MathRow; origin: Point } | null;
  badge: Point;
}

export interface ReadoutBox {
  id: string;
  rect: Rect;
  labelY: number;
  valueY: number;
  right: number;
  opX: number | null;
}

export interface DecisionBox {
  rect: Rect;
  labelY: number;
  outcomeY: number;
  subY: number;
}

export interface Arrow {
  a: Point;
  b: Point;
}

export interface AnLayout {
  sk: Skeleton;
  size: { width: number; height: number };
  card: Rect;
  title: Rect;
  parts: Map<string, PartBox>;
  figures: Map<string, Rect>;
  rule: RuleBox | null;
  terms: Map<string, Rect>;
  readouts: Map<string, ReadoutBox>;
  across: Arrow | null;
  down: Arrow | null;
  decision: DecisionBox | null;
  ghosts: Map<string, Rect>;
  captions: { name: FigureName; text: string }[];
  margin: number;
}

function px(value: number): number {
  return value * L;
}

function termRect(box: MathBox, origin: Point): Rect {
  return { x: origin.x + px(box.x), y: origin.y + px(box.y), width: px(box.w), height: px(box.h) };
}

export function layoutAnatomy(instance: AnInstance, facts: AnFacts, measure: Measure): AnLayout {
  const model = instance.model;
  const sk = skeletonOf(instance, facts, realMetrics(measure));
  const cardW = px(sk.card.w);
  const cardH = px(sk.card.h);
  const card: Rect = { x: 0, y: 0, width: cardW, height: cardH };
  const title: Rect = { x: 0, y: 0, width: cardW, height: px(U.title) };
  const x0 = px(1.2);
  const inner = cardW - 2 * x0;
  let y = px(U.title + U.pad);
  const parts = new Map<string, PartBox>();
  const figures = new Map<string, Rect>();
  if (sk.part) {
    const part = sk.part;
    model.parts.forEach((id, i) => {
      const rect: Rect = { x: x0 + i * (px(part.w) + px(1.2)), y, width: px(part.w), height: px(part.h) };
      const labelY = rect.y + px(U.pad);
      const subY = labelY + px(U.line);
      let top = subY + (part.sublabel ? px(U.line) : 0);
      const lines: FigureLine[] = part.lines.map((name) => {
        const line: Rect = { x: rect.x, y: top, width: rect.width, height: px(U.line) };
        top += px(U.line);
        const figure = model.figureIds(id)[["amount", "price", "value"].indexOf(name)] as string;
        figures.set(figure, line);
        return { id: figure, name, rect: line, baseline: line.y + line.height / 2, opX: rect.x + px(1.2), captionX: rect.x + px(1.2 + U.glyph), right: rect.x + rect.width - px(1.2) };
      });
      for (const name of ["amount", "price", "value"] as const) {
        const figure = model.figureIds(id)[["amount", "price", "value"].indexOf(name)] as string;
        if (!figures.has(figure)) figures.set(figure, { x: rect.x, y: top, width: rect.width, height: px(U.line) });
      }
      parts.set(id, { id, rect, labelX: rect.x + px(1.2), labelY, subY, lines, width: rect.width });
    });
    y += px(part.h + U.pad);
  }
  let rule: RuleBox | null = null;
  const terms = new Map<string, Rect>();
  if (sk.rule) {
    const r = sk.rule;
    const rect: Rect = { x: x0, y, width: px(r.w), height: px(r.h) };
    const caption: Rect | null = r.caption > 0 ? { x: x0 + px(r.bar), y, width: px(r.text), height: px(U.line) } : null;
    const rowsX = x0 + px(r.bar);
    const symbolic = { row: r.symbolic, origin: { x: rowsX + px(r.symbolicAt), y: y + px(r.caption) } };
    const evaluated = r.evaluated ? { row: r.evaluated, origin: { x: rowsX + px(r.evaluatedAt), y: y + px(r.caption + r.symbolic.h + U.bar) } } : null;
    for (const [id, box] of r.symbolic.boxes) terms.set(id, termRect(box, symbolic.origin));
    rule = { rect, caption, bar: r.bar > 0 ? { x: x0, y: y + px(r.caption), width: px(r.bar), height: rect.height - px(r.caption) } : null, symbolic, evaluated, badge: { x: rect.x + rect.width, y: caption ? caption.y + caption.height / 2 : rect.y } };
    y += px(r.h + U.pad);
  }
  const readouts = new Map<string, ReadoutBox>();
  let across: Arrow | null = null;
  let down: Arrow | null = null;
  if (sk.readouts) {
    let x = x0;
    const order = [model.storedId, model.totalId, model.thresholdId].filter((id): id is string => id !== null);
    order.forEach((id, i) => {
      const item = sk.readouts?.items.get(id);
      if (!item) return;
      const rect: Rect = { x, y, width: px(item.w), height: px(item.h) };
      readouts.set(id, { id, rect, labelY: y + px(0.9), valueY: y + px(2.9), right: rect.x + rect.width - px(1.2), opX: id === model.thresholdId ? rect.x + px(1.2) : null });
      x += px(item.w) + px(1.2) + (i === 0 && sk.readouts?.arrow ? px(U.arrow) : 0);
    });
    const stored = model.storedId !== null ? readouts.get(model.storedId) : undefined;
    const total = model.totalId !== null ? readouts.get(model.totalId) : undefined;
    if (stored && total) {
      const mid = stored.rect.y + stored.rect.height / 2;
      across = { a: { x: stored.rect.x + stored.rect.width + px(0.5), y: mid }, b: { x: total.rect.x - px(0.5), y: mid } };
    }
    y += px(sk.readouts.h);
    if (sk.decision) y += px(U.pad);
  }
  let decision: DecisionBox | null = null;
  if (sk.decision && model.decision) {
    const rect: Rect = { x: x0, y, width: inner, height: px(sk.decision.h) };
    decision = { rect, labelY: rect.y + px(U.pad), outcomeY: rect.y + px(U.pad + U.line), subY: rect.y + px(U.pad + 2 * U.line) };
    const anchor = (model.totalId !== null ? readouts.get(model.totalId) : undefined) ?? (model.storedId !== null ? readouts.get(model.storedId) : undefined);
    if (sk.readouts && anchor) {
      const x = anchor.rect.x + anchor.rect.width / 2;
      down = { a: { x, y: y - px(U.pad) }, b: { x, y } };
    }
  }
  const ghosts = new Map<string, Rect>();
  const height = px(sk.picture.h);
  if (sk.ghostColumn) {
    const x = cardW + px(U.ghostGap);
    let cursor = 0;
    for (const id of model.ghosts) {
      const dim = sk.ghosts.get(id);
      const def = model.ghostDefs.get(id);
      if (!dim || !def) continue;
      const of = parts.get(def.of)?.rect ?? readouts.get(def.of)?.rect ?? (def.of === model.decisionId ? decision?.rect : undefined);
      const want = of ? of.y + of.height / 2 - px(dim.h) / 2 : cursor;
      const top = Math.max(want, cursor);
      ghosts.set(id, { x, y: top, width: px(dim.w), height: px(dim.h) });
      cursor = top + px(dim.h) + px(U.ghostGap);
    }
    const bottom = Math.max(0, ...[...ghosts.values()].map((rect) => rect.y + rect.height));
    const over = bottom - height;
    if (over > 0) for (const [id, rect] of ghosts) ghosts.set(id, { ...rect, y: Math.max(0, rect.y - over) });
  }
  const captions = sk.part ? sk.part.lines.map((name) => ({ name, text: model.caption(name) })) : [];
  return { sk, size: { width: px(sk.picture.w), height }, card, title, parts, figures, rule, terms, readouts, across, down, decision, ghosts, captions, margin: px(sk.margin) };
}

export interface LayoutInput {
  instance: AnInstance;
  steps: readonly StepFacts[];
  measure: Measure;
}

export function layoutOf(input: LayoutInput): AnLayout {
  return layoutAnatomy(input.instance, new AnFacts(input.instance.model, input.steps), input.measure);
}
