import { z } from "zod";
import { commonObjectShape, idSchema, objectRefSchema, sceneSchema, type Mark } from "../../core/schema.js";
import { ALIGNS, FORMULA_LIMITS } from "./limits.js";
import type { Ref, Term, TermObject } from "./types.js";

const text = (max: number) => z.string().min(1).max(max);

export type TermObjectInput = TermObject & {
  note?: string | undefined;
  ref?: Ref[] | undefined;
  data?: Record<string, string | number | boolean> | undefined;
  change?: Mark | undefined;
};

const termObjectSchema: z.ZodType<TermObjectInput> = z.lazy(() =>
  z.strictObject({
    id: idSchema.optional().describe("Needed for a step to name the term, and for the viewer to select it"),
    hidden: z.boolean().optional().describe("true: not drawn until a step lists it in \"show\". Only with an id"),
    text: text(FORMULA_LIMITS.text.hard).optional().describe("Upright text: a number or a word, drawn as written"),
    sym: text(FORMULA_LIMITS.text.hard).optional().describe("A symbol, in italics; a step can put a value in its place with \"put\""),
    sub: text(FORMULA_LIMITS.script.hard).optional().describe("Subscript of a text or a symbol, drawn as written"),
    sup: text(FORMULA_LIMITS.script.hard).optional().describe("Superscript of a text or a symbol, drawn as written"),
    unit: text(FORMULA_LIMITS.unit.hard).optional().describe("Unit of a text or a symbol, drawn after a thin space; a symbol's unit is drawn only with its value"),
    num: z.array(termSchema).optional().describe("The numerator of a fraction; needs \"den\""),
    den: z.array(termSchema).optional().describe("The denominator of a fraction; needs \"num\""),
    terms: z.array(termSchema).optional().describe("The terms of a group, shown, hidden or struck as one"),
    paren: z.boolean().optional().describe("true: parentheses around the group"),
    result: z.boolean().optional().describe("true: the result of its line, drawn highlighted. One per line"),
    ...commonObjectShape,
  }),
);

const termSchema: z.ZodType<Term> = z.lazy(() => z.union([z.string(), termObjectSchema]));

export const lineSchema = z.strictObject({
  id: idSchema,
  label: text(FORMULA_LIMITS.label.hard).optional().describe("A short caption drawn left of the math: assumed, on Base, after the fix"),
  terms: z.array(termSchema).describe("At least one term, drawn left to right"),
  hidden: z.boolean().optional().describe("true: not drawn until a step lists it in \"show\""),
  ...commonObjectShape,
});

export const formulaContentShape = {
  align: z.string().meta({ enum: [...ALIGNS] }).optional().describe("\"equals\" (default): the first = or ≈ of every line stands at the same place; \"left\": every line starts at the left edge"),
  lines: z.array(lineSchema).meta({ minItems: 1, maxItems: FORMULA_LIMITS.lines.hard }).describe("One to four lines of math, drawn top to bottom"),
};

export const formulaFieldsShape = {
  put: z.record(objectRefSchema, z.unknown()).optional().meta({ description: "Map from symbol id to the value drawn in its place (a number, drawn with commas from four digits, such as 43,200, or a short text for exactly that text), or null to return the symbol. Lasting" }),
  strike: z.record(objectRefSchema, z.unknown()).optional().meta({ description: "Map from term id to true (strike it: the assumption it holds is wrong) or null (remove the stroke). Lasting" }),
};

export const formulaSceneSchema = sceneSchema("formula", formulaContentShape, formulaFieldsShape);

export type FormulaSceneInput = z.infer<typeof formulaSceneSchema>;
