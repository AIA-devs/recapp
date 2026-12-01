import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { ObjectState } from "../../core/state.js";
import type { Rect, Shape, ViewAt } from "../../core/template.js";
import type { FormulaEngine } from "./engine.js";
import type { FormulaFrame } from "./frame.js";
import type { FormulaGeo } from "./layout.js";
import { rowText, symbolText, termText, valueOf, type Reading } from "./linear.js";
import type { FormulaModel } from "./model.js";
import type { FormulaLasting, FormulaState } from "./state.js";

export interface HeldState {
  objects: ReadonlyMap<string, ObjectState>;
  lasting: FormulaLasting;
  visible: ReadonlySet<string>;
}

export function readingOf(state: HeldState): Reading {
  return { puts: state.lasting.puts, strikes: state.lasting.strikes, shown: (id) => state.visible.has(id) };
}

export function lineMath(model: FormulaModel, id: string, state: HeldState): string {
  return rowText(model.line(id)?.terms ?? [], readingOf(state));
}

export function termMath(model: FormulaModel, id: string, state: HeldState): string {
  const term = model.term(id);
  return term === undefined ? "" : (termText(term, { ...readingOf(state), shown: (other) => other === id || state.visible.has(other) }) ?? "");
}

export function formulaLabel(model: FormulaModel, id: string, state: HeldState): string {
  const own = state.objects.get(id);
  if (model.kindOf(id) === "line") return own?.label ?? `line ${String(model.lineNumber(id))}`;
  return termMath(model, id, state);
}

function definitionOf(model: FormulaModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.definition(id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function lineFacts(model: FormulaModel, id: string, at: SelectionAt, state: HeldState): ItemFacts {
  const math = lineMath(model, id, state);
  const relations: Relation[] = model
    .topTerms(id)
    .filter((term) => at.drawn.has(term))
    .map((term): Relation => ({ role: "contains", id: term, label: at.label(term) }));
  return { type: "line", noun: "Line", ...definitionOf(model, id), extra: { math }, lead: [math], relations };
}

function termFacts(model: FormulaModel, id: string, at: SelectionAt, state: HeldState): ItemFacts | undefined {
  const object = model.get(id);
  const term = model.term(id);
  if (!object || !term) return undefined;
  const reading = readingOf(state);
  const math = termMath(model, id, state);
  const struck = state.lasting.strikes.has(id);
  const result = term.result === true;
  const lineLabel = at.label(object.line);
  const extra: Record<string, unknown> = { form: object.form, math };
  const lead: string[] = [];
  if (object.form === "symbol") {
    const symbol = symbolText(term);
    const value = valueOf(term, reading);
    extra["symbol"] = symbol;
    extra["value"] = value;
    lead.push(value !== null ? `Symbol ${symbol}, with the value ${value} at this step` : `Symbol ${symbol}, without a value at this step`);
  }
  extra["struck"] = struck;
  extra["result"] = result;
  extra["line"] = object.line;
  if (struck) lead.push("Struck through: an assumption shown to be wrong");
  if (result) lead.push("The result of its line");
  const relations: Relation[] = [{ role: "inside", id: object.line, label: lineLabel }];
  const holder = object.containers[0];
  if (holder !== undefined && holder !== object.line && at.drawn.has(holder)) relations.push({ role: "inside", id: holder, label: at.label(holder) });
  return { type: "term", noun: "Term", ...definitionOf(model, id), where: [`in line ${JSON.stringify(lineLabel)}`], extra, lead, relations };
}

export function formulaItemFacts(model: FormulaModel, id: string, at: SelectionAt, state: HeldState): ItemFacts | undefined {
  return model.kindOf(id) === "line" ? lineFacts(model, id, at, state) : termFacts(model, id, at, state);
}

export function formulaOrder(model: FormulaModel, drawn: ReadonlySet<string>): string[] {
  return [...model.index.ids()].filter((id) => drawn.has(id));
}

export function formulaSelection(engine: FormulaEngine): SelectionSource<FormulaFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => formulaOrder(model, drawn),
    label: (id, state) => formulaLabel(model, id, state as FormulaState),
    facts: (id, at) => formulaItemFacts(model, id, at, at.state as FormulaState),
  };
}

export function formulaRegion(geo: FormulaGeo, id: string): Rect | undefined {
  return geo.terms.get(id)?.rect ?? geo.lines.get(id)?.rect;
}

export function formulaShapeList(geo: FormulaGeo, drawn: ReadonlySet<string>, place: (rect: Rect) => Rect = (rect) => rect, k = 1): Shape[] {
  const out: Shape[] = [];
  for (const [id, line] of geo.lines) if (drawn.has(id)) out.push({ id, form: "body", rect: place(line.rect), radius: 6 * k });
  for (const [id, term] of geo.terms) if (drawn.has(id)) out.push({ id, form: "body", rect: place(term.rect), radius: 4 * k });
  return out;
}

export function formulaShapes(engine: FormulaEngine, geo: FormulaGeo, at: ViewAt<FormulaFrame>): Shape[] {
  const state = engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
  return formulaShapeList(geo, state.drawn);
}
