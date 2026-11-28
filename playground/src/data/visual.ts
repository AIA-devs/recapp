import type { Visual } from "../product/library";

export type Json = Record<string, unknown>;

export function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDeck(input: unknown): boolean {
  return isRecord(input) && Array.isArray(input["scenes"]);
}

export function isVisual(input: unknown): input is Visual {
  return isRecord(input) && typeof input["template"] === "string" && isRecord(input["data"]) && Array.isArray(input["steps"]);
}

export function visualOf(input: unknown): Visual | null {
  if (isVisual(input)) return input;
  if (!isRecord(input) || isDeck(input)) return null;
  const { template, steps, ...data } = input;
  if (typeof template !== "string" || !Array.isArray(steps)) return null;
  return { template, data, steps };
}

export function sceneOf(input: unknown): Json | null {
  if (isVisual(input)) return { version: 1, ...input.data, template: input.template, steps: input.steps };
  return isRecord(input) ? input : null;
}

export function templateOf(input: unknown): string {
  if (isDeck(input)) return "deck";
  return isRecord(input) && typeof input["template"] === "string" ? input["template"] : "unknown";
}

export function titleOf(input: unknown): string {
  const scene = sceneOf(input);
  const title = scene?.["title"];
  return typeof title === "string" ? title : "";
}

export function summaryOf(input: unknown): string {
  const scene = sceneOf(input);
  const summary = scene?.["summary"];
  return typeof summary === "string" ? summary : "";
}

export function stepsOf(input: unknown): unknown[] {
  if (!isRecord(input)) return [];
  if (Array.isArray(input["scenes"])) return input["scenes"].flatMap((scene) => stepsOf(scene));
  return Array.isArray(input["steps"]) ? input["steps"] : [];
}
