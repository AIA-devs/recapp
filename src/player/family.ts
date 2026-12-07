import { sameDiveAnchor, type RecapSummary } from "../recap.js";

export interface FamilyNode {
  recap: RecapSummary;
  children: FamilyNode[];
}

export interface Family {
  root: FamilyNode;
  current: FamilyNode;
  /** From the root down to the parent of the current recap; empty for the root. */
  ancestors: RecapSummary[];
}

function earlier(a: RecapSummary, b: RecapSummary): number {
  const gap = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (Number.isFinite(gap) && gap !== 0) return gap;
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function samePart(a: RecapSummary, b: RecapSummary): boolean {
  return a.asked?.toLowerCase() === b.asked?.toLowerCase() && sameDiveAnchor(a.anchor, b.anchor);
}

/** A recap of a part that failed and was asked for again: the newer one stands for it in the tree. */
function replaced(recap: RecapSummary, siblings: readonly RecapSummary[]): boolean {
  return recap.status === "failed" && siblings.some((other) => other !== recap && samePart(other, recap) && earlier(recap, other) < 0);
}

export function familyOf(recaps: readonly RecapSummary[], id: string): Family | null {
  const byId = new Map(recaps.map((recap) => [recap.id, recap]));
  const start = byId.get(id);
  if (!start) return null;

  const chain = [start];
  const seen = new Set([start.id]);
  for (let at = start; at.parent !== null; ) {
    const parent = byId.get(at.parent);
    if (!parent || seen.has(parent.id)) break;
    seen.add(parent.id);
    chain.push(parent);
    at = parent;
  }
  const root = chain[chain.length - 1] ?? start;

  const childrenOf = new Map<string, RecapSummary[]>();
  for (const recap of recaps) {
    if (recap.parent === null || recap.parent === recap.id) continue;
    const siblings = childrenOf.get(recap.parent);
    if (siblings) siblings.push(recap);
    else childrenOf.set(recap.parent, [recap]);
  }

  const placed = new Map<string, FamilyNode>();
  const shown = (siblings: RecapSummary[]): RecapSummary[] =>
    siblings.filter((recap) => seen.has(recap.id) || childrenOf.has(recap.id) || !replaced(recap, siblings));
  const grow = (recap: RecapSummary): FamilyNode => {
    const node: FamilyNode = { recap, children: [] };
    placed.set(recap.id, node);
    for (const child of shown(childrenOf.get(recap.id) ?? []).sort(earlier)) {
      if (!placed.has(child.id)) node.children.push(grow(child));
    }
    return node;
  };
  const tree = grow(root);

  return { root: tree, current: placed.get(id) ?? tree, ancestors: chain.slice(1).reverse() };
}

export function countBelow(node: FamilyNode): number {
  return node.children.reduce((total, child) => total + 1 + countBelow(child), 0);
}
