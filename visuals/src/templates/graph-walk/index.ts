import { defineTemplate } from "../../core/define.js";
import { estimateGwSize } from "./budget.js";
import { checkGraphWalk } from "./check.js";
import { normaliseGraphWalk } from "./normalise.js";
import { graphWalkSceneSchema, type GraphWalkSceneInput } from "./schema.js";
import type { GwScene } from "./types.js";
import type { GwFrame } from "./frame.js";
import { GwEngine } from "./engine.js";
import { GW_CSS } from "./style.js";

export const graphWalk = defineTemplate<GraphWalkSceneInput, GwScene, GwFrame>({
  name: "graph-walk",
  summary:
    "A graph of entities and links walked step by step from seed nodes, with its queue beside it: the current node, the visited set, values written at nodes, failed links and a status that spreads to the nodes only they reach, two links racing to write one node, and drill-down into any node or link; for a breadth-first or depth-first walk, dependency resolution, or prices, permissions or settings that propagate through a graph. Not for services that send requests to each other (flow), one thing moving through its states (states), a tree without shared children or cycles (tree), or what piles up in a queue with no graph around it (buckets).",
  example: "graph-walk-package-resolution.json",
  schema: graphWalkSceneSchema,
  css: GW_CSS,
  normalise: normaliseGraphWalk,
  check: checkGraphWalk,
  size: (scene) => estimateGwSize(scene),
  engine: (scene) => new GwEngine(scene),
});
