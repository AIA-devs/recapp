import type { PipelineSceneInput } from "./schema.js";
import type { PipelineLane, PipelineScene, PipelineStage, PipelineStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normalisePipeline(scene: PipelineSceneInput): PipelineScene {
  const out: PipelineScene = {
    version: 1,
    template: "pipeline",
    title: scene.title,
    stages: scene.stages.map((stage) => strip({ ...stage }) as PipelineStage),
    steps: scene.steps.map((step) => strip({ ...step }) as PipelineStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.item !== undefined) out.item = scene.item;
  if (scene.lanes !== undefined) out.lanes = scene.lanes.map((lane) => strip({ ...lane }) as PipelineLane);
  return out;
}
