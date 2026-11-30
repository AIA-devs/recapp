import { z } from "zod";
import { LIMITS } from "../../core/limits.js";
import { commonObjectShape, dataSchema, idSchema, labelSchema, objectRefSchema, refSchema, sceneSchema } from "../../core/schema.js";
import { CHECKLIST_LIMITS, LEVELS, RESULTS } from "./limits.js";

const text = (max: number) => z.string().min(1).max(max);

const resultSchema = z.string().meta({ enum: [...RESULTS] });

const detailsSchema = z.array(text(CHECKLIST_LIMITS.detail.hard)).max(CHECKLIST_LIMITS.details.hard).optional().describe("One to three short lines on what was asked or what the item is, drawn under the label from the start");

const hiddenSchema = z.boolean().optional().describe("true: not drawn until a step lists it in \"show\"");

const plainFields = {
  note: commonObjectShape.note,
  ref: z.array(refSchema).max(LIMITS.refEntries.hard).optional(),
  data: dataSchema.optional(),
};

export const askSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The ask in a few words"),
  details: detailsSchema,
  result: resultSchema.optional().describe("How the work answered it: done, partly, not-done, changed or dropped. Leave it out so that a step ticks it with \"check\""),
  outcome: text(CHECKLIST_LIMITS.outcome.hard).optional().describe("One short line on how the work answered the ask, drawn only while the ask has a result"),
  hidden: hiddenSchema,
  ...plainFields,
  change: z.unknown().optional().meta({ not: {}, description: "Not allowed: an ask's result says what the work did" }),
});

export const workSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("What the agent built or changed"),
  details: detailsSchema,
  answers: z.array(objectRefSchema).max(CHECKLIST_LIMITS.answers.hard).optional().describe("Ids of the asks this work answers; none for work nobody asked for"),
  hidden: hiddenSchema,
  ...commonObjectShape,
  change: commonObjectShape.change.describe("Only for work that changed or removed something that existed before; leave it out on new work"),
});

export const riskSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("What could still go wrong"),
  details: detailsSchema,
  level: z.string().meta({ enum: [...LEVELS] }).optional().describe("low, medium or high"),
  about: z.array(objectRefSchema).max(CHECKLIST_LIMITS.about.hard).optional().describe("Ids of the asks and work items the risk concerns. Not drawn"),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const checklistContentShape = {
  asks: z.array(askSchema).min(1).max(CHECKLIST_LIMITS.asks.hard).describe("What the person asked for, in the order they asked"),
  work: z.array(workSchema).max(CHECKLIST_LIMITS.work.hard).optional().describe("What the agent did"),
  risks: z.array(riskSchema).max(CHECKLIST_LIMITS.risks.hard).optional().describe("What is still open or could go wrong"),
};

export const checklistStepShape = {
  check: z.record(objectRefSchema, resultSchema.nullable()).optional().describe("Map from ask id to its result at this step, or null to return the ask to the result of its definition"),
};

export const checklistSceneSchema = sceneSchema("checklist", checklistContentShape, checklistStepShape);

export type ChecklistSceneInput = z.infer<typeof checklistSceneSchema>;
