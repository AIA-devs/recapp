import type { Moment } from "../ask/types.js";
import type { ChangeAgent, ChangeRequest, ChangeStatus } from "./types.js";

const STATUSES = new Set<ChangeStatus>(["noted", "sent", "working", "handed", "done", "failed", "collected"]);
const KINDS = new Set(["running", "thread", "new"]);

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

export function isChangeAgent(value: unknown): value is ChangeAgent {
  return isObject(value) && typeof value.id === "string" && value.id !== "" && typeof value.name === "string" && typeof value.kind === "string" && KINDS.has(value.kind);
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
    (value.result === null || typeof value.result === "string") &&
    (value.attempts === undefined || (typeof value.attempts === "number" && Number.isInteger(value.attempts) && value.attempts >= 0)) &&
    (value.uncertain === undefined || typeof value.uncertain === "boolean") &&
    (value.agent === undefined || value.agent === null || isChangeAgent(value.agent))
  );
}

export function changeOf(value: ChangeRequest): ChangeRequest {
  const { id, text, at, picture, questionId, notedAt, status, result } = value;
  const agent = value.agent ? { id: value.agent.id, name: value.agent.name, kind: value.agent.kind } : null;
  return { id, text, at, picture, questionId, notedAt, status, result, attempts: value.attempts ?? 0, uncertain: value.uncertain ?? false, agent };
}

export function isStatus(value: unknown): value is ChangeStatus {
  return STATUSES.has(value as ChangeStatus);
}

export function isSendable(change: Pick<ChangeRequest, "status">): boolean {
  return change.status === "noted" || change.status === "failed";
}
