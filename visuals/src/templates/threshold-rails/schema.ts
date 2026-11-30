import { z } from "zod";
import { commonObjectShape, dataSchema, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";
import { BETTER, ROLES, STARTS, TR_LIMITS } from "./limits.js";

const text = (max: number) => z.string().min(1).max(max);

export const iterationSchema = z.strictObject({
  id: idSchema,
  label: text(TR_LIMITS.label.hard).describe("Short: \"N\", \"N+1\", \"3\", \"14:05\""),
  value: z.number().optional().describe("The measured value. Exactly one of \"value\" and \"failed\""),
  failed: text(TR_LIMITS.failed.hard).optional().describe("The measurement failed: the error, such as \"read failed\""),
  hidden: z.boolean().optional().describe("Not allowed: iterations are plotted by \"upto\""),
  ...commonObjectShape,
});

export const railSchema = z.strictObject({
  id: idSchema,
  role: z.enum(ROLES).describe("\"enter\" (one) or \"stay\" (at most one, the looser)"),
  label: labelSchema.describe("The code's word: \"enter\", \"stay\", \"promote\", \"keep going\""),
  value: z.number().describe("The value the rail stands at"),
  hidden: z.boolean().optional().describe("Only the stay rail may be hidden"),
  ...commonObjectShape,
});

export const ghostSchema = z.strictObject({
  id: idSchema,
  of: objectRefSchema.describe("An iteration"),
  label: labelSchema.describe("The consequence that did not happen"),
  sublabel: sublabelSchema.optional(),
  hidden: z.boolean().optional().describe("Must be true: a ghost is drawn from the step that shows it until a step hides it"),
  note: commonObjectShape.note,
  data: dataSchema.optional(),
  ref: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
  change: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
});

export const thresholdRailsContentShape = {
  x: z.strictObject({ label: text(TR_LIMITS.axisLabel.hard) }).optional().describe("What one iteration is, written under the axis: \"pass\", \"wave\""),
  y: z.strictObject({ label: text(TR_LIMITS.axisLabel.hard), unit: text(TR_LIMITS.unit.hard).optional() }).describe("What is measured; the unit follows the last tick and every rail's value"),
  better: z.enum(BETTER).optional().describe("\"higher\" (default): a value meets a rail at or above it; \"lower\": at or below it"),
  rails: z.array(railSchema).meta({ minItems: 1, maxItems: TR_LIMITS.rails.hard }),
  standing: z
    .strictObject({
      in: text(TR_LIMITS.standing.hard).optional().describe("The word for qualified. Default \"in\""),
      out: text(TR_LIMITS.standing.hard).optional().describe("The word for not qualified. Default \"out\""),
      start: z.enum(STARTS).optional().describe("The standing before the first iteration. Default \"out\""),
    })
    .optional(),
  carry: z.boolean().optional().describe("What a failed iteration does to the standing: false (default) resets it, true keeps it"),
  iterations: z.array(iterationSchema).meta({ minItems: TR_LIMITS.iterations.min, maxItems: TR_LIMITS.iterations.hard }),
  ghosts: z.array(ghostSchema).max(TR_LIMITS.ghosts.hard).optional(),
};

export const thresholdRailsStepShape = {
  carry: z.boolean().nullable().optional().describe("The rule for a failed iteration from this step on; null returns to the scene's carry"),
  upto: objectRefSchema.optional().describe("An iteration id, \"start\" or \"end\": the iterations up to and including it are plotted"),
};

export const thresholdRailsSceneSchema = sceneSchema("threshold-rails", thresholdRailsContentShape, thresholdRailsStepShape);

export type ThresholdRailsSceneInput = z.infer<typeof thresholdRailsSceneSchema>;
