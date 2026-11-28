import { markPrompt } from "../agents/mark.js";
import { COLLECT_MODE, feedbackText } from "./feedback.js";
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
}

export function leftOutByDefault(changes: readonly ChangeRequest[]): Set<string> {
  return new Set(changes.filter((change) => isSendable(change) && change.uncertain).map((change) => change.id));
}

export function sentPrompt(recap: PromptRecap, changes: ChangeRequest[], rules: WorkRules): string {
  return markPrompt(workPrompt(recap, changes, rules));
}

export function freeze(recap: PromptRecap, changes: readonly ChangeRequest[], left: ReadonlySet<string>, settings: WorkSettings): Frozen {
  const items = changes.filter((change) => isSendable(change) && !left.has(change.id));
  const prompt = items.length === 0 ? "" : settings.mode === COLLECT_MODE ? feedbackText(recap, items) : sentPrompt(recap, items, settings);
  return { items, prompt, mode: settings.mode, summary: settings.summary };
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
