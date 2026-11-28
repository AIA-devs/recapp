import { z } from "zod";
import { LIMITS } from "../../core/limits.js";
import { commonObjectShape, dataSchema, idSchema, labelSchema, objectRefSchema, refSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";

export const TABLE_LIMITS = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 },
} as const;

export const ALIGNS = ["left", "right"] as const;
export type Align = (typeof ALIGNS)[number];

export const cellValueSchema = z.union([z.string().meta({ maxLength: LIMITS.valueText.hard }), z.number(), z.boolean(), z.null()]);

export const cellsSchema = z.record(z.string().min(1), cellValueSchema).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty");

const alignSchema = z.enum(ALIGNS).optional().describe("left (default) or right, for numbers");
const columnSublabel = sublabelSchema.optional().describe("Type or constraint as the code declares it, drawn under the header");

export const columnSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The real column name"),
  sublabel: columnSublabel,
  align: alignSchema,
  ...commonObjectShape,
});

export const rowSchema = z.strictObject({
  id: idSchema,
  cells: cellsSchema,
  ...commonObjectShape,
});

export const tableSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The real table name"),
  hidden: z.boolean().optional(),
  columns: z.array(columnSchema).max(TABLE_LIMITS.columns.hard).meta({ minItems: 1 }),
  rows: z.array(rowSchema).max(TABLE_LIMITS.rows.hard),
  ...commonObjectShape,
});

const forbiddenChange = z.unknown().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" });

const plainFields = {
  note: commonObjectShape.note,
  ref: z.array(refSchema).max(LIMITS.refEntries.hard).optional(),
  data: dataSchema.optional(),
};

export const newRowSchema = z.strictObject({
  id: idSchema,
  cells: cellsSchema,
  ...plainFields,
  change: forbiddenChange,
});

export const newColumnSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The real column name"),
  sublabel: columnSublabel,
  align: alignSchema,
  ...plainFields,
  change: forbiddenChange,
});

export const applySchema = z.strictObject({
  table: objectRefSchema.describe("Id of the table this entry changes"),
  insert: newRowSchema.optional().describe("A new row, appended after the last row and marked as added"),
  update: z.string().min(1).optional().describe("Id of the row to update, as written in the table, with \"cells\""),
  cells: cellsSchema.optional().describe("With \"update\": the new values by column id"),
  delete: z.string().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: newColumnSchema.optional().describe("A new column, appended after the last column and marked as added"),
  fill: cellValueSchema.optional().describe("With \"addColumn\": the value every row gets in the new column"),
  removeColumn: z.string().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed"),
});

export const tableContentShape = {
  tables: z.array(tableSchema).min(1).max(TABLE_LIMITS.tables.hard),
};

export const tableStepShape = {
  apply: z.array(applySchema).optional().describe("Changes to the data, applied in array order. Each entry has \"table\" and exactly one of insert, update, delete, addColumn, removeColumn"),
};

export const tableSceneSchema = sceneSchema("table", tableContentShape, tableStepShape);

export type TableSceneInput = z.infer<typeof tableSceneSchema>;
export type ApplyInput = z.infer<typeof applySchema>;
