import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import type { PathPart } from "../../core/issues.js";
import type { TreeNode, TreeScene } from "./types.js";

export const NODE_TYPE = "node";

export const TREE_TYPES: readonly ObjectType[] = [{ name: NODE_TYPE, line: false, hideable: true, noun: "node", patch: { status: STATUSES, badge: true, label: true, sublabel: true } }];

export interface TreeObject extends SceneObject {
  kind: string;
  parent: string | null;
  depth: number;
  children: string[];
}

export class TreeModel {
  readonly index = new ObjectIndex<TreeObject>(TREE_TYPES);
  readonly ids: string[] = [];
  readonly roots: string[] = [];
  private readonly defs = new Map<string, TreeNode>();

  constructor(readonly scene: TreeScene) {
    let order = 0;
    const walk = (node: TreeNode, parent: string | null, depth: number, path: PathPart[]): void => {
      const fresh = !this.index.get(node.id);
      this.index.add({
        id: node.id,
        type: NODE_TYPE,
        order: order++,
        path,
        containers: parent === null ? [] : [parent],
        ends: null,
        label: node.label,
        sublabel: node.sublabel ?? null,
        hidden: node.hidden === true,
        change: node.change ?? null,
        kind: node.kind,
        parent,
        depth,
        children: node.children.map((child) => child.id),
      });
      if (fresh) {
        this.defs.set(node.id, node);
        this.ids.push(node.id);
        if (parent === null) this.roots.push(node.id);
      }
      node.children.forEach((child, i) => walk(child, node.id, depth + 1, [...path, "children", i]));
    };
    scene.nodes.forEach((node, i) => walk(node, null, 0, ["nodes", i]));
    this.index.seal();
  }

  get(id: string): TreeObject | undefined {
    return this.index.get(id);
  }

  def(id: string): TreeNode | undefined {
    return this.defs.get(id);
  }

  parentOf(id: string): string | null {
    return this.index.get(id)?.parent ?? null;
  }

  depthOf(id: string): number {
    return this.index.get(id)?.depth ?? 0;
  }

  kindOf(id: string): string {
    return this.index.get(id)?.kind ?? "generic";
  }

  childrenOf(id: string): readonly string[] {
    return this.index.get(id)?.children ?? [];
  }

  hasChildren(id: string): boolean {
    return this.childrenOf(id).length > 0;
  }

  ancestors(id: string): string[] {
    const out: string[] = [];
    for (let parent = this.parentOf(id); parent !== null; parent = this.parentOf(parent)) out.push(parent);
    return out;
  }

  depth(): number {
    return Math.max(0, ...this.ids.map((id) => this.depthOf(id)));
  }

  labels(id: string): string[] {
    const out = new Set<string>();
    const base = this.index.get(id)?.label;
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.label;
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  sublabels(id: string): string[] {
    const out = new Set<string>();
    const base = this.index.get(id)?.sublabel;
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.sublabel;
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  badges(id: string): string[] {
    const out = new Set<string>();
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.badge;
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  allBadges(): string[] {
    return [...new Set(this.ids.flatMap((id) => this.badges(id)))];
  }

  callouts(id: string): string[][] {
    return this.scene.steps.map((step) => (step.callout ?? []).filter((callout) => callout.at === id).map((callout) => callout.text)).filter((texts) => texts.length > 0);
  }

  hasCallouts(): boolean {
    return this.scene.steps.some((step) => (step.callout ?? []).some((callout) => this.index.get(callout.at) !== undefined));
  }
}
