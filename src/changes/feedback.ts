import type { Moment } from "../ask/types.js";
import { noted, type PromptRecap } from "./prompt.js";
import { cleanText } from "./text.js";

export const COLLECT_MODE = "collect";
export const COLLECT_SUMMARY = "This is a demo of recapp: what you send goes to the recapp team as feedback. No agent works on it, and nothing on this page changes.";
export const COLLECTED_RESULT = "Sent to the recapp team. Nothing was changed here.";

export function feedbackText(recap: PromptRecap, changes: { text: string; at: Moment }[]): string {
  const count = changes.length === 1 ? "one change request" : `${changes.length} change requests`;
  const requests = changes.map((change, index) => `${index + 1}. Noted ${noted(recap, change.at)}:\n${cleanText(change.text)}`);
  return [`For the recapp team: ${count} from a viewer of this recap. Nothing is carried out.`, ...requests].join("\n\n");
}
