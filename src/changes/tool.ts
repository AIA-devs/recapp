import type { ToolDefinition } from "../ask/tools.js";
import { EDIT_CHANGE, RECORD_CHANGE, REMOVE_CHANGE } from "./rule.js";
import { changeParts, cleanText, MAX_CHANGE_CHARS, recordedText } from "./text.js";

export const NOTED_RESULT = "Noted in their list of changes. Nothing is changed now: it is carried out only after they review the list and send it. Tell them in your answer that you noted it.";
export const ALREADY_NOTED = "This change is already noted. Tell them you noted it.";
export const EDITED_RESULT = "Changed in their list of changes. Nothing is changed in the product now: it is carried out only after they review the list and send it. Tell them in your answer that you changed it.";
export const REMOVED_RESULT = "Removed from their list of changes. Tell them in your answer that you removed it.";
export const SENT_CHANGE = "This change was already sent, so it can no longer be changed or removed. Tell them so.";

export function noSuchChange(id: string): string {
  return `Their list of changes has no change with the id "${id}". Take the id only from their list of changes as it was last given to you.`;
}

export const RECORD_CHANGE_TOOL: ToolDefinition = {
  name: RECORD_CHANGE,
  description:
    'Note a change the person asks for, so that it is carried out after they review their list of changes and send it. It does not change anything now. "request" is what they asked for, in their own words. "understood" is exactly what you understood should change, in one or two sentences that name the screen or the element.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["request", "understood"],
    properties: {
      request: { type: "string", maxLength: MAX_CHANGE_CHARS },
      understood: { type: "string", maxLength: MAX_CHANGE_CHARS },
    },
  },
};

export const EDIT_CHANGE_TOOL: ToolDefinition = {
  name: EDIT_CHANGE,
  description:
    'Change a change that is in their list of changes and was not sent yet, when they want it to be different. It does not change anything in the product now. "id" is the id of the change in their list of changes. "request" is the new text of what they ask for, in their own words, and "understood" is the new text of what you understood should change; leave out the one that stays as it is.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["id"],
    properties: {
      id: { type: "string" },
      request: { type: "string", maxLength: MAX_CHANGE_CHARS },
      understood: { type: "string", maxLength: MAX_CHANGE_CHARS },
    },
  },
};

export const REMOVE_CHANGE_TOOL: ToolDefinition = {
  name: REMOVE_CHANGE,
  description: 'Remove a change that was not sent yet from their list of changes, when they take it back. "id" is the id of the change in their list of changes.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["id"],
    properties: { id: { type: "string" } },
  },
};

export interface ChangeEdit {
  id: string;
  request: string | null;
  understood: string | null;
}

export function recordArguments(args: Record<string, unknown>): string {
  const { request, understood } = args;
  if (typeof request !== "string" || request.trim() === "") throw new Error('"request" must say what they asked for, in their own words');
  if (understood !== undefined && understood !== null && typeof understood !== "string") throw new Error('"understood" must be a string');
  const text = recordedText(request, typeof understood === "string" ? understood : "");
  if (text.length > MAX_CHANGE_CHARS) throw new Error(`A change request can be at most ${MAX_CHANGE_CHARS} characters long. Say it shorter.`);
  return text;
}

export function changeId(args: Record<string, unknown>): string {
  const { id } = args;
  if (typeof id !== "string" || id.trim() === "") throw new Error('"id" must be the id of a change in their list of changes');
  return id.trim();
}

function optional(args: Record<string, unknown>, name: string): string | null {
  const value = args[name];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new Error(`"${name}" must be a string`);
  return value;
}

export function editArguments(args: Record<string, unknown>): ChangeEdit {
  const id = changeId(args);
  const request = optional(args, "request");
  const understood = optional(args, "understood");
  if (request === null && understood === null) throw new Error('Give the new "request" or the new "understood", or both');
  if (request !== null && cleanText(request) === "") throw new Error('"request" must say what they ask for, in their own words');
  return { id, request, understood };
}

export function editedText(current: string, edit: Pick<ChangeEdit, "request" | "understood">): string {
  const parts = changeParts(current);
  const text = recordedText(edit.request ?? parts.request, edit.understood ?? parts.understood);
  if (text.length > MAX_CHANGE_CHARS) throw new Error(`A change request can be at most ${MAX_CHANGE_CHARS} characters long. Say it shorter.`);
  return text;
}
