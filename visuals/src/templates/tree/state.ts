import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import type { TreeModel } from "./model.js";
import type { TreeStep } from "./types.js";

export interface TreeLasting {
  expanded: ReadonlyMap<string, boolean>;
  rows: ReadonlyMap<string, number>;
  under: ReadonlyMap<string, string>;
  rowCount: number;
}

export type TreeMoment = Record<string, never>;

export type TreeState = StepState<TreeLasting, TreeMoment>;

export const TREE_KINDS = ["expand", "collapse", "rows"] as const;
export const ROWS_ACTION = "rows";

export function expandAction(id: string): string {
  return `expand:${id}`;
}

export function collapseAction(id: string): string {
  return `collapse:${id}`;
}

export function layoutRows(model: TreeModel, expanded: ReadonlyMap<string, boolean>): Pick<TreeLasting, "rows" | "under" | "rowCount"> {
  const rows = new Map<string, number>();
  const under = new Map<string, string>();
  const fold = (id: string, by: string): void => {
    for (const child of model.childrenOf(id)) {
      under.set(child, by);
      fold(child, by);
    }
  };
  const visit = (id: string): void => {
    rows.set(id, rows.size);
    if (!model.hasChildren(id)) return;
    if (expanded.get(id) === true) for (const child of model.childrenOf(id)) visit(child);
    else fold(id, id);
  };
  for (const root of model.roots) visit(root);
  return { rows, under, rowCount: rows.size };
}

export function lastingOf(model: TreeModel, expanded: ReadonlyMap<string, boolean>): TreeLasting {
  return { expanded, ...layoutRows(model, expanded) };
}

export function initialExpanded(model: TreeModel): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (const id of model.ids) if (model.hasChildren(id)) out.set(id, model.def(id)?.collapsed !== true);
  return out;
}

export function applyExpansion(model: TreeModel, previous: ReadonlyMap<string, boolean>, step: TreeStep): ReadonlyMap<string, boolean> {
  if (!step.expand && !step.collapse) return previous;
  const next = new Map(previous);
  for (const id of step.expand ?? []) if (model.hasChildren(id)) next.set(id, true);
  for (const id of step.collapse ?? []) if (model.hasChildren(id)) next.set(id, false);
  return next;
}

export function collapsedAncestors(model: TreeModel, lasting: TreeLasting, id: string): string[] {
  return model
    .ancestors(id)
    .filter((ancestor) => lasting.expanded.get(ancestor) === false)
    .reverse();
}

export function rowOf(lasting: TreeLasting, id: string): number {
  const own = lasting.rows.get(id);
  if (own !== undefined) return own;
  const holder = lasting.under.get(id);
  return holder === undefined ? 0 : (lasting.rows.get(holder) ?? 0);
}

export function carrierOf(model: TreeModel, prev: TreeLasting, cur: TreeLasting, id: string): string | null {
  const chain = [...model.ancestors(id)].reverse();
  for (const ancestor of chain) if (prev.expanded.get(ancestor) !== cur.expanded.get(ancestor)) return ancestor;
  return null;
}

function unique(list: readonly string[] | undefined): string[] {
  return [...new Set(list ?? [])];
}

export function movedRows(model: TreeModel, prev: TreeLasting, cur: TreeLasting): string[] {
  const out: string[] = [];
  for (const id of model.ids) {
    const before = prev.rows.get(id);
    const after = cur.rows.get(id);
    if (before === undefined && after === undefined) continue;
    if (before !== after) out.push(id);
  }
  return out;
}

export function foldsChange(model: TreeModel, prev: TreeLasting, cur: TreeLasting): boolean {
  return model.ids.some((id) => prev.under.has(id) !== cur.under.has(id));
}

export function treeHooks(model: TreeModel): TemplateHooks<TreeStep, TreeLasting, TreeMoment> {
  return {
    kinds: TREE_KINDS,
    initial: () => lastingOf(model, initialExpanded(model)),
    lasting: (previous, step) => (step.expand || step.collapse ? lastingOf(model, applyExpansion(model, previous.expanded, step)) : previous),
    moment: () => ({}),
    gate: (id, lasting) => {
      const parent = model.parentOf(id);
      return parent === null || lasting.expanded.get(parent) === true;
    },
    gateReason: (id, state) => {
      const collapsed = collapsedAncestors(model, state.lasting, id)[0];
      return collapsed === undefined ? undefined : `its ancestor ${quote(collapsed)} is collapsed`;
    },
    gateHint: (id) => {
      const parent = model.parentOf(id);
      return parent === null ? undefined : `expand ${quote(parent)}`;
    },
    seeds: (context, step): ActionSeed[] => {
      const out: ActionSeed[] = [];
      const { prev, cur } = context;
      const named = (list: readonly string[] | undefined, kind: "expand" | "collapse", was: boolean): void => {
        unique(list).forEach((id, i) => {
          if (!model.hasChildren(id) || prev.lasting.expanded.get(id) !== was) return;
          out.push({ id: `${kind}:${id}`, kind, targets: [id], stepOrder: i, sceneOrder: model.index.order(id), timing: { at: "t0", duration: TIMING.main } });
        });
      };
      named(step.expand, "expand", false);
      named(step.collapse, "collapse", true);
      if (model.scene.look === "list" && foldsChange(model, prev.lasting, cur.lasting)) {
        out.push({ id: ROWS_ACTION, kind: "rows", targets: movedRows(model, prev.lasting, cur.lasting), stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: TIMING.main } });
      }
      return out;
    },
  };
}
