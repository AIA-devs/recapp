import { defineTemplate } from "../../core/define.js";
import { estimateTreeSize } from "./budget.js";
import { checkTree } from "./check.js";
import { TreeEngine } from "./engine.js";
import type { TreeFrame } from "./frame.js";
import { normaliseTree } from "./normalise.js";
import { treeSceneSchema, type TreeSceneInput } from "./schema.js";
import { TREE_CSS } from "./style.js";
import type { TreeScene } from "./types.js";

export const tree = defineTemplate<TreeSceneInput, TreeScene, TreeFrame>({
  name: "tree",
  summary:
    "A hierarchy: the files and folders a change touched as an indented list, or a component tree or call tree as a top-down diagram of boxes; steps expand and collapse nodes, mark what the work changed, annotate nodes and bring attention to a part. Not for what changed inside one file (code), how the parts call each other at run time (flow, sequence), how long each call takes (timeline) or the nested regions of a screen (layout).",
  example: "tree-refund-files.json",
  schema: treeSceneSchema,
  css: TREE_CSS,
  normalise: normaliseTree,
  check: checkTree,
  size: (scene) => estimateTreeSize(scene),
  engine: (scene) => new TreeEngine(scene),
});
