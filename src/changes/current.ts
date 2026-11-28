import { changeParts } from "./text.js";
import type { ChangeRequest, ChangeStatus } from "./types.js";

export const LISTED_CHANGES = 50;
export const LISTED_CHANGE_CHARS = 300;

export interface CurrentChange {
  id: string;
  request: string;
  understood: string;
  status: ChangeStatus;
}

function cut(text: string): string {
  return text.length > LISTED_CHANGE_CHARS ? `${text.slice(0, LISTED_CHANGE_CHARS - 1)}…` : text;
}

export function currentChange(change: Pick<CurrentChange, "id" | "request" | "understood" | "status">): CurrentChange {
  return { id: change.id, request: cut(change.request), understood: cut(change.understood), status: change.status };
}

export function currentChanges(changes: readonly ChangeRequest[]): CurrentChange[] {
  return changes.slice(-LISTED_CHANGES).map((change) => currentChange({ id: change.id, status: change.status, ...changeParts(change.text) }));
}
