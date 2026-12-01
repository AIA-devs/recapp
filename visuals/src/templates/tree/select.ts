import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import type { Mark } from "../../core/schema.js";
import { quote } from "../../core/words.js";
import type { TreeEngine } from "./engine.js";
import type { TreeFrame } from "./frame.js";
import type { TreeModel } from "./model.js";
import type { TreeState } from "./state.js";

export const TYPE_WORDS: Readonly<Record<string, string>> = { folder: "Folder", file: "File", module: "Module", component: "Component", function: "Function", generic: "Node" };

export function typeWord(kind: string): string {
  return TYPE_WORDS[kind] ?? "Node";
}

export function treeLabel(state: AnyState, id: string): string {
  return state.objects.get(id)?.label ?? id;
}

export function drawnMark(model: TreeModel, state: AnyState, id: string): Mark | null {
  for (const ancestor of model.ancestors(id)) if (state.objects.get(ancestor)?.mark === "removed") return "removed";
  return state.objects.get(id)?.mark ?? null;
}

function pathOf(model: TreeModel, state: AnyState, id: string): string[] {
  return [...model.ancestors(id)].reverse().concat(id).map((node) => treeLabel(state, node));
}

function holds(model: TreeModel, state: AnyState, id: string): { id: string; label: string }[] {
  return model
    .childrenOf(id)
    .filter((child) => state.objects.get(child)?.hidden !== true)
    .map((child) => ({ id: child, label: treeLabel(state, child) }));
}

function nodeFacts(model: TreeModel, id: string, at: SelectionAt): ItemFacts {
  const state = at.state as TreeState;
  const kind = model.kindOf(id);
  const parent = model.parentOf(id);
  const children = holds(model, state, id);
  const expanded = model.hasChildren(id) ? state.lasting.expanded.get(id) === true : null;
  const path = pathOf(model, state, id);
  const relations: Relation[] = [];
  if (parent !== null && at.drawn.has(parent)) relations.push({ role: "inside", id: parent, label: at.label(parent) });
  const drawnChildren = model.childrenOf(id).filter((child) => at.drawn.has(child));
  if (drawnChildren.length > 0) relations.push(...drawnChildren.map((child): Relation => ({ role: "contains", id: child, label: at.label(child) })));
  const inline = [`Path: ${path.join(" / ")}.`];
  if (expanded === true) inline.push("Expanded.");
  else if (expanded === false) inline.push(children.length > 0 ? `Collapsed; it holds: ${children.map((child) => child.label).join(", ")}.` : "Collapsed.");
  const fields = model.def(id);
  const out: ItemFacts = {
    type: "node",
    noun: typeWord(kind),
    kind,
    extra: { depth: model.depthOf(id), path, expanded, children },
    where: parent !== null ? [`inside ${typeWord(model.kindOf(parent)).toLowerCase()} ${quote(at.label(parent))}`] : [],
    told: ["inside"],
    relations,
    mark: drawnMark(model, state, id),
    inline,
  };
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

export function treeOrder(model: TreeModel, drawn: ReadonlySet<string>): string[] {
  return model.ids.filter((id) => drawn.has(id));
}

export function treeSelection(engine: TreeEngine): SelectionSource<TreeFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => treeOrder(model, drawn),
    label: (id, state) => treeLabel(state, id),
    facts: (id, at) => (model.get(id) ? nodeFacts(model, id, at) : undefined),
  };
}
