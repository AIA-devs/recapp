import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES, LINE_STATUSES } from "../../core/schema.js";
import { numberText } from "../../core/words.js";
import type { AnInstance } from "../anatomy/state.js";
import { AnatomyInside } from "./inside-anatomy.js";
import { FormulaInside } from "./inside-formula.js";
import { innerIds, type Inside } from "./inside.js";
import { INSIDE_TYPES, kitOf } from "./insides.js";
import type { GwEdge, GwGhost, GwNode, GwScene, GwStep, Value } from "./types.js";

export type GwKind = "node" | "edge" | "ghost" | "queue" | "inner";

export const GW_TYPES: readonly ObjectType[] = [
  { name: "node", line: false, hideable: true, noun: "node", patch: { status: STATUSES.filter((s) => s !== "active"), badge: true, label: true, sublabel: true } },
  { name: "edge", line: true, hideable: true, noun: "edge", patch: { status: LINE_STATUSES.filter((s) => s === "idle" || s === "off"), badge: false, label: true, sublabel: false } },
  { name: "ghost", line: false, hideable: true, noun: "ghost", patch: { status: null, badge: false, label: true, sublabel: true } },
  { name: "queue", line: false, hideable: false, noun: "queue", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "inner", line: false, hideable: false, noun: "object", patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  ...INSIDE_TYPES,
];

export interface GwObject extends SceneObject {
  kind: GwKind;
  holder: string | null;
  of: string | null;
}

export function valueText(value: Value): string {
  return typeof value === "number" ? numberText(value) : value;
}

export interface Layout1 {
  layers: string[][];
  layerOf: Map<string, number>;
  roots: string[];
  unreached: string[];
}

export class GwModel {
  readonly index = new ObjectIndex<GwObject>(GW_TYPES);
  readonly nodes: string[] = [];
  readonly edges: string[] = [];
  readonly ghosts: string[] = [];
  readonly queueId: string;
  readonly holders: string[] = [];
  readonly seeds: string[] = [];
  readonly queueDrawn: boolean;
  readonly directed: boolean;
  readonly queueOrder: "fifo" | "lifo";
  private readonly nodeDefs = new Map<string, GwNode>();
  private readonly edgeDefs = new Map<string, GwEdge>();
  private readonly ghostDefs = new Map<string, GwGhost>();
  readonly insides = new Map<string, Inside>();
  private readonly innerOf = new Map<string, string[]>();
  private readonly ownerOf = new Map<string, string>();
  private readonly adjacent = new Map<string, string[]>();
  private layering: Layout1 | null = null;

  constructor(readonly scene: GwScene) {
    this.directed = scene.directed;
    this.queueOrder = scene.queue.order;
    this.queueId = scene.queue.id;
    this.queueDrawn = scene.steps.some((step) => step.visit !== undefined || step.enqueue !== undefined);
    let order = 0;
    const addInside = (holder: string, inside: GwNode["inside"], path: (string | number)[]): void => {
      if (!inside) return;
      this.holders.push(holder);
      const hosted = kitOf(inside.template)?.open(inside, holder, [...path, "inside"], scene.steps);
      if (hosted) {
        this.insides.set(holder, hosted);
        for (const object of hosted.objects()) {
          this.index.add({ ...object, kind: "inner", holder, of: null, order: order++ } as GwObject);
          if (this.index.get(object.id)?.holder === holder && !(this.innerOf.get(holder) ?? []).includes(object.id)) {
            this.innerOf.set(holder, [...(this.innerOf.get(holder) ?? []), object.id]);
            this.ownerOf.set(object.id, holder);
          }
        }
        return;
      }
      for (const inner of innerIds(inside, [...path, "inside"])) {
        this.index.add({ id: inner.id, type: "inner", kind: "inner", holder, of: null, order: order++, path: inner.path, containers: [holder], ends: null, label: null, sublabel: null, hidden: false, change: null });
        if (this.index.get(inner.id)?.holder === holder && !(this.innerOf.get(holder) ?? []).includes(inner.id)) this.innerOf.set(holder, [...(this.innerOf.get(holder) ?? []), inner.id]);
      }
    };
    scene.nodes.forEach((node, i) => {
      const fresh = !this.index.get(node.id);
      this.index.add({ id: node.id, type: "node", kind: "node", holder: null, of: null, order: order++, path: ["nodes", i], containers: [], ends: null, label: node.label, sublabel: node.sublabel ?? null, hidden: node.hidden === true, change: node.change ?? null });
      if (!fresh) return;
      this.nodes.push(node.id);
      this.nodeDefs.set(node.id, node);
      if (node.seed === true) this.seeds.push(node.id);
      addInside(node.id, node.inside, ["nodes", i]);
    });
    scene.edges.forEach((edge, i) => {
      const fresh = !this.index.get(edge.id);
      const ends: [string, string] | null = this.nodeDefs.has(edge.from) && this.nodeDefs.has(edge.to) ? [edge.from, edge.to] : null;
      this.index.add({ id: edge.id, type: "edge", kind: "edge", holder: null, of: null, order: order++, path: ["edges", i], containers: [], ends: ends ?? [edge.from, edge.to], label: edge.label ?? null, sublabel: null, hidden: edge.hidden === true, change: edge.change ?? null });
      if (!fresh) return;
      this.edges.push(edge.id);
      this.edgeDefs.set(edge.id, edge);
      for (const end of new Set([edge.from, edge.to])) this.adjacent.set(end, [...(this.adjacent.get(end) ?? []), edge.id]);
      addInside(edge.id, edge.inside, ["edges", i]);
    });
    scene.ghosts.forEach((ghost, i) => {
      const fresh = !this.index.get(ghost.id);
      this.index.add({ id: ghost.id, type: "ghost", kind: "ghost", holder: null, of: ghost.of, order: order++, path: ["ghosts", i], containers: [], ends: null, label: ghost.label, sublabel: ghost.sublabel ?? null, hidden: ghost.hidden !== false, change: null });
      if (!fresh) return;
      this.ghosts.push(ghost.id);
      this.ghostDefs.set(ghost.id, ghost);
    });
    this.index.add({ id: scene.queue.id, type: "queue", kind: "queue", holder: null, of: null, order: order++, path: ["queue"], containers: [], ends: null, label: scene.queue.label, sublabel: null, hidden: false, change: null });
    this.index.seal();
  }

  get(id: string): GwObject | undefined {
    return this.index.get(id);
  }

  kindOf(id: string): GwKind | undefined {
    return this.index.get(id)?.kind;
  }

  node(id: string): GwNode | undefined {
    return this.nodeDefs.get(id);
  }

  edge(id: string): GwEdge | undefined {
    return this.edgeDefs.get(id);
  }

  ghost(id: string): GwGhost | undefined {
    return this.ghostDefs.get(id);
  }

  ghostOf(id: string): string | null {
    for (const ghost of this.ghosts) if (this.ghostDefs.get(ghost)?.of === id) return ghost;
    return null;
  }

  insideOf(id: string): GwNode["inside"] | undefined {
    return this.nodeDefs.get(id)?.inside ?? this.edgeDefs.get(id)?.inside;
  }

  insideOwning(id: string): Inside | undefined {
    const holder = this.ownerOf.get(id);
    return holder === undefined ? undefined : this.insides.get(holder);
  }

  get anatomies(): Map<string, AnInstance> {
    return new Map([...this.insides].flatMap(([holder, inside]): [string, AnInstance][] => (inside instanceof AnatomyInside ? [[holder, inside.instance]] : [])));
  }

  get formulaSymbols(): string[] {
    return [...this.insides.values()].flatMap((inside) => (inside instanceof FormulaInside ? inside.model.symbols : []));
  }

  describe(id: string): string | null {
    const object = this.index.get(id);
    return object ? `a ${object.type}` : null;
  }

  inner(holder: string): readonly string[] {
    return this.innerOf.get(holder) ?? [];
  }

  isHolder(id: string): boolean {
    return this.holders.includes(id);
  }

  edgesAt(node: string): readonly string[] {
    return this.adjacent.get(node) ?? [];
  }

  other(edge: string, node: string): string | null {
    const def = this.edgeDefs.get(edge);
    if (!def) return null;
    return def.from === node ? def.to : def.to === node ? def.from : null;
  }

  edgesJoining(a: string, b: string): string[] {
    return this.edges.filter((id) => {
      const def = this.edgeDefs.get(id);
      return def !== undefined && ((def.from === a && def.to === b) || (def.from === b && def.to === a));
    });
  }

  label(id: string): string {
    return this.index.get(id)?.label ?? id;
  }

  layers(): Layout1 {
    if (this.layering) return this.layering;
    const roots = this.seeds.length > 0 ? [...this.seeds] : this.nodes.slice(0, 1);
    const layerOf = new Map<string, number>();
    const order: string[] = [];
    const queue = [...roots];
    for (const root of roots) layerOf.set(root, 0);
    while (queue.length > 0) {
      const next = queue.shift() as string;
      order.push(next);
      for (const edge of this.edgesAt(next)) {
        const other = this.other(edge, next);
        if (other === null || layerOf.has(other) || !this.nodeDefs.has(other)) continue;
        layerOf.set(other, (layerOf.get(next) ?? 0) + 1);
        queue.push(other);
      }
    }
    const depth = Math.max(-1, ...layerOf.values());
    const layers: string[][] = Array.from({ length: depth + 1 }, () => []);
    for (const id of order) layers[layerOf.get(id) ?? 0]?.push(id);
    const unreached = this.nodes.filter((id) => !layerOf.has(id));
    if (unreached.length > 0) {
      layers.push([...unreached]);
      for (const id of unreached) layerOf.set(id, layers.length - 1);
    }
    this.layering = { layers, layerOf, roots, unreached };
    return this.layering;
  }
}

export function stepUses(step: GwStep, field: "visit" | "enqueue"): boolean {
  return step[field] !== undefined;
}
