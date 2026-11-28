import { catalogList, contentAnswerSchema, filterGuide, getTemplate, guidanceOf, mentionedTemplates, notOffered, splitSections, stepsAnswerSchema, summaryOf, wholeAnswerSchema, type Catalog, type TemplateDoc } from "./catalog.js";
import { fromVisual, isVisualShape, scenePathToVisualPath, toVisual } from "./forms.js";
import type { JsonSchema, Model, ModelAnswer, ModelRequest } from "./model/types.js";
import { renderPrompt } from "./prompts.js";
import { measureLimits } from "./limits.js";
import { sceneObjects } from "./objects.js";
import { limitsText, preparesText, reachedText, sizesText, sourcesText, stepCountsText } from "./templates.js";
import { checkRefs, refIssues } from "./refs.js";
import { rubricForModel, type RubricPoint } from "./rubric.js";
import type { RunDir } from "./run.js";
import type {
  CheckLog,
  CheckVerdict,
  Form,
  Issue,
  Outline,
  OutlineVisual,
  RefCheck,
  Scene,
  ValidationLog,
  ValidationResult,
  ValidationRound,
  Visual,
  WorkContext,
} from "./types.js";
import { isRecord } from "./util.js";
import { STAND_IN_MARK, validateForm, type SceneValidator } from "./validator.js";

export const MAX_VISUALS = 4;
const LIBRARY_WARNING_PATHS = ["template", "data.template"];
const ID_PATTERN = /^[a-z][a-z0-9-]*$/;

export type Mode = "fresh" | "copy";

export interface StageEnv {
  run: RunDir;
  model: Model;
  form: Form;
  mode: Mode;
  validator: SceneValidator;
  catalog: Catalog;
  rubric: RubricPoint[];
  maxRepairRounds: number;
  selfCheck: boolean;
  log: (line: string) => void;
  ask(request: Omit<ModelRequest, "system" | "cwd">): Promise<ModelAnswer>;
  once(key: string, value: string): string;
  madeHere: Set<string>;
}

export const GIVEN_EARLIER = "(as given earlier in this conversation)";

const INTRO: Record<string, Record<Mode, string>> = {
  outline: {
    fresh: "A coding agent finished a piece of work. Below is what the person asked for, what the agent reports it did, and the change itself. You plan the visuals that will explain this work to the person.",
    copy: "Plan the visuals that will explain this work to the person who asked for it.",
  },
  objects: {
    fresh: "A coding agent finished a piece of work. The visuals that explain it are planned. You now write the objects of one of them: the things in the picture. Steps come in the next stage.",
    copy: "Write the objects of one of the visuals you planned: the things in the picture. Steps come in the next request.",
  },
  steps: {
    fresh: "A coding agent finished a piece of work. You now write the steps of one visual whose objects are already written. A step is one beat of the story: what the narrator says and what the picture does at that moment.",
    copy: "Write the steps of the visual whose objects you wrote last. A step is one beat of the story: what the narrator says and what the picture does at that moment.",
  },
  check: {
    fresh: "A coding agent finished a piece of work, and a visual was written to explain it. Review the visual as a strict reviewer who knows the code. You do not see the picture, only its JSON; judge what the JSON lets you judge.",
    copy: "Review the visual below as a strict reviewer who knows the code. You do not see the picture, only its JSON; judge what the JSON lets you judge.",
  },
  improve: {
    fresh: "A reviewer judged the visual below against the rubric, and some points failed. Make one improved version: fix the failed points and keep everything that already works.",
    copy: "A reviewer judged the visual below against the rubric, and some points failed. Make one improved version: fix the failed points and keep everything that already works.",
  },
};

function intro(env: StageEnv, stage: keyof typeof INTRO): string {
  return (INTRO[stage] as Record<Mode, string>)[env.mode];
}

async function contextBlock(env: StageEnv): Promise<string> {
  if (env.mode === "copy") return "";
  return `<context>\n${(await env.run.readText("context.md")).trim()}\n</context>\n`;
}

function fence(value: unknown): string {
  return `\`\`\`json\n${typeof value === "string" ? value : JSON.stringify(value, null, 2)}\n\`\`\``;
}

export function visualDir(id: string, file: string): string {
  return `visuals/${id}/${file}`;
}

export function guideSection(catalog: Catalog, name: string, template?: string): string {
  const section = splitSections(catalog.general)[name];
  if (section === undefined) throw new Error(`guidance/general.md has no "## ${name}" section`);
  const keep = template === undefined ? (names: string[]) => names.every((item) => catalog.templates.has(item)) : (names: string[]) => names.includes(template);
  return filterGuide(section, catalog.known, keep);
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim()) : [];
}

function retryNote(problems: string[], previous: unknown): string {
  return [
    "",
    "## Your previous answer could not be used",
    "",
    ...problems.map((problem) => `- ${problem}`),
    "",
    "Previous answer:",
    "",
    "```json",
    json(previous),
    "```",
    "",
    "Answer again with the whole JSON, fixed.",
  ].join("\n");
}

export function outlineSchema(catalog: Catalog): JsonSchema {
  const text = { type: "string" };
  const list = { type: "array", items: { type: "string" } };
  return {
    type: "object",
    additionalProperties: false,
    required: ["visuals", "skipped"],
    properties: {
      visuals: {
        type: "array",
        minItems: 1,
        maxItems: MAX_VISUALS,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["id", "template", "title", "question", "purpose", "mustShow", "objects", "beats"],
          properties: {
            id: text,
            template: { type: "string", enum: [...catalog.templates.keys()] },
            title: text,
            question: text,
            purpose: text,
            mustShow: list,
            objects: list,
            beats: list,
          },
        },
      },
      skipped: text,
    },
  };
}

export function checkOutline(data: unknown, catalog: Catalog): { outline: Outline; problems: string[] } {
  const problems: string[] = [];
  const raw = isRecord(data) ? data : {};
  const items = Array.isArray(raw.visuals) ? raw.visuals : [];
  if (items.length === 0) problems.push("visuals must list at least one visual.");
  if (items.length > MAX_VISUALS) problems.push(`At most ${MAX_VISUALS} visuals; this answer has ${items.length}.`);
  const seen = new Set<string>();
  const visuals: OutlineVisual[] = items.slice(0, MAX_VISUALS).map((item, index) => {
    const record = isRecord(item) ? item : {};
    const id = typeof record.id === "string" ? record.id.trim() : "";
    if (!ID_PATTERN.test(id)) problems.push(`visuals[${index}].id "${id}" must match ^[a-z][a-z0-9-]*$.`);
    if (seen.has(id)) problems.push(`visuals[${index}].id "${id}" is used twice.`);
    seen.add(id);
    const template = typeof record.template === "string" ? record.template : "";
    if (!catalog.templates.has(template)) problems.push(`visuals[${index}].template "${template}" is not in the catalog. Use one of: ${[...catalog.templates.keys()].join(", ")}.`);
    const text = (key: string): string => {
      const value = record[key];
      if (typeof value !== "string" || value.trim() === "") {
        problems.push(`visuals[${index}].${key} must be a non-empty string.`);
        return "";
      }
      return value.trim();
    };
    const visual: OutlineVisual = {
      id,
      template,
      title: text("title"),
      question: text("question"),
      purpose: text("purpose"),
      mustShow: strings(record.mustShow),
      objects: strings(record.objects),
      beats: strings(record.beats),
    };
    if (visual.mustShow.length === 0) problems.push(`visuals[${index}].mustShow is empty.`);
    if (visual.beats.length === 0) problems.push(`visuals[${index}].beats is empty.`);
    return visual;
  });
  return { outline: { visuals, skipped: typeof raw.skipped === "string" ? raw.skipped.trim() : "" }, problems };
}

export function checkObjects(data: unknown, doc: TemplateDoc): string[] {
  if (!isRecord(data)) return ["The answer must be a JSON object with the scene's title, summary and content."];
  const problems: string[] = [];
  if (typeof data.title !== "string" || data.title.trim() === "") problems.push("title is missing.");
  for (const key of doc.required) {
    const value = data[key];
    if (value === undefined || (Array.isArray(value) && value.length === 0)) problems.push(`"${key}" is required and must not be empty.`);
  }
  if ("steps" in data) problems.push("Do not write steps yet: they are written in the next stage.");
  return problems;
}

export function checkSteps(data: unknown): string[] {
  if (!isRecord(data) || !Array.isArray(data.steps)) return ['The answer must be { "steps": [ ... ] }.'];
  if (data.steps.length === 0) return ["steps is empty."];
  if (data.steps.some((step) => !isRecord(step))) return ["Every step must be an object."];
  return [];
}

export interface AddressableId {
  id: string;
  type: string;
  label: string;
}

export function addressableIds(content: unknown, template?: string): AddressableId[] {
  return sceneObjects(content, template).map((object) => ({ id: object.id, type: object.type, label: object.label }));
}

export function idIndex(content: unknown, template?: string): string {
  const ids = addressableIds(content, template);
  if (ids.length === 0) return "(no objects)";
  return ids.map((entry) => `- ${entry.type} \`${entry.id}\`${entry.label ? `: ${entry.label}` : ""}`).join("\n");
}

export function assemble(id: string, doc: TemplateDoc, objects: Record<string, unknown>, steps: unknown[]): Scene {
  const scene: Record<string, unknown> = { version: 1, id, template: doc.name, title: String(objects.title ?? "") };
  if (typeof objects.summary === "string" && objects.summary.trim() !== "") scene.summary = objects.summary;
  for (const key of doc.content) if (objects[key] !== undefined) scene[key] = objects[key];
  for (const [key, value] of Object.entries(objects)) {
    if (!(key in scene) && key !== "summary") scene[key] = value;
  }
  scene.steps = steps;
  return scene as Scene;
}

export function sceneOf(candidate: unknown, form: Form, id: string): Scene | null {
  if (form === "visual") return isVisualShape(candidate) && isRecord(candidate.data) ? fromVisual(candidate, id) : null;
  return isRecord(candidate) && typeof candidate.template === "string" ? (candidate as Scene) : null;
}

export function bothForms(candidate: unknown, form: Form, id: string): { scene: Scene | null; visual: Visual | null } {
  const scene = sceneOf(candidate, form, id);
  if (form === "visual") return { scene, visual: isVisualShape(candidate) ? candidate : null };
  return { scene, visual: scene ? toVisual(scene) : null };
}

export function answerWith(field: "fixed" | "improved", doc: TemplateDoc, form: Form): JsonSchema {
  const whole = wholeAnswerSchema(doc, form);
  const { $defs } = whole;
  const body = Object.fromEntries(Object.entries(whole).filter(([key]) => key !== "$defs"));
  const schema: JsonSchema = { type: "object", additionalProperties: false, required: [field, "changes"], properties: { [field]: body, changes: { type: "array", items: { type: "string" } } } };
  if ($defs !== undefined) schema.$defs = $defs;
  return schema;
}

export function limitIssues(scene: Scene | null, warnings: Issue[], form: Form): Issue[] {
  const own = scene ? measureLimits(scene).soft.map((issue) => (form === "visual" ? { ...issue, path: scenePathToVisualPath(issue.path) } : issue)) : [];
  const paths = new Set(own.map((issue) => issue.path));
  const library = warnings.filter((warning) => !LIBRARY_WARNING_PATHS.includes(warning.path) && !warning.message.endsWith(STAND_IN_MARK) && !paths.has(warning.path));
  return [...own, ...library];
}

function renderIssues(issues: Issue[]): string {
  if (issues.length === 0) return "(none)";
  return issues.map((issue, index) => `${index + 1}. \`${issue.path || "(root)"}\`: ${issue.message}${issue.hint ? ` Hint: ${issue.hint}` : ""}`).join("\n");
}

function changedFilesText(context: WorkContext): string {
  const files = context.files ?? [];
  if (files.length === 0) return "(not given)";
  return files.map((file) => `- ${file.path} (${file.status})`).join("\n");
}

interface LoopSpec {
  visual: OutlineVisual;
  doc: TemplateDoc;
  context: WorkContext;
  keyPrefix: "repair" | "improve-repair";
  filePrefix: "" | "improve-";
}

export interface LoopResult {
  log: ValidationLog;
  candidate: unknown;
  refs: RefCheck[];
}

async function refChecksFor(candidate: unknown, env: StageEnv, spec: LoopSpec): Promise<RefCheck[]> {
  const root = spec.context.repo?.root;
  if (!root) return [];
  const scene = sceneOf(candidate, env.form, spec.visual.id);
  if (!scene) return [];
  const repo: { root: string; base?: string; changedFiles: string[] } = { root, changedFiles: (spec.context.files ?? []).map((file) => file.path) };
  if (spec.context.repo?.base) repo.base = spec.context.repo.base;
  return checkRefs(scene, repo);
}

const PLAN_TEMPLATE_HINT = "Keep the template of the plan";

export function templateOf(candidate: unknown): string | null {
  return isRecord(candidate) && typeof candidate.template === "string" ? candidate.template : null;
}

export function offeredOnly(result: ValidationResult, candidate: unknown, catalog: Catalog, planned: string): ValidationResult {
  const template = templateOf(candidate);
  if (template === null || template === planned) return result;
  const message = catalog.templates.has(template)
    ? `The template "${template}" is not the template of the plan: this visual was planned, checked and written as "${planned}".`
    : `The template "${template}" is not offered in this run: the catalog in use lists only ${[...catalog.templates.keys()].map((name) => `"${name}"`).join(", ")}.`;
  const issue: Issue = { path: "template", message, hint: `${PLAN_TEMPLATE_HINT}, "${planned}", and its content.` };
  return { ok: false, issues: [issue, ...(result.ok ? [] : result.issues)], warnings: result.warnings };
}

export function bestRound(rounds: ValidationRound[]): number {
  let best = rounds.length - 1;
  const score = (round: ValidationRound): number => (round.issues.some((issue) => issue.path === "template" && issue.hint?.startsWith(PLAN_TEMPLATE_HINT) === true) ? 1_000_000_000 : 0) + (round.ok ? 0 : 1_000_000 + round.issues.length * 10_000) + round.refIssues.length * 100 + (round.breaches?.length ?? 0);
  for (let index = rounds.length - 1; index >= 0; index--) {
    if (score(rounds[index] as ValidationRound) < score(rounds[best] as ValidationRound)) best = index;
  }
  return best;
}

export async function validateLoop(env: StageEnv, spec: LoopSpec, first: unknown): Promise<LoopResult> {
  const rounds: ValidationRound[] = [];
  const kept: { candidate: unknown; refs: RefCheck[] }[] = [];
  let candidate = first;
  let refs: RefCheck[] = [];
  let changes: string[] | undefined;
  let stopped: string | undefined;
  const id = spec.visual.id;
  for (let round = 0; ; round++) {
    const name = round === 0 ? `${spec.filePrefix}draft` : `${spec.filePrefix}repair-${round}`;
    const file = visualDir(id, `${name}.${env.form}.json`);
    await env.run.writeJson(file, candidate);
    const result = offeredOnly(validateForm(env.validator, env.form, candidate), candidate, env.catalog, spec.doc.name);
    refs = await refChecksFor(candidate, env, spec);
    const refProblems = refIssues(refs).map((issue) => (env.form === "visual" ? { ...issue, path: scenePathToVisualPath(issue.path) } : issue));
    const issues = result.ok ? [] : result.issues;
    const breaches = limitIssues(sceneOf(candidate, env.form, id), result.warnings, env.form);
    const entry: ValidationRound = { round, file, ok: result.ok, issues, warnings: result.warnings, refIssues: refProblems, breaches };
    if (changes) entry.changes = changes;
    rounds.push(entry);
    kept.push({ candidate, refs });
    env.log(`${id}: ${name} ${result.ok ? "valid" : `${issues.length} issues`}${refProblems.length ? `, ${refProblems.length} broken refs` : ""}${breaches.length ? `, ${breaches.length} limits broken` : ""}`);
    if ((result.ok && refProblems.length === 0 && breaches.length === 0) || round >= env.maxRepairRounds) break;
    const breachKeys = new Set(breaches.map((issue) => `${issue.path} ${issue.message}`));
    const prompt = await renderPrompt("repair", {
      form: env.form === "visual" ? "visual (the core's form: template, data, steps)" : "scene",
      template: spec.doc.name,
      prepares: preparesText(spec.doc.name),
      json: fence(candidate),
      issues: renderIssues(issues),
      refIssues: renderIssues(refProblems),
      limits: renderIssues(breaches),
      warnings: renderIssues(result.warnings.filter((warning) => !LIBRARY_WARNING_PATHS.includes(warning.path) && !breachKeys.has(`${warning.path} ${warning.message}`))),
      templateObjects: env.once(`guidance:${spec.doc.name}:Objects`, guidanceOf(spec.doc, "Objects")),
      templateSteps: env.once(`guidance:${spec.doc.name}:Steps`, guidanceOf(spec.doc, "Steps")),
      files: env.mode === "copy" ? "(the files you changed in this thread)" : changedFilesText(spec.context),
    });
    let answer: ModelAnswer;
    try {
      answer = await env.ask({
        key: `${spec.keyPrefix}/${id}/${round + 1}`,
        stage: spec.keyPrefix === "repair" ? "validate" : "check",
        visual: id,
        round: round + 1,
        prompt,
        schema: answerWith("fixed", spec.doc, env.form),
      });
    } catch (error) {
      stopped = `repair ${round + 1} could not be made: ${error instanceof Error ? error.message : String(error)}`;
      env.log(`${id}: ${stopped}`);
      break;
    }
    let data = isRecord(answer.data) ? answer.data : {};
    if (!isRecord(data.fixed)) {
      env.log(`${id}: repair ${round + 1} answered without "fixed", asking once more`);
      try {
        const again = await env.ask({
          key: `${spec.keyPrefix}/${id}/${round + 1}/retry`,
          stage: spec.keyPrefix === "repair" ? "validate" : "check",
          visual: id,
          round: round + 1,
          prompt: prompt + retryNote([`The answer had no "fixed" field. Answer { "fixed": <the whole corrected ${env.form}>, "changes": [...] }.`], answer.data),
          schema: answerWith("fixed", spec.doc, env.form),
        });
        data = isRecord(again.data) ? again.data : {};
      } catch (error) {
        data = {};
        stopped = `repair ${round + 1} answered without "fixed" and could not be used; asking again failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      if (!isRecord(data.fixed)) {
        stopped ??= `repair ${round + 1} answered twice without "fixed"; the answers could not be used`;
        env.log(`${id}: ${stopped}`);
        break;
      }
    }
    candidate = data.fixed;
    changes = strings(data.changes);
  }
  const best = bestRound(rounds);
  const chosen = rounds[best] as ValidationRound;
  const choice = kept[best] as { candidate: unknown; refs: RefCheck[] };
  if (best !== rounds.length - 1) env.log(`${id}: keeping ${chosen.file}, which is better than the last repair`);
  const log: ValidationLog = { validator: env.validator.name, form: env.form, ok: chosen.ok, refsOk: chosen.refIssues.length === 0, limitsOk: chosen.breaches.length === 0, rounds, final: chosen.file };
  if (stopped) log.stopped = stopped;
  return {
    log,
    candidate: choice.candidate,
    refs: choice.refs,
  };
}

export function notOfferedText(catalog: Catalog): string {
  const summaries = [...catalog.templates.values()].map((doc) => summaryOf(doc)).join("\n");
  const others = mentionedTemplates(summaries, notOffered(catalog));
  if (others.length === 0) return "";
  return `Only these can be chosen in this run. The summaries also name ${others.map((name) => `\`${name}\``).join(", ")}: ${others.length === 1 ? "that template is" : "those templates are"} not available here. When a part of the work would need one of them, leave that part out of the visuals, name it in \`skipped\`, and tell the rest with the templates listed.\n`;
}

export async function runOutline(env: StageEnv): Promise<string[]> {
  const prompt = await renderPrompt("outline", {
    intro: intro(env, "outline"),
    context: await contextBlock(env),
    catalog: catalogList(env.catalog),
    notOffered: notOfferedText(env.catalog),
    sizes: sizesText([...env.catalog.templates.keys()]),
    sources: sourcesText([...env.catalog.templates.keys()]),
    guide: env.once("guide:Choosing visuals", guideSection(env.catalog, "Choosing visuals")),
    maxVisuals: String(MAX_VISUALS),
  });
  const schema = outlineSchema(env.catalog);
  let answer = await env.ask({ key: "outline", stage: "outline", prompt, schema });
  let checked = checkOutline(answer.data, env.catalog);
  if (checked.problems.length > 0) {
    env.log(`outline: ${checked.problems.length} problems, asking again`);
    const first = checked.problems;
    try {
      answer = await env.ask({ key: "outline/retry", stage: "outline", round: 1, prompt: prompt + retryNote(checked.problems, answer.data), schema });
    } catch (error) {
      throw new Error(`The outline could not be used: ${first.join(" ")} Asking again failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    checked = checkOutline(answer.data, env.catalog);
    if (checked.problems.length > 0) throw new Error(`The outline is still unusable: ${checked.problems.join(" ")}`);
  }
  env.log(`outline: ${checked.outline.visuals.map((visual) => `${visual.id} (${visual.template})`).join(", ")}`);
  return [await env.run.writeJson("outline.json", checked.outline)];
}

async function outlineItem(env: StageEnv, id: string): Promise<{ outline: Outline; visual: OutlineVisual; doc: TemplateDoc }> {
  const outline = await env.run.readJson<Outline>("outline.json");
  const visual = outline.visuals.find((item) => item.id === id);
  if (!visual) throw new Error(`The outline has no visual "${id}"`);
  return { outline, visual, doc: getTemplate(env.catalog, visual.template) };
}

function outlineSummary(outline: Outline): string {
  return outline.visuals.map((visual, index) => `${index + 1}. ${visual.id} (${visual.template}): ${visual.title}. ${visual.purpose}`).join("\n");
}

export async function runObjects(env: StageEnv, id: string): Promise<string[]> {
  const { outline, visual, doc } = await outlineItem(env, id);
  const t = doc.name;
  const prompt = await renderPrompt("objects", {
    intro: intro(env, "objects"),
    context: await contextBlock(env),
    outline: outlineSummary(outline),
    visual: fence(visual),
    template: t,
    contentKeys: doc.content.map((key) => `\`${key}\``).join(", "),
    dataSchema: env.mode === "copy" ? "It is the shape of the answer, given at the end of this request or earlier in this conversation." : fence(JSON.stringify(doc.dataSchema)),
    templateObjects: env.once(`guidance:${t}:Objects`, guidanceOf(doc, "Objects")),
    templateMistakes: env.once(`guidance:${t}:Mistakes`, guidanceOf(doc, "Mistakes")),
    templateGood: env.once(`guidance:${t}:Good and bad`, guidanceOf(doc, "Good and bad")),
    example: env.once(`example:${t}:data`, fence(doc.example?.data ?? {})),
    guideObjects: env.once(`guide:Objects:${t}`, guideSection(env.catalog, "Objects", t)),
    limits: limitsText(t),
  });
  const schema = contentAnswerSchema(doc.dataSchema);
  let answer = await env.ask({ key: `objects/${id}`, stage: "objects", visual: id, prompt, schema });
  let problems = checkObjects(answer.data, doc);
  if (problems.length > 0) {
    answer = await env.ask({ key: `objects/${id}/retry`, stage: "objects", visual: id, round: 1, prompt: prompt + retryNote(problems, answer.data), schema });
    problems = checkObjects(answer.data, doc);
    if (problems.length > 0) throw new Error(`Objects of ${id} are still unusable: ${problems.join(" ")}`);
  }
  return [await env.run.writeJson(visualDir(id, "objects.json"), answer.data)];
}

export async function runSteps(env: StageEnv, id: string): Promise<string[]> {
  const { visual, doc } = await outlineItem(env, id);
  const objects = await env.run.readJson<Record<string, unknown>>(visualDir(id, "objects.json"));
  const t = doc.name;
  const prompt = await renderPrompt("steps", {
    intro: intro(env, "steps"),
    context: await contextBlock(env),
    visual: env.mode === "copy" && env.madeHere.has(`objects/${id}`) ? `The visual \`${visual.id}\` of your plan.` : fence(visual),
    template: t,
    objects: env.mode === "copy" && env.madeHere.has(`objects/${id}`) ? "The objects you wrote in your last answer." : fence(objects),
    ids: idIndex(objects, doc.name),
    prepares: preparesText(t),
    reached: reachedText(t),
    stepCounts: stepCountsText(t),
    stepSchema: env.mode === "copy" ? "It is part of the shape of the answer, given at the end of this request or earlier in this conversation." : fence(JSON.stringify(doc.stepSchema)),
    templateSteps: env.once(`guidance:${t}:Steps`, guidanceOf(doc, "Steps")),
    templateMistakes: env.once(`guidance:${t}:Mistakes`, guidanceOf(doc, "Mistakes")),
    exampleSteps: env.once(`example:${t}:steps`, fence(doc.example?.steps ?? [])),
    guideSteps: env.once(`guide:Steps:${t}`, guideSection(env.catalog, "Steps", t)),
    guideNarration: env.once(`guide:Narration:${t}`, guideSection(env.catalog, "Narration", t)),
  });
  const schema = stepsAnswerSchema(doc.stepSchema);
  let answer = await env.ask({ key: `steps/${id}`, stage: "steps", visual: id, prompt, schema });
  let problems = checkSteps(answer.data);
  if (problems.length > 0) {
    answer = await env.ask({ key: `steps/${id}/retry`, stage: "steps", visual: id, round: 1, prompt: prompt + retryNote(problems, answer.data), schema });
    problems = checkSteps(answer.data);
    if (problems.length > 0) throw new Error(`Steps of ${id} are still unusable: ${problems.join(" ")}`);
  }
  return [await env.run.writeJson(visualDir(id, "steps.json"), answer.data)];
}

export async function runValidate(env: StageEnv, id: string): Promise<string[]> {
  const { visual, doc } = await outlineItem(env, id);
  const context = await env.run.readJson<WorkContext>("context.json");
  const objects = await env.run.readJson<Record<string, unknown>>(visualDir(id, "objects.json"));
  const steps = await env.run.readJson<{ steps: unknown[] }>(visualDir(id, "steps.json"));
  const scene = assemble(id, doc, objects, steps.steps);
  const first = env.form === "visual" ? toVisual(scene) : scene;
  const result = await validateLoop(env, { visual, doc, context, keyPrefix: "repair", filePrefix: "" }, first);
  const files = result.log.rounds.map((round) => round.file);
  files.push(await env.run.writeJson(visualDir(id, "validation.json"), result.log));
  files.push(await env.run.writeJson(visualDir(id, `validated.${env.form}.json`), result.candidate));
  files.push(await env.run.writeJson(visualDir(id, "refs.json"), result.refs));
  return files;
}

function parseVerdicts(data: unknown, points: RubricPoint[]): { verdicts: CheckVerdict[]; fixes: string[]; missing: string[] } {
  const known = new Set(points.map((point) => point.id));
  const raw = isRecord(data) ? data : {};
  const seen = new Set<string>();
  const verdicts: CheckVerdict[] = [];
  for (const item of Array.isArray(raw.verdicts) ? raw.verdicts : []) {
    if (!isRecord(item) || typeof item.point !== "string" || !known.has(item.point) || seen.has(item.point)) continue;
    seen.add(item.point);
    verdicts.push({ point: item.point, verdict: item.verdict === "fail" ? "fail" : "pass", reason: typeof item.reason === "string" ? item.reason : "" });
  }
  return { verdicts, fixes: strings(raw.fixes), missing: points.map((point) => point.id).filter((point) => !seen.has(point)) };
}

function siblingsText(outline: Outline, id: string): string {
  const others = outline.visuals.filter((visual) => visual.id !== id);
  if (others.length === 0) return "(this is the only visual)";
  return others.map((visual) => `- \`${visual.id}\` (${visual.template}): ${visual.title}. ${visual.purpose}`).join("\n");
}

export function convertForm(candidate: unknown, from: Form, to: Form, id: string): unknown {
  if (from === to) return candidate;
  const { scene, visual } = bothForms(candidate, from, id);
  return (to === "scene" ? scene : visual) ?? candidate;
}

export async function readValidated(run: RunDir, id: string, form: Form): Promise<unknown> {
  const validation = await run.readJson<ValidationLog>(visualDir(id, "validation.json"));
  const stored = validation.form ?? form;
  return convertForm(await run.readJson<unknown>(visualDir(id, `validated.${stored}.json`)), stored, form, id);
}

export async function writeFinal(env: StageEnv, id: string, candidate: unknown): Promise<string[]> {
  const { scene, visual } = bothForms(candidate, env.form, id);
  return [await env.run.writeJson(visualDir(id, "final.scene.json"), scene), await env.run.writeJson(visualDir(id, "final.visual.json"), visual)];
}

export async function runCheck(env: StageEnv, id: string): Promise<string[]> {
  const { outline, visual, doc } = await outlineItem(env, id);
  const context = await env.run.readJson<WorkContext>("context.json");
  const validation = await env.run.readJson<ValidationLog>(visualDir(id, "validation.json"));
  const candidate = await readValidated(env.run, id, env.form);
  const files: string[] = [];
  const modelPoints = env.rubric.filter((point) => point.judgedBy.includes("model"));
  const refs = await env.run.readJson<RefCheck[]>(visualDir(id, "refs.json"));
  const finish = async (log: CheckLog, kept: unknown, keptRefs: RefCheck[]): Promise<string[]> => {
    files.push(await env.run.writeJson(visualDir(id, "check.json"), log));
    files.push(await env.run.writeJson(visualDir(id, "final.refs.json"), keptRefs));
    files.push(...(await writeFinal(env, id, kept)));
    return files;
  };
  if (!validation.ok || !env.selfCheck || modelPoints.length === 0) {
    return finish({ verdicts: [], fixes: [], improved: false, outcome: "skipped", complete: false, missing: [] }, candidate, refs);
  }
  const chosen = validation.rounds.find((round) => round.file === validation.final) ?? validation.rounds[validation.rounds.length - 1];
  const siblings = siblingsText(outline, id);
  const prompt = await renderPrompt("check", {
    intro: intro(env, "check"),
    context: await contextBlock(env),
    visual: fence(visual),
    siblings,
    json: fence(candidate),
    rubric: env.once("rubric", rubricForModel(env.rubric)),
    refReport: refs.length === 0 ? "(no refs were checked)" : refs.map((ref) => `- ${ref.path}: ${ref.ref.file}${ref.ref.line ? `:${ref.ref.line}` : ""}${ref.ref.symbol ? ` ${ref.ref.symbol}` : ""}: ${ref.ok ? "found" : ref.problem}`).join("\n"),
    warnings: renderIssues([...(chosen?.breaches ?? []), ...(chosen?.warnings ?? []).filter((warning) => !LIBRARY_WARNING_PATHS.includes(warning.path))]),
    skipped: outline.skipped || "(nothing)",
  });
  const schema: JsonSchema = {
    type: "object",
    additionalProperties: false,
    required: ["verdicts", "fixes"],
    properties: {
      verdicts: {
        type: "array",
        minItems: modelPoints.length,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["point", "verdict", "reason"],
          properties: { point: { type: "string", enum: modelPoints.map((point) => point.id) }, verdict: { type: "string", enum: ["pass", "fail"] }, reason: { type: "string" } },
        },
      },
      fixes: { type: "array", items: { type: "string" } },
    },
  };
  const answer = await env.ask({ key: `check/${id}`, stage: "check", visual: id, prompt, schema });
  let parsed = parseVerdicts(answer.data, modelPoints);
  if (parsed.missing.length > 0) {
    env.log(`${id}: self-check judged ${modelPoints.length - parsed.missing.length} of ${modelPoints.length} points, asking once more`);
    try {
      const retry = await env.ask({ key: `check/${id}/retry`, stage: "check", visual: id, round: 1, prompt: `${prompt}\n\n## Your previous answer left points out\n\nIt gave no verdict for ${parsed.missing.join(", ")}. Answer again with a verdict for every point.`, schema });
      const again = parseVerdicts(retry.data, modelPoints);
      if (again.missing.length < parsed.missing.length) parsed = again;
    } catch (error) {
      env.log(`${id}: the second self-check failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const { verdicts, fixes, missing } = parsed;
  const complete = missing.length === 0;
  const failures = verdicts.filter((verdict) => verdict.verdict === "fail");
  if (failures.length === 0) {
    return finish({ verdicts, fixes, improved: false, outcome: complete ? "no-fail" : "incomplete", complete, missing }, candidate, refs);
  }
  env.log(`${id}: self-check failed ${failures.map((failure) => failure.point).join(", ")}, improving once`);
  const improvePrompt = await renderPrompt("improve", {
    intro: intro(env, "improve"),
    context: await contextBlock(env),
    visual: fence(visual),
    siblings,
    form: env.form === "visual" ? "visual (the core's form: template, data, steps)" : "scene",
    template: doc.name,
    limits: limitsText(doc.name),
    stepCounts: stepCountsText(doc.name),
    json: fence(candidate),
    failures: failures.map((failure) => `- ${failure.point}: ${failure.reason}`).join("\n"),
    fixes: fixes.length ? fixes.map((fix) => `- ${fix}`).join("\n") : "(none suggested)",
    templateObjects: env.once(`guidance:${doc.name}:Objects`, guidanceOf(doc, "Objects")),
    templateSteps: env.once(`guidance:${doc.name}:Steps`, guidanceOf(doc, "Steps")),
  });
  const improveSchema = answerWith("improved", doc, env.form);
  const improvedAnswer = await env.ask({ key: `improve/${id}`, stage: "check", visual: id, prompt: improvePrompt, schema: improveSchema });
  let improvedData = isRecord(improvedAnswer.data) ? improvedAnswer.data : {};
  if (!isRecord(improvedData.improved)) {
    env.log(`${id}: the improvement answered without "improved", asking once more`);
    try {
      const again = await env.ask({
        key: `improve/${id}/retry`,
        stage: "check",
        visual: id,
        round: 1,
        prompt: improvePrompt + retryNote([`The answer had no "improved" field. Answer { "improved": <the whole improved ${env.form}>, "changes": [...] }.`], improvedAnswer.data),
        schema: improveSchema,
      });
      improvedData = isRecord(again.data) ? again.data : {};
    } catch (error) {
      env.log(`${id}: asking again failed: ${error instanceof Error ? error.message : String(error)}`);
      improvedData = {};
    }
  }
  if (!isRecord(improvedData.improved)) {
    const rejected = 'the improvement answer had no "improved" visual and could not be used';
    env.log(`${id}: improvement thrown away: ${rejected}`);
    return finish({ verdicts, fixes, improved: false, outcome: "improvement-invalid", complete, missing, rejected }, candidate, refs);
  }
  const loop = await validateLoop(env, { visual, doc, context, keyPrefix: "improve-repair", filePrefix: "improve-" }, improvedData.improved);
  files.push(...loop.log.rounds.map((round) => round.file));
  const breachKey = (issue: Issue): string => `${issue.path} ${issue.message.replace(/[\d.]+/g, "#")}`;
  const beforeBreaches = new Set((chosen?.breaches ?? []).map(breachKey));
  const afterBreaches = (loop.log.rounds.find((round) => round.file === loop.log.final) ?? { breaches: [] as Issue[] }).breaches;
  const added = afterBreaches.filter((issue) => !beforeBreaches.has(breachKey(issue)));
  const before = { broken: refs.filter((ref) => !ref.ok).length };
  const after = { broken: loop.refs.filter((ref) => !ref.ok).length };
  let rejected: string | undefined;
  if (!loop.log.ok) rejected = "the improvement is not valid after its repair rounds";
  else if (after.broken > before.broken) rejected = `the improvement breaks ${after.broken} code references, the version before ${before.broken}`;
  else if (added.length > 0) rejected = `the improvement breaks limits the version before did not: ${added.map((issue) => `${issue.path || "(root)"}: ${issue.message}`).join("; ")}`;
  else if (JSON.stringify(loop.candidate) === JSON.stringify(candidate)) rejected = "the improvement changed nothing";
  const accepted = rejected === undefined;
  if (rejected) env.log(`${id}: improvement thrown away: ${rejected}`);
  const log: CheckLog = { verdicts, fixes, improved: accepted, outcome: accepted ? "improved" : "improvement-invalid", complete, missing, improveChanges: strings(improvedData.changes), improveValidation: loop.log };
  if (rejected) log.rejected = rejected;
  return finish(log, accepted ? loop.candidate : candidate, accepted ? loop.refs : refs);
}
