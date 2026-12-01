import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import { quote } from "../../core/words.js";
import type { TrEngine } from "./engine.js";
import type { TrFrame } from "./frame.js";
import type { TrModel } from "./model.js";
import { sign, valueText } from "./numbers.js";
import { judgementOf, type TrState } from "./state.js";

function labelOf(state: AnyState, id: string): string {
  return state.objects.get(id)?.label ?? id;
}

function definitionOf(model: TrModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.definitionOf(id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields && "ref" in fields && fields.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function ruleSentence(model: TrModel, state: TrState): string {
  const scene = model.scene;
  const stay = model.stay;
  const stayDrawn = stay !== undefined && state.drawn.has(stay.id);
  const unit = model.unit;
  const enter = model.enter;
  const mark = sign(scene.better);
  const parts = [`a value must be ${mark} the enter rail${enter ? ` (${valueText(enter.value, unit)})` : ""} to qualify`];
  if (stay && stayDrawn) parts.push(`and ${mark} the stay rail (${valueText(stay.value, unit)}) to stay qualified`);
  const end = state.lasting.carry ? "keeps the standing" : "resets the standing";
  return `Rule at this step: ${parts.join(" ")}; a failed iteration ${end}.`;
}

export function railPhrase(model: TrModel, id: string, state: AnyState): string {
  const rail = model.railById(id);
  return rail ? `rail ${quote(labelOf(state, id))} (${sign(model.scene.better)} ${valueText(rail.value, model.unit)})` : `rail ${quote(id)}`;
}

function iterationFacts(model: TrModel, id: string, at: SelectionAt, state: TrState): ItemFacts | undefined {
  const iteration = model.iterationById(id);
  const judgement = judgementOf(state, id);
  if (!iteration || !judgement) return undefined;
  const words = model.scene.standing;
  const standing = judgement.standing ? words.in : words.out;
  const unit = model.unit;
  const at0 = model.positionOf(id);
  const relations: Relation[] = [];
  const before = model.iterations[at0 - 1];
  const after = model.iterations[at0 + 1];
  if (before && at.drawn.has(before.id)) relations.push({ role: "after", id: before.id, label: at.label(before.id) });
  if (after && at.drawn.has(after.id)) relations.push({ role: "before", id: after.id, label: at.label(after.id) });
  if (judgement.applied !== null && at.drawn.has(judgement.applied)) relations.push({ role: "judged-against", id: judgement.applied, label: at.label(judgement.applied) });
  const extra: Record<string, unknown> = {
    value: iteration.value ?? null,
    failed: iteration.failed ?? null,
    unit,
    applied: judgement.applied,
    meets: judgement.meets,
    standing: judgement.standing ? "in" : "out",
    carried: judgement.carried,
  };
  const where: string[] = [];
  const lead: string[] = [];
  if (iteration.value !== undefined && judgement.applied !== null && judgement.meets !== null) {
    where.push(`${valueText(iteration.value, unit)}, judged against ${railPhrase(model, judgement.applied, at.state)}: ${judgement.meets ? "meets it" : "does not meet it"}`);
    lead.push(`Standing after it: ${standing}`);
  } else {
    where.push(`failed, ${quote(iteration.failed ?? "")}`);
    lead.push(`The standing was ${judgement.carried === "kept" ? "kept" : "reset"}: ${standing}`);
  }
  return { type: "iteration", noun: "Iteration", ...definitionOf(model, id), extra, where, lead, told: ["judged-against"], relations };
}

function railFacts(model: TrModel, id: string, at: SelectionAt, state: TrState): ItemFacts | undefined {
  const rail = model.railById(id);
  if (!rail) return undefined;
  const plotted = model.iterations.slice(0, state.lasting.plotted);
  const applies = plotted.filter((iteration) => judgementOf(state, iteration.id)?.applied === id);
  const relations: Relation[] = applies.map((iteration) => ({ role: "applies-at", id: iteration.id, label: at.label(iteration.id) }));
  const unit = model.unit;
  return {
    type: "rail",
    noun: "Rail",
    ...definitionOf(model, id),
    extra: { role: rail.role, value: rail.value, unit, appliesAt: applies.map((iteration) => iteration.id) },
    where: [`the ${rail.role} rail: ${sign(model.scene.better)} ${valueText(rail.value, unit)}`],
    lead: [applies.length > 0 ? `Applied at this step to: ${applies.map((iteration) => at.label(iteration.id)).join(", ")}` : "Not applied to any plotted iteration at this step"],
    told: ["applies-at"],
    relations,
  };
}

function ghostFacts(model: TrModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const ghost = model.ghostById(id);
  if (!ghost) return undefined;
  return {
    type: "ghost",
    noun: "Ghost",
    ...definitionOf(model, id),
    extra: { of: ghost.of },
    where: [`beside iteration ${quote(at.label(ghost.of))}: what would have happened otherwise, not what happened`],
    told: ["beside"],
    relations: at.drawn.has(ghost.of) ? [{ role: "beside", id: ghost.of, label: at.label(ghost.of) }] : [],
  };
}

export function trOrder(model: TrModel, drawn: ReadonlySet<string>): string[] {
  return [...model.rails.map((rail) => rail.id), ...model.iterations.map((iteration) => iteration.id), ...model.ghosts.map((ghost) => ghost.id)].filter((id) => drawn.has(id));
}

export function trSelection(engine: TrEngine): SelectionSource<TrFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => trOrder(model, drawn),
    label: (id, state) => labelOf(state, id),
    lead: (step) => ruleSentence(model, engine.state(step)),
    facts: (id, at) => {
      const state = at.state as TrState;
      switch (model.typeOf(id)) {
        case "iteration":
          return iterationFacts(model, id, at, state);
        case "rail":
          return railFacts(model, id, at, state);
        case "ghost":
          return ghostFacts(model, id, at);
        default:
          return undefined;
      }
    },
  };
}
