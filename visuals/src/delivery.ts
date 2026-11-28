import { jsonKey } from "./core/json-key.js";
import { formatPath, VizValidationError, type Issue } from "./core/issues.js";
import { describeAt, type SelectedElement } from "./core/selection.js";
import { programOf, validateScene, type ValidationResult } from "./scenes.js";
import { didYouMean, quote, quoteList } from "./core/words.js";
import { browserHost, createVizFromValue, goToWithin, setSelectHandler, type Host, type Theme, type Viz } from "./runtime/viz.js";
import { SPEC_TEMPLATES, TEMPLATES } from "./templates/index.js";

export interface Visual {
  template: string;
  data: unknown;
  steps: unknown[];
}

export type { SelectedElement } from "./core/selection.js";

export interface MountOptions {
  theme: "light" | "dark";
  onSelect?: (element: SelectedElement) => void;
  fullLength?: boolean;
}

export interface Mounted {
  goTo(step: number, options: { animate: boolean }): void;
  destroy(): void;
  readonly viz: Viz;
}

export const GO_TO_WITHIN_MS = 900;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function drawnTemplates(): string[] {
  return [...TEMPLATES.keys()];
}

function shapeIssues(visual: unknown): Issue[] {
  const issues: Issue[] = [];
  if (!isRecord(visual)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const template = visual["template"];
  if (typeof template !== "string") {
    issues.push({ path: "template", message: template === undefined ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${quoteList(drawnTemplates())}.` });
  } else if (!TEMPLATES.has(template)) {
    const known = (SPEC_TEMPLATES as readonly string[]).includes(template);
    const suggestion = known ? undefined : didYouMean(template, drawnTemplates());
    issues.push({
      path: "template",
      message: known ? `The template ${quote(template)} is not drawn by this build of the library.` : `Unknown template ${quote(template)}.`,
      hint: `${suggestion ? `${suggestion} ` : ""}This build draws: ${quoteList(drawnTemplates())}.`,
    });
  }
  if (!isRecord(visual["data"])) issues.push({ path: "data", message: visual["data"] === undefined ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else {
    for (const key of ["template", "steps"]) {
      if (key in visual["data"]) issues.push({ path: `data.${key}`, message: `"${key}" belongs beside "data", not inside it.`, hint: `Move "${key}" to the top level of the visual.` });
    }
  }
  if (!Array.isArray(visual["steps"])) issues.push({ path: "steps", message: visual["steps"] === undefined ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const key of Object.keys(visual)) {
    if (VISUAL_KEYS.has(key)) continue;
    issues.push({ path: formatPath([key]), message: `A visual has no field ${quote(key)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${quote(key)} into "data" if it belongs to the scene, or remove it.` });
  }
  if (isRecord(visual["data"]) && "scenes" in visual["data"]) {
    issues.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." });
  }
  return issues;
}

function sceneOf(visual: Visual): Record<string, unknown> {
  return { version: 1, ...(visual.data as Record<string, unknown>), template: visual.template, steps: visual.steps };
}

const SCENE_ONLY = new Set(["template", "steps"]);
const VISUAL_KEYS = new Set(["template", "data", "steps"]);

export function visualPath(path: string): string {
  if (path === "") return "";
  const match = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(path);
  const head = match?.[1] ?? "";
  const rest = match?.[2] ?? "";
  if (SCENE_ONLY.has(head)) return path;
  if (head === "") return `data${path}`;
  return `data.${head}${rest}`;
}

function mapIssues(issues: readonly Issue[]): Issue[] {
  return issues.map((issue) => ({ ...issue, path: visualPath(issue.path) }));
}

interface Checked {
  key: string;
  result: ValidationResult;
}

const CHECKED = new WeakMap<object, Checked>();

function copyResult(result: ValidationResult): ValidationResult {
  const warnings = result.warnings.map((issue) => ({ ...issue }));
  if (!result.ok) return { ok: false, issues: result.issues.map((issue) => ({ ...issue })), warnings };
  return { ok: true, value: structuredClone(result.value), warnings };
}

export function validateVisual(visual: unknown): ValidationResult {
  if (typeof visual !== "object" || visual === null) return checkVisual(visual);
  const key = jsonKey(visual);
  if (key === null) return checkVisual(visual);
  const known = CHECKED.get(visual);
  if (known && known.key === key) return copyResult(known.result);
  const result = checkVisual(visual);
  let kept: ValidationResult;
  try {
    kept = copyResult(result);
  } catch {
    return result;
  }
  CHECKED.set(visual, { key, result: kept });
  return result;
}

function checkVisual(visual: unknown): ValidationResult {
  const shape = shapeIssues(visual);
  if (shape.length > 0) return { ok: false, issues: shape, warnings: [] };
  const result = validateScene(sceneOf(visual as Visual));
  if (result.ok) return { ok: true, value: result.value, warnings: mapIssues(result.warnings) };
  return { ok: false, issues: mapIssues(result.issues), warnings: mapIssues(result.warnings) };
}

export function mountWithHost(host: Host, container: HTMLElement, visual: Visual, options: MountOptions): Mounted {
  const result = validateVisual(visual);
  if (!result.ok) throw new VizValidationError(result.issues, result.warnings);
  const theme: Theme = options.theme;
  const viz = createVizFromValue(host, container, result.value, { theme, step: -1 });
  const onSelect = options.onSelect;
  if (typeof onSelect === "function") setSelectHandler(viz, (element) => onSelect(element));
  const within = options.fullLength === true ? null : GO_TO_WITHIN_MS;
  return {
    viz,
    goTo(step: number, goOptions: { animate: boolean }): void {
      goToWithin(viz, step, goOptions.animate, within);
    },
    destroy(): void {
      viz.destroy();
    },
  };
}

export function describeElement(visual: Visual, id: string, step?: number): SelectedElement | null {
  const result = validateVisual(visual);
  if (!result.ok) throw new VizValidationError(result.issues, result.warnings);
  const program = programOf(result.value);
  const n = step ?? program.length - 1;
  if (typeof n !== "number" || !Number.isInteger(n) || n < -1 || n >= program.length) {
    throw new RangeError(`Step must be an integer from -1 to ${String(program.length - 1)}; got ${String(n)}.`);
  }
  if (typeof id !== "string") return null;
  const entry = program.sceneOf(n);
  const source = entry.engine.selection;
  if (!source) return null;
  const local = n >= 0 ? program.at(n).step : -1;
  return describeAt(entry.scene, source, { index: n, step: local, sceneNumber: entry.index + 1, sceneCount: program.scenes.length }, id);
}

export function mount(container: HTMLElement, visual: Visual, options: MountOptions): Mounted {
  if (!container || typeof container !== "object" || !container.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return mountWithHost(browserHost(container.ownerDocument), container, visual, options);
}

