import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";
import { STATES_LIMITS } from "./limits.js";

export const DIRECTIONS = ["right", "down"] as const;

export const stateSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  sublabel: sublabelSchema.optional().describe("Small second line, for example the value stored in the database"),
  final: z.boolean().optional().describe("true: the life of the thing ends here"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const transitionSchema = z.strictObject({
  id: idSchema.optional().describe("Needed only when several transitions share from and to. Otherwise the id is \"<from>-><to>\""),
  from: objectRefSchema.describe("Id of the state the transition leaves"),
  to: objectRefSchema.describe("Id of the state the transition enters; may equal from"),
  label: labelSchema.optional().describe("The event or condition that causes the transition"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const statesContentShape = {
  direction: z.enum(DIRECTIONS).optional().describe("The direction in which the life of the thing reads: \"right\" (default) or \"down\""),
  item: z.string().min(1).max(STATES_LIMITS.item.hard).optional().describe("Label of the token, the thing whose life is shown"),
  start: objectRefSchema.optional().describe("Id of the state where a new thing begins, drawn as an entry arrow. It does not place the token"),
  states: z.array(stateSchema).min(STATES_LIMITS.states.min).max(STATES_LIMITS.states.hard).describe("The states the thing can be in"),
  transitions: z.array(transitionSchema).max(STATES_LIMITS.transitions.hard).optional().describe("The transitions between states"),
};

export const statesStepShape = {
  at: z.string().nullable().optional().describe("Put the token on this state, or take it off the picture with null"),
  via: z.array(objectRefSchema).max(STATES_LIMITS.via.hard).optional().describe("Move the token along these transitions, in order; it stays on the \"to\" of the last one"),
  tag: z.string().min(1).max(STATES_LIMITS.tag.hard).nullable().optional().describe("Short text drawn in the token after its label, such as \"attempt 2\"; null removes it"),
};

export const statesSceneSchema = sceneSchema("states", statesContentShape, statesStepShape);

export type StatesSceneInput = z.infer<typeof statesSceneSchema>;
export type StatesStepInput = StatesSceneInput["steps"][number];
