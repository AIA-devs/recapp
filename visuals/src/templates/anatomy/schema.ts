import { z } from "zod";
import { commonObjectShape, dataSchema, idSchema, labelSchema, objectRefSchema, refSchema, sceneSchema, sublabelSchema, type Mark } from "../../core/schema.js";
import { LIMITS } from "../../core/limits.js";
import { ANATOMY_LIMITS, OPS } from "./limits.js";

const text = (max: number) => z.string().min(1).max(max);

const hiddenSchema = z.boolean().optional().describe("true: not drawn until a step lists it in \"show\"");

export const figureSchema = z.union([z.number(), z.string()]).describe("A finite number, or a short text of 1 to 20 characters such as \"?\"");

export interface TermInput {
  id?: string | undefined;
  text?: string | undefined;
  sym?: string | undefined;
  sub?: string | undefined;
  sup?: string | undefined;
  unit?: string | undefined;
  num?: (string | TermInput)[] | undefined;
  den?: (string | TermInput)[] | undefined;
  terms?: (string | TermInput)[] | undefined;
  paren?: boolean | undefined;
  result?: boolean | undefined;
  figure?: string | undefined;
  hidden?: boolean | undefined;
  note?: string | undefined;
  ref?: { file: string; line?: number | undefined; symbol?: string | undefined }[] | undefined;
  data?: Record<string, string | number | boolean> | undefined;
  change?: Mark | undefined;
}

const termSchema: z.ZodType<string | TermInput> = z.lazy(() => z.union([z.string(), termObjectSchema]));

const termObjectSchema: z.ZodType<TermInput> = z.lazy(() =>
  z.strictObject({
    id: idSchema.optional(),
    text: text(ANATOMY_LIMITS.termText.hard).optional().describe("Upright text, a number or a word"),
    sym: text(ANATOMY_LIMITS.termText.hard).optional().describe("A symbol, drawn in italics"),
    sub: text(ANATOMY_LIMITS.termScript.hard).optional(),
    sup: text(ANATOMY_LIMITS.termScript.hard).optional(),
    unit: text(ANATOMY_LIMITS.termUnit.hard).optional(),
    num: z.array(termSchema).optional().describe("The numerator of a fraction; needs \"den\""),
    den: z.array(termSchema).optional().describe("The denominator of a fraction; needs \"num\""),
    terms: z.array(termSchema).optional().describe("The terms of a group"),
    paren: z.boolean().optional().describe("true: parentheses around the group"),
    result: z.boolean().optional().describe("Not allowed in a rule: its result is the total"),
    figure: objectRefSchema.optional().describe("The id of a figure, \"stored\" or \"total\" that this symbol stands for while the rule is evaluated"),
    hidden: hiddenSchema,
    ...commonObjectShape,
  }),
);

export const wholeSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The object being opened"),
  sublabel: sublabelSchema.optional(),
  hidden: z.unknown().optional().meta({ not: {}, description: "Not allowed: the whole is always drawn" }),
  ...commonObjectShape,
});

export const partSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  sublabel: sublabelSchema.optional(),
  amount: figureSchema.optional().describe("How much of it there is: 1,204"),
  price: figureSchema.optional().describe("The price or weight of one unit: $612"),
  value: figureSchema.optional().describe("Amount times price, as the context gives it: $737k"),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const captionsSchema = z.strictObject({
  amount: text(ANATOMY_LIMITS.caption.hard).optional(),
  price: text(ANATOMY_LIMITS.caption.hard).optional(),
  value: text(ANATOMY_LIMITS.caption.hard).optional(),
});

export const ruleSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.optional().describe("A caption in words, drawn above the rule"),
  terms: z.array(termSchema).min(1),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const readoutSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  value: figureSchema.optional(),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const thresholdSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  op: z.string().meta({ enum: [...OPS] }).optional().describe("\">=\" (default), \">\", \"<=\" or \"<\": the total must be <op> the value"),
  value: figureSchema,
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const outcomeSchema = z.strictObject({
  id: idSchema,
  label: text(ANATOMY_LIMITS.outcomeLabel.hard),
  sublabel: text(ANATOMY_LIMITS.outcomeSublabel.hard).optional(),
});

export const decisionSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  outcomes: z.array(outcomeSchema).min(1),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const ghostSchema = z.strictObject({
  id: idSchema,
  of: objectRefSchema.describe("A part, the total or the decision"),
  label: labelSchema.describe("What would have happened otherwise"),
  sublabel: sublabelSchema.optional(),
  hidden: hiddenSchema.describe("Must be true: a ghost is drawn from the step that shows it until a step hides it"),
  note: commonObjectShape.note,
  data: dataSchema.optional(),
  ref: z.array(refSchema).max(LIMITS.refEntries.hard).optional().meta({ not: {}, description: "Not allowed on a ghost" }),
  change: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
});

export const anatomyContentShape = {
  whole: wholeSchema.optional().describe("The composite object: the card that holds everything else"),
  captions: captionsSchema.optional().describe("The words written before each figure of a part. Defaults: amount, unit price, value"),
  parts: z.array(partSchema).describe("One to four parts, drawn side by side"),
  rule: ruleSchema.optional().describe("The combination rule, written with symbols and evaluated with the parts' values put in"),
  stored: readoutSchema.optional().describe("The value kept from before"),
  total: readoutSchema.optional().describe("The new value the rule gives"),
  threshold: thresholdSchema.optional().describe("The bound the total is checked against; needs \"total\""),
  decision: decisionSchema.optional().describe("What is done, chosen among its outcomes"),
  ghosts: z.array(ghostSchema).optional().describe("What would have happened otherwise: a part, the total or the decision, shown beside it and cleared again"),
};

export const anatomyStepShape = {
  figures: z.record(objectRefSchema, z.union([z.number(), z.string(), z.null()])).optional().describe("Map from a figure id (\"b.price\") or a readout id to its new text; null returns it to its definition"),
  evaluate: z.record(objectRefSchema, z.union([z.boolean(), z.null()])).optional().describe("Map from the rule's id to true (draw the evaluated row) or null"),
  decide: z.record(objectRefSchema, z.union([z.string(), z.null()])).optional().describe("Map from the decision's id to an outcome id, or null for no outcome"),
};

export const anatomySceneSchema = sceneSchema("anatomy", anatomyContentShape, anatomyStepShape);

export const anatomyInsideSchema = z.strictObject(anatomyContentShape);

export type AnatomySceneInput = z.infer<typeof anatomySceneSchema>;
