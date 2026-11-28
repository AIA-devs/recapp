import type { ToolDefinition } from "../ask/tools.js";
import { RECORD_CHANGE } from "./rule.js";
import { MAX_CHANGE_CHARS, recordedText } from "./text.js";

export const NOTED_RESULT = "Noted in their list of changes. Nothing is changed now: it is carried out only after they review the list and send it. Tell them in your answer that you noted it.";
export const ALREADY_NOTED = "This change is already noted. Tell them you noted it.";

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

export function recordArguments(args: Record<string, unknown>): string {
  const { request, understood } = args;
  if (typeof request !== "string" || request.trim() === "") throw new Error('"request" must say what they asked for, in their own words');
  if (understood !== undefined && understood !== null && typeof understood !== "string") throw new Error('"understood" must be a string');
  const text = recordedText(request, typeof understood === "string" ? understood : "");
  if (text.length > MAX_CHANGE_CHARS) throw new Error(`A change request can be at most ${MAX_CHANGE_CHARS} characters long. Say it shorter.`);
  return text;
}
