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
    "A hierarchy as it stands in the code: the files and folders a change moved, split or touched, as an indented list, or a component tree or a call tree, as boxes, with what the work added, changed or removed and counts or times as badges, such as a call made once per row. Choose `flow` instead when several parts call one shared part, such as a helper that three handlers now call, or a class split in two whose parts different callers now use, or when requests or data travel between parts and the order of the hops matters, and `code` when the lines inside one file are the point.",
  example: "tree-refund-files.json",
  schema: treeSceneSchema,
  css: TREE_CSS,
  normalise: normaliseTree,
  check: checkTree,
  size: (scene) => estimateTreeSize(scene),
  engine: (scene) => new TreeEngine(scene),
});
