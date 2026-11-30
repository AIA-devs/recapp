import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { Shape, ViewAt } from "../../core/template.js";
import type { ChecklistEngine } from "./engine.js";
import type { ChecklistFrame } from "./frame.js";
import { BOX, type ChecklistLayout } from "./layout.js";
import type { Result } from "./limits.js";
import type { ChecklistModel } from "./model.js";
import type { ChecklistState } from "./state.js";

export const RESULT_TEXT: Readonly<Record<Result, string>> = { done: "done", partly: "partly done", "not-done": "not done", changed: "done differently", dropped: "dropped" };

function plainLabel(state: AnyState, id: string): string {
  return state.objects.get(id)?.label ?? id;
}

export function checklistLabel(model: ChecklistModel, id: string, state: AnyState): string {
  const link = model.link(id);
  return link ? `${plainLabel(state, link.ask)} → ${plainLabel(state, link.work)}` : plainLabel(state, id);
}

function definitionOf(model: ChecklistModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.definition(id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function riskRelations(model: ChecklistModel, id: string, at: SelectionAt): Relation[] {
  return model.risksAbout(id).filter((risk) => at.drawn.has(risk)).map((risk): Relation => ({ role: "has-risk", id: risk, label: at.label(risk) }));
}

function detailSentences(details: readonly string[]): string[] {
  return details.map((detail) => `Detail: ${detail}`);
}

export function drawnOutcome(model: ChecklistModel, id: string, state: ChecklistState): string | null {
  return (state.lasting.results.get(id) ?? null) !== null ? model.outcome(id) : null;
}

function askFacts(model: ChecklistModel, id: string, at: SelectionAt, state: ChecklistState): ItemFacts {
  const result = state.lasting.results.get(id) ?? null;
  const outcome = drawnOutcome(model, id, state);
  const details = model.details(id);
  const relations: Relation[] = model
    .linksOfAsk(id)
    .filter((link) => at.drawn.has(link.work))
    .map((link): Relation => ({ role: "answered-by", id: link.work, label: at.label(link.work), via: link.id }));
  relations.push(...riskRelations(model, id, at));
  const inline = [`Result: ${result === null ? "not judged yet" : RESULT_TEXT[result]}.`, ...(outcome !== null ? [`Outcome: ${outcome}`] : []), ...detailSentences(details)];
  return { type: "ask", noun: "Asked item", ...definitionOf(model, id), extra: { details, result, outcome }, inline, relations };
}

function workFacts(model: ChecklistModel, id: string, at: SelectionAt): ItemFacts {
  const details = model.details(id);
  const relations: Relation[] = model
    .linksOfWork(id)
    .filter((link) => at.drawn.has(link.ask))
    .map((link): Relation => ({ role: "answers", id: link.ask, label: at.label(link.ask), via: link.id }));
  relations.push(...riskRelations(model, id, at));
  const inline = [...(model.unasked(id) ? ["Not asked for."] : []), ...detailSentences(details)];
  return { type: "work", noun: "Work item", ...definitionOf(model, id), extra: { details, answers: [...(model.workItem(id)?.answers ?? [])] }, inline, relations };
}

function riskFacts(model: ChecklistModel, id: string, at: SelectionAt): ItemFacts {
  const details = model.details(id);
  const level = model.level(id);
  const relations = model
    .about(id)
    .filter((target) => at.drawn.has(target))
    .map((target): Relation => ({ role: "about", id: target, label: at.label(target) }));
  const inline = [...(level !== null ? [`Level: ${level}.`] : []), ...detailSentences(details)];
  return { type: "risk", noun: "Risk", ...definitionOf(model, id), extra: { details, level, about: [...(model.risk(id)?.about ?? [])] }, inline, relations };
}

function linkFacts(model: ChecklistModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const link = model.link(id);
  if (!link) return undefined;
  const relations: Relation[] = [];
  if (at.drawn.has(link.ask)) relations.push({ role: "from", id: link.ask, label: at.label(link.ask) });
  if (at.drawn.has(link.work)) relations.push({ role: "to", id: link.work, label: at.label(link.work) });
  const sentences = relations.length > 0 ? [relations.map((relation) => `${relation.role === "from" ? "From" : "To"}: ${relation.label}.`).join(" ")] : [];
  return { type: "link", noun: "Link", extra: { from: link.ask, to: link.work }, told: ["from", "to"], relations, sentences };
}

export function checklistOrder(model: ChecklistModel, drawn: ReadonlySet<string>): string[] {
  return [...model.asks, ...model.work, ...model.risks, ...model.links.map((link) => link.id)].filter((id) => drawn.has(id));
}

export function checklistSelection(engine: ChecklistEngine): SelectionSource<ChecklistFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => checklistOrder(model, drawn),
    label: (id, state) => checklistLabel(model, id, state),
    lead: (step) => `Checklist at this step: ${engine.state(step).moment.tally.text}.`,
    facts: (id, at) => {
      const state = at.state as ChecklistState;
      switch (model.kindOf(id)) {
        case "ask":
          return askFacts(model, id, at, state);
        case "work":
          return workFacts(model, id, at);
        case "risk":
          return riskFacts(model, id, at);
        case "link":
          return linkFacts(model, id, at);
        default:
          return undefined;
      }
    },
  };
}

export function checklistShapes(engine: ChecklistEngine, layout: ChecklistLayout, at: ViewAt<ChecklistFrame>): Shape[] {
  const state = engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
  const out: Shape[] = [];
  for (const [id, link] of layout.links) if (state.drawn.has(id)) out.push({ id, form: "line", points: link.points, areas: [] });
  for (const [id, item] of layout.items) if (state.drawn.has(id)) out.push({ id, form: "body", rect: item.rect, radius: BOX.radius });
  return out;
}
