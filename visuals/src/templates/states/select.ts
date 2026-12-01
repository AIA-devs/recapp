import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { Shape, ViewAt } from "../../core/template.js";
import { quote } from "../../core/words.js";
import type { StatesEngine } from "./engine.js";
import type { StatesFrame } from "./frame.js";
import type { StatesLayout } from "./layout.js";
import type { StatesModel } from "./model.js";
import type { StatesState } from "./state.js";

export function statesLabel(model: StatesModel, id: string, state: AnyState): string {
  const own = state.objects.get(id)?.label ?? null;
  if (own !== null) return own;
  const def = model.transition(id);
  if (def) return `${state.objects.get(def.from)?.label ?? def.from} → ${state.objects.get(def.to)?.label ?? def.to}`;
  return id;
}

function definitionOf(model: StatesModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.state(id) ?? model.transition(id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function tokenSentence(item: string | undefined, tag: string | null): string {
  const who = item !== undefined ? `The token ${quote(item)}` : "The token";
  return `${who}${tag !== null ? ` (${tag})` : ""} is here now.`;
}

function stateFacts(model: StatesModel, id: string, at: SelectionAt, state: StatesState): ItemFacts {
  const relations: Relation[] = [];
  const viaLabel = (t: string) => state.objects.get(t)?.label ?? null;
  for (const t of model.leaving(id)) {
    const to = model.transition(t)?.to;
    if (to === undefined || !at.drawn.has(t) || !at.drawn.has(to)) continue;
    relations.push({ role: "leads-to", id: to, label: at.label(to), via: t, viaLabel: viaLabel(t) });
  }
  for (const t of model.entering(id)) {
    const from = model.transition(t)?.from;
    if (from === undefined || !at.drawn.has(t) || !at.drawn.has(from)) continue;
    relations.push({ role: "reached-from", id: from, label: at.label(from), via: t, viaLabel: viaLabel(t) });
  }
  const start = model.scene.start === id;
  const final = model.isFinal(id);
  const current = state.lasting.at === id;
  const inline: string[] = [];
  if (start) inline.push("Start state.");
  if (final) inline.push("Final state.");
  if (current) inline.push(tokenSentence(model.scene.item, state.lasting.tag));
  return {
    type: "state",
    noun: "State",
    ...definitionOf(model, id),
    extra: { final, start, current, tag: current ? state.lasting.tag : null },
    relations,
    inline,
  };
}

function transitionFacts(model: StatesModel, id: string, at: SelectionAt, state: StatesState): ItemFacts | undefined {
  const def = model.transition(id);
  if (!def) return undefined;
  const relations: Relation[] = [];
  if (at.drawn.has(def.from)) relations.push({ role: "from", id: def.from, label: at.label(def.from) });
  if (at.drawn.has(def.to)) relations.push({ role: "to", id: def.to, label: at.label(def.to) });
  const taken = state.moment.route.includes(id);
  const ends = relations.map((relation) => `${relation.role === "from" ? "From" : "To"}: ${relation.label}.`).join(" ");
  return {
    type: "transition",
    noun: "Transition",
    ...definitionOf(model, id),
    extra: { from: def.from, to: def.to, taken },
    relations,
    told: ["from", "to"],
    inline: taken ? ["Taken at this step."] : [],
    sentences: ends.length > 0 ? [ends] : [],
  };
}

export function statesSelection(engine: StatesEngine): SelectionSource<StatesFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => [...model.states.filter((id) => drawn.has(id)), ...model.transitions.filter((id) => drawn.has(id))],
    label: (id, state) => statesLabel(model, id, state),
    facts: (id, at) => {
      const state = at.state as StatesState;
      if (model.isState(id)) return stateFacts(model, id, at, state);
      return model.isTransition(id) ? transitionFacts(model, id, at, state) : undefined;
    },
  };
}

export function statesShapes(engine: StatesEngine, layout: StatesLayout, at: ViewAt<StatesFrame>): Shape[] {
  const state = engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
  const out: Shape[] = [];
  for (const id of engine.model.states) {
    const geo = layout.states.get(id);
    if (geo && state.drawn.has(id)) out.push({ id, form: "body", rect: geo.rect, radius: geo.radius });
  }
  for (const id of engine.model.transitions) {
    const line = layout.lines.get(id);
    if (line && state.drawn.has(id)) out.push({ id, form: "line", points: line.samples, areas: [line.plate.rect] });
  }
  return out;
}
