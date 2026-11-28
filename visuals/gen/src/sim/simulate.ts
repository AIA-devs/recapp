import { existsSync } from "node:fs";
import { readFile, rm, symlink } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { catalogLocation, loadCatalog, type CatalogSource } from "../catalog.js";
import { ClaudeCliModel } from "../model/claude-cli.js";
import { ReplayModel } from "../model/replay.js";
import type { Model } from "../model/types.js";
import { collectResults, runPipeline, type StageFailure } from "../pipeline.js";
import { loadRubric } from "../rubric.js";
import { RunDir, type Manifest } from "../run.js";
import { visualDir } from "../stages.js";
import type { CheckLog, Form, Issue, Outline, RefCheck, StageName, ValidationLog, WorkContext } from "../types.js";
import { createRunFolder, errorMessage, mapLimit, packageRoot, writeJson, writeText } from "../util.js";
import { renderContext } from "../context.js";
import type { Mode } from "../stages.js";
import { loadLibraryModule, loadValidator, type ValidatorChoice } from "../validator.js";
import { caseContext, ensureCheckout, loadCase, type Case } from "./cases.js";
import { MIN_LABEL_PX, renderVisuals, type RenderItem, type RenderResult, type StepRender, type Theme, type VisualRender } from "./render.js";
import { buildReport, escapeHtml, type ReportVisual } from "./report.js";

export type SimStage = StageName | "render";

export interface SimulateOptions {
  model?: Model;
  modelName?: string;
  effort?: string;
  replay?: string;
  runDir?: string;
  runsRoot?: string;
  from?: SimStage;
  to?: StageName;
  render?: boolean;
  requireRender?: boolean;
  themes?: Theme[];
  library?: string;
  concurrency?: number;
  form?: Form;
  selfCheck?: boolean;
  validator?: ValidatorChoice;
  catalog?: CatalogSource;
  maxRepairRounds?: number;
  mode?: Mode;
  log?: (line: string) => void;
}

export const BRIEFING_INTRO =
  "You are the coding agent that did the work below, in this repository, and you will be asked to explain it. Read the work, open the files you need to know it well, and answer with ready: true when you know it.";

async function briefedModel(options: SimulateOptions, context: WorkContext, log: (line: string) => void): Promise<{ model: Model; briefingChars: number }> {
  const cli: ConstructorParameters<typeof ClaudeCliModel>[0] = { conversation: true };
  if (options.modelName) cli.model = options.modelName;
  if (options.effort) cli.effort = options.effort;
  const model = new ClaudeCliModel(cli);
  const briefing = `${BRIEFING_INTRO}\n\n${renderContext(context)}`;
  const started = Date.now();
  const session = await model.startConversation(briefing, context.repo?.root ?? process.cwd());
  log(`briefed a conversation ${session} with the work (${briefing.length} characters) in ${Math.round((Date.now() - started) / 1000)} s`);
  return { model, briefingChars: briefing.length };
}

export interface SimulateResult {
  caseName: string;
  runDir: string;
  reportHtml: string | null;
  reportMarkdown: string | null;
  exitCode: number;
  problems: string[];
  summary: string;
}

export function runsRoot(): string {
  return join(packageRoot(), "runs");
}

function chooseModel(options: SimulateOptions): Model {
  if (options.model) return options.model;
  if (options.replay) return new ReplayModel(options.replay);
  const cli: ConstructorParameters<typeof ClaudeCliModel>[0] = {};
  if (options.modelName) cli.model = options.modelName;
  if (options.effort) cli.effort = options.effort;
  return new ClaudeCliModel(cli);
}

async function images(run: RunDir, render: RenderResult | null): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const visual of render?.visuals ?? []) {
    const files = [...visual.start.map((start) => start.file), ...visual.steps.flatMap((step) => step.shots.flatMap((set) => (set.mid ? [set.mid, set.end] : [set.end])))];
    for (const file of files) {
      if (!file || found[file] || !run.exists(file)) continue;
      found[file] = `data:image/png;base64,${(await readFile(run.path(file))).toString("base64")}`;
    }
  }
  return found;
}

async function optional<T>(run: RunDir, file: string): Promise<T | null> {
  return run.exists(file) ? run.readJson<T>(file) : null;
}

export async function writeReport(runDirPath: string, item: Case | null, extra: { failures?: StageFailure[]; requireRender?: boolean; validator?: ValidatorChoice } = {}): Promise<SimulateResult> {
  const run = new RunDir(runDirPath);
  const manifest = await run.readJson<Manifest>("run.json");
  const { validator } = await loadValidator(extra.validator ?? "auto");
  const { outline, visuals } = await collectResults(run, validator, manifest.form);
  const context = await optional<WorkContext>(run, "context.json");
  const render = await optional<RenderResult>(run, "render.json");
  const failures: StageFailure[] = extra.failures ?? [];
  for (const [stage, record] of Object.entries(manifest.stages)) if (record?.status === "failed") failures.push({ stage: stage as StageName, error: record.error ?? "failed" });
  for (const [visual, records] of Object.entries(manifest.visuals)) {
    for (const [stage, record] of Object.entries(records)) if (record?.status === "failed") failures.push({ stage: stage as StageName, visual, error: record.error ?? "failed" });
  }
  const unique = failures.filter((failure, index) => failures.findIndex((other) => other.stage === failure.stage && other.visual === failure.visual) === index);
  const reportVisuals: ReportVisual[] = [];
  for (const result of visuals) {
    const outlineItem = (outline as Outline).visuals.find((visual) => visual.id === result.id);
    if (!outlineItem) continue;
    reportVisuals.push({
      result,
      outline: outlineItem,
      validation: await optional<ValidationLog>(run, visualDir(result.id, "validation.json")),
      check: await optional<CheckLog>(run, visualDir(result.id, "check.json")),
      refs: (await optional<RefCheck[]>(run, visualDir(result.id, "final.refs.json"))) ?? (await optional<RefCheck[]>(run, visualDir(result.id, "refs.json"))) ?? [],
      render: render?.visuals.find((visual) => visual.id === result.id) ?? null,
    });
  }
  const problems: string[] = [];
  for (const failure of unique) problems.push(`Stage ${failure.stage}${failure.visual ? ` of ${failure.visual}` : ""} failed: ${failure.error}`);
  if (outline && visuals.length === 0) problems.push("The outline has no visuals.");
  if (!outline) problems.push("No outline was produced.");
  for (const visual of reportVisuals) {
    if (!visual.result.scene && !visual.result.visual) problems.push(`Visual ${visual.result.id} was not produced.`);
    else if (!visual.result.valid) problems.push(`Visual ${visual.result.id} is invalid after ${visual.result.repairRounds} repair rounds: ${visual.result.issues.slice(0, 3).map((issue) => `${issue.path || "(root)"}: ${issue.message}`).join("; ")}`);
    const brokenRefs = visual.refs.filter((ref) => !ref.ok);
    if (brokenRefs.length > 0) problems.push(`Visual ${visual.result.id} has ${brokenRefs.length} code reference${brokenRefs.length === 1 ? "" : "s"} that do not match the repository after the repair rounds: ${brokenRefs.slice(0, 2).map((ref) => `${ref.path}: ${ref.problem}`).join("; ")}`);
    if (visual.result.formsAgree === false) problems.push(`Visual ${visual.result.id}: the scene form and the visual form disagree in validation.`);
    if (visual.render && !visual.render.ok) {
      const errors = [visual.render.error, ...visual.render.pageErrors, ...visual.render.consoleErrors, ...visual.render.vizErrors, visual.render.mount && !visual.render.mount.ok ? `mount: ${visual.render.mount.error}` : undefined].filter(Boolean);
      problems.push(`Visual ${visual.result.id} threw on the page: ${errors.slice(0, 3).join("; ")}`);
    }
  }
  if (extra.requireRender && render?.status !== "rendered") problems.push(`Nothing was rendered: ${render?.reason ?? "the render step did not run"}`);
  const notes: string[] = [...(manifest.catalog?.lines ?? [])];
  for (const visual of reportVisuals) {
    const id = visual.result.id;
    if (visual.result.breaches.length > 0) notes.push(`Visual ${id} breaks ${visual.result.breaches.length} limit${visual.result.breaches.length === 1 ? "" : "s"} of the format: ${visual.result.breaches.slice(0, 3).map((issue) => `${issue.path || "(root)"}: ${issue.message}`).join("; ")}`);
    const small = (visual.render?.steps ?? []).filter((step) => (step.readability ?? []).some((item) => item.minLabelPx !== null && item.minLabelPx < MIN_LABEL_PX)).map((step) => step.index + 1);
    if (small.length > 0) notes.push(`Visual ${id} draws labels smaller than ${MIN_LABEL_PX} px at steps ${small.join(", ")} (SPEC 13, "Readable at a glance"): the picture is too large for the frame at those steps.`);
    if (visual.result.coreReady === false) notes.push(`Visual ${id} cannot be mounted by the core with this build of the library: ${visual.result.coreIssues.slice(0, 2).map((issue) => issue.message).join("; ")}`);
    if (visual.check?.outcome === "incomplete" || visual.check?.complete === false) notes.push(`Visual ${id}: the self-check failed, it judged ${visual.check.verdicts.length} of ${visual.check.verdicts.length + (visual.check.missing?.length ?? 0)} points.`);
    if (visual.check?.rejected) notes.push(`Visual ${id}: the improvement was thrown away because ${visual.check.rejected}.`);
  }
  const exitCode = problems.length > 0 ? 1 : 0;
  const location = catalogLocation();
  const report = buildReport({
    title: item ? `Simulator: ${item.name}` : `Generation run ${basename(runDirPath)}`,
    generatedAt: new Date().toISOString(),
    runDir: runDirPath,
    case: item ? { name: item.name, kind: item.kind, repo: item.repo, change: item.change, asked: item.asked, done: item.done } : null,
    files: context?.files ?? [],
    commits: context?.commits ?? [],
    diff: context?.diff ?? "",
    outline,
    manifest,
    visuals: reportVisuals,
    render,
    rubric: await loadRubric(),
    failures: unique,
    exitCode,
    problems,
    notes,
    catalogSource: manifest.catalog?.source ?? `${location.source} (${location.root})`,
    images: await images(run, render),
  });
  await run.writeText("report.html", report.html);
  await run.writeText("report.md", report.markdown);
  const valid = visuals.filter((visual) => visual.valid).length;
  const summary = `${item?.name ?? basename(runDirPath)}: ${visuals.length} visuals, ${valid} valid, render ${render?.status ?? "not run"}, exit ${exitCode}`;
  return { caseName: item?.name ?? basename(runDirPath), runDir: runDirPath, reportHtml: run.path("report.html"), reportMarkdown: run.path("report.md"), exitCode, problems, summary };
}

async function linkLatest(runDirPath: string): Promise<void> {
  const link = join(dirname(runDirPath), "latest");
  try {
    await rm(link, { force: true });
    await symlink(basename(runDirPath), link);
  } catch {
    return;
  }
}

export function mountNote(visual: { coreReady: boolean | null; coreIssues: Issue[] }): string | null {
  if (visual.coreReady !== false || visual.coreIssues.length === 0) return null;
  if (!visual.coreIssues.every((issue) => issue.path === "template" && issue.message.includes("not drawn"))) return null;
  return `not checked: ${visual.coreIssues[0]?.message ?? "the template is not drawn by this build"} The core cannot mount it until the library draws the template.`;
}

export async function renderRun(runDirPath: string, options: SimulateOptions): Promise<RenderResult> {
  const run = new RunDir(runDirPath);
  const manifest = await run.readJson<Manifest>("run.json");
  const { validator } = await loadValidator(options.validator ?? "auto");
  const { visuals } = await collectResults(run, validator, manifest.form);
  await run.remove("shots");
  const items = visuals.filter((visual) => visual.scene).map((visual) => {
    const item: RenderItem = { id: visual.id, scene: visual.scene as NonNullable<typeof visual.scene>, visual: visual.visual };
    const note = mountNote(visual);
    if (note) item.mountNote = note;
    return item;
  });
  const renderOptions: Parameters<typeof renderVisuals>[1] = { outDir: runDirPath, themes: options.themes ?? ["light"] };
  if (options.library) renderOptions.library = options.library;
  if (options.log) renderOptions.log = options.log;
  const result = await renderVisuals(items, renderOptions);
  if (result.status === "skipped") await addSchedule(result, items);
  await run.writeJson("render.json", result);
  return result;
}

async function addSchedule(result: RenderResult, items: { id: string; scene: object }[]): Promise<void> {
  const library = await loadLibraryModule();
  const listSteps = library?.module.listSteps;
  if (!library || typeof listSteps !== "function") return;
  for (const item of items) {
    const visual: VisualRender = { id: item.id, ok: true, start: [], steps: [], consoleErrors: [], pageErrors: [], vizErrors: [], mount: null };
    try {
      const steps = listSteps(item.scene) as Omit<StepRender, "shots">[];
      visual.steps = steps.map((step) => ({ index: step.index, minMs: step.minMs, title: step.title ?? null, say: step.say ?? null, part: step.part ?? null, actions: step.actions ?? [], shots: [] }));
    } catch (error) {
      visual.error = `listSteps: ${errorMessage(error)}`;
    }
    result.visuals.push(visual);
  }
  result.reason = `${result.reason ?? ""} Step lengths and actions come from listSteps of ${library.label}.`.trim();
}

export async function simulateCase(name: string, options: SimulateOptions = {}): Promise<SimulateResult> {
  const log = options.log ?? (() => {});
  const item = await loadCase(name);
  const runDirPath = options.runDir ?? (await createRunFolder(join(options.runsRoot ?? runsRoot(), item.name)));
  let failures: StageFailure[] = [];
  try {
    if (options.from !== "render") {
      const checkout = await ensureCheckout(item, undefined, log);
      const context = await caseContext(item, checkout);
      const { validator } = await loadValidator(options.validator ?? "auto");
      const mode: Mode = options.mode ?? "fresh";
      let model = chooseModel(options);
      if (mode === "copy" && !options.model && !options.replay) {
        const briefed = await briefedModel(options, context, log);
        model = briefed.model;
        await writeJson(join(runDirPath, "briefing.json"), { mode, characters: briefed.briefingChars, session: (model as ClaudeCliModel).sessionId ?? null });
      }
      const pipelineOptions: Parameters<typeof runPipeline>[0] = {
        runDir: runDirPath,
        model,
        mode,
        context,
        validator,
        catalog: await loadCatalog(catalogLocation(options.catalog)),
        form: options.form ?? "scene",
        concurrency: options.concurrency ?? 3,
        selfCheck: options.selfCheck ?? true,
        log: (line) => log(`[${item.name}] ${line}`),
      };
      if (options.from) pipelineOptions.from = options.from;
      if (options.to) pipelineOptions.to = options.to;
      if (options.maxRepairRounds !== undefined) pipelineOptions.maxRepairRounds = options.maxRepairRounds;
      const result = await runPipeline(pipelineOptions);
      failures = result.failures;
      if (!options.runDir) await linkLatest(runDirPath);
    }
    if ((options.render ?? true) && existsSync(join(runDirPath, "run.json"))) await renderRun(runDirPath, { ...options, log: (line) => log(`[${item.name}] ${line}`) });
  } catch (error) {
    failures.push({ stage: "context", error: errorMessage(error) });
  }
  if (!existsSync(join(runDirPath, "run.json"))) {
    const problems = failures.map((failure) => failure.error);
    const lines = [`# Simulator: ${item.name}`, "", "**The case failed before the pipeline started. Exit code 1.**", "", ...problems.map((problem) => `- ${problem}`), ""];
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Simulator: ${escapeHtml(item.name)}</title></head><body><h1>Simulator: ${escapeHtml(item.name)}</h1><p><strong>The case failed before the pipeline started. Exit code 1.</strong></p><ul>${problems.map((problem) => `<li>${escapeHtml(problem)}</li>`).join("")}</ul></body></html>`;
    await writeText(join(runDirPath, "report.md"), `${lines.join("\n")}\n`);
    await writeText(join(runDirPath, "report.html"), html);
    return { caseName: item.name, runDir: runDirPath, reportHtml: join(runDirPath, "report.html"), reportMarkdown: join(runDirPath, "report.md"), exitCode: 1, problems, summary: `${item.name}: failed before the pipeline started` };
  }
  const extra: Parameters<typeof writeReport>[2] = { failures };
  if (options.requireRender !== undefined) extra.requireRender = options.requireRender;
  if (options.validator) extra.validator = options.validator;
  return writeReport(runDirPath, item, extra);
}

export async function simulateMany(names: string[], options: SimulateOptions & { parallel?: number }): Promise<SimulateResult[]> {
  if (options.runDir && names.length > 1) throw new Error("--run names one run folder, so it works with one case only");
  return mapLimit(names, options.parallel ?? 2, (name) => simulateCase(name, options));
}
