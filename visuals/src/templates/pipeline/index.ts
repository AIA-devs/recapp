import { defineTemplate } from "../../core/define.js";
import { estimatePipelineSize } from "./budget.js";
import { checkPipeline } from "./check.js";
import { PipelineEngine } from "./engine.js";
import type { PipelineFrame } from "./frame.js";
import { normalisePipeline } from "./normalise.js";
import { pipelineSceneSchema, type PipelineSceneInput } from "./schema.js";
import { PIPELINE_CSS } from "./style.js";
import type { PipelineScene } from "./types.js";

export const pipeline = defineTemplate<PipelineSceneInput, PipelineScene, PipelineFrame>({
  name: "pipeline",
  summary:
    "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: pipelineSceneSchema,
  css: PIPELINE_CSS,
  normalise: normalisePipeline,
  check: checkPipeline,
  size: (scene) => estimatePipelineSize(scene),
  engine: (scene) => new PipelineEngine(scene),
});
