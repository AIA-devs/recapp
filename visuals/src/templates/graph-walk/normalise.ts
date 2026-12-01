import { derivedLineId } from "../../core/check-common.js";
import { DEFAULT_QUEUE_ID, DEFAULT_TAINT, type Direction, type QueueOrder } from "./limits.js";
import type { GraphWalkSceneInput } from "./schema.js";
import type { GwEdge, GwGhost, GwNode, GwQueue, GwScene, GwStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseGraphWalk(scene: GraphWalkSceneInput): GwScene {
  const queue = scene.queue ?? {};
  const out: GwScene = {
    version: 1,
    template: "graph-walk",
    title: scene.title,
    direction: (scene.direction ?? "right") as Direction,
    directed: scene.directed ?? false,
    taintLabel: scene.taintLabel ?? DEFAULT_TAINT,
    queue: strip({
      ...queue,
      id: queue.id ?? DEFAULT_QUEUE_ID,
      label: queue.label ?? "Queue",
      order: (queue.order ?? "fifo") as QueueOrder,
      visited: queue.visited === false ? false : typeof queue.visited === "string" ? queue.visited : "Visited",
    }) as GwQueue,
    nodes: scene.nodes.map((node) => strip({ ...node }) as GwNode),
    edges: (scene.edges ?? []).map((edge) => strip({ ...edge, id: edge.id ?? derivedLineId(edge.from, edge.to), count: edge.count ?? 1 }) as GwEdge),
    ghosts: (scene.ghosts ?? []).map((ghost) => strip({ ...ghost }) as GwGhost),
    steps: scene.steps.map((step) => strip({ ...step }) as GwStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  return out;
}
