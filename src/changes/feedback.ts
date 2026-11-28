import type { Moment } from "../ask/types.js";
import { noted, type PromptRecap } from "./prompt.js";
import { cleanText } from "./text.js";

export const COLLECT_MODE = "collect";
export const COLLECT_SUMMARY = "This is a demo of recapp with no agents behind it, so nothing you send is carried out and nothing on this page changes. On your own machine, Send hands each change to the local agent that has the context for it, such as the thread that built the work, and starts a new agent when none fits.";
export const COLLECTED_RESULT = "Not carried out: this demo has no agents. On your own machine it would go to the agent that built the work.";

export function feedbackText(recap: PromptRecap, changes: { text: string; at: Moment }[]): string {
  const count = changes.length === 1 ? "one change request" : `${changes.length} change requests`;
  const requests = changes.map((change, index) => `${index + 1}. Noted ${noted(recap, change.at)}:\n${cleanText(change.text)}`);
  return [`${count.charAt(0).toUpperCase()}${count.slice(1)} from a viewer of this demo recap. Nothing is carried out.`, ...requests].join("\n\n");
}
