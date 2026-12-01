import { z } from "zod";
import { LIMITS } from "./limits.js";

export const ID_PATTERN = /^[a-z][a-z0-9-]*$/;

export const STATUSES = ["idle", "active", "busy", "ok", "error", "off"] as const;
export const LINE_STATUSES = ["idle", "active", "error", "off"] as const;
export const MARKS = ["added", "changed", "removed"] as const;
export const MARK_VALUES = ["added", "changed", "removed", "none"] as const;

export type Status = (typeof STATUSES)[number];
export type Mark = (typeof MARKS)[number];
export type MarkValue = (typeof MARK_VALUES)[number];

export const idSchema = z.string().regex(ID_PATTERN).describe("Lowercase letters, digits and hyphens, starting with a letter");
export const objectRefSchema = z.string().min(1).describe("Id of an object in this scene");

const text = (max: number) => z.string().min(1).max(max);

export const refSchema = z.strictObject({
  file: z.string().min(1).describe("Path relative to the repository root"),
  line: z.number().int().min(1).optional(),
  symbol: z.string().min(1).optional(),
});

export const dataSchema = z
  .record(z.string().min(LIMITS.dataKey.min).max(LIMITS.dataKey.max), z.union([z.string().max(LIMITS.valueText.hard), z.number(), z.boolean()]))
  .meta({ maxProperties: LIMITS.dataEntries.hard });

export const changeSchema = z.enum(MARKS);

export const commonObjectShape = {
  note: text(LIMITS.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: z.array(refSchema).max(LIMITS.refEntries.hard).optional(),
  data: dataSchema.optional(),
  change: changeSchema.optional().describe("What the work did to this object"),
};

export const labelSchema = text(LIMITS.label.hard);
export const sublabelSchema = text(LIMITS.sublabel.hard);

export const patchSchema = z.strictObject({
  status: z.enum(STATUSES).nullable().optional(),
  badge: text(LIMITS.badge.hard).nullable().optional(),
  label: labelSchema.nullable().optional(),
  sublabel: sublabelSchema.nullable().optional(),
});

export const calloutSchema = z.strictObject({
  at: objectRefSchema,
  text: text(LIMITS.calloutText.hard),
});

export const commonStepShape = {
  say: text(LIMITS.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: text(LIMITS.part.hard).optional().describe("Starts a chapter with this title"),
  title: text(LIMITS.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: z.array(objectRefSchema).optional(),
  hide: z.array(objectRefSchema).optional(),
  set: z.record(objectRefSchema, patchSchema).optional(),
  mark: z.record(objectRefSchema, z.enum(MARK_VALUES)).optional(),
  camera: z.union([z.literal("all"), z.array(objectRefSchema).min(1)]).optional(),
  focus: z.array(objectRefSchema).min(1).optional(),
  pulse: z.array(objectRefSchema).optional(),
  callout: z.array(calloutSchema).max(LIMITS.calloutsPerStep.hard).optional(),
};

export const sceneTitleSchema = text(LIMITS.sceneTitle.hard);
export const summarySchema = text(LIMITS.summary.hard);

export function sceneSchema<T extends z.core.$ZodLooseShape, S extends z.core.$ZodLooseShape>(
  template: string,
  contentShape: T,
  stepShape: S,
) {
  const step = z.strictObject({ ...commonStepShape, ...stepShape });
  return z.strictObject({
    version: z.literal(1).optional(),
    id: idSchema.optional(),
    template: z.literal(template),
    title: sceneTitleSchema,
    summary: summarySchema.optional(),
    illustrative: z.boolean().optional().describe("true when the data of the scene were made up to show how something works; the picture then carries the chip \"example\""),
    ...contentShape,
    steps: z.array(step).min(LIMITS.stepsHard.min).max(LIMITS.stepsHard.max),
  });
}

export const deckSchema = z.strictObject({
  version: z.literal(1),
  title: sceneTitleSchema,
  scenes: z.array(z.unknown()).min(LIMITS.scenesHard.min).max(LIMITS.scenesHard.max),
});

export const looseSceneSchema = z.looseObject({
  version: z.literal(1).optional(),
  id: idSchema.optional(),
  template: z.string(),
  title: sceneTitleSchema,
  summary: summarySchema.optional(),
  steps: z
    .array(
      z.looseObject({
        say: text(LIMITS.say.hard).optional(),
        part: text(LIMITS.part.hard).optional(),
        title: text(LIMITS.stepTitle.hard).optional(),
      }),
    )
    .min(LIMITS.stepsHard.min)
    .max(LIMITS.stepsHard.max),
});
