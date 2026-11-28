import type { Issue, Scene, ValidationResult, Visual } from "./types.js";
import { isRecord } from "./util.js";

const OUTSIDE_DATA = new Set(["template", "steps", "version", "id"]);

export function toVisual(scene: Scene): Visual {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(scene)) {
    if (!OUTSIDE_DATA.has(key)) data[key] = value;
  }
  return { template: scene.template, data, steps: scene.steps };
}

export function fromVisual(visual: Visual, id?: string): Scene {
  const scene: Scene = { version: 1, template: visual.template, title: "", steps: visual.steps };
  if (id) scene.id = id;
  for (const [key, value] of Object.entries(visual.data)) {
    if (key !== "version" && key !== "id") scene[key] = value;
  }
  return scene;
}

export function isVisualShape(input: unknown): input is Visual {
  if (!isRecord(input)) return false;
  return "data" in input && "template" in input && "steps" in input && Object.keys(input).every((key) => ["template", "data", "steps"].includes(key));
}

export function visualShapeIssues(input: unknown): Issue[] {
  if (!isRecord(input)) return [{ path: "(root)", message: "A visual must be an object with template, data and steps." }];
  const issues: Issue[] = [];
  for (const key of Object.keys(input)) {
    if (!["template", "data", "steps"].includes(key)) {
      issues.push({ path: key, message: `Unknown field "${key}" in a visual.`, hint: "A visual has only template, data and steps; every other scene field goes inside data." });
    }
  }
  if (typeof input.template !== "string") issues.push({ path: "template", message: "template must be a string." });
  if (!isRecord(input.data)) issues.push({ path: "data", message: "data must be an object with the scene's title, summary and template content." });
  if (!Array.isArray(input.steps)) issues.push({ path: "steps", message: "steps must be an array." });
  return issues;
}

export function scenePathToVisualPath(path: string): string {
  if (path === "" || path === "(root)") return path;
  const head = /^([A-Za-z_$][\w$]*)/.exec(path)?.[1];
  if (!head) return path;
  if (head === "template" || head === "steps" || head === "version" || head === "id") return path;
  return `data.${path}`;
}

export function mapIssuesToVisual(issues: Issue[]): Issue[] {
  return issues.map((issue) => ({ ...issue, path: scenePathToVisualPath(issue.path) }));
}

export function mapResultToVisual(result: ValidationResult, visual: Visual): ValidationResult {
  if (result.ok) {
    const value = isRecord(result.value) && typeof result.value.template === "string" ? toVisual(result.value as Scene) : visual;
    return { ok: true, value, warnings: mapIssuesToVisual(result.warnings) };
  }
  return { ok: false, issues: mapIssuesToVisual(result.issues), warnings: mapIssuesToVisual(result.warnings) };
}
