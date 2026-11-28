import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema } from "../../core/schema.js";
import { NODE_KINDS } from "../flow/schema.js";

export const PARTICIPANT_KINDS = NODE_KINDS;
export const MESSAGE_STYLES = ["sync", "async", "reply"] as const;
export const CURSOR_ENDS = ["start", "end"] as const;

export type ParticipantKind = (typeof PARTICIPANT_KINDS)[number];
export type MessageStyle = (typeof MESSAGE_STYLES)[number];

export const SEQUENCE_LIMITS = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 },
} as const;

export const participantSchema = z.strictObject({
  id: idSchema,
  kind: z.enum(PARTICIPANT_KINDS),
  label: labelSchema,
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const messageSchema = z.strictObject({
  id: idSchema,
  from: objectRefSchema.describe("Id of the participant that sends the message"),
  to: objectRefSchema.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: labelSchema,
  style: z.enum(MESSAGE_STYLES).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...commonObjectShape,
});

export const sequenceContentShape = {
  participants: z.array(participantSchema).min(1).max(SEQUENCE_LIMITS.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: z.array(messageSchema).max(SEQUENCE_LIMITS.messages.hard).describe("The calls and replies, drawn as rows in array order"),
};

export const sequenceStepShape = {
  at: z.string().min(1).optional().describe("The cursor: \"start\" (no messages), \"end\" (all) or a message id. Messages up to and including it are drawn"),
};

export const sequenceSceneSchema = sceneSchema("sequence", sequenceContentShape, sequenceStepShape);

export type SequenceSceneInput = z.infer<typeof sequenceSceneSchema>;
export type ParticipantInput = z.infer<typeof participantSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export type SequenceStepInput = SequenceSceneInput["steps"][number];
