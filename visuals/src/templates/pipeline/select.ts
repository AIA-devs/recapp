import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { Shape, ViewAt } from "../../core/template.js";
import { quote } from "../../core/words.js";
import type { PipelineEngine } from "./engine.js";
import type { PipelineFrame } from "./frame.js";
import { LANE, STAGE, type PipelineLayout } from "./layout.js";
import type { PipelineModel } from "./model.js";
import type { PipelineState } from "./state.js";

function labelOf(state: AnyState, id: string): string {
  return state.objects.get(id)?.label ?? id;
}

function definitionOf(model: PipelineModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const object = model.get(id);
  const fields = object?.type === "lane" ? model.scene.lanes?.find((lane) => lane.id === id) : model.scene.stages.find((stage) => stage.id === id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function stageFacts(model: PipelineModel, id: string, at: SelectionAt, state: PipelineState): ItemFacts {
  const position = model.position(id);
  const relations: Relation[] = [];
  const before = model.stages[position - 1];
  const after = model.stages[position + 1];
  if (before !== undefined && at.drawn.has(before)) relations.push({ role: "after", id: before, label: at.label(before) });
  if (after !== undefined && at.drawn.has(after)) relations.push({ role: "before", id: after, label: at.label(after) });
  const lane = model.laneOf(id);
  const where: string[] = [];
  if (lane !== null && at.drawn.has(lane)) {
    relations.push({ role: "inside", id: lane, label: at.label(lane) });
    where.push(`in lane ${quote(at.label(lane))}`);
  }
  const sentences = [`It is stage ${String(position + 1)} of ${String(model.count)}.`];
  if (state.lasting.position === position) {
    const item = model.scene.item;
    sentences.push(item !== undefined ? `The item ${quote(item)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...definitionOf(model, id), where, told: ["inside"], relations, sentences };
}

function laneFacts(model: PipelineModel, id: string, at: SelectionAt): ItemFacts {
  const relations = model.stagesOf(id).filter((stage) => at.drawn.has(stage)).map((stage): Relation => ({ role: "contains", id: stage, label: at.label(stage) }));
  return { type: "lane", noun: "Lane", ...definitionOf(model, id), relations };
}

export function pipelineSelection(engine: PipelineEngine): SelectionSource<PipelineFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => [...model.lanes.filter((id) => drawn.has(id)), ...model.stages.filter((id) => drawn.has(id))],
    label: (id, state) => labelOf(state, id),
    facts: (id, at) => {
      const state = at.state as PipelineState;
      const type = model.get(id)?.type;
      if (type === "stage") return stageFacts(model, id, at, state);
      return type === "lane" ? laneFacts(model, id, at) : undefined;
    },
  };
}

export function pipelineShapes(engine: PipelineEngine, layout: PipelineLayout, at: ViewAt<PipelineFrame>): Shape[] {
  const state = engine.state(Math.max(-1, Math.min(engine.stepCount - 1, at.step)));
  const out: Shape[] = [];
  for (const id of engine.model.lanes) {
    if (!state.drawn.has(id)) continue;
    for (const part of layout.lanes.get(id) ?? []) out.push({ id, form: "body", rect: part.rect, radius: LANE.radius });
  }
  for (const id of engine.model.stages) {
    const rect = layout.stages.get(id);
    if (rect && state.drawn.has(id)) out.push({ id, form: "body", rect, radius: STAGE.radius });
  }
  return out;
}
