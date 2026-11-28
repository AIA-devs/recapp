import { defineTemplate } from "../../core/define.js";
import { checkFlow } from "./check.js";
import { FlowEngine } from "./engine.js";
import { estimateFlowSize } from "./budget.js";
import type { FlowFrame } from "./frame.js";
import { normaliseFlow } from "./normalise.js";
import { flowSceneSchema, type FlowSceneInput } from "./schema.js";
import { FLOW_CSS } from "./style.js";
import type { FlowScene } from "./types.js";

export const flow = defineTemplate<FlowSceneInput, FlowScene, FlowFrame>({
  name: "flow",
  summary:
    "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: flowSceneSchema,
  css: FLOW_CSS,
  normalise: normaliseFlow,
  check: (parsed, scene, ctx) => {
    checkFlow(parsed, scene, ctx);
  },
  size: (scene) => estimateFlowSize(scene),
  engine: (scene) => new FlowEngine(scene),
});
