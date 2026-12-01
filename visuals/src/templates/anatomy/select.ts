import type { AnyState, ItemFacts, Relation } from "../../core/selection.js";
import type { ObjectState } from "../../core/state.js";
import type { Rect, Shape } from "../../core/template.js";
import { quote } from "../../core/words.js";
import { OP_GLYPH } from "./limits.js";
import { RADIUS, type AnLayout } from "./layout.js";
import type { AnModel } from "./model.js";
import { formOf, linearRow, linearTerm } from "./terms.js";
import type { AnInstance, AnLasting } from "./state.js";

export interface FactsContext {
  step: number;
  objects: ReadonlyMap<string, ObjectState>;
  drawn: ReadonlySet<string>;
  prevDrawn: ReadonlySet<string> | null;
}

export const TYPE_WORDS = { whole: "Whole", part: "Part", figure: "Figure", rule: "Rule", term: "Term", stored: "Stored value", total: "Total", threshold: "Threshold", decision: "Decision", ghost: "Ghost" } as const;

function stateOf(ctx: { objects: ReadonlyMap<string, ObjectState> }, id: string): ObjectState | undefined {
  return ctx.objects.get(id);
}

export function labelOfIn(model: AnModel, instance: AnInstance, objects: ReadonlyMap<string, ObjectState>, step: number, id: string): string {
  const object = model.get(id);
  if (!object) return id;
  if (object.kind === "figure") return `${objects.get(object.part ?? "")?.label ?? object.part ?? id}, ${model.caption(object.field ?? "value")}`;
  if (object.kind === "term") return termText(model, instance, objects, step, id, false);
  if (object.kind === "rule") return objects.get(id)?.label ?? "rule";
  return objects.get(id)?.label ?? id;
}

function hiddenIn(objects: ReadonlyMap<string, ObjectState>): (id: string) => boolean {
  return (id) => objects.get(id)?.hidden === true;
}

function termText(model: AnModel, instance: AnInstance, objects: ReadonlyMap<string, ObjectState>, step: number, id: string, evaluated: boolean): string {
  const info = model.term(id);
  if (!info) return id;
  return linearTerm(info.term, { hidden: hiddenIn(objects), figureText: figureOption(instance.lasting(step), evaluated) });
}

function figureOption(lasting: AnLasting, evaluated: boolean): (term: { figure?: string | undefined }) => string | null | undefined {
  return (term) => (evaluated && term.figure !== undefined ? (lasting.texts.get(term.figure) ?? null) : undefined);
}

export function ruleMath(model: AnModel, instance: AnInstance, objects: ReadonlyMap<string, ObjectState>, step: number): { math: string; evaluated: string | null } {
  const rule = model.rule;
  if (!rule) return { math: "", evaluated: null };
  const lasting = instance.lasting(step);
  const hidden = hiddenIn(objects);
  const math = linearRow(rule.terms, { hidden, figureText: figureOption(lasting, false) });
  if (!lasting.evaluated.has(rule.id)) return { math, evaluated: null };
  const row = linearRow(rule.terms, { hidden, figureText: figureOption(lasting, true) });
  const total = model.totalId === null ? "" : ` = ${lasting.texts.get(model.totalId) ?? "—"}`;
  return { math, evaluated: `${row}${total}` };
}

function previousText(instance: AnInstance, ctx: FactsContext, id: string): string | null {
  if (!ctx.prevDrawn?.has(id) || !ctx.drawn.has(id)) return null;
  const before = instance.text(ctx.step - 1, id);
  return before !== null && before !== instance.text(ctx.step, id) ? before : null;
}

function relations(model: AnModel, ctx: FactsContext, label: (id: string) => string, ids: readonly (string | null)[], role: string): Relation[] {
  return ids.filter((id): id is string => id !== null && ctx.drawn.has(id) && model.owns(id)).map((id) => ({ role, id, label: label(id) }));
}

type Ref = { file: string; line?: number | undefined; symbol?: string | undefined };

interface Plain {
  note?: string;
  ref?: readonly Ref[];
  data?: Readonly<Record<string, string | number | boolean>>;
}

function plain(def: { note?: string | undefined; ref?: Ref[] | undefined; data?: Record<string, string | number | boolean> | undefined } | undefined): Plain {
  const out: Plain = {};
  if (def?.note !== undefined) out.note = def.note;
  if (def?.ref !== undefined) out.ref = def.ref;
  if (def?.data !== undefined) out.data = def.data;
  return out;
}

export function anatomyFacts(model: AnModel, instance: AnInstance, id: string, ctx: FactsContext, label: (id: string) => string): ItemFacts | undefined {
  const object = model.get(id);
  if (!object) return undefined;
  const lasting = instance.lasting(ctx.step);
  const text = (key: string): string | null => lasting.texts.get(key) ?? null;
  const shown = (value: string | null): string => value ?? "—";
  switch (object.kind) {
    case "whole": {
      const parts = model.parts.filter((part) => ctx.drawn.has(part));
      const contains = [...relations(model, ctx, label, parts, "contains"), ...relations(model, ctx, label, [model.ruleId, model.storedId, model.totalId, model.thresholdId, model.decisionId], "contains")];
      return { type: "whole", noun: TYPE_WORDS.whole, ...plain(model.whole), extra: { parts: [...model.parts] }, sentences: parts.length > 0 ? [`Parts: ${parts.map(label).join(", ")}`] : [], told: ["contains"], relations: contains };
    }
    case "part": {
      const def = model.partDefs.get(id);
      const [amount, price, value] = model.figureIds(id) as [string, string, string];
      const caption = (name: "amount" | "price" | "value", figure: string) => (text(figure) === null ? `no ${model.caption(name)}` : `${model.caption(name)} ${shown(text(figure))}`);
      return {
        type: "part",
        noun: TYPE_WORDS.part,
        ...plain(def),
        extra: { amount: text(amount), price: text(price), value: text(value) },
        where: [`in ${quote(label(model.wholeId))}`],
        inline: [[caption("amount", amount), caption("price", price), caption("value", value)].join(", ")],
        told: ["inside"],
        relations: relations(model, ctx, label, [model.wholeId], "inside"),
      };
    }
    case "figure": {
      const previous = previousText(instance, ctx, id);
      const value = text(id);
      return {
        type: "figure",
        noun: TYPE_WORDS.figure,
        extra: { part: object.part, field: object.field, value, ...(previous !== null ? { previous } : {}) },
        inline: [shown(value)],
        sentences: previous !== null ? [`Before this step: ${previous}`] : [],
        relations: relations(model, ctx, label, [object.part], "figure-of"),
      };
    }
    case "rule": {
      const math = ruleMath(model, instance, ctx.objects, ctx.step);
      return {
        type: "rule",
        noun: TYPE_WORDS.rule,
        ...plain(model.rule ?? undefined),
        extra: { math: math.math, evaluated: math.evaluated },
        inline: [math.math],
        sentences: [math.evaluated !== null ? `Evaluated at this step: ${math.evaluated}` : "Not evaluated at this step"],
        relations: relations(model, ctx, label, [model.wholeId], "inside"),
      };
    }
    case "term": {
      const info = model.term(id);
      const term = info?.term;
      const figure = term?.figure ?? null;
      const form = term ? formOf(term) : "text";
      const stands = figure !== null && ctx.drawn.has(figure) ? `Stands for figure ${quote(label(figure))} (id ${figure}), ${shown(text(figure))} at this step` : figure !== null ? `Stands for figure ${quote(figure)}` : null;
      return {
        type: "term",
        noun: TYPE_WORDS.term,
        ...plain(term),
        extra: { form, math: termText(model, instance, ctx.objects, ctx.step, id, false), figure },
        where: [`in rule ${quote(label(model.ruleId ?? ""))}`],
        sentences: stands !== null ? [stands] : [],
        told: ["inside", "stands-for"],
        relations: [...relations(model, ctx, label, [info?.parent ?? model.ruleId], "inside"), ...relations(model, ctx, label, [figure], "stands-for")],
      };
    }
    case "stored":
    case "total": {
      const previous = previousText(instance, ctx, id);
      const def = object.kind === "stored" ? model.content.stored : model.content.total;
      return {
        type: object.kind,
        noun: TYPE_WORDS[object.kind],
        ...plain(def),
        extra: { value: text(id), ...(previous !== null ? { previous } : {}) },
        inline: [shown(text(id))],
        sentences: previous !== null ? [`Before this step: ${previous}`] : [],
        relations: relations(model, ctx, label, [model.wholeId], "inside"),
      };
    }
    case "threshold": {
      const def = model.threshold;
      const op = def?.op ?? ">=";
      const status = stateOf(ctx, id)?.status ?? "idle";
      const verdict = status === "ok" ? "met" : status === "error" ? "not met" : status === "off" ? "not checked" : null;
      const previous = previousText(instance, ctx, id);
      const sentences = [verdict === "met" ? "Met at this step" : verdict === "not met" ? "Not met at this step" : verdict === "not checked" ? "Not checked at this step" : null, previous !== null ? `Before this step: ${previous}` : null].filter((entry): entry is string => entry !== null);
      return {
        type: "threshold",
        noun: TYPE_WORDS.threshold,
        ...plain(def ?? undefined),
        extra: { value: text(id), op, verdict, ...(previous !== null ? { previous } : {}) },
        inline: [`The total must be ${OP_GLYPH[op]} ${shown(text(id))}`],
        sentences,
        told: ["compares"],
        relations: [...relations(model, ctx, label, [model.wholeId], "inside"), ...relations(model, ctx, label, [model.totalId], "compares")],
      };
    }
    case "decision": {
      const outcomeId = lasting.outcomes.get(id) ?? null;
      const outcome = outcomeId === null ? undefined : model.outcome(outcomeId);
      const list = model.outcomes.map((entry) => entry.label);
      return {
        type: "decision",
        noun: TYPE_WORDS.decision,
        ...plain(model.decision ?? undefined),
        extra: { outcome: outcomeId, outcomes: model.outcomes.map((entry) => ({ id: entry.id, label: entry.label, sublabel: entry.sublabel ?? null })) },
        inline: [outcome ? `${outcome.label}${outcome.sublabel !== undefined ? `, ${outcome.sublabel}` : ""}` : "No outcome yet"],
        sentences: [`Possible outcomes: ${list.join("; ")}`],
        relations: relations(model, ctx, label, [model.wholeId], "inside"),
      };
    }
    case "ghost": {
      const def = model.ghostDefs.get(id);
      const of = def?.of ?? "";
      const word = model.kindOf(of) === "part" ? "part" : model.kindOf(of) === "decision" ? "decision" : "total";
      return {
        type: "ghost",
        noun: TYPE_WORDS.ghost,
        ...plain(def),
        extra: { of },
        where: [`beside ${word} ${quote(label(of))}: what would have happened otherwise, not what happened`],
        told: ["beside"],
        relations: relations(model, ctx, label, [of], "beside"),
      };
    }
  }
}

export function anatomyOrder(model: AnModel, drawn: ReadonlySet<string>): string[] {
  return [model.wholeId, ...model.parts, ...(model.ruleId !== null ? [model.ruleId] : []), ...model.terms.map((info) => info.id), ...[model.storedId, model.totalId, model.thresholdId, model.decisionId].filter((id): id is string => id !== null), ...model.ghosts].filter((id) => drawn.has(id));
}

export function anatomyRegion(layout: AnLayout, model: AnModel, id: string): Rect | undefined {
  const object = model.get(id);
  if (!object) return undefined;
  switch (object.kind) {
    case "whole":
      return layout.card;
    case "part":
      return layout.parts.get(id)?.rect;
    case "figure":
      return layout.figures.get(id);
    case "rule":
      return layout.rule?.rect;
    case "term":
      return layout.terms.get(id);
    case "stored":
    case "total":
    case "threshold":
      return layout.readouts.get(id)?.rect;
    case "decision":
      return layout.decision?.rect;
    case "ghost":
      return layout.ghosts.get(id);
  }
}

export function anatomyShapes(layout: AnLayout, model: AnModel, drawn: ReadonlySet<string>, place: (rect: Rect) => Rect, k = 1): Shape[] {
  const out: Shape[] = [];
  for (const id of model.index.ids()) {
    if (!drawn.has(id)) continue;
    const object = model.get(id);
    const rect = anatomyRegion(layout, model, id);
    if (!object || !rect) continue;
    if (object.kind === "figure") out.push({ id, form: "inset", rect: place(rect) });
    else if (object.kind === "term") out.push({ id, form: "body", rect: place({ x: rect.x - 2, y: rect.y - 2, width: rect.width + 4, height: rect.height + 4 }), radius: RADIUS.term * k });
    else out.push({ id, form: "body", rect: place(rect), radius: (object.kind === "whole" ? RADIUS.card : object.kind === "ghost" ? RADIUS.ghost : object.kind === "rule" ? 6 : RADIUS.body) * k });
  }
  return out;
}

export function anatomyLabel(model: AnModel, instance: AnInstance, state: AnyState, id: string): string {
  return labelOfIn(model, instance, state.objects, state.index, id);
}
