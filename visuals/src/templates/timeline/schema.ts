import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";
import { TIMELINE_LIMITS } from "./limits.js";
import { UNITS } from "./types.js";

export const CLOCK_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const time = (what: string) => z.number().meta({ minimum: 0 }).describe(what);

export const groupSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const laneSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("Who does the work: a route, a worker, a job"),
  sublabel: sublabelSchema.optional(),
  group: idSchema.optional().describe("Id of the group whose frame holds this lane. The lanes of one group follow each other in \"lanes\""),
  ...commonObjectShape,
});

export const spanSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.describe("Names the work. The duration is drawn after it by itself"),
  lane: idSchema.describe("Id of the lane that holds this span"),
  start: time("In the scene's unit, at least 0"),
  end: time("In the scene's unit, greater than start"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const eventSchema = z.strictObject({
  id: idSchema,
  label: labelSchema,
  time: time("In the scene's unit, at least 0"),
  lane: idSchema.optional().describe("Id of the lane the event is in. Without it the event belongs to the whole axis"),
  hidden: z.boolean().optional(),
  ...commonObjectShape,
});

export const timePatchSchema = z
  .strictObject({
    start: z.number().optional(),
    end: z.number().optional(),
    time: z.number().optional(),
  })
  .describe("For a span: \"start\", \"end\" or both. For an event: \"time\"");

export const timelineContentShape = {
  unit: z.enum(UNITS).describe("Unit of every time in the scene"),
  clock: z
    .string()
    .meta({ pattern: CLOCK_PATTERN.source })
    .optional()
    .describe("\"HH:MM\", 24-hour: the time of day at time 0. Only with the unit \"min\" or \"h\""),
  groups: z.array(groupSchema).max(TIMELINE_LIMITS.groups.hard).optional().describe("Frames around lanes, for example \"Before\" and \"After\""),
  lanes: z.array(laneSchema).min(1).max(TIMELINE_LIMITS.lanes.hard).describe("Rows, top to bottom"),
  spans: z.array(spanSchema).max(TIMELINE_LIMITS.spans.hard).optional().describe("Stretches of work. Spans of one lane never overlap"),
  events: z.array(eventSchema).max(TIMELINE_LIMITS.events.hard).optional().describe("Moments"),
};

export const timelineStepShape = {
  times: z
    .record(objectRefSchema, z.union([timePatchSchema, z.null()]))
    .meta({ maxProperties: TIMELINE_LIMITS.timesPerStep.hard })
    .optional()
    .describe("Move spans and events in time: id → new times, or null to return to the definition. A key left out keeps its value"),
  now: z
    .number()
    .meta({ minimum: 0 })
    .nullable()
    .optional()
    .describe("The time where the now line stands, or null for no now line"),
};

export const timelineSceneSchema = sceneSchema("timeline", timelineContentShape, timelineStepShape);

export type TimelineSceneInput = z.infer<typeof timelineSceneSchema>;
