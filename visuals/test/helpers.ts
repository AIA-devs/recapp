import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { validateScene, type ValidationResult } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { SPEC_TEMPLATES, TEMPLATES } from "../src/templates/index.js";

const here = dirname(fileURLToPath(import.meta.url));
export const examplesDir = join(here, "..", "examples");

export function example(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(examplesDir, `${name}.json`), "utf8")) as Record<string, unknown>;
}

export function exampleNames(): string[] {
  return readdirSync(examplesDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/, ""))
    .sort();
}

export const NOT_DRAWN: string | undefined = SPEC_TEMPLATES.find((name) => !TEMPLATES.has(name));

export function notDrawnScene(): Record<string, unknown> {
  const name = exampleNames().find((candidate) => example(candidate)["template"] === NOT_DRAWN);
  return name !== undefined ? example(name) : { version: 1, template: NOT_DRAWN, title: "A template this build does not draw", steps: [{}] };
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export type Json = Record<string, unknown>;

export function baseScene(): Json {
  return {
    version: 1,
    id: "base",
    template: "flow",
    title: "Base scene",
    nodes: [
      { id: "web", kind: "client", label: "Web" },
      { id: "api", kind: "service", label: "API", group: "backend", inside: { nodes: [{ id: "handler", kind: "function", label: "handler" }, { id: "check", kind: "function", label: "check" }], edges: [{ from: "handler", to: "check" }] } },
      { id: "db", kind: "database", label: "DB", group: "backend" },
      { id: "spare", kind: "cache", label: "Spare", hidden: true },
    ],
    edges: [
      { from: "web", to: "api", label: "HTTPS" },
      { from: "api", to: "db" },
      { from: "api", to: "spare", hidden: true },
    ],
    groups: [{ id: "backend", label: "Backend" }],
    steps: [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }],
  };
}

export function withStep(step: Json, index = 1, scene: Json = baseScene()): Json {
  const copy = clone(scene);
  (copy["steps"] as Json[])[index] = { ...((copy["steps"] as Json[])[index] ?? {}), ...step };
  return copy;
}

export function issuesOf(result: ValidationResult): Issue[] {
  return result.ok ? [] : result.issues;
}

export function expectError(input: unknown, path: string, pattern?: RegExp): Issue {
  const result = validateScene(input);
  const issues = issuesOf(result);
  const match = issues.find((issue) => issue.path === path && (pattern === undefined || pattern.test(issue.message)));
  if (!match) {
    throw new Error(`Expected an error at ${path}${pattern ? ` matching ${String(pattern)}` : ""}, got ${JSON.stringify(result.ok ? { ok: true, warnings: result.warnings } : issues, null, 1)}`);
  }
  return match;
}

export function expectWarning(input: unknown, path: string, pattern?: RegExp): Issue {
  const result = validateScene(input);
  const match = result.warnings.find((issue) => issue.path === path && (pattern === undefined || pattern.test(issue.message)));
  if (!match) throw new Error(`Expected a warning at ${path}, got ${JSON.stringify(result, null, 1)}`);
  return match;
}

export function expectValid(input: unknown): ValidationResult & { ok: true } {
  const result = validateScene(input);
  if (!result.ok) throw new Error(`Expected a valid scene, got ${JSON.stringify(result.issues, null, 1)}`);
  return result;
}

export function expectClean(input: unknown): void {
  const result = expectValid(input);
  if (result.warnings.length > 0) throw new Error(`Expected no warnings, got ${JSON.stringify(result.warnings, null, 1)}`);
}
