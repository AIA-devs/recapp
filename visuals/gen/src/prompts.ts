import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { packageRoot } from "./util.js";

export const PROMPT_NAMES = ["system", "outline", "objects", "steps", "repair", "check", "improve"] as const;
export type PromptName = (typeof PROMPT_NAMES)[number];

const cache = new Map<string, Promise<string>>();

export function loadPrompt(name: PromptName, root = packageRoot()): Promise<string> {
  const path = join(root, "prompts", `${name}.md`);
  let text = cache.get(path);
  if (!text) {
    text = readFile(path, "utf8");
    cache.set(path, text);
  }
  return text;
}

export function placeholders(template: string): string[] {
  return [...new Set([...template.matchAll(/\{\{([a-zA-Z][\w]*)\}\}/g)].map((match) => match[1] as string))];
}

export function fill(template: string, values: Record<string, string>): string {
  const missing = placeholders(template).filter((name) => values[name] === undefined);
  if (missing.length > 0) throw new Error(`Prompt values missing: ${missing.join(", ")}`);
  return template.replace(/\{\{([a-zA-Z][\w]*)\}\}/g, (_, name: string) => values[name] as string);
}

export async function renderPrompt(name: PromptName, values: Record<string, string>, root = packageRoot()): Promise<string> {
  return fill(await loadPrompt(name, root), values);
}
