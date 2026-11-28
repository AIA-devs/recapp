import type { StageName } from "../types.js";

export type JsonSchema = Record<string, unknown>;

export interface ModelRequest {
  key: string;
  stage: StageName;
  visual?: string;
  round?: number;
  system: string;
  prompt: string;
  schema: JsonSchema;
  cwd?: string;
}

export interface ModelUsage {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}

export interface ModelAnswer {
  data: unknown;
  durationMs: number;
  model?: string;
  costUsd?: number;
  usage?: ModelUsage;
}

export interface Model {
  readonly name: string;
  readonly recordedForm?: "scene" | "visual";
  ask(request: ModelRequest): Promise<ModelAnswer>;
}

export interface ModelRecord {
  key: string;
  stage: StageName;
  visual?: string;
  round?: number;
  model: string;
  at: string;
  system: string;
  prompt: string;
  schema: JsonSchema;
  answer: ModelAnswer;
  error?: string;
}

export function recordFileName(key: string): string {
  return `${key.replace(/[^a-zA-Z0-9._-]+/g, "__")}.json`;
}
