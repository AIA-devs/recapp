import { z } from "zod";
import { LIMITS } from "../../core/limits.js";
import { commonObjectShape, dataSchema, idSchema, labelSchema, objectRefSchema, refSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";
import { DIRECTIONS, GW_LIMITS, INSIDE_TEMPLATES, ORDERS } from "./limits.js";

const text = (max: number) => z.string().min(1).max(max);

export const valueSchema = z.union([z.string().min(1), z.number()]);

const insideSchema = z
  .looseObject({
    template: z.string().optional().meta({ enum: [...INSIDE_TEMPLATES] }).describe("\"anatomy\", \"formula\", \"table\" or \"code\"; the other fields are that template's own content"),
  })
  .describe("Another template held by this node or edge, shown when it is opened with the step field \"open\"");

const hiddenSchema = z.boolean().optional().describe("true: not drawn until a step lists it in \"show\"");

export const nodeSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("The entity, in up to 16 characters"),
  sublabel: sublabelSchema.optional(),
  seed: z.boolean().optional().describe("true: the walk starts here"),
  value: valueSchema.optional().describe("What the node holds before the first step"),
  inside: insideSchema.optional(),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const edgeSchema = z.strictObject({
  id: idSchema.optional().describe("Without it the id is \"<from>-><to>\""),
  from: objectRefSchema,
  to: objectRefSchema,
  label: labelSchema.optional(),
  count: z.number().optional().describe("How many links the edge bundles, 1 to 999999999. Default 1"),
  weight: valueSchema.optional().describe("One figure for the whole bundle"),
  inside: insideSchema.optional(),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const ghostSchema = z.strictObject({
  id: idSchema,
  of: objectRefSchema.describe("A node or an edge"),
  label: labelSchema.describe("The outcome that did not happen"),
  sublabel: sublabelSchema.optional(),
  hidden: hiddenSchema.describe("Must be true: a ghost is drawn from the step that shows it until a step hides it"),
  note: commonObjectShape.note,
  data: dataSchema.optional(),
  ref: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
  change: z.unknown().optional().meta({ not: {}, description: "Not allowed on a ghost" }),
});

export const queueSchema = z.strictObject({
  id: idSchema.optional().describe("Default \"queue\""),
  label: text(GW_LIMITS.queueLabel.hard).optional().describe("Title of the panel. Default \"Queue\""),
  order: z.string().meta({ enum: [...ORDERS] }).optional().describe("\"fifo\" (default) or \"lifo\""),
  visited: z.union([text(GW_LIMITS.queueLabel.hard), z.boolean()]).optional().describe("Header of the visited column, default \"Visited\"; false leaves the column out"),
  note: commonObjectShape.note,
  ref: z.array(refSchema).max(LIMITS.refEntries.hard).optional(),
  data: dataSchema.optional(),
});

const nodeList = z.array(objectRefSchema);

const writeEntrySchema = z.union([valueSchema, z.null(), z.strictObject({ value: valueSchema, via: objectRefSchema })]);

const raceSide = z.strictObject({ via: objectRefSchema, value: valueSchema.optional() });

const insideStep = { description: "A step field of the template an inside holds" };

export const graphWalkContentShape = {
  direction: z.string().meta({ enum: [...DIRECTIONS] }).optional().describe("\"right\" (default) or \"down\": the way the walk moves away from the seeds"),
  directed: z.boolean().optional().describe("true: an edge leads from \"from\" to \"to\" and the walk travels it only that way"),
  taintLabel: text(GW_LIMITS.taintLabel.hard).optional().describe("The word for the taint: \"uncertain\" (default), \"unresolved\", \"blocked\""),
  queue: queueSchema.optional(),
  nodes: z.array(nodeSchema).min(1).max(GW_LIMITS.nodes.hard),
  edges: z.array(edgeSchema).max(GW_LIMITS.edges.hard).optional(),
  ghosts: z.array(ghostSchema).max(GW_LIMITS.ghosts.hard).optional(),
};

export const graphWalkStepShape = {
  restart: z.boolean().optional().describe("true: put the walk back to its state before the first step"),
  visit: z.union([objectRefSchema, nodeList, z.null()]).optional().describe("The current node or nodes; null for none"),
  enqueue: z.array(objectRefSchema).min(1).optional().describe("Nodes added to the queue, in this order"),
  write: z.record(objectRefSchema, writeEntrySchema).optional().describe("Value written at a node: text or number, or { value, via }; null returns it to the node's own value"),
  race: z.strictObject({ to: objectRefSchema, winner: raceSide, loser: raceSide }).optional().describe("Two values travel into one node; the winner's is written and the loser's is refused"),
  fail: z.record(objectRefSchema, z.union([z.string(), z.null()])).optional().describe("Fail an edge with a short error; null clears it"),
  taint: z
    .union([z.literal("spread"), nodeList, z.strictObject({ spread: z.boolean().optional(), add: nodeList.optional(), except: nodeList.optional() }), z.null()])
    .optional()
    .describe("\"spread\": the nodes a seed reaches only through failed edges; or a list of nodes; or { spread: true, add, except }; null clears it"),
  open: z.union([objectRefSchema, z.null()]).optional().describe("A node or an edge with an inside to open; null closes it"),
  apply: z.unknown().optional().meta(insideStep),
  figures: z.unknown().optional().meta(insideStep),
  evaluate: z.unknown().optional().meta(insideStep),
  decide: z.unknown().optional().meta(insideStep),
  put: z.unknown().optional().meta(insideStep),
  strike: z.unknown().optional().meta(insideStep),
};

export const graphWalkSceneSchema = sceneSchema("graph-walk", graphWalkContentShape, graphWalkStepShape);

export type GraphWalkSceneInput = z.infer<typeof graphWalkSceneSchema>;
