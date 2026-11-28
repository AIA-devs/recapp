import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";
import { PIPELINE_LIMITS } from "./limits.js";

export const laneSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  ...commonObjectShape,
});

export const stageSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  sublabel: sublabelSchema.optional(),
  lane: idSchema.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...commonObjectShape,
});

export const pipelineContentShape = {
  item: z.string().min(1).max(PIPELINE_LIMITS.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: z.array(laneSchema).max(PIPELINE_LIMITS.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: z.array(stageSchema).min(1).max(PIPELINE_LIMITS.stages.hard).describe("The stages, in the order the item passes them"),
};

export const pipelineStepShape = {
  at: z.string().min(1).optional().describe("The cursor: \"start\" (before the first stage), \"end\" (every stage done) or the id of a stage"),
};

export const pipelineSceneSchema = sceneSchema("pipeline", pipelineContentShape, pipelineStepShape);

export type PipelineSceneInput = z.infer<typeof pipelineSceneSchema>;
export type PipelineStepInput = PipelineSceneInput["steps"][number];
