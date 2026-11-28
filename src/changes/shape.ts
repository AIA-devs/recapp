import type { Moment } from "../ask/types.js";
import type { ChangeRequest, ChangeStatus } from "./types.js";

const STATUSES = new Set<ChangeStatus>(["noted", "sent", "working", "done", "failed"]);

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isMoment(value: unknown): value is Moment {
  return (
    isObject(value) &&
    typeof value.time === "number" &&
    typeof value.pointIndex === "number" &&
    typeof value.beatIndex === "number" &&
    (value.snapshotId === null || typeof value.snapshotId === "number") &&
    (value.url === null || typeof value.url === "string")
  );
}

export function isChange(value: unknown): value is ChangeRequest {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    value.id !== "" &&
    typeof value.text === "string" &&
    isMoment(value.at) &&
    (value.picture === null || typeof value.picture === "string") &&
    (value.questionId === null || typeof value.questionId === "string") &&
    typeof value.notedAt === "string" &&
    STATUSES.has(value.status as ChangeStatus) &&
    (value.result === null || typeof value.result === "string")
  );
}

