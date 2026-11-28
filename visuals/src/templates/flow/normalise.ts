import type { FlowEdgeInput, FlowGroupInput, FlowInsideInput, FlowNodeInput, FlowSceneInput, FlowStepInput } from "./schema.js";
import type { FlowEdge, FlowGroup, FlowLevel, FlowNode, FlowScene, FlowStep } from "./types.js";

export { derivedLineId as derivedEdgeId } from "../../core/check-common.js";
import { derivedLineId } from "../../core/check-common.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

function normaliseEdge(edge: FlowEdgeInput): FlowEdge {
  return strip({ ...edge, id: edge.id ?? derivedLineId(edge.from, edge.to), style: edge.style ?? "sync" }) as FlowEdge;
}

function normaliseGroup(group: FlowGroupInput): FlowGroup {
  return strip({ ...group }) as FlowGroup;
}

function normaliseNode(node: FlowNodeInput): FlowNode {
  const { inside, ...rest } = node;
  const out = strip({ ...rest }) as FlowNode;
  if (inside) out.inside = normaliseLevel(inside);
  return out;
}

function normaliseLevel(level: FlowInsideInput): FlowLevel {
  return {
    direction: level.direction ?? "right",
    nodes: level.nodes.map(normaliseNode),
    edges: (level.edges ?? []).map(normaliseEdge),
    groups: (level.groups ?? []).map(normaliseGroup),
  };
}

function normaliseStep(step: FlowStepInput): FlowStep {
  const { send, ...rest } = step;
  const out = strip({ ...rest }) as FlowStep;
  if (send) out.send = send.map((packet) => strip({ ...packet, tone: packet.tone ?? "request" }) as FlowStep["send"] extends (infer P)[] | undefined ? P : never);
  return out;
}

export function normaliseFlow(scene: FlowSceneInput): FlowScene {
  const level = normaliseLevel(scene);
  const out: FlowScene = {
    version: 1,
    template: "flow",
    title: scene.title,
    direction: level.direction,
    nodes: level.nodes,
    edges: level.edges,
    groups: level.groups,
    steps: scene.steps.map(normaliseStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  return out;
}
