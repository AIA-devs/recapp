import type { StepMachine } from "../../core/machine.js";
import { valueText, type GwModel } from "./model.js";
import type { GwLasting, GwMoment } from "./state.js";
import type { GwStep } from "./types.js";

export interface GhostPlan {
  id: string;
  labels: string[];
  sublabels: string[];
}

export interface NodePlan {
  id: string;
  seed: boolean;
  labels: string[];
  sublabels: string[];
  queued: boolean;
  values: string[];
  tainted: boolean;
  inside: boolean;
  ghost: GhostPlan | null;
  layer: number;
}

export interface EdgePlan {
  id: string;
  from: string;
  to: string;
  labels: string[];
  count: number;
  weights: string[];
  failures: string[];
  hopValues: string[];
  hasHop: boolean;
  failHop: boolean;
  inside: boolean;
  ghost: GhostPlan | null;
  fromLayer: number;
  toLayer: number;
}

export interface QueuePlan {
  drawn: boolean;
  hasVisited: boolean;
  queueSlots: number;
  visitedSlots: number;
  labels: string[];
  header: string | null;
  badges: string[];
  titles: string[];
}

export interface Plan {
  nodes: Map<string, NodePlan>;
  edges: Map<string, EdgePlan>;
  queue: QueuePlan;
  titles: string[];
  illustrative: boolean;
  taintLabel: string;
}

type Machine = StepMachine<never, GwStep, GwLasting, GwMoment>;

function pushUnique(list: string[], value: string | null | undefined): void {
  if (typeof value === "string" && value !== "" && !list.includes(value)) list.push(value);
}

export function planOf(model: GwModel, machine: Pick<Machine, "states" | "steps">): Plan {
  const { layerOf } = model.layers();
  const ghostFor = (id: string): GhostPlan | null => {
    const ghost = model.ghostOf(id);
    if (ghost === null) return null;
    const def = model.ghost(ghost);
    const labels: string[] = [];
    const sublabels: string[] = [];
    pushUnique(labels, def?.label);
    pushUnique(sublabels, def?.sublabel);
    for (const step of machine.steps) {
      pushUnique(labels, step.set?.[ghost]?.label ?? undefined);
      pushUnique(sublabels, step.set?.[ghost]?.sublabel ?? undefined);
    }
    return { id: ghost, labels, sublabels };
  };
  const nodes = new Map<string, NodePlan>();
  for (const id of model.nodes) {
    const def = model.node(id);
    const labels: string[] = [];
    const sublabels: string[] = [];
    pushUnique(labels, def?.label);
    pushUnique(sublabels, def?.sublabel);
    for (const step of machine.steps) {
      pushUnique(labels, step.set?.[id]?.label ?? undefined);
      pushUnique(sublabels, step.set?.[id]?.sublabel ?? undefined);
    }
    nodes.set(id, { id, seed: def?.seed === true, labels, sublabels, queued: false, values: [], tainted: false, inside: def?.inside !== undefined, ghost: ghostFor(id), layer: layerOf.get(id) ?? 0 });
  }
  const edges = new Map<string, EdgePlan>();
  for (const id of model.edges) {
    const def = model.edge(id);
    if (!def) continue;
    const labels: string[] = [];
    pushUnique(labels, def.label);
    for (const step of machine.steps) pushUnique(labels, step.set?.[id]?.label ?? undefined);
    const weights: string[] = [];
    if (def.weight !== undefined) pushUnique(weights, valueText(def.weight));
    edges.set(id, { id, from: def.from, to: def.to, labels, count: def.count, weights, failures: [], hopValues: [], hasHop: false, failHop: false, inside: def.inside !== undefined, ghost: ghostFor(id), fromLayer: layerOf.get(def.from) ?? 0, toLayer: layerOf.get(def.to) ?? 0 });
  }
  const hasVisited = model.scene.queue.visited !== false;
  const queue: QueuePlan = { drawn: model.queueDrawn, hasVisited, queueSlots: 1, visitedSlots: 1, labels: [], header: typeof model.scene.queue.visited === "string" ? model.scene.queue.visited : null, badges: [], titles: [] };
  for (const id of model.nodes) for (const label of nodes.get(id)?.labels ?? []) pushUnique(queue.labels, label);
  for (const step of machine.steps) {
    pushUnique(queue.badges, step.set?.[model.queueId]?.badge ?? undefined);
    pushUnique(queue.titles, step.set?.[model.queueId]?.label ?? undefined);
  }
  for (const state of machine.states) {
    const walk = state.lasting.walk;
    queue.queueSlots = Math.max(queue.queueSlots, walk.queue.length);
    queue.visitedSlots = Math.max(queue.visitedSlots, walk.visited.length);
    for (const id of walk.queue) {
      const plan = nodes.get(id);
      if (plan) plan.queued = true;
    }
    for (const [id, text] of walk.values) pushUnique(nodes.get(id)?.values ?? [], text);
    for (const id of walk.taint.keys()) {
      const plan = nodes.get(id);
      if (plan) plan.tainted = true;
    }
    for (const [id, text] of walk.failures) pushUnique(edges.get(id)?.failures ?? [], text);
    for (const hop of state.moment.hops) {
      const plan = edges.get(hop.edge);
      if (!plan) continue;
      if (hop.kind === "fail") plan.failHop = true;
      else plan.hasHop = true;
      pushUnique(plan.hopValues, hop.value);
      if (hop.kind === "loser" && hop.to !== null) pushUnique(nodes.get(hop.to)?.values ?? [], hop.value);
    }
  }
  const titles = machine.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  return { nodes, edges, queue, titles, illustrative: model.scene.illustrative === true, taintLabel: model.scene.taintLabel };
}
