import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { SceneVisual } from "../presentation.js";

export const LIBRARY_ROOT = fileURLToPath(new URL("../../visuals/", import.meta.url));
export const LIBRARY_BUNDLE = "dist/visuals.js";

export interface Issue {
  path: string;
  message: string;
  hint?: string;
}

export interface Validation {
  ok: boolean;
  issues: Issue[];
  warnings: Issue[];
}

export interface CatalogEntry {
  name: string;
  summary: string;
}

export interface Library {
  templates: CatalogEntry[];
  templateFile(name: string): Promise<string | null>;
  validate(visual: unknown): Validation;
  stepMs(visual: SceneVisual): number[];
}

interface StepInfo {
  minMs: number;
}

interface LibraryModule {
  validateVisual(visual: unknown): { ok: boolean; issues?: Issue[]; warnings?: Issue[] };
  listSteps(scene: unknown): StepInfo[];
}

const NAME = /^[a-z][a-z0-9-]*$/;

export function bundlePath(root: string = LIBRARY_ROOT): string {
  return join(root, LIBRARY_BUNDLE);
}

export function sceneOf(visual: SceneVisual): Record<string, unknown> {
  return { version: 1, ...visual.data, template: visual.template, steps: visual.steps };
}

function isEntry(value: unknown): value is CatalogEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.name === "string" && NAME.test(entry.name) && typeof entry.summary === "string";
}

export function catalogEntries(raw: unknown): CatalogEntry[] {
  const templates = typeof raw === "object" && raw !== null ? (raw as { templates?: unknown }).templates : undefined;
  if (!Array.isArray(templates)) throw new Error("The visuals catalog has no list of templates");
  return templates.filter(isEntry).map((entry) => ({ name: entry.name, summary: entry.summary }));
}

function issueList(value: unknown): Issue[] {
  if (!Array.isArray(value)) return [];
  return value.map((issue: Partial<Issue>) => {
    const item: Issue = { path: String(issue.path ?? ""), message: String(issue.message ?? "") };
    if (typeof issue.hint === "string" && issue.hint !== "") item.hint = issue.hint;
    return item;
  });
}

const opened = new Map<string, Promise<Library | null>>();

async function load(root: string): Promise<Library | null> {
  const bundle = bundlePath(root);
  const present = await stat(bundle).then(
    (info) => info.isFile(),
    () => false,
  );
  if (!present) return null;
  const catalog = await readFile(join(root, "catalog.json"), "utf8").catch(() => null);
  if (catalog === null) return null;
  const templates = catalogEntries(JSON.parse(catalog));
  const module = (await import(pathToFileURL(bundle).href)) as LibraryModule;
  const known = new Set(templates.map((entry) => entry.name));
  return {
    templates,
    async templateFile(name) {
      if (!known.has(name)) return null;
      return readFile(join(root, "catalog", `${name}.json`), "utf8").catch(() => null);
    },
    validate(visual) {
      try {
        const result = module.validateVisual(visual);
        const issues = issueList(result.issues);
        if (result.ok !== true && issues.length === 0) issues.push({ path: "", message: "The library refused this visual without saying why." });
        return { ok: result.ok === true && issues.length === 0, issues, warnings: issueList(result.warnings) };
      } catch (error) {
        return { ok: false, issues: [{ path: "", message: `The library could not check this visual: ${error instanceof Error ? error.message : String(error)}` }], warnings: [] };
      }
    },
    stepMs(visual) {
      return module.listSteps(sceneOf(visual)).map((step) => Math.max(0, Math.ceil(step.minMs)));
    },
  };
}

export function openLibrary(root: string = LIBRARY_ROOT): Promise<Library | null> {
  let library = opened.get(root);
  if (!library) {
    library = load(root);
    opened.set(root, library);
    library.catch(() => opened.delete(root));
  }
  return library;
}
