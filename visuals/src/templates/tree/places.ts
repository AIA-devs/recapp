import type { TreeModel } from "./model.js";
import { rowOf, type TreeLasting } from "./state.js";

export interface Place {
  y: number;
  clip: number | null;
  fade: number;
  ghost?: { y: number; fade: number };
}

export function staticPlaces(model: TreeModel, lasting: TreeLasting, height: number): Map<string, Place> {
  const out = new Map<string, Place>();
  for (const id of model.ids) out.set(id, { y: rowOf(lasting, id) * height, clip: null, fade: 1 });
  return out;
}

function counts(model: TreeModel, from: TreeLasting, to: TreeLasting): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of model.ids) {
    if (from.rows.has(id) && !to.rows.has(id)) {
      const holder = to.under.get(id);
      if (holder !== undefined) out.set(holder, (out.get(holder) ?? 0) + 1);
    }
  }
  return out;
}

export function rowsAt(model: TreeModel, prev: TreeLasting, cur: TreeLasting, p: number, reduced: boolean, height: number): Map<string, Place> {
  const out = new Map<string, Place>();
  const folding = counts(model, prev, cur);
  const unfolding = counts(model, cur, prev);
  const rowY = (id: string): number => {
    const before = prev.rows.get(id) ?? rowOf(prev, id);
    const after = cur.rows.get(id) ?? rowOf(cur, id);
    return (before + p * (after - before)) * height;
  };
  for (const id of model.ids) {
    const before = prev.rows.get(id);
    const after = cur.rows.get(id);
    if (reduced) {
      if (before !== undefined && after !== undefined && before !== after) {
        out.set(id, { y: after * height, clip: null, fade: p, ghost: { y: before * height, fade: 1 - p } });
      } else out.set(id, { y: (after ?? before ?? rowOf(cur, id)) * height, clip: null, fade: 1 });
      continue;
    }
    if (before !== undefined && after !== undefined) {
      out.set(id, { y: rowY(id), clip: null, fade: 1 });
    } else if (before !== undefined) {
      const holder = cur.under.get(id) ?? id;
      const bottom = rowY(holder) + height;
      const lift = (folding.get(holder) ?? 0) * height;
      out.set(id, { y: bottom + (before - (prev.rows.get(holder) ?? before) - 1) * height - p * lift, clip: bottom, fade: 1 });
    } else if (after !== undefined) {
      const holder = prev.under.get(id) ?? id;
      const bottom = rowY(holder) + height;
      const drop = (unfolding.get(holder) ?? 0) * height;
      out.set(id, { y: bottom + (after - (cur.rows.get(holder) ?? after) - 1) * height - (1 - p) * drop, clip: bottom, fade: 1 });
    } else {
      out.set(id, { y: rowY(id), clip: null, fade: 1 });
    }
  }
  return out;
}

export function regionRow(prev: TreeLasting, cur: TreeLasting, id: string, p: number): number {
  const before = rowOf(prev, id);
  return before + p * (rowOf(cur, id) - before);
}

export function regionRows(prev: TreeLasting, cur: TreeLasting, p: number): number {
  return prev.rowCount + p * (cur.rowCount - prev.rowCount);
}
