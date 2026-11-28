import { markPrompt } from "../agents/mark.js";
import { COLLECT_MODE, feedbackText } from "./feedback.js";
import { agentPrompts, promptsOf, routeFor, type AgentPrompt, type HandoffRecap, type Plan, type Route } from "./handoff.js";
import { workPrompt, type PromptRecap, type WorkRules } from "./prompt.js";
import { isSendable } from "./shape.js";
import type { ChangeRequest, Mismatch } from "./types.js";

export interface WorkSettings extends WorkRules {
  mode: string;
  summary: string;
}

export interface Reviewed {
  id: string;
  text: string;
}

export interface Frozen {
  items: ChangeRequest[];
  prompt: string;
  mode: string;
  summary: string;
  routes: Route[];
  prompts: Record<string, string>;
  handoffs: AgentPrompt<ChangeRequest>[];
}

export function leftOutByDefault(changes: readonly ChangeRequest[]): Set<string> {
  return new Set(changes.filter((change) => isSendable(change) && change.uncertain).map((change) => change.id));
}

export function sentPrompt(recap: PromptRecap, changes: ChangeRequest[], rules: WorkRules): string {
  return markPrompt(workPrompt(recap, changes, rules));
}

export function freeze(
  recap: HandoffRecap,
  changes: readonly ChangeRequest[],
  left: ReadonlySet<string>,
  settings: WorkSettings,
  plan: Plan | null = null,
  chosen: ReadonlyMap<string, string> = new Map(),
): Frozen {
  const items = changes.filter((change) => isSendable(change) && !left.has(change.id));
  const frozen: Frozen = { items, prompt: "", mode: settings.mode, summary: settings.summary, routes: [], prompts: {}, handoffs: [] };
  if (items.length === 0) return frozen;
  if (settings.mode === COLLECT_MODE) return { ...frozen, prompt: feedbackText(recap, items) };
  if (!plan) return frozen;
  const routes = items.map((item) => {
    const planned = routeFor(plan.routes, item.id, plan.agents);
    return { id: item.id, agent: chosen.get(item.id) ?? planned.agent, brief: planned.brief };
  });
  const handoffs = agentPrompts(recap, items, routes, plan.agents, settings) ?? [];
  return { ...frozen, routes, prompts: promptsOf(handoffs), handoffs };
}

export function differences(reviewed: readonly Reviewed[], current: readonly ChangeRequest[]): Mismatch[] {
  const found: Mismatch[] = [];
  for (const item of reviewed) {
    const now = current.find((change) => change.id === item.id);
    if (!now) found.push({ id: item.id, reason: "removed", text: null });
    else if (!isSendable(now)) found.push({ id: item.id, reason: "sent", text: now.text });
    else if (now.text !== item.text) found.push({ id: item.id, reason: "edited", text: now.text });
  }
  return found;
}

export function notedSince(frozen: Frozen, shown: ReadonlySet<string>, current: readonly ChangeRequest[]): ChangeRequest[] {
  return current.filter((change) => isSendable(change) && !shown.has(change.id) && !frozen.items.some((item) => item.id === change.id));
}

export function differenceText(found: readonly Mismatch[], reviewed: readonly Reviewed[]): string {
  return found
    .map((mismatch) => {
      const before = reviewed.find((item) => item.id === mismatch.id)?.text ?? "";
      const name = `"${before.split("\n")[0]?.slice(0, 80) ?? ""}"`;
      if (mismatch.reason === "removed") return `${name} was removed from the list.`;
      if (mismatch.reason === "sent") return `${name} was already sent.`;
      return `${name} was edited.`;
    })
    .join(" ");
}
