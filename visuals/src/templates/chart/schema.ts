import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";

export const CHART_LIMITS = {
  tiles: { recommended: 4, hard: 6 },
  series: { recommended: 2, recommendedStacked: 3, hard: 3 },
  barCategories: { recommended: 8, hard: 16 },
  lineCategories: { recommended: 12, hard: 24 },
  thresholds: { recommended: 2, hard: 4 },
  unit: { recommended: 6, hard: 12 },
  values: { recommended: 8, hard: 48 },
} as const;

export const KINDS = ["bar", "line"] as const;
export const ROLES = ["before", "after"] as const;
export const BETTER = ["lower", "higher"] as const;
export const VALUE_STATUSES = ["idle", "ok", "error", "off"] as const;

export type PlotKind = (typeof KINDS)[number];
export type Role = (typeof ROLES)[number];
export type Better = (typeof BETTER)[number];

const finite = z.number().describe("A finite number");
const unitSchema = z.string().min(1).max(CHART_LIMITS.unit.hard);

export const tileSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("What the number measures, such as \"p95 latency\""),
  sublabel: sublabelSchema.optional().describe("Small line under the label"),
  hidden: z.boolean().optional(),
  value: finite.describe("The number shown big"),
  unit: unitSchema.optional().describe("Text drawn after the number, such as \"ms\" or \"%\""),
  before: finite.optional().describe("The number it is compared with: draws \"from …\" and the change pill. Leave it out when there was no number before"),
  better: z.enum(BETTER).optional().describe("Which direction of the change is an improvement. Only with \"before\""),
  ...commonObjectShape,
});

export const categorySchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const seriesSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: z.boolean().optional(),
  role: z.enum(ROLES).optional().describe("\"before\" or \"after\": the look and words of a before or after run. At most one series per role"),
  values: z.record(z.string().min(1), finite.nullable()).describe("Map from category id to a number, or null for no value"),
  ...commonObjectShape,
});

export const thresholdSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The target or budget with its number, such as \"target 300 ms\""),
  hidden: z.boolean().optional(),
  value: finite,
  ...commonObjectShape,
});

export const plotSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: z.boolean().optional(),
  kind: z.enum(KINDS).describe("\"bar\" or \"line\""),
  stacked: z.boolean().optional().describe("Bars only: the series of a category stand on each other in one bar"),
  horizontal: z.boolean().optional().describe("Bars only: categories down the left side, bars growing to the right"),
  delta: z.boolean().optional().describe("Bars side by side with a \"before\" and an \"after\" series: label each category's change"),
  unit: unitSchema.optional().describe("Unit of every value, drawn after the last tick"),
  categories: z.array(categorySchema).min(1).meta({ maxItems: CHART_LIMITS.lineCategories.hard }),
  series: z.array(seriesSchema).min(1).meta({ maxItems: CHART_LIMITS.series.hard }),
  thresholds: z.array(thresholdSchema).max(CHART_LIMITS.thresholds.hard).optional().describe("Lines across the plot at a fixed value, for targets and budgets"),
  ...commonObjectShape,
});

export const chartContentShape = {
  tiles: z.array(tileSchema).max(CHART_LIMITS.tiles.hard).optional().describe("Big-number tiles along the top"),
  plot: plotSchema.optional(),
};

export const chartStepShape = {
  values: z
    .record(objectRefSchema, finite.nullable())
    .meta({ maxProperties: CHART_LIMITS.values.hard })
    .optional()
    .describe("Change the number of a value (\"<series>.<category>\") or of a tile; null returns it to its definition"),
};

export const chartSceneSchema = sceneSchema("chart", chartContentShape, chartStepShape);

export type ChartSceneInput = z.infer<typeof chartSceneSchema>;
