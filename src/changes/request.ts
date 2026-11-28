import { RequestError } from "../ask/question.js";
import { MAX_BRIEF_CHARS, type Route } from "./handoff.js";
import type { Reviewed } from "./review.js";
import { changeProblem, cleanText } from "./text.js";

export const MAX_CHANGES = 50;
export const MAX_SEND = 20;
const CHANGE_ID = /^[a-f0-9]{12}$/;
const MAX_PROMPT_KEY = 200;

export function changeTextFrom(body: Record<string, unknown>): string {
  if (typeof body.text !== "string") throw new RequestError(400, 'The change request needs a "text"');
  const problem = changeProblem(body.text);
  if (problem) throw new RequestError(400, problem);
  return cleanText(body.text);
}

export function idsFrom(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) throw new RequestError(400, 'Send "ids", the change requests to carry out');
  if (value.length > MAX_SEND) throw new RequestError(400, `At most ${MAX_SEND} change requests can be sent at once`);
  if (!value.every((id): id is string => typeof id === "string" && CHANGE_ID.test(id))) throw new RequestError(400, '"ids" must list change request ids');
  return value;
}

export function routesFrom(value: unknown, ids: readonly string[]): Route[] {
  if (!Array.isArray(value) || value.length !== ids.length) throw new RequestError(400, 'Send "routes", the agent the review showed for each listed request');
  return value.map((route) => {
    const { id, agent, brief } = (typeof route === "object" && route !== null ? route : {}) as Record<string, unknown>;
    if (typeof id !== "string" || !ids.includes(id)) throw new RequestError(400, 'Each route needs the "id" of a listed request');
    if (typeof agent !== "string" || agent === "" || agent.length > MAX_PROMPT_KEY) throw new RequestError(400, 'Each route needs the "agent" the review showed');
    if (typeof brief !== "string" || brief.length > MAX_BRIEF_CHARS * 2) throw new RequestError(400, 'Each route needs the "brief" the review showed');
    return { id, agent, brief };
  });
}

export function promptsFrom(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new RequestError(400, 'Send "prompts", exactly what the review showed each agent would receive');
  const entries = Object.entries(value);
  if (entries.length === 0 || entries.some(([key, text]) => key === "" || key.length > MAX_PROMPT_KEY || typeof text !== "string" || text === "")) {
    throw new RequestError(400, 'Send "prompts", exactly what the review showed each agent would receive');
  }
  return Object.fromEntries(entries) as Record<string, string>;
}

function reviewedPart(body: Record<string, unknown>): { ids: string[]; reviewed: Reviewed[]; mode: string } {
  const { texts, mode } = body;
  const ids = idsFrom(body.ids);
  if (!Array.isArray(texts) || texts.length !== ids.length || !texts.every((text): text is string => typeof text === "string")) {
    throw new RequestError(400, 'Send "texts", the text of each listed request as it was reviewed');
  }
  if (typeof mode !== "string" || mode === "") throw new RequestError(400, 'Send "mode", the permission mode the review showed');
  return { ids, reviewed: ids.map((id, index) => ({ id, text: texts[index] as string })), mode };
}

export function reviewedFrom(body: Record<string, unknown>): { reviewed: Reviewed[]; mode: string; prompt: string } {
  const { reviewed, mode } = reviewedPart(body);
  if (typeof body.prompt !== "string" || body.prompt === "") throw new RequestError(400, 'Send "prompt", exactly what the review showed would be kept');
  return { reviewed, mode, prompt: body.prompt };
}

export function handedFrom(body: Record<string, unknown>): { reviewed: Reviewed[]; mode: string; routes: Route[]; prompts: Record<string, string> } {
  const { ids, reviewed, mode } = reviewedPart(body);
  return { reviewed, mode, routes: routesFrom(body.routes, ids), prompts: promptsFrom(body.prompts) };
}
