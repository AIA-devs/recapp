import { z } from "zod";
import { commonObjectShape, dataSchema, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";

export const RANGE_LIMITS = {
  bands: { recommended: 16, hard: 40 },
  tiles: { recommended: 3, hard: 4 },
  comparisons: { recommended: 1, hard: 2 },
  ghosts: { recommended: 1, hard: 2 },
  bandLabel: { recommended: 8, hard: 16 },
  words: { recommended: 20, hard: 32 },
  unit: { recommended: 6, hard: 12 },
  drain: { recommended: 1, hard: 2 },
  tileText: { hard: 24 },
} as const;

export const BAND_STATUSES = ["idle", "ok", "error", "off"] as const;
export const SIDES = ["below", "above"] as const;

const unitSchema = z.string().min(1).max(RANGE_LIMITS.unit.hard);
const wordsSchema = z.string().min(1).max(RANGE_LIMITS.words.hard);
const hiddenSchema = z.boolean().optional().describe("true: not drawn until a step lists it in \"show\"");

export const bandSchema = z.strictObject({
  id: idSchema,
  label: z.string().min(1).max(RANGE_LIMITS.bandLabel.hard).optional().describe("A short name, only when the narration names the band"),
  hidden: hiddenSchema,
  from: z.number().describe("Where the band starts on the axis"),
  to: z.number().describe("Where the band ends on the axis; greater than \"from\""),
  value: z.number().describe("The height of its bar, at least 0"),
  ...commonObjectShape,
});

export const plotSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: z.boolean().optional().meta({ not: {}, description: "The plot cannot be hidden" }),
  axis: z.strictObject({
    label: labelSchema.describe("What the axis measures, such as \"response time\""),
    unit: unitSchema.optional().describe("Written after the last tick and after the cursor's position"),
    from: z.number(),
    to: z.number().describe("Greater than \"from\""),
  }),
  quantity: z.strictObject({
    label: labelSchema.describe("What the height of a bar measures, such as \"requests\""),
    unit: unitSchema.optional(),
  }),
  bands: z.array(bandSchema).min(1).max(RANGE_LIMITS.bands.hard).describe("In increasing order of \"from\"; none overlaps another"),
  cursor: z.strictObject({ at: z.number(), label: labelSchema }).optional().describe("The current position on the axis and what it is"),
  sides: z.strictObject({ below: wordsSchema, above: wordsSchema }).optional().describe("In words, what the bands on each side of the cursor hold. Needs \"cursor\""),
  active: wordsSchema.optional().describe("The words of the readout at the cursor, such as \"active liquidity\". Needs \"cursor\""),
  ...commonObjectShape,
});

export const tileSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  sublabel: sublabelSchema.optional(),
  hidden: hiddenSchema,
  value: z.union([z.number(), z.string().min(1).max(RANGE_LIMITS.tileText.hard)]).describe("The number shown big. A text is drawn as written and cannot be compared"),
  unit: unitSchema.optional().describe("Written after the number, such as \"requests\""),
  ...commonObjectShape,
});

export const comparisonSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: hiddenSchema,
  a: objectRefSchema.describe("The id of the tile that is checked"),
  b: objectRefSchema.describe("The id of the tile it is checked against"),
  within: z.number().describe("The tolerance, greater than 0"),
  relative: z.boolean().optional().describe("true (default): \"within\" is in percent of b; false: in the unit of the tiles"),
  ...commonObjectShape,
});

export const ghostSchema = z.strictObject({
  id: idSchema,
  of: objectRefSchema.describe("The id of a tile"),
  label: labelSchema.describe("The outcome that did not happen"),
  sublabel: sublabelSchema.optional(),
  hidden: hiddenSchema.describe("Must be true: a ghost is drawn from the step that shows it until a step hides it"),
  note: commonObjectShape.note,
  data: dataSchema.optional(),
  ref: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
  change: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
});

export const rangeContentShape = {
  plot: plotSchema,
  tiles: z.array(tileSchema).max(RANGE_LIMITS.tiles.hard).optional().describe("Result tiles"),
  comparisons: z.array(comparisonSchema).max(RANGE_LIMITS.comparisons.hard).optional().describe("Checks of one tile against another within a tolerance"),
  ghosts: z.array(ghostSchema).max(RANGE_LIMITS.ghosts.hard).optional().describe("What a tile would have shown otherwise"),
};

export const rangeStepShape = {
  cursor: z.union([z.number(), z.null()]).optional().describe("Move the cursor to this position on the axis; null returns it to plot.cursor.at"),
  drain: z
    .record(z.string().min(1), z.union([objectRefSchema, z.null()]))
    .meta({ maxProperties: RANGE_LIMITS.drain.hard })
    .optional()
    .describe("Map \"below\" or \"above\" to a tile id: the bands on that side of the cursor are swept into the tile. null restores the side"),
};

export const rangeSceneSchema = sceneSchema("range", rangeContentShape, rangeStepShape);

export type RangeSceneInput = z.infer<typeof rangeSceneSchema>;
