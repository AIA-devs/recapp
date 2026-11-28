import type { StageFailure } from "../pipeline.js";
import type { RubricPoint } from "../rubric.js";
import type { Manifest, StageRecord } from "../run.js";
import type { ChangedFile, CheckLog, Issue, Outline, OutlineVisual, RefCheck, ValidationLog, ValidationRound, VisualResult } from "../types.js";
import { formatMs, isRecord } from "../util.js";
import { MIN_LABEL_PX, type Readability, type RenderResult, type StepRender, type VisualRender } from "./render.js";
import { describeSteps } from "./state.js";

export interface ReportCase {
  name: string;
  kind: string;
  repo: string;
  change: { title: string; url: string; base: string; head: string };
  asked: string;
  done: string;
}

export interface ReportVisual {
  result: VisualResult;
  outline: OutlineVisual;
  validation: ValidationLog | null;
  check: CheckLog | null;
  refs: RefCheck[];
  render: VisualRender | null;
}

export interface ReportInput {
  title: string;
  generatedAt: string;
  runDir: string;
  case: ReportCase | null;
  files: ChangedFile[];
  commits: string[];
  diff: string;
  outline: Outline | null;
  manifest: Manifest;
  visuals: ReportVisual[];
  render: RenderResult | null;
  rubric: RubricPoint[];
  failures: StageFailure[];
  exitCode: number;
  problems: string[];
  notes: string[];
  catalogSource: string;
  images: Record<string, string>;
}

export interface Report {
  html: string;
  markdown: string;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n+/g, " ");
}

interface StageRow {
  stage: string;
  visual: string;
  status: string;
  ms: number;
  calls: number;
  error: string;
}

function stageRows(manifest: Manifest): StageRow[] {
  const row = (stage: string, visual: string, record: StageRecord | undefined): StageRow => ({ stage, visual, status: record?.status ?? "not run", ms: record?.ms ?? 0, calls: record?.calls ?? 0, error: record?.error ?? "" });
  const rows: StageRow[] = [row("context", "", manifest.stages.context), row("outline", "", manifest.stages.outline)];
  for (const [visual, records] of Object.entries(manifest.visuals)) {
    for (const stage of ["objects", "steps", "validate", "check"] as const) rows.push(row(stage, visual, records[stage]));
  }
  return rows;
}

function callsText(manifest: Manifest): string {
  const current = manifest.calls.filter((call) => !call.superseded);
  const discarded = manifest.calls.length - current.length;
  const ms = current.reduce((sum, call) => sum + call.ms, 0);
  const cost = current.reduce((sum, call) => sum + (call.costUsd ?? 0), 0);
  const allCost = manifest.calls.reduce((sum, call) => sum + (call.costUsd ?? 0), 0);
  const failed = current.filter((call) => call.error).length;
  return `${current.length} calls, ${formatMs(ms)} of model time${cost ? `, $${cost.toFixed(2)}` : ""}${failed ? `; ${failed} failed` : ""}${discarded ? `; ${discarded} more calls of stages that were redone, $${(allCost - cost).toFixed(2)}, not counted` : ""}`;
}

function modelsText(manifest: Manifest): string {
  const models = manifest.models ?? [manifest.model];
  return models.length > 1 ? `${models[0]}, resumed with ${models.slice(1).join(", ")}` : (models[0] ?? manifest.model);
}

function catalogText(input: ReportInput): string[] {
  const note = input.manifest.catalog;
  if (!note) return [input.catalogSource];
  return [`${note.source}; offered to the outline: ${note.offered.join(", ") || "none"}`, ...note.lines];
}

function issueLine(issue: Issue): string {
  return `${issue.path || "(root)"}: ${issue.message}${issue.hint ? ` (hint: ${issue.hint})` : ""}`;
}

function undrawn(visual: ReportVisual): boolean {
  return visual.result.warnings.some((warning) => warning.path === "template" || warning.path === "data.template");
}

function standInOnly(visual: ReportVisual): boolean {
  return undrawn(visual) || visual.result.warnings.some((warning) => warning.message.endsWith("(structural stand-in)")) || (visual.validation?.validator.startsWith("structural stand-in") ?? false);
}

function selfCheckText(check: CheckLog | null): string {
  if (!check) return "self-check not run";
  const judged = check.verdicts.length;
  const total = judged + (check.missing?.length ?? 0);
  const partial = check.complete === false && total > 0 ? `; failed as a self-check: it judged ${judged} of ${total} points` : "";
  switch (check.outcome) {
    case "no-fail":
      return "self-check passed every point";
    case "incomplete":
      return `self-check failed: it judged ${judged} of ${total} points`;
    case "improved":
      return `self-check failed ${check.verdicts.filter((verdict) => verdict.verdict === "fail").map((verdict) => verdict.point).join(", ")}; improved once${partial}`;
    case "improvement-invalid":
      return `self-check failed ${check.verdicts.filter((verdict) => verdict.verdict === "fail").map((verdict) => verdict.point).join(", ")}; improvement thrown away${check.rejected ? `: ${check.rejected}` : ""}${partial}`;
    default:
      return "self-check skipped";
  }
}

function readabilityFlags(steps: StepRender[]): number[] {
  return steps.filter((step) => (step.readability ?? []).some((item) => item.minLabelPx !== null && item.minLabelPx < MIN_LABEL_PX)).map((step) => step.index);
}

function readabilityText(items: Readability[] | undefined): string {
  if (!items || items.length === 0) return "";
  const first = items[0] as Readability;
  if (first.minLabelPx === null) return "no text measured";
  const small = items.some((item) => item.minLabelPx !== null && item.minLabelPx < MIN_LABEL_PX);
  return `${small ? "TOO SMALL: " : ""}smallest ${first.labelsFound ? "label" : "text"} ${first.minLabelPx} px, camera ${first.scale}`;
}

function automatic(point: RubricPoint, visual: ReportVisual, render: RenderResult | null): string {
  const refs = visual.refs;
  const broken = refs.filter((ref) => !ref.ok).length;
  const unchecked = refs.filter((ref) => ref.unchecked).length;
  const placeholder = undrawn(visual);
  switch (point.id) {
    case "T3":
      return refs.length === 0 ? "no refs in the visual" : `${refs.length - broken - unchecked} of ${refs.length} refs at a definition or inside its body${broken ? `, ${broken} broken` : ""}${unchecked ? `, ${unchecked} not checked (removed code, no commit before the change)` : ""}; open two to see they are the right thing`;
    case "S6":
    case "F2":
      return visual.result.breaches.length === 0 ? "within every limit the kit counts" : `${visual.result.breaches.length} limit${visual.result.breaches.length === 1 ? "" : "s"} broken: ${visual.result.breaches.slice(0, 3).map((issue) => issue.message).join("; ")}`;
    case "S2":
      return placeholder ? "picture half n/a: this build draws the template as a placeholder; use the state text" : "";
    case "R1":
    case "R3":
    case "R4":
      return placeholder ? "n/a: this build draws the template as a placeholder" : "";
    case "R2": {
      if (placeholder) return "n/a: this build draws the template as a placeholder";
      const flagged = readabilityFlags(visual.render?.steps ?? []);
      return visual.render ? (flagged.length ? `labels under ${MIN_LABEL_PX} px at steps ${flagged.map((index) => index + 1).join(", ")}` : `every step draws its labels at ${MIN_LABEL_PX} px or more`) : "";
    }
    case "V1":
      return `${visual.result.valid ? "valid" : `invalid, ${visual.result.issues.length} issues`}${standInOnly(visual) ? ", judged by the structural stand-in because the library does not check this template yet" : ""}${visual.result.formsAgree === false ? "; scene and visual forms disagree" : ""}`;
    case "V2": {
      const rounds = visual.validation?.rounds.length ?? 0;
      return rounds === 0 ? "not validated" : `${Math.max(0, rounds - 1)} repair rounds${visual.check?.improveValidation ? `, ${Math.max(0, visual.check.improveValidation.rounds.length - 1)} after the improvement` : ""}; their changes are listed under Validation`;
    }
    case "V3":
      if (!render || render.status !== "rendered") return `not rendered: ${render?.reason ?? "render step not run"}`;
      if (!visual.render) return "not rendered";
      return visual.render.ok ? `rendered ${visual.render.steps.length} steps, no errors${visual.render.mount?.note ? `; mount ${visual.render.mount.note}` : ""}` : `errors: ${[visual.render.error, ...visual.render.pageErrors, ...visual.render.consoleErrors, ...visual.render.vizErrors].filter(Boolean).length}`;
    default:
      return "";
  }
}

function modelVerdict(point: RubricPoint, check: CheckLog | null): string {
  const verdict = check?.verdicts.find((item) => item.point === point.id);
  if (!verdict) return check && check.outcome !== "skipped" && point.judgedBy.includes("model") ? "no verdict given" : "";
  return `${verdict.verdict}: ${verdict.reason}${check?.improved ? " (about the version before the improvement)" : ""}`;
}

function headline(input: ReportInput): string {
  const valid = input.visuals.filter((visual) => visual.result.valid).length;
  const refsOk = input.visuals.filter((visual) => visual.result.refsOk).length;
  const limits = input.visuals.filter((visual) => visual.result.breaches.length === 0).length;
  const render = input.render ? (input.render.status === "rendered" ? `rendered, ${input.render.visuals.filter((visual) => visual.ok).length} of ${input.render.visuals.length} without errors` : `not rendered (${input.render.status})`) : "not rendered";
  return `${input.visuals.length} visuals, ${valid} valid, ${refsOk} with every code reference found, ${limits} within every limit; ${render}. Exit code ${input.exitCode}.`;
}

function stepNarration(step: unknown): { say: string; part: string; title: string } {
  const record = isRecord(step) ? step : {};
  return { say: typeof record.say === "string" ? record.say : "", part: typeof record.part === "string" ? record.part : "", title: typeof record.title === "string" ? record.title : "" };
}

function stepFields(step: unknown): string {
  if (!isRecord(step)) return "";
  const rest = Object.fromEntries(Object.entries(step).filter(([key]) => !["say", "part", "title"].includes(key)));
  return Object.keys(rest).length === 0 ? "" : JSON.stringify(rest);
}

function actionsText(step: StepRender | undefined): string {
  if (!step) return "";
  return step.actions.map((action) => `${action.id} ${action.start}+${action.duration}`).join(", ");
}

const LIST_TYPES: Record<string, string> = { nodes: "node", edges: "edge", groups: "group", participants: "participant", messages: "message", stages: "stage", lanes: "lane", tables: "table", columns: "column", rows: "row" };

interface ObjectRow {
  type: string;
  id: string;
  label: string;
  change: string;
  note: string;
  data: string;
  refs: RefCheck[];
}

export function objectRows(scene: unknown, refs: RefCheck[]): ObjectRow[] {
  const rows: ObjectRow[] = [];
  const walk = (value: unknown, path: string, type: string | null, table: string | null): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`, type, table));
      return;
    }
    if (!isRecord(value)) return;
    if (type) {
      const own = typeof value.id === "string" ? value.id : `${String(value.from)}->${String(value.to)}`;
      const id = table && type === "row" ? `${table}#${own}` : table && type === "column" ? `${table}.${own}` : own;
      rows.push({
        type,
        id,
        label: typeof value.label === "string" ? value.label : type === "message" || type === "edge" ? `${String(value.from)} → ${String(value.to)}` : "",
        change: typeof value.change === "string" ? value.change : "",
        note: typeof value.note === "string" ? value.note : "",
        data: isRecord(value.data) ? Object.entries(value.data).map(([key, item]) => `${key}: ${String(item)}`).join("; ") : isRecord(value.cells) ? Object.entries(value.cells).map(([key, item]) => `${key}: ${String(item)}`).join("; ") : "",
        refs: refs.filter((ref) => ref.path.startsWith(`${path}.ref[`)),
      });
    }
    const ownTable = type === "table" && typeof value.id === "string" ? value.id : table;
    for (const [key, item] of Object.entries(value)) {
      if (key === "steps") continue;
      const childType = LIST_TYPES[key];
      if (childType) walk(item, path ? `${path}.${key}` : key, childType, ownTable);
      else if (key === "inside") walk(item, `${path}.inside`, null, ownTable);
    }
  };
  walk(scene, "", null, null);
  return rows;
}

function refText(ref: RefCheck): string {
  return `${ref.ref.file}${ref.ref.line ? `:${ref.ref.line}` : ""}${ref.ref.symbol ? ` ${ref.ref.symbol}` : ""}${ref.side === "base" ? " (before the change)" : ""}`;
}

const CSS = `
:root{--paper:#fbfaf8;--card:#ffffff;--ink:#1d1c1a;--muted:#6b6862;--line:#e4e1dc;--accent:#d6336c;--bad:#d6336c;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--paper:#141413;--card:#1d1d1b;--ink:#eeece8;--muted:#a29f99;--line:#34332f;--accent:#f06595;--bad:#f06595;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1320px;margin:0 auto;padding:32px 16px 64px}h1{font-size:26px;margin:0 0 4px}h2{font-size:20px;margin:40px 0 12px;padding-top:12px;border-top:1px solid var(--line)}h3{font-size:17px;margin:28px 0 8px}h4{font-size:15px;margin:18px 0 6px}
.muted{color:var(--muted)}.headline{font-size:16px;margin:8px 0 16px}.bad{color:var(--bad);font-weight:600}.good{font-weight:600}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin:12px 0}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:14px}th,td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}td code{word-break:break-all}th{background:var(--paper);font-weight:600}
td.empty{min-width:90px}code,pre{font:13px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace}pre{white-space:pre-wrap;word-break:break-word;background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:10px;margin:6px 0;max-height:480px;overflow:auto}
blockquote{margin:6px 0;padding:6px 12px;border-left:3px solid var(--accent);background:var(--card)}
.step{display:grid;grid-template-columns:minmax(240px,1fr) minmax(0,2.2fr);gap:16px;border-top:1px solid var(--line);padding:14px 0}
.step .shots{display:grid;grid-template-columns:1fr 1fr;gap:8px}.step figure{margin:0}.step img{width:100%;height:auto;border:1px solid var(--line);border-radius:6px;background:#fff}.step figcaption{font-size:12px;color:var(--muted)}
.say{font-size:16px;margin:6px 0}.tag{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:999px;padding:0 8px;margin-right:6px;color:var(--muted)}.tag.bad{color:var(--bad);border-color:var(--bad)}
details summary{cursor:pointer;color:var(--muted)}
@media (max-width:800px){.step{grid-template-columns:1fr}.step .shots{grid-template-columns:1fr}}
`;

export function buildReport(input: ReportInput): Report {
  return { html: buildHtml(input), markdown: buildMarkdown(input) };
}

function roundsTable(log: ValidationLog): { headers: string[]; rows: string[][] } {
  return {
    headers: ["Round", "File", "Result", "Issues", "Broken refs", "Limits broken", "What the model changed"],
    rows: log.rounds.map((round: ValidationRound) => [
      round.round === 0 ? (round.file.includes("improve-") ? "improvement" : "draft") : `repair ${round.round}`,
      round.file,
      round.ok ? "valid" : "invalid",
      round.issues.map(issueLine).join("\n"),
      round.refIssues.map(issueLine).join("\n"),
      (round.breaches ?? []).map(issueLine).join("\n"),
      (round.changes ?? []).join("\n"),
    ]),
  };
}

function buildHtml(input: ReportInput): string {
  const h = escapeHtml;
  const parts: string[] = [];
  const image = (path: string | undefined, alt: string): string => {
    if (!path) return `<div class="muted">no picture</div>`;
    const src = input.images[path];
    return src ? `<img src="${src}" alt="${h(alt)}" loading="lazy">` : `<div class="muted">${h(path)} missing</div>`;
  };
  const table = (headers: string[], rows: string[][], raw = false): string => `<table><tr>${headers.map((header) => `<th>${h(header)}</th>`).join("")}</tr>${rows.map((row) => `<tr>${row.map((item) => `<td>${raw ? item : h(item).replace(/\n/g, "<br>")}</td>`).join("")}</tr>`).join("")}</table>`;
  parts.push(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(input.title)}</title><style>${CSS}</style></head><body><main>`);
  parts.push(`<h1>${h(input.title)}</h1><div class="muted">Generated ${h(input.generatedAt)} · run folder <code>${h(input.runDir)}</code></div>`);
  parts.push(`<p class="headline ${input.exitCode === 0 ? "good" : "bad"}">${h(headline(input))}</p>`);
  if (input.problems.length > 0) parts.push(`<div class="card"><strong>Problems (they make the exit code 1)</strong><ul>${input.problems.map((problem) => `<li>${h(problem)}</li>`).join("")}</ul></div>`);
  if (input.notes.length > 0) parts.push(`<div class="card"><strong>Notes for the reviewer</strong><ul>${input.notes.map((note) => `<li>${h(note)}</li>`).join("")}</ul></div>`);

  parts.push(`<h2>Case</h2>`);
  if (input.case) {
    const item = input.case;
    parts.push(table(["Kind of work", "Repository", "Change"], [[h(item.kind), `<a href="${h(item.repo)}">${h(item.repo)}</a>`, `<a href="${h(item.change.url)}">${h(item.change.title)}</a><br><code>${h(item.change.base.slice(0, 12))}..${h(item.change.head.slice(0, 12))}</code>`]], true));
    parts.push(`<h4>What the person asked</h4><blockquote>${h(item.asked)}</blockquote><h4>What the agent reported</h4><pre>${h(item.done)}</pre>`);
  }
  if (input.files.length > 0) parts.push(`<h4>Files changed</h4>${table(["File", "Status", "+", "−"], input.files.map((file) => [file.path, file.status, String(file.additions), String(file.deletions)]))}`);

  parts.push(`<h2>Run</h2>`);
  parts.push(
    table(
      ["What", "Value"],
      [
        ["Model", modelsText(input.manifest)],
        ["Validator", input.manifest.validator],
        ["Catalog", catalogText(input).join("\n")],
        ["Form", input.manifest.form],
        ["Model calls", callsText(input.manifest)],
        ["Renderer", input.render ? (input.render.status === "rendered" ? `${input.render.library?.path ?? ""}, ${input.render.themes.join(" and ")}, ${input.render.size.width}×${input.render.size.height}, ${formatMs(input.render.ms)}; a step is flagged when its smallest label is under ${MIN_LABEL_PX} px` : `${input.render.status}: ${input.render.reason ?? ""}`) : "not run"],
      ],
    ),
  );
  parts.push(`<h4>Timings</h4>${table(["Stage", "Visual", "Status", "Time", "Model calls"], stageRows(input.manifest).map((row) => [row.stage, row.visual, row.status === "failed" ? `failed: ${row.error}` : row.status, formatMs(row.ms), String(row.calls)]))}`);

  parts.push(`<h2>Outline</h2>`);
  if (input.outline) {
    parts.push(table(["#", "Visual", "Template", "Question", "Purpose", "Must show"], input.outline.visuals.map((visual, index) => [String(index + 1), `${visual.title}\n(${visual.id})`, visual.template, visual.question, visual.purpose, visual.mustShow.map((item) => `• ${item}`).join("\n")])));
    parts.push(`<p><strong>Left out:</strong> ${h(input.outline.skipped || "nothing")}</p>`);
  } else {
    parts.push(`<p class="bad">No outline.</p>`);
  }

  input.visuals.forEach((visual, number) => {
    const result = visual.result;
    const steps = result.scene?.steps ?? [];
    const states = result.scene && undrawn(visual) ? describeSteps(result.scene) : [];
    parts.push(`<h2>Visual ${number + 1}: ${h(result.title)}</h2>`);
    parts.push(`<p><span class="tag">${h(result.template)}</span><span class="tag">${h(result.id)}</span><span class="${result.valid ? "good" : "bad"}">${result.valid ? "valid" : "invalid"}</span> · ${result.repairRounds} repair rounds · ${h(selfCheckText(visual.check))} · ${result.refsOk ? "all code references found" : `<span class="bad">broken code references</span>`} · ${result.breaches.length === 0 ? "within every limit" : `<span class="bad">${result.breaches.length} limits broken</span>`}</p>`);
    if (standInOnly(visual)) parts.push(`<p class="muted">Judged by the structural stand-in: the library does not check or draw the ${h(result.template)} template yet, so visibility and timing rules were not checked and the screenshots show a placeholder. The state of each step is given as text below.</p>`);
    parts.push(`<p><strong>Question:</strong> ${h(result.question)}</p>`);
    if (typeof result.scene?.summary === "string") parts.push(`<p><strong>Summary:</strong> ${h(result.scene.summary)}</p>`);
    if (visual.render?.error) parts.push(`<div class="card bad">Render failed: ${h(visual.render.error)}</div>`);
    const errors = [...(visual.render?.pageErrors ?? []), ...(visual.render?.consoleErrors ?? []), ...(visual.render?.vizErrors ?? [])];
    if (errors.length > 0) parts.push(`<div class="card"><strong>Page errors</strong><pre>${h(errors.join("\n"))}</pre></div>`);
    if (visual.render?.mount && !visual.render.mount.ok) parts.push(`<div class="card bad">mount check failed: ${h(visual.render.mount.error ?? "")}</div>`);
    if (visual.render?.mount?.note) parts.push(`<p class="muted">mount: ${h(visual.render.mount.note)}</p>`);
    if (result.breaches.length > 0) parts.push(`<div class="card"><strong>Limits broken in the final visual</strong><ul>${result.breaches.map((issue) => `<li>${h(issueLine(issue))}</li>`).join("")}</ul></div>`);
    const objects = objectRows(result.scene, visual.refs);
    parts.push(`<h3>Objects</h3>`);
    parts.push(
      table(
        ["Type", "Id", "Label", "Change", "Note", "Data or cells", "Code"],
        objects.map((row) => [
          h(row.type),
          `<code>${h(row.id)}</code>`,
          h(row.label),
          h(row.change),
          h(row.note),
          h(row.data),
          row.refs.map((ref) => `<code>${h(refText(ref))}</code> ${ref.ok ? (ref.unchecked ? `<span class="tag">not checked</span>` : "") : `<span class="bad">${h(ref.problem ?? "broken")}</span>`}${ref.excerpt ? `<pre>${h(ref.excerpt)}</pre>` : ""}`).join(""),
        ]),
        true,
      ),
    );
    parts.push(`<h3>Steps</h3>`);
    for (const start of visual.render?.start ?? []) parts.push(`<div class="step"><div><span class="tag">before the first step</span><span class="tag">${h(start.theme)}</span></div><div class="shots"><figure>${image(start.file, "before the first step")}<figcaption>step −1</figcaption></figure></div></div>`);
    steps.forEach((step, index) => {
      const text = stepNarration(step);
      const rendered = visual.render?.steps.find((item) => item.index === index);
      const readable = readabilityText(rendered?.readability);
      const shots = (rendered?.shots ?? []).map((set) => `${set.mid ? `<figure>${image(set.mid, `step ${index + 1} middle`)}<figcaption>step ${index + 1}, middle of the run (${set.theme})</figcaption></figure>` : ""}<figure>${image(set.end, `step ${index + 1} end`)}<figcaption>step ${index + 1}, end state (${set.theme})</figcaption></figure>`).join("");
      const state = states[index] ? `<pre>${h(states[index] as string)}</pre>` : "";
      parts.push(
        `<div class="step"><div><div>${text.part ? `<span class="tag">chapter: ${h(text.part)}</span>` : ""}<span class="tag">step ${index + 1} of ${steps.length} · steps[${index}]</span>${rendered ? `<span class="tag">${rendered.minMs} ms</span>` : ""}${readable ? `<span class="tag${readable.startsWith("TOO") ? " bad" : ""}">${h(readable)}</span>` : ""}</div>${text.title ? `<div><strong>${h(text.title)}</strong></div>` : ""}<p class="say">${h(text.say || "(no narration)")}</p><details><summary>fields and actions</summary><pre>${h(stepFields(step))}</pre>${rendered ? `<pre>${h(actionsText(rendered))}</pre>` : ""}</details></div><div class="shots">${state ? `<div>${state}</div>` : ""}${state && shots ? `<details><summary>placeholder screenshots</summary>${shots}</details>` : shots || (state ? "" : `<div class="muted">no screenshots</div>`)}</div></div>`,
      );
    });
    parts.push(`<h3>Validation</h3><p class="muted">Validator: ${h(visual.validation?.validator ?? input.manifest.validator)}</p>`);
    const logs: [string, ValidationLog | null | undefined][] = [["validate stage", visual.validation], ["after the self-check improvement", visual.check?.improveValidation]];
    for (const [label, log] of logs) {
      if (!log) continue;
      const rounds = roundsTable(log);
      parts.push(`<h4>${h(label)}</h4>${table(rounds.headers, rounds.rows)}<p class="muted">Kept: <code>${h(log.final)}</code></p>`);
    }
    if (visual.check?.improveChanges && visual.check.improveChanges.length > 0) parts.push(`<p><strong>What the improvement changed:</strong></p><ul>${visual.check.improveChanges.map((change) => `<li>${h(change)}</li>`).join("")}</ul>${visual.check.rejected ? `<p class="bad">Thrown away: ${h(visual.check.rejected)}</p>` : ""}`);
    if (result.issues.length > 0) parts.push(`<div class="card bad">Final issues:<br>${result.issues.map((issue) => h(issueLine(issue))).join("<br>")}</div>`);
    if (visual.check && (visual.check.verdicts.length > 0 || visual.check.outcome === "incomplete")) {
      parts.push(`<h3>Self-check by the model</h3><p class="muted">${h(selfCheckText(visual.check))}.${visual.check.improved ? " These verdicts are about the version before the improvement." : ""} The model's own verdicts, for information; the reviewer's go in the rubric below.${visual.check.missing?.length ? ` No verdict for: ${h(visual.check.missing.join(", "))}.` : ""}</p>`);
      parts.push(table(["Point", "Verdict", "Reason"], visual.check.verdicts.map((verdict) => [verdict.point, verdict.verdict, verdict.reason])));
      if (visual.check.fixes.length > 0) parts.push(`<p><strong>Fixes it suggested:</strong></p><ul>${visual.check.fixes.map((fix) => `<li>${h(fix)}</li>`).join("")}</ul>`);
    }
    parts.push(
      `<h3>Rubric for the reviewer</h3><table><tr><th>Point</th><th>Check</th><th>Fail when</th><th>Automatic</th><th>Model said</th><th>Verdict</th><th>Notes</th></tr>${input.rubric.map((point) => `<tr><td><strong>${h(point.id)}</strong> ${h(point.title)}<br><span class="muted">${h(point.judgedBy.join(", "))}</span></td><td>${h(point.check)}</td><td>${h(point.fail)}</td><td>${h(automatic(point, visual, input.render))}</td><td>${h(modelVerdict(point, visual.check))}</td><td class="empty" contenteditable="true"></td><td class="empty" contenteditable="true"></td></tr>`).join("")}</table>`,
    );
    parts.push(`<details><summary>Final scene JSON</summary><pre>${h(JSON.stringify(result.scene, null, 2))}</pre></details>`);
  });
  if (input.commits.length > 0) parts.push(`<h2>Commit messages</h2><pre>${h(input.commits.join("\n\n"))}</pre>`);
  if (input.diff) parts.push(`<h2>The diff the model saw</h2><details><summary>show the diff</summary><pre>${h(input.diff)}</pre></details>`);
  parts.push(`</main></body></html>`);
  return parts.join("\n");
}

function mdTable(headers: string[], rows: string[][]): string[] {
  return [`| ${headers.join(" | ")} |`, `|${headers.map(() => "---").join("|")}|`, ...rows.map((row) => `| ${row.map(cell).join(" | ")} |`)];
}

function buildMarkdown(input: ReportInput): string {
  const lines: string[] = [];
  lines.push(`# ${input.title}`, "", `Generated ${input.generatedAt}. Run folder \`${input.runDir}\`.`, "", `**${headline(input)}**`, "");
  if (input.problems.length > 0) lines.push("Problems (they make the exit code 1):", "", ...input.problems.map((problem) => `- ${problem}`), "");
  if (input.notes.length > 0) lines.push("Notes for the reviewer:", "", ...input.notes.map((note) => `- ${note}`), "");
  lines.push("## Case", "");
  if (input.case) {
    const item = input.case;
    lines.push(`- Kind of work: ${item.kind}`, `- Repository: ${item.repo}`, `- Change: [${item.change.title}](${item.change.url}), \`${item.change.base.slice(0, 12)}..${item.change.head.slice(0, 12)}\``, "", "What the person asked:", "", `> ${item.asked.replace(/\n/g, "\n> ")}`, "", "What the agent reported:", "", "```text", item.done, "```", "");
  }
  if (input.files.length > 0) lines.push("Files changed:", "", ...mdTable(["File", "Status", "+", "−"], input.files.map((file) => [`\`${file.path}\``, file.status, String(file.additions), String(file.deletions)])), "");
  lines.push("## Run", "", `- Model: ${modelsText(input.manifest)}`, `- Validator: ${input.manifest.validator}`, ...catalogText(input).map((line, index) => (index === 0 ? `- Catalog: ${line}` : `  - ${line}`)), `- Form: ${input.manifest.form}`, `- Model calls: ${callsText(input.manifest)}`);
  lines.push(`- Renderer: ${input.render ? (input.render.status === "rendered" ? `${input.render.library?.path ?? ""}, ${input.render.themes.join(" and ")}, ${input.render.size.width}×${input.render.size.height}, ${formatMs(input.render.ms)}; a step is flagged when its smallest label is under ${MIN_LABEL_PX} px` : `${input.render.status}: ${input.render.reason ?? ""}`) : "not run"}`, "");
  lines.push(...mdTable(["Stage", "Visual", "Status", "Time", "Model calls"], stageRows(input.manifest).map((row) => [row.stage, row.visual, row.status === "failed" ? `failed: ${row.error}` : row.status, formatMs(row.ms), String(row.calls)])), "");
  lines.push("## Outline", "");
  if (input.outline) {
    lines.push(...mdTable(["#", "Visual", "Template", "Question", "Purpose", "Must show"], input.outline.visuals.map((visual, index) => [String(index + 1), `**${visual.title}** \`${visual.id}\``, visual.template, visual.question, visual.purpose, visual.mustShow.join("; ")])));
    lines.push("", `Left out: ${input.outline.skipped || "nothing"}`, "");
  }
  input.visuals.forEach((visual, number) => {
    const result = visual.result;
    const steps = result.scene?.steps ?? [];
    const states = result.scene && undrawn(visual) ? describeSteps(result.scene) : [];
    lines.push(`## Visual ${number + 1}: ${result.title}`, "");
    lines.push(`\`${result.template}\` · \`${result.id}\` · **${result.valid ? "valid" : "invalid"}** · ${result.repairRounds} repair rounds · ${selfCheckText(visual.check)} · ${result.refsOk ? "all code references found" : "**broken code references**"} · ${result.breaches.length === 0 ? "within every limit" : `**${result.breaches.length} limits broken**`}`, "");
    if (standInOnly(visual)) lines.push(`Judged by the structural stand-in: the library does not check or draw the ${result.template} template yet, so visibility and timing rules were not checked and the screenshots show a placeholder. The state of each step is given as text below.`, "");
    lines.push(`Question: ${result.question}`, "");
    if (typeof result.scene?.summary === "string") lines.push(`Summary: ${result.scene.summary}`, "");
    if (visual.render?.error) lines.push(`**Render failed:** ${visual.render.error}`, "");
    const errors = [...(visual.render?.pageErrors ?? []), ...(visual.render?.consoleErrors ?? []), ...(visual.render?.vizErrors ?? [])];
    if (errors.length > 0) lines.push("Page errors:", "", "```text", ...errors, "```", "");
    if (visual.render?.mount && !visual.render.mount.ok) lines.push(`**mount check failed:** ${visual.render.mount.error ?? ""}`, "");
    if (visual.render?.mount?.note) lines.push(`mount: ${visual.render.mount.note}`, "");
    if (result.breaches.length > 0) lines.push("Limits broken in the final visual:", "", ...result.breaches.map((issue) => `- ${issueLine(issue)}`), "");
    lines.push("### Objects", "", ...mdTable(["Type", "Id", "Label", "Change", "Note", "Data or cells", "Code"], objectRows(result.scene, visual.refs).map((row) => [row.type, `\`${row.id}\``, row.label, row.change, row.note, row.data, row.refs.map((ref) => `\`${refText(ref)}\`${ref.ok ? (ref.unchecked ? " (not checked)" : "") : ` **${ref.problem ?? "broken"}**`}${ref.excerpt ? `: \`${ref.excerpt.replace(/`/g, "'")}\`` : ""}`).join("<br>")])), "");
    lines.push("### Steps", "");
    for (const start of visual.render?.start ?? []) lines.push(`Before the first step (${start.theme}):`, "", `![before the first step](${start.file})`, "");
    steps.forEach((step, index) => {
      const text = stepNarration(step);
      const rendered = visual.render?.steps.find((item) => item.index === index);
      const readable = readabilityText(rendered?.readability);
      lines.push(`#### Step ${index + 1} of ${steps.length} (\`steps[${index}]\`)${text.part ? `, chapter "${text.part}"` : ""}${rendered ? ` (${rendered.minMs} ms)` : ""}${readable ? `, ${readable}` : ""}`, "");
      if (text.title) lines.push(`**${text.title}**`, "");
      lines.push(`> ${text.say || "(no narration)"}`, "");
      if (states[index]) lines.push("State at the end of the step:", "", "```text", states[index] as string, "```", "");
      for (const set of rendered?.shots ?? []) {
        if (set.mid) lines.push(`![step ${index + 1} middle, ${set.theme}](${set.mid}) `);
        lines.push(`![step ${index + 1} end, ${set.theme}](${set.end})`, "");
      }
      const fields = stepFields(step);
      if (fields) lines.push("```json", fields, "```", "");
      if (rendered && rendered.actions.length > 0) lines.push(`Actions: ${actionsText(rendered)}`, "");
    });
    lines.push("### Validation", "", `Validator: ${visual.validation?.validator ?? input.manifest.validator}`, "");
    const logs: [string, ValidationLog | null | undefined][] = [["Validate stage", visual.validation], ["After the self-check improvement", visual.check?.improveValidation]];
    for (const [label, log] of logs) {
      if (!log) continue;
      const rounds = roundsTable(log);
      lines.push(`${label}:`, "", ...mdTable(rounds.headers, rounds.rows.map((row) => row.map((item, index) => (index === 1 ? `\`${item}\`` : item.replace(/\n/g, "; "))))), "", `Kept: \`${log.final}\``, "");
    }
    if (visual.check?.improveChanges && visual.check.improveChanges.length > 0) lines.push("What the improvement changed:", "", ...visual.check.improveChanges.map((change) => `- ${change}`), "", ...(visual.check.rejected ? [`Thrown away: ${visual.check.rejected}`, ""] : []));
    if (result.issues.length > 0) lines.push("Final issues:", "", ...result.issues.map((issue) => `- ${issueLine(issue)}`), "");
    if (visual.check && (visual.check.verdicts.length > 0 || visual.check.outcome === "incomplete")) {
      lines.push("### Self-check by the model", "", `${selfCheckText(visual.check)}.${visual.check.improved ? " These verdicts are about the version before the improvement." : ""} The model's own verdicts, for information.${visual.check.missing?.length ? ` No verdict for: ${visual.check.missing.join(", ")}.` : ""}`, "", ...mdTable(["Point", "Verdict", "Reason"], visual.check.verdicts.map((verdict) => [verdict.point, verdict.verdict, verdict.reason])), "");
      if (visual.check.fixes.length > 0) lines.push("Fixes it suggested:", "", ...visual.check.fixes.map((fix) => `- ${fix}`), "");
    }
    lines.push("### Rubric for the reviewer", "", "| Point | Fail when | Automatic | Model said | Verdict | Notes |", "|---|---|---|---|---|---|");
    for (const point of input.rubric) lines.push(`| **${point.id}** ${cell(point.title)} | ${cell(point.fail)} | ${cell(automatic(point, visual, input.render))} | ${cell(modelVerdict(point, visual.check))} |  |  |`);
    lines.push("", "<details><summary>Final scene JSON</summary>", "", "```json", JSON.stringify(result.scene, null, 2), "```", "", "</details>", "");
  });
  if (input.commits.length > 0) lines.push("## Commit messages", "", "```text", ...input.commits, "```", "");
  if (input.diff) lines.push("## The diff the model saw", "", "<details><summary>show the diff</summary>", "", "```diff", input.diff, "```", "", "</details>", "");
  return lines.join("\n");
}
