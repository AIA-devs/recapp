import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { fromVisual, mapResultToVisual, visualShapeIssues } from "./forms.js";
import { standInValidateScene, standInValidateVisual } from "./stand-in.js";
import type { Form, Issue, ValidationResult, Visual } from "./types.js";
import { errorMessage, isRecord, visualsRoot } from "./util.js";

export interface SceneValidator {
  readonly name: string;
  readonly source: "library" | "stand-in";
  validateScene(input: unknown): ValidationResult;
  validateVisual(input: unknown): ValidationResult;
}

export type ValidatorChoice = "auto" | "dist" | "src" | "stand-in" | `${string}.js`;

type LibraryValidate = (input: unknown) => unknown;

export const standInValidator: SceneValidator = {
  name: "structural stand-in (visuals/gen/src/stand-in.ts), not the library",
  source: "stand-in",
  validateScene: standInValidateScene,
  validateVisual: standInValidateVisual,
};

function normaliseIssues(value: unknown): Issue[] {
  if (!Array.isArray(value)) return [];
  return value.map((issue) => {
    const record = isRecord(issue) ? issue : {};
    const normalised: Issue = { path: String(record.path ?? ""), message: String(record.message ?? issue) };
    if (typeof record.hint === "string") normalised.hint = record.hint;
    return normalised;
  });
}

export function normaliseResult(raw: unknown): ValidationResult {
  if (!isRecord(raw)) return { ok: false, issues: [{ path: "(root)", message: "The library's validator returned nothing usable." }], warnings: [] };
  const warnings = normaliseIssues(raw.warnings);
  if (raw.ok === true) return { ok: true, value: raw.value, warnings };
  return { ok: false, issues: normaliseIssues(raw.issues), warnings };
}

export function libraryValidator(name: string, validateScene: LibraryValidate, validateVisual?: LibraryValidate): SceneValidator {
  const scene = (input: unknown): ValidationResult => {
    try {
      return normaliseResult(validateScene(input));
    } catch (error) {
      return { ok: false, issues: [{ path: "(root)", message: `validateScene threw: ${errorMessage(error)}` }], warnings: [] };
    }
  };
  const visual = (input: unknown): ValidationResult => {
    if (validateVisual) {
      try {
        return normaliseResult(validateVisual(input));
      } catch (error) {
        return { ok: false, issues: [{ path: "(root)", message: `validateVisual threw: ${errorMessage(error)}` }], warnings: [] };
      }
    }
    const shapeIssues = visualShapeIssues(input);
    if (shapeIssues.length > 0) return { ok: false, issues: shapeIssues, warnings: [] };
    const mapped = mapResultToVisual(scene(fromVisual(input as Visual)), input as Visual);
    const notDrawn = mapped.warnings.find((warning) => warning.path === "template");
    if (!notDrawn) return mapped;
    const issue: Issue = { path: "template", message: notDrawn.message, hint: notDrawn.hint ?? "The core can mount only templates this build draws: pick one of them." };
    return { ok: false, issues: [issue, ...(mapped.ok ? [] : mapped.issues)], warnings: mapped.warnings.filter((warning) => warning !== notDrawn) };
  };
  return { name, source: "library", validateScene: scene, validateVisual: visual };
}

function skippedTemplate(result: ValidationResult): boolean {
  return result.warnings.some((warning) => warning.path === "template" || warning.path === "data.template");
}

export const STAND_IN_MARK = "(structural stand-in)";

function merge(library: ValidationResult, standIn: ValidationResult): ValidationResult {
  const warnings = [...library.warnings, ...standIn.warnings.map((warning) => ({ ...warning, message: `${warning.message} ${STAND_IN_MARK}` }))];
  if (standIn.ok && library.ok) return { ok: true, value: library.value, warnings };
  const issues = [...(library.ok ? [] : library.issues), ...(standIn.ok ? [] : standIn.issues.map((issue) => ({ ...issue, message: `${issue.message} ${STAND_IN_MARK}` })))];
  return { ok: false, issues, warnings };
}

export function withStandInFallback(validator: SceneValidator): SceneValidator {
  if (validator.source !== "library") return validator;
  return {
    name: `${validator.name}, with the structural stand-in for templates it does not check yet`,
    source: "library",
    validateScene: (input) => {
      const result = validator.validateScene(input);
      return skippedTemplate(result) ? merge(result, standInValidateScene(input)) : result;
    },
    validateVisual: (input) => {
      const result = validator.validateVisual(input);
      return skippedTemplate(result) ? merge(result, standInValidateVisual(input)) : result;
    },
  };
}

export interface LibraryModule {
  label: string;
  module: Record<string, unknown>;
}

async function importModule(file: string, label: string): Promise<LibraryModule | null> {
  if (!existsSync(file)) return null;
  try {
    return { label, module: (await import(pathToFileURL(file).href)) as Record<string, unknown> };
  } catch {
    return null;
  }
}

export async function loadLibraryModule(root = visualsRoot()): Promise<LibraryModule | null> {
  return (await importModule(join(root, "dist", "visuals.js"), "visuals/dist/visuals.js")) ?? (await importModule(join(root, "src", "index.ts"), "visuals/src/index.ts"));
}

async function tryImport(file: string, label: string): Promise<SceneValidator | null> {
  if (!existsSync(file)) return null;
  try {
    const module = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
    if (typeof module.validateScene !== "function") return null;
    const validateVisual = typeof module.validateVisual === "function" ? (module.validateVisual as LibraryValidate) : undefined;
    return withStandInFallback(libraryValidator(validateVisual ? label : `${label}, validateVisual derived from validateScene`, module.validateScene as LibraryValidate, validateVisual));
  } catch {
    return null;
  }
}

export interface ValidatorLoad {
  validator: SceneValidator;
  tried: string[];
}

export async function loadValidator(choice: ValidatorChoice = "auto", root = visualsRoot()): Promise<ValidatorLoad> {
  const dist = join(root, "dist", "visuals.js");
  const src = join(root, "src", "index.ts");
  const tried: string[] = [];
  if (choice === "stand-in") return { validator: standInValidator, tried };
  if (choice.endsWith(".js") && choice !== "dist") {
    tried.push(choice);
    const loaded = await tryImport(choice, `library (${basename(choice)})`);
    if (!loaded) throw new Error(`Could not load validateScene from ${choice}`);
    return { validator: loaded, tried };
  }
  if (choice === "auto" || choice === "dist") {
    tried.push(dist);
    const loaded = await tryImport(dist, "library (visuals/dist/visuals.js)");
    if (loaded) return { validator: loaded, tried };
    if (choice === "dist") throw new Error(`Could not load validateScene from ${dist}`);
  }
  if (choice === "auto" || choice === "src") {
    tried.push(src);
    const loaded = await tryImport(src, "library (visuals/src/index.ts)");
    if (loaded) return { validator: loaded, tried };
    if (choice === "src") throw new Error(`Could not load validateScene from ${src}`);
  }
  return { validator: standInValidator, tried };
}

export function validateForm(validator: SceneValidator, form: Form, input: unknown): ValidationResult {
  return form === "visual" ? validator.validateVisual(input) : validator.validateScene(input);
}
