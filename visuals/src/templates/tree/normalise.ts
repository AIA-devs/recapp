import type { NodeInput, TreeSceneInput } from "./schema.js";
import type { Look } from "./limits.js";
import type { TreeNode, TreeScene, TreeStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

function normaliseNode(node: NodeInput): TreeNode {
  const { children, kind, ...rest } = node;
  return strip({ ...rest, kind: kind ?? "generic", children: (children ?? []).map(normaliseNode) }) as TreeNode;
}

export function normaliseTree(scene: TreeSceneInput): TreeScene {
  const out: TreeScene = {
    version: 1,
    template: "tree",
    title: scene.title,
    look: (scene.look ?? "list") as Look,
    nodes: scene.nodes.map(normaliseNode),
    steps: scene.steps.map((step) => strip({ ...step }) as TreeStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  return out;
}
