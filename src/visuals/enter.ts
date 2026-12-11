import type { SceneVisual } from "../presentation.js";
import type { Issue, Library, Validation } from "./library.js";

type Entry = Record<string, unknown>;

type FocusLevel = "wide" | "narrow" | "none";

interface Part {
  id: string;
  path: string;
  object: Entry;
  from?: string;
  to?: string;
}

interface Entering {
  id: string;
  step: number;
  index: number;
  part: Part;
}

export interface Expansion {
  visual: SceneVisual;
  issues: Issue[];
  entering: Entering[];
  written: Map<number, number>;
  focused: Set<number>;
}

function isEntry(value: unknown): value is Entry {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function partsOf(data: Entry): Map<string, Part> {
  const parts = new Map<string, Part>();
  const visit = (value: unknown, path: string, root: boolean): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`, false));
      return;
    }
    if (!isEntry(value)) return;
    if (!root) {
      const line = typeof value.from === "string" && typeof value.to === "string" ? { from: value.from, to: value.to } : {};
      const id = typeof value.id === "string" && value.id !== "" ? value.id : line.from !== undefined ? `${line.from}->${line.to}` : null;
      if (id !== null && !parts.has(id)) parts.set(id, { id, path, object: value, ...line });
    }
    for (const [key, inner] of Object.entries(value)) visit(inner, `${path}.${key}`, false);
  };
  visit(data, "data", true);
  return parts;
}

export function hasEnter(visual: Pick<SceneVisual, "steps">): boolean {
  return Array.isArray(visual.steps) && visual.steps.some((step) => isEntry(step) && "enter" in step);
}

function listed(step: Entry, field: string): string[] {
  const value = step[field];
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
}

function known(parts: Map<string, Part>): string {
  const ids = [...parts.keys()];
  const shown = ids.slice(0, 12).map((id) => `"${id}"`).join(", ");
  return ids.length > 12 ? `${shown} and ${ids.length - 12} more` : shown;
}

export function expandEnter(visual: SceneVisual, levels: ReadonlyMap<number, FocusLevel> = new Map()): Expansion {
  const empty: Expansion = { visual, issues: [], entering: [], written: new Map(), focused: new Set() };
  if (!hasEnter(visual) || !isEntry(visual.data)) return empty;
  const data = structuredClone(visual.data);
  const steps = structuredClone(visual.steps);
  const parts = partsOf(data);
  const issues: Issue[] = [];
  const entering: Entering[] = [];
  const enteredAt = new Map<string, number>();
  steps.forEach((step, stepIndex) => {
    if (!isEntry(step) || !("enter" in step)) return;
    const raw = step.enter;
    delete step.enter;
    const path = `steps[${stepIndex}].enter`;
    if (!Array.isArray(raw)) {
      issues.push({ path, message: `"enter" must be a list of ids.`, hint: 'Write the ids of the parts this step brings in, such as "enter": ["queue"].' });
      return;
    }
    raw.forEach((id, index) => {
      const where = `${path}[${index}]`;
      if (typeof id !== "string" || id === "") {
        issues.push({ path: where, message: `"enter" holds something that is not an id.`, hint: "Write each part as its id, a string." });
        return;
      }
      const before = enteredAt.get(id);
      if (before !== undefined) {
        issues.push({ path: where, message: `"${id}" already enters at steps[${before}].`, hint: "A part enters once, at the step whose sentence first talks about it." });
        return;
      }
      const part = parts.get(id);
      if (!part) {
        issues.push({ path: where, message: `There is no object with id "${id}" in "data".`, hint: `Enter only ids that "data" defines: ${known(parts)}.` });
        return;
      }
      const shownAt = steps.findIndex((other, at) => at <= stepIndex && isEntry(other) && listed(other, "show").includes(id));
      if (shownAt >= 0) {
        issues.push({ path: where, message: `"${id}" enters here and is also named in "show" at steps[${shownAt}].`, hint: `Name it in "enter" alone: that keeps it off the picture until this step and brings it in here.` });
        return;
      }
      enteredAt.set(id, stepIndex);
      entering.push({ id, step: stepIndex, index, part });
    });
  });
  const written = new Map<number, number>();
  const focused = new Set<number>();
  for (const entry of entering) entry.part.object.hidden = true;
  const onScreen = (id: string, at: number): boolean => {
    const entered = enteredAt.get(id);
    if (entered !== undefined) return entered <= at;
    const part = parts.get(id);
    return part !== undefined && part.object.hidden !== true;
  };
  steps.forEach((step, stepIndex) => {
    if (!isEntry(step)) return;
    const here = entering.filter((entry) => entry.step === stepIndex).map((entry) => entry.id);
    if (here.length === 0) return;
    const show = Array.isArray(step.show) ? step.show : [];
    written.set(stepIndex, show.length);
    step.show = [...show, ...here];
    const level = levels.get(stepIndex) ?? "wide";
    if ("focus" in step || level === "none") return;
    const lines =
      level === "wide"
        ? [...parts.values()]
            .filter((part) => part.from !== undefined && part.to !== undefined && !here.includes(part.id) && onScreen(part.id, stepIndex))
            .filter((part) => [part.from, part.to].some((end) => here.includes(end as string)) && [part.from, part.to].every((end) => onScreen(end as string, stepIndex)))
            .map((part) => part.id)
        : [];
    step.focus = [...here, ...lines];
    focused.add(stepIndex);
  });
  return { visual: { ...visual, data, steps }, issues, entering, written, focused };
}

const SHOW = /^steps\[(\d+)\]\.show\[(\d+)\](.*)$/;
const FOCUS = /^steps\[(\d+)\]\.focus(\[|$)/;

function mapped(issue: Issue, expansion: Expansion): Issue {
  const show = SHOW.exec(issue.path);
  if (show) {
    const step = Number(show[1]);
    const written = expansion.written.get(step);
    const at = Number(show[2]) - (written ?? 0);
    const entry = written === undefined ? undefined : expansion.entering.filter((candidate) => candidate.step === step)[at];
    if (entry) return { ...issue, path: `steps[${step}].enter[${entry.index}]${show[3]}`, message: issue.message.replace("cannot be shown here", "cannot enter here") };
    return issue;
  }
  const entry = expansion.entering.find((candidate) => issue.path === `${candidate.part.path}.hidden` || issue.path.startsWith(`${candidate.part.path}.hidden.`));
  if (entry) {
    return {
      path: `steps[${entry.step}].enter[${entry.index}]`,
      message: `"${entry.id}" cannot enter on its own: this kind of object is always drawn while what holds it is.`,
      hint: 'Enter what holds it, such as its group, table or lane, or leave it out of "enter" and point at it with "focus" or "pulse".',
    };
  }
  return issue;
}

function focusSteps(issues: Issue[], expansion: Expansion): number[] {
  return issues.flatMap((issue) => {
    const found = FOCUS.exec(issue.path);
    const step = found ? Number(found[1]) : -1;
    return expansion.focused.has(step) ? [step] : [];
  });
}

export interface Revealed extends Validation {
  visual: SceneVisual;
}

export function revealedVisual(visual: SceneVisual, library: Pick<Library, "validate">): Revealed {
  if (!hasEnter(visual)) return { visual, ...library.validate(visual) };
  const levels = new Map<number, FocusLevel>();
  let expansion = expandEnter(visual, levels);
  let checked = library.validate(expansion.visual);
  for (let round = 0; round < 2; round++) {
    const failing = focusSteps(checked.issues, expansion);
    if (failing.length === 0) break;
    for (const step of failing) levels.set(step, levels.get(step) === "narrow" ? "none" : "narrow");
    expansion = expandEnter(visual, levels);
    checked = library.validate(expansion.visual);
  }
  const issues = [...expansion.issues, ...checked.issues.map((issue) => mapped(issue, expansion))];
  const warnings = checked.warnings.map((issue) => mapped(issue, expansion));
  return { visual: expansion.visual, ok: issues.length === 0, issues, warnings };
}

export function startsEmpty(visual: SceneVisual): boolean {
  if (!isEntry(visual.data)) return false;
  const tops = Object.values(visual.data)
    .filter(Array.isArray)
    .flat()
    .filter((item): item is Entry => isEntry(item) && typeof item.id === "string" && !(typeof item.from === "string" && typeof item.to === "string"));
  return tops.length > 0 && tops.every((item) => item.hidden === true);
}
