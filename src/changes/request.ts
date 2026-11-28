import { RequestError } from "../ask/question.js";
import type { Reviewed } from "./review.js";
import { changeProblem, cleanText } from "./text.js";

export const MAX_CHANGES = 50;
export const MAX_SEND = 20;
const CHANGE_ID = /^[a-f0-9]{12}$/;

export function changeTextFrom(body: Record<string, unknown>): string {
  if (typeof body.text !== "string") throw new RequestError(400, 'The change request needs a "text"');
  const problem = changeProblem(body.text);
  if (problem) throw new RequestError(400, problem);
  return cleanText(body.text);
}

export function reviewedFrom(body: Record<string, unknown>): { reviewed: Reviewed[]; mode: string; prompt: string } {
  const { ids, texts, mode, prompt } = body;
  if (!Array.isArray(ids) || ids.length === 0) throw new RequestError(400, 'Send "ids", the change requests to carry out');
  if (ids.length > MAX_SEND) throw new RequestError(400, `At most ${MAX_SEND} change requests can be sent at once`);
  if (!ids.every((id): id is string => typeof id === "string" && CHANGE_ID.test(id))) throw new RequestError(400, '"ids" must list change request ids');
  if (!Array.isArray(texts) || texts.length !== ids.length || !texts.every((text): text is string => typeof text === "string")) {
    throw new RequestError(400, 'Send "texts", the text of each listed request as it was reviewed');
  }
  if (typeof mode !== "string" || mode === "") throw new RequestError(400, 'Send "mode", the permission mode the review showed');
  if (typeof prompt !== "string" || prompt === "") throw new RequestError(400, 'Send "prompt", exactly what the review showed would go to the copy');
  return { reviewed: ids.map((id, index) => ({ id, text: texts[index] as string })), mode, prompt };
}
