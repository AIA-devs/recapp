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
  summary: "Use for a system of services, queues, databases, users and outside systems, and what travels between them: who calls whom, in which order, and what changed; a node can open to show a smaller flow inside it. Do not use it for code line by line, for rows of data, or for a long exchange of messages between two or three parties over time.",
  schema: flowSceneSchema,
  css: FLOW_CSS,
  normalise: normaliseFlow,
  check: (parsed, scene, ctx) => {
    checkFlow(parsed, scene, ctx);
  },
  size: (scene) => estimateFlowSize(scene),
  engine: (scene) => new FlowEngine(scene),
});
