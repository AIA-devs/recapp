import { loadCatalog, type Catalog } from "./catalog.js";
import { renderContext } from "./context.js";
import type { Model, ModelAnswer, ModelRecord, ModelRequest } from "./model/types.js";
import { loadPrompt } from "./prompts.js";
import { loadRubric, type RubricPoint } from "./rubric.js";
import { RunDir, type StageRecord } from "./run.js";
import { GIVEN_EARLIER, bothForms, limitIssues, readValidated, runCheck, runObjects, runOutline, runSteps, runValidate, visualDir, type Mode, type StageEnv } from "./stages.js";
import {
  GLOBAL_STAGES,
  STAGES,
  VISUAL_STAGES,
  type Form,
  type GlobalStage,
  type Issue,
  type Outline,
  type RefCheck,
  type StageName,
  type ValidationLog,
  type CheckLog,
  type VisualResult,
  type VisualStage,
  type WorkContext,
} from "./types.js";
import { errorMessage, isRecord, mapLimit, within } from "./util.js";
import { createHash } from "node:crypto";
import { loadValidator, type SceneValidator } from "./validator.js";

export interface PipelineOptions {
  runDir: string;
  model: Model;
  context?: WorkContext;
  form?: Form;
  validator?: SceneValidator;
  catalog?: Catalog;
  rubric?: RubricPoint[];
  from?: StageName;
  to?: StageName;
  only?: StageName;
  visuals?: string[];
  concurrency?: number;
  maxRepairRounds?: number;
  selfCheck?: boolean;
  mode?: Mode;
  callTimeoutMs?: number;
  log?: (line: string) => void;
}

export const ANSWER_ENVELOPE = {
  type: "object",
  additionalProperties: false,
  required: ["answer"],
  properties: { answer: { type: "object", description: "The answer of this request, in the shape the request gives." } },
};

function unwrap(data: unknown): unknown {
  return isRecord(data) && Object.keys(data).length === 1 && isRecord(data.answer) ? data.answer : data;
}

export const COPY_INTRO =
  "In the requests that follow you explain the work of this thread to the person who asked for it, with animated visuals made one stage at a time; each request says what it needs and how to answer. Rely on what you already know about the work, and check every name, line and behaviour in the code with your tools before you write it.";

export interface StageFailure {
  stage: StageName;
  visual?: string;
  error: string;
}

export interface PipelineResult {
  runDir: string;
  outline: Outline | null;
  visuals: VisualResult[];
  ran: string[];
  failures: StageFailure[];
  ok: boolean;
  validator: string;
  form: Form;
}

const index = (stage: StageName): number => STAGES.indexOf(stage);

interface Engine {
  run: RunDir;
  base: Omit<StageEnv, "ask">;
  options: PipelineOptions;
  system: string;
  cwd: string | undefined;
  ran: string[];
  failures: StageFailure[];
  introduced: boolean;
  sent: Set<string>;
  pending: Set<string>;
}

async function ask(engine: Engine, request: Omit<ModelRequest, "system" | "cwd">): Promise<ModelAnswer> {
  let full: ModelRequest = { ...request, system: engine.system };
  if (engine.base.mode === "copy") {
    const text = JSON.stringify(request.schema);
    const shape = engine.base.once(`answer:${createHash("sha256").update(text).digest("hex").slice(0, 16)}`, `\`\`\`json\n${text}\n\`\`\``);
    const prompt = `${request.prompt}\n\n## The shape of your answer\n\nAnswer with \`{ "answer": ... }\`, where the answer is a JSON object that matches this JSON Schema:\n\n${shape}`;
    full = engine.introduced ? { ...full, prompt, system: "", schema: ANSWER_ENVELOPE } : { ...full, prompt: `${COPY_INTRO}\n\n${prompt}`, schema: ANSWER_ENVELOPE };
  }
  if (engine.cwd) full.cwd = engine.cwd;
  const started = Date.now();
  const base = { key: request.key, stage: request.stage, ...(request.visual ? { visual: request.visual } : {}), ...(request.round ? { round: request.round } : {}) };
  const blocks = [...engine.pending];
  engine.pending.clear();
  try {
    const pendingAnswer = engine.options.model.ask(full);
    const raw = engine.options.callTimeoutMs ? await within(pendingAnswer, engine.options.callTimeoutMs, `the model call ${request.key}`) : await pendingAnswer;
    for (const key of blocks) engine.sent.add(key);
    if (engine.base.mode === "copy") engine.introduced = true;
    const answer = engine.base.mode === "copy" ? { ...raw, data: unwrap(raw.data) } : raw;
    const record: ModelRecord = { ...base, model: engine.options.model.name, at: new Date().toISOString(), system: full.system, prompt: full.prompt, schema: full.schema, answer };
    const call = { ...base, ms: answer.durationMs || Date.now() - started, ...(answer.costUsd !== undefined ? { costUsd: answer.costUsd } : {}) };
    await engine.run.recordCall(record, call);
    return answer;
  } catch (error) {
    const record: ModelRecord = {
      ...base,
      model: engine.options.model.name,
      at: new Date().toISOString(),
      system: full.system,
      prompt: full.prompt,
      schema: full.schema,
      answer: { data: null, durationMs: Date.now() - started },
      error: errorMessage(error),
    };
    await engine.run.recordCall(record, { ...base, ms: Date.now() - started, error: errorMessage(error) });
    throw error;
  }
}

async function execute(engine: Engine, stage: StageName, visual: string | undefined, work: (env: StageEnv) => Promise<string[]>): Promise<boolean> {
  const manifest = engine.run.current;
  let calls = 0;
  const env: StageEnv = {
    ...engine.base,
    ask: (request) => {
      calls++;
      return ask(engine, request);
    },
  };
  const record: StageRecord = { status: "running", startedAt: new Date().toISOString() };
  const put = (value: StageRecord) => {
    if (visual) {
      manifest.visuals[visual] ??= {};
      (manifest.visuals[visual] as Partial<Record<VisualStage, StageRecord>>)[stage as VisualStage] = value;
    } else {
      manifest.stages[stage as GlobalStage] = value;
    }
  };
  put(record);
  await engine.run.save();
  const started = Date.now();
  const label = visual ? `${stage}/${visual}` : stage;
  engine.options.log?.(`stage ${label}: started`);
  try {
    const files = await work(env);
    put({ ...record, status: "done", ms: Date.now() - started, calls, files });
    engine.ran.push(label);
    engine.base.madeHere.add(label);
    engine.options.log?.(`stage ${label}: done in ${Math.round((Date.now() - started) / 100) / 10} s`);
    await engine.run.save();
    return true;
  } catch (error) {
    put({ ...record, status: "failed", ms: Date.now() - started, calls, error: errorMessage(error) });
    const failure: StageFailure = { stage, error: errorMessage(error) };
    if (visual) failure.visual = visual;
    engine.failures.push(failure);
    engine.options.log?.(`stage ${label}: failed: ${errorMessage(error)}`);
    await engine.run.save();
    return false;
  }
}

async function removeFiles(engine: Engine, record: StageRecord | undefined): Promise<void> {
  for (const file of record?.files ?? []) await engine.run.remove(file);
}

async function resetGlobalFrom(engine: Engine, stage: GlobalStage): Promise<void> {
  const manifest = engine.run.current;
  const later: readonly GlobalStage[] = GLOBAL_STAGES.slice(GLOBAL_STAGES.indexOf(stage));
  for (const name of later) await removeFiles(engine, manifest.stages[name]);
  manifest.stages = Object.fromEntries(Object.entries(manifest.stages).filter(([name]) => !later.includes(name as GlobalStage)));
  engine.run.supersede(() => true);
  await engine.run.remove("visuals");
  await engine.run.remove("result.json");
  manifest.visuals = {};
  await engine.run.save();
}

async function resetVisualFrom(engine: Engine, visual: string, stage: VisualStage): Promise<void> {
  const records = engine.run.current.visuals[visual];
  if (!records) return;
  const later: readonly VisualStage[] = VISUAL_STAGES.slice(VISUAL_STAGES.indexOf(stage));
  for (const name of later) await removeFiles(engine, records[name]);
  engine.run.current.visuals[visual] = Object.fromEntries(Object.entries(records).filter(([name]) => !later.includes(name as VisualStage)));
  engine.run.supersede((call) => call.visual === visual && later.includes(call.stage as VisualStage));
  await engine.run.save();
}

async function runGlobal(env: StageEnv, stage: GlobalStage, context: WorkContext | undefined): Promise<string[]> {
  if (stage === "context") {
    if (!context) throw new Error("The context stage needs a WorkContext: what was asked, what was done, and the diff or the key files");
    return [await env.run.writeJson("context.json", context), await env.run.writeText("context.md", `${renderContext(context)}\n`)];
  }
  return runOutline(env);
}

function runVisual(env: StageEnv, stage: VisualStage, visual: string): Promise<string[]> {
  if (stage === "objects") return runObjects(env, visual);
  if (stage === "steps") return runSteps(env, visual);
  if (stage === "validate") return runValidate(env, visual);
  return runCheck(env, visual);
}

function wanted(engine: Engine, stage: StageName, record: StageRecord | undefined): boolean {
  const { from, to, only } = engine.options;
  if (only) return stage === only;
  if (to && index(stage) > index(to)) return false;
  if (from && index(stage) >= index(from)) return true;
  return record?.status !== "done";
}

async function readOptional<T>(run: RunDir, file: string): Promise<T | null> {
  return run.exists(file) ? run.readJson<T>(file) : null;
}

export async function collectResults(run: RunDir, validator: SceneValidator, form: Form): Promise<{ outline: Outline | null; visuals: VisualResult[] }> {
  const outline = await readOptional<Outline>(run, "outline.json");
  if (!outline) return { outline: null, visuals: [] };
  const visuals: VisualResult[] = [];
  for (const item of outline.visuals) {
    const validation = await readOptional<ValidationLog>(run, visualDir(item.id, "validation.json"));
    const check = await readOptional<CheckLog>(run, visualDir(item.id, "check.json"));
    const refs = (await readOptional<RefCheck[]>(run, visualDir(item.id, "final.refs.json"))) ?? (await readOptional<RefCheck[]>(run, visualDir(item.id, "refs.json"))) ?? [];
    let sceneFile: string | null = run.exists(visualDir(item.id, "final.scene.json")) ? visualDir(item.id, "final.scene.json") : null;
    let visualFile: string | null = run.exists(visualDir(item.id, "final.visual.json")) ? visualDir(item.id, "final.visual.json") : null;
    let forms: ReturnType<typeof bothForms> = { scene: null, visual: null };
    if (sceneFile || visualFile) {
      forms = { scene: sceneFile ? await run.readJson(sceneFile) : null, visual: visualFile ? await run.readJson(visualFile) : null };
    } else {
      const validated = validation ? await readValidated(run, item.id, form).catch(() => null) : null;
      if (validated !== null) forms = bothForms(validated, form, item.id);
    }
    if (!forms.scene) sceneFile = null;
    if (!forms.visual) visualFile = null;
    let issues: Issue[] = [];
    let warnings: Issue[] = [];
    let breaches: Issue[] = [];
    let valid = false;
    let formsAgree: boolean | null = null;
    let coreReady: boolean | null = null;
    let coreIssues: Issue[] = [];
    if (forms.scene || forms.visual) {
      const sceneResult = forms.scene ? validator.validateScene(forms.scene) : null;
      const visualResult = forms.visual ? validator.validateVisual(forms.visual) : null;
      const primary = (form === "visual" ? visualResult : sceneResult) ?? sceneResult ?? visualResult;
      if (primary) {
        valid = primary.ok;
        issues = primary.ok ? [] : primary.issues;
        warnings = primary.warnings;
        breaches = limitIssues(forms.scene, primary.warnings, form);
      }
      if (visualResult) {
        coreReady = visualResult.ok;
        coreIssues = visualResult.ok ? [] : visualResult.issues;
      }
      if (sceneResult && visualResult) {
        const notDrawn = !visualResult.ok && visualResult.issues.every((issue) => issue.path === "template") && sceneResult.warnings.some((warning) => warning.path === "template");
        formsAgree = notDrawn || sceneResult.ok === visualResult.ok;
      }
    }
    visuals.push({
      id: item.id,
      template: item.template,
      title: item.title,
      question: item.question,
      valid,
      refsOk: refs.every((ref) => ref.ok),
      repairRounds: validation ? validation.rounds.length - 1 : 0,
      improved: check?.improved ?? false,
      issues,
      warnings,
      breaches,
      selfCheck: check?.outcome ?? "not run",
      scene: forms.scene,
      visual: forms.visual,
      sceneFile,
      visualFile,
      formsAgree,
      coreReady,
      coreIssues,
    });
  }
  return { outline, visuals };
}

function summariseVisual(visual: VisualResult): Omit<VisualResult, "scene" | "visual"> {
  return {
    id: visual.id,
    template: visual.template,
    title: visual.title,
    question: visual.question,
    valid: visual.valid,
    refsOk: visual.refsOk,
    repairRounds: visual.repairRounds,
    improved: visual.improved,
    issues: visual.issues,
    warnings: visual.warnings,
    breaches: visual.breaches,
    selfCheck: visual.selfCheck,
    sceneFile: visual.sceneFile,
    visualFile: visual.visualFile,
    formsAgree: visual.formsAgree,
    coreReady: visual.coreReady,
    coreIssues: visual.coreIssues,
  };
}

export function workFingerprint(context: WorkContext): string {
  const repo = context.repo ?? {};
  const text = (value: string | undefined): string | null => (value === undefined ? null : value.replace(/\s+/g, " ").trim());
  const identity: Record<string, unknown> = { asked: text(context.asked), done: text(context.done), notes: text(context.notes), url: repo.url ?? null, base: repo.base ?? null, head: repo.head ?? null };
  if (!repo.base || !repo.head) {
    identity.diff = context.diff ?? null;
    identity.files = (context.files ?? []).map((file) => file.path);
  }
  return JSON.stringify(identity);
}

async function otherWork(run: RunDir, context: WorkContext | undefined): Promise<string | null> {
  if (!context || !run.exists("context.json")) return null;
  const stored = await run.readJson<WorkContext>("context.json");
  if (workFingerprint(stored) === workFingerprint(context)) return null;
  const what = stored.asked.trim().replace(/\s+/g, " ").slice(0, 120);
  return `The run folder ${run.root} already holds another piece of work ("${what}"). A run folder resumes only the work it was started for. Give each piece of work its own folder, or delete ${run.root} to start this one over.`;
}

export interface CatalogNote {
  source: string;
  offered: string[];
  withoutGuidance: string[];
  notDrawn: string[];
  lines: string[];
}

export async function offeredCatalog(catalog: Catalog, validator: SceneValidator, form: Form): Promise<{ catalog: Catalog; note: CatalogNote }> {
  const notDrawn: string[] = [];
  if (form === "visual" && validator.source === "library") {
    for (const doc of catalog.templates.values()) {
      if (!doc.example) continue;
      const result = validator.validateVisual({ template: doc.name, data: doc.example.data, steps: doc.example.steps });
      if (!result.ok && result.issues.some((issue) => issue.path === "template")) notDrawn.push(doc.name);
    }
  }
  const templates = new Map([...catalog.templates].filter(([name]) => !notDrawn.includes(name)));
  const lines: string[] = [];
  if (catalog.withoutGuidance.length > 0) lines.push(`Not offered, because this kit has no guidance for them yet: ${catalog.withoutGuidance.join(", ")}.`);
  if (notDrawn.length > 0) lines.push(`Not offered, because this build of the library cannot draw them in the core's form: ${notDrawn.join(", ")}.`);
  if (catalog.missing.length > 0) lines.push(`Listed in the catalog index without a template file: ${catalog.missing.join(", ")}.`);
  return {
    catalog: { ...catalog, templates },
    note: { source: `${catalog.source} (${catalog.root})`, offered: [...templates.keys()], withoutGuidance: catalog.withoutGuidance, notDrawn, lines },
  };
}

export async function runPipeline(options: PipelineOptions): Promise<PipelineResult> {
  const validator = options.validator ?? (await loadValidator()).validator;
  const form = options.form ?? "scene";
  const run = new RunDir(options.runDir);
  const refuse = (error: string): PipelineResult => {
    options.log?.(error);
    return { runDir: options.runDir, outline: null, visuals: [], ran: [], failures: [{ stage: "context", error }], ok: false, validator: validator.name, form };
  };
  const conflict = await otherWork(run, options.context);
  if (conflict) return refuse(conflict);
  if (options.model.recordedForm && options.model.recordedForm !== form) {
    return refuse(`The answers being replayed were recorded in the ${options.model.recordedForm} form, and this run asks for the ${form} form. Replay them in the ${options.model.recordedForm} form (form: "${options.model.recordedForm}" in the call, or --form ${options.model.recordedForm} on the command line), or record a new run in the ${form} form.`);
  }
  const mode: Mode = options.mode ?? "fresh";
  const log = options.log ?? (() => {});
  let concurrency = options.concurrency ?? 1;
  if (mode === "copy" && concurrency > 1) {
    log("A model that keeps one conversation answers one request at a time: concurrency set to 1.");
    concurrency = 1;
  }
  await run.load({ model: options.model.name, form, validator: validator.name });
  const offer = await offeredCatalog(options.catalog ?? (await loadCatalog()), validator, form);
  run.current.catalog = offer.note;
  for (const line of offer.note.lines) log(line);
  const catalog = offer.catalog;
  const rubric = options.rubric ?? (await loadRubric());
  const system = await loadPrompt("system");
  const storedContext = options.context ?? (run.exists("context.json") ? await run.readJson<WorkContext>("context.json") : undefined);
  const sent = new Set<string>();
  const pending = new Set<string>();
  const once = (key: string, value: string): string => {
    if (mode !== "copy") return value;
    if (sent.has(key)) return GIVEN_EARLIER;
    pending.add(key);
    return value;
  };
  const engine: Engine = {
    run,
    options,
    system,
    cwd: storedContext?.repo?.root,
    ran: [],
    failures: [],
    introduced: false,
    sent,
    pending,
    base: { run, model: options.model, form, mode, validator, catalog, rubric, maxRepairRounds: options.maxRepairRounds ?? 3, selfCheck: options.selfCheck ?? true, log, once, madeHere: new Set<string>() },
  };
  for (const stage of GLOBAL_STAGES) {
    if (!wanted(engine, stage, run.current.stages[stage])) continue;
    await resetGlobalFrom(engine, stage);
    const ok = await execute(engine, stage, undefined, (env) => runGlobal(env, stage, storedContext));
    if (!ok) break;
  }
  const visualStagesWanted = VISUAL_STAGES.some((stage) => (options.only ? options.only === stage : !options.to || index(stage) <= index(options.to)));
  if (engine.failures.length === 0 && visualStagesWanted && run.exists("outline.json")) {
    const outline = await run.readJson<Outline>("outline.json");
    const ids = outline.visuals.map((visual) => visual.id).filter((id) => !options.visuals || options.visuals.includes(id));
    await mapLimit(ids, concurrency, async (id) => {
      for (const stage of VISUAL_STAGES) {
        if (!wanted(engine, stage, run.current.visuals[id]?.[stage])) continue;
        await resetVisualFrom(engine, id, stage);
        const ok = await execute(engine, stage, id, (env) => runVisual(env, stage, id));
        if (!ok) return;
      }
    });
  }
  const { outline, visuals } = await collectResults(run, validator, form);
  await run.writeJson("result.json", { ok: engine.failures.length === 0 && visuals.length > 0 && visuals.every((visual) => visual.valid && visual.refsOk), failures: engine.failures, visuals: visuals.map(summariseVisual) });
  return {
    runDir: options.runDir,
    outline,
    visuals,
    ran: engine.ran,
    failures: engine.failures,
    ok: engine.failures.length === 0 && visuals.length > 0 && visuals.every((visual) => visual.valid && visual.refsOk),
    validator: validator.name,
    form,
  };
}

export function runStage(stage: StageName, options: Omit<PipelineOptions, "only" | "from" | "to"> & { visual?: string }): Promise<PipelineResult> {
  const { visual, ...rest } = options;
  return runPipeline({ ...rest, only: stage, ...(visual ? { visuals: [visual] } : {}) });
}

export interface GenerateOptions {
  context: WorkContext;
  model: Model;
  runDir: string;
  form?: Form;
  mode?: Mode;
  validator?: SceneValidator;
  catalog?: Catalog;
  concurrency?: number;
  maxRepairRounds?: number;
  selfCheck?: boolean;
  log?: (line: string) => void;
  callTimeoutMs?: number;
}

export function generateVisuals(options: GenerateOptions): Promise<PipelineResult> {
  return runPipeline({ ...options, form: options.form ?? "visual", mode: options.mode ?? "copy" });
}
