import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { LINE_STATUSES, STATUSES } from "../../core/schema.js";
import type { Direction, EdgeStyle, NodeKind } from "./schema.js";
import type { FlowEdge, FlowGroup, FlowLevel, FlowNode, FlowScene } from "./types.js";

export const FLOW_TYPES: readonly ObjectType[] = [
  { name: "node", line: false, hideable: true, patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  { name: "edge", line: true, noun: "edge", hideable: true, patch: { status: LINE_STATUSES, badge: false, label: true, sublabel: false } },
  { name: "group", line: false, hideable: true, patch: { status: null, badge: true, label: true, sublabel: false } },
];

export interface FlowObject extends SceneObject {
  type: "node" | "edge" | "group";
  level: string | null;
  levelDepth: number;
  group: string | null;
  kind: NodeKind | null;
  style: EdgeStyle | null;
  hasInside: boolean;
  node?: FlowNode;
  edge?: FlowEdge;
  groupDef?: FlowGroup;
}

export interface FlowLevelInfo {
  owner: string | null;
  direction: Direction;
  depth: number;
  path: PathPart[];
  nodes: string[];
  edges: string[];
  groups: string[];
}

export const TOP = "";

export function levelKey(owner: string | null): string {
  return owner ?? TOP;
}

export class FlowModel {
  readonly index = new ObjectIndex<FlowObject>(FLOW_TYPES);
  readonly levels = new Map<string, FlowLevelInfo>();
  private readonly edgesByPair = new Map<string, string[]>();
  private order = 0;

  constructor(readonly scene: FlowScene) {
    this.addLevel(scene, null, 0, []);
    this.index.seal();
    for (const object of this.index.objects.values()) {
      if (object.type !== "edge" || !object.ends) continue;
      const key = pairKey(object.ends[0], object.ends[1]);
      this.edgesByPair.set(key, [...(this.edgesByPair.get(key) ?? []), object.id]);
    }
  }

  private addLevel(level: FlowLevel, owner: string | null, depth: number, path: PathPart[]): void {
    const info: FlowLevelInfo = { owner, direction: level.direction, depth, path, nodes: [], edges: [], groups: [] };
    this.levels.set(levelKey(owner), info);
    const outer = owner === null ? [] : [owner];
    const base = { level: owner, levelDepth: depth, group: null, kind: null, style: null, hasInside: false, sublabel: null, ends: null };
    level.nodes.forEach((node, index) => {
      const nodePath = [...path, "nodes", index];
      this.index.add({
        ...base,
        id: node.id,
        type: "node",
        order: this.order++,
        path: nodePath,
        containers: node.group !== undefined ? [node.group, ...outer] : [...outer],
        group: node.group ?? null,
        kind: node.kind,
        hasInside: node.inside !== undefined,
        label: node.label,
        sublabel: node.sublabel ?? null,
        hidden: node.hidden ?? false,
        change: node.change ?? null,
        node,
      });
      if (!info.nodes.includes(node.id)) info.nodes.push(node.id);
      if (node.inside) this.addLevel(node.inside, node.id, depth + 1, [...nodePath, "inside"]);
    });
    level.edges.forEach((edge, index) => {
      this.index.add({
        ...base,
        id: edge.id,
        type: "edge",
        order: this.order++,
        path: [...path, "edges", index],
        containers: [...outer],
        ends: [edge.from, edge.to],
        style: edge.style,
        label: edge.label ?? null,
        hidden: edge.hidden ?? false,
        change: edge.change ?? null,
        edge,
      });
      if (!info.edges.includes(edge.id)) info.edges.push(edge.id);
    });
    level.groups.forEach((group, index) => {
      this.index.add({
        ...base,
        id: group.id,
        type: "group",
        order: this.order++,
        path: [...path, "groups", index],
        containers: [...outer],
        label: group.label,
        hidden: group.hidden ?? false,
        change: group.change ?? null,
        groupDef: group,
      });
      if (!info.groups.includes(group.id)) info.groups.push(group.id);
    });
  }

  get objects(): ReadonlyMap<string, FlowObject> {
    return this.index.objects;
  }

  get(id: string): FlowObject | undefined {
    return this.index.get(id);
  }

  level(owner: string | null): FlowLevelInfo | undefined {
    return this.levels.get(levelKey(owner));
  }

  ancestors(id: string): string[] {
    const chain: string[] = [];
    let current = this.index.get(id)?.level ?? null;
    let guard = 0;
    while (current !== null && guard++ < 16) {
      chain.unshift(current);
      current = this.index.get(current)?.level ?? null;
    }
    return chain;
  }

  edgesJoining(a: string, b: string): string[] {
    return [...(this.edgesByPair.get(pairKey(a, b)) ?? []), ...(this.edgesByPair.get(pairKey(b, a)) ?? [])].sort((x, y) => this.index.order(x) - this.index.order(y));
  }

  nodeCount(): number {
    let count = 0;
    for (const object of this.index.objects.values()) if (object.type === "node") count++;
    return count;
  }
}

function pairKey(from: string, to: string): string {
  return `${from}\u0000${to}`;
}
