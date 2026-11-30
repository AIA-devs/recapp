import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema, type Mark } from "../../core/schema.js";
import { KINDS, LOOKS, TREE_LIMITS } from "./limits.js";

export interface NodeInput {
  id: string;
  kind?: string | undefined;
  label: string;
  sublabel?: string | undefined;
  children?: NodeInput[] | undefined;
  collapsed?: boolean | undefined;
  hidden?: boolean | undefined;
  note?: string | undefined;
  ref?: { file: string; line?: number | undefined; symbol?: string | undefined }[] | undefined;
  data?: Record<string, string | number | boolean> | undefined;
  change?: Mark | undefined;
}

export const nodeSchema: z.ZodType<NodeInput> = z.lazy(() =>
  z.strictObject({
    id: idSchema,
    kind: z.string().meta({ enum: [...KINDS] }).optional().describe("folder, file, module, component, function or generic (the default): the glyph and the type word of the selection text"),
    label: labelSchema,
    sublabel: sublabelSchema.optional().describe("The short annotation of the node, for example \"new service\""),
    children: z.array(nodeSchema).max(TREE_LIMITS.children.hard).optional().describe("The child nodes, in order"),
    collapsed: z.boolean().optional().describe("true: the node starts collapsed. Only on a node with children"),
    hidden: z.boolean().optional().describe("true: not drawn until a step lists it in \"show\""),
    ...commonObjectShape,
  }),
);

export const treeContentShape = {
  look: z.string().meta({ enum: [...LOOKS] }).optional().describe("\"list\" (default): an indented list, one row per node. \"tree\": a top-down diagram of boxes, children in a row under their parent"),
  nodes: z.array(nodeSchema).min(1).max(TREE_LIMITS.roots.hard).describe("The roots, at least one, in order"),
};

export const treeStepShape = {
  expand: z.array(objectRefSchema).optional().describe("Ids of nodes to expand: their children are drawn"),
  collapse: z.array(objectRefSchema).optional().describe("Ids of nodes to collapse: none of their descendants is drawn"),
};

export const treeSceneSchema = sceneSchema("tree", treeContentShape, treeStepShape);

export type TreeSceneInput = z.infer<typeof treeSceneSchema>;
