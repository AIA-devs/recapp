import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema } from "../../core/schema.js";
import { RULER_LIMITS } from "./limits.js";

const finite = (what: string) => z.number().describe(what);
const unitSchema = z.string().min(1).max(RULER_LIMITS.unit.hard).describe("Text of the unit, such as \"h\" or \"blocks\"");
const positive = (what: string) => z.number().meta({ exclusiveMinimum: 0 }).describe(what);

export const subunitSchema = z
  .strictObject({
    unit: z.string().min(1).max(RULER_LIMITS.unit.hard),
    per: z.number().meta({ exclusiveMinimum: 1 }).describe("How many subunits make one unit, greater than 1"),
  })
  .describe("A length shorter than one unit is written in this unit, such as { \"unit\": \"min\", \"per\": 60 }");

export const referenceSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  unit: unitSchema,
  subunit: subunitSchema.optional(),
  from: finite("The left end of the ruler, in the unit"),
  to: finite("The right end of the ruler, greater than from"),
  tick: z.number().optional().describe("The distance between ticks, a positive number. Leave it out for round numbers"),
  ...commonObjectShape,
});

export const derivedSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  unit: unitSchema,
  subunit: subunitSchema.optional(),
  align: z
    .strictObject({ reference: finite("A value of the reference scale"), derived: finite("The value of this scale that lies under it, whatever the rate") })
    .describe("Which value of this scale lies under which value of the reference scale"),
  ...commonObjectShape,
});

export const rateSchema = z.strictObject({
  id: idSchema,
  label: z.string().min(1).max(RULER_LIMITS.rateLabel.hard).describe("The rate as the narration says it, such as \"2 s per block\""),
  reference: positive("Units of the reference scale that match `derived` units of the derived scale"),
  derived: positive("Units of the derived scale that match `reference` units of the reference scale"),
  ...commonObjectShape,
});

export const windowSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("Names the stretch. Its length is drawn after it by itself"),
  scale: objectRefSchema.describe("Id of the scale the stretch is counted on"),
  from: finite("In the unit of that scale"),
  to: finite("In the unit of that scale, greater than from"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const pinSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  scale: objectRefSchema.describe("Id of the scale the position is counted on"),
  at: finite("In the unit of that scale"),
  readout: z.boolean().optional().describe("true writes the position on the other scale"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const gapSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.optional(),
  from: objectRefSchema.describe("Id of a pin"),
  to: objectRefSchema.describe("Id of another pin"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const placePatchSchema = z
  .strictObject({
    from: z.number().optional(),
    to: z.number().optional(),
    at: z.number().optional(),
  })
  .describe("For a window: \"from\", \"to\" or both. For a pin: \"at\"");

export const rulerContentShape = {
  reference: referenceSchema.describe("The scale on top, fixed on screen"),
  derived: derivedSchema.describe("The scale below it, placed by the rate in effect"),
  rates: z.array(rateSchema).min(1).max(RULER_LIMITS.rates.hard).describe("The first is in effect at the start"),
  windows: z.array(windowSchema).max(RULER_LIMITS.windows.hard).optional().describe("Stretches counted in one unit and shown on the other"),
  pins: z.array(pinSchema).max(RULER_LIMITS.pins.hard).optional().describe("Stored positions"),
  gaps: z.array(gapSchema).max(RULER_LIMITS.gaps.hard).optional().describe("The distance between two pins, written in both units"),
};

export const rulerStepShape = {
  rate: objectRefSchema.optional().describe("Id of the rate to put in effect"),
  place: z
    .record(objectRefSchema, z.union([placePatchSchema, z.null()]))
    .meta({ maxProperties: RULER_LIMITS.place.hard })
    .optional()
    .describe("Move windows and pins on their own scale: id → new position, or null to return to the definition. A key left out keeps its value"),
};

export const rulerSceneSchema = sceneSchema("ruler", rulerContentShape, rulerStepShape);

export type RulerSceneInput = z.infer<typeof rulerSceneSchema>;
