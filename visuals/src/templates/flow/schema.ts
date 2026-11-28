import { z } from "zod";
import { LIMITS } from "../../core/limits.js";
import {
  commonObjectShape,
  idSchema,
  labelSchema,
  LINE_STATUSES,
  objectRefSchema,
  sceneSchema,
  sublabelSchema,
} from "../../core/schema.js";

export const NODE_KINDS = [
  "user",
  "client",
  "service",
  "function",
  "worker",
  "agent",
  "database",
  "cache",
  "storage",
  "queue",
  "file",
  "external",
  "generic",
] as const;
export const EDGE_STYLES = ["sync", "async", "data"] as const;
export const DIRECTIONS = ["right", "down"] as const;
export const TONES = ["request", "response", "event", "data", "error"] as const;
export { LINE_STATUSES };

export type NodeKind = (typeof NODE_KINDS)[number];
export type EdgeStyle = (typeof EDGE_STYLES)[number];
export type Direction = (typeof DIRECTIONS)[number];
export type Tone = (typeof TONES)[number];

export const edgeSchema = z.strictObject({
  id: idSchema.optional().describe("Needed only when several edges share from and to. Otherwise the id is \"<from>-><to>\""),
  from: objectRefSchema,
  to: objectRefSchema,
  label: labelSchema.optional(),
  style: z.enum(EDGE_STYLES).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const groupSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

interface NodeInput {
  id: string;
  kind: NodeKind;
  label: string;
  sublabel?: string | undefined;
  group?: string | undefined;
  hidden?: boolean | undefined;
  inside?: InsideInput | undefined;
  note?: string | undefined;
  ref?: { file: string; line?: number | undefined; symbol?: string | undefined }[] | undefined;
  data?: Record<string, string | number | boolean> | undefined;
  change?: "added" | "changed" | "removed" | undefined;
}

interface InsideInput {
  direction?: Direction | undefined;
  nodes: NodeInput[];
  edges?: z.infer<typeof edgeSchema>[] | undefined;
  groups?: z.infer<typeof groupSchema>[] | undefined;
}

export const nodeSchema: z.ZodType<NodeInput> = z.strictObject({
  id: idSchema,
  kind: z.enum(NODE_KINDS),
  label: labelSchema,
  sublabel: sublabelSchema.optional(),
  group: idSchema.optional().describe("Id of a group on the same level"),
  hidden: z.boolean().optional(),
  get inside(): z.ZodOptional<z.ZodType<InsideInput>> {
    return insideSchema.optional();
  },
  ...commonObjectShape,
});

export const insideSchema: z.ZodType<InsideInput> = z.strictObject({
  direction: z.enum(DIRECTIONS).optional(),
  get nodes(): z.ZodArray<z.ZodType<NodeInput>> {
    return z.array(nodeSchema).min(1).max(LIMITS.nodesPerLevel.hard);
  },
  edges: z.array(edgeSchema).max(LIMITS.edgesPerLevel.hard).optional(),
  groups: z.array(groupSchema).max(LIMITS.groupsPerLevel.hard).optional(),
});

export const packetSchema = z.strictObject({
  path: z.array(objectRefSchema).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: z.string().min(1).max(LIMITS.packetLabel.hard).optional(),
  tone: z.enum(TONES).optional(),
  with: z.literal("previous").optional().describe("Start together with the packet before it"),
});

export const flowContentShape = {
  direction: z.enum(DIRECTIONS).optional(),
  nodes: z.array(nodeSchema).min(1).max(LIMITS.nodesPerLevel.hard),
  edges: z.array(edgeSchema).max(LIMITS.edgesPerLevel.hard).optional(),
  groups: z.array(groupSchema).max(LIMITS.groupsPerLevel.hard).optional(),
};

export const flowStepShape = {
  send: z.array(packetSchema).max(LIMITS.packetsPerStep.hard).optional(),
  open: z.string().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close"),
};

export const flowSceneSchema = sceneSchema("flow", flowContentShape, flowStepShape);

export type FlowSceneInput = z.infer<typeof flowSceneSchema>;
export type FlowNodeInput = NodeInput;
export type FlowInsideInput = InsideInput;
export type FlowEdgeInput = z.infer<typeof edgeSchema>;
export type FlowGroupInput = z.infer<typeof groupSchema>;
export type FlowStepInput = FlowSceneInput["steps"][number];
export type PacketInput = z.infer<typeof packetSchema>;
