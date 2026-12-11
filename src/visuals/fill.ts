import type { FigureHint } from "../figures/figure-index.js";
import { requestsOf } from "../figures/request.js";
import { figureRequestRule } from "../figures/rule.js";
import { VOICE } from "../pipeline/instruction.js";
import { languageRule, wrongLanguage } from "../pipeline/language.js";
import { MAX_NARRATION_CHARACTERS } from "../pipeline/narration.js";
import { CHAT_PHASES, type Beat, type ChatPhase, type Point, type PointScene, type Presentation, type SceneVisual, type ShowAnswer, type Turn, type VisualEntry } from "../presentation.js";
import { turnFrom } from "../turns.js";
import { revealedVisual, startsEmpty } from "./enter.js";
import type { CatalogEntry, Issue, Library } from "./library.js";
import { keptStaged } from "../staged.js";
import type { RecapLength } from "../recap.js";

export const MAX_REPAIRS = 2;
export const MAX_VISUALS = 12;
export const QUIET_MS = 8000;
const SPOKEN_MS_PER_CHAR = 62;

export const SHORT_VISUALS = 1;

export function maxVisuals(length: RecapLength | null | undefined = null, raw: string | undefined = process.env.RECAPP_MAX_VISUALS): number {
  const parsed = Number(raw);
  if (raw !== undefined && raw.trim() !== "" && Number.isInteger(parsed) && parsed >= 0) return parsed;
  return length === "short" ? SHORT_VISUALS : MAX_VISUALS;
}

export function stepRule(length: RecapLength | null | undefined): string {
  return length === "short" ? "two or three steps" : "as many steps as the change has parts worth seeing move, two or three for a small one and up to seven for a large one";
}

const STAND_INS: Record<string, string[]> = {
  "graph-walk": ["flow"],
  anatomy: ["table", "flow"],
  range: ["chart", "table"],
  "threshold-rails": ["chart", "table"],
  ruler: ["timeline", "chart", "table"],
  formula: ["table"],
  "branch-map": ["timeline", "flow"],
  "pass-timeline": ["timeline", "pipeline", "flow"],
  "status-board": ["checklist", "table"],
  chart: ["table"],
  timeline: ["sequence", "pipeline"],
  checklist: ["table"],
  states: ["flow"],
  tree: ["flow"],
  buckets: ["flow"],
  schema: ["table"],
  code: ["table"],
  layout: ["flow"],
};

export function standIn(template: string, known: Set<string>): string | null {
  for (const candidate of [...(STAND_INS[template] ?? []), "flow", "table"]) if (known.has(candidate)) return candidate;
  return known.values().next().value ?? null;
}

export type AskCopy = (prompt: string) => Promise<ShowAnswer>;

export interface Wanted {
  pointIndex: number;
  point: Point;
  template: string;
}

export interface Skipped {
  pointIndex: number;
  template: string;
  reason: string;
}

export interface Replaced {
  pointIndex: number;
  asked: string;
  template: string;
}

export interface Filled {
  pointIndex: number;
  template: string;
  scene: PointScene;
  beats: Beat[];
  repairs: number;
  warnings: Issue[];
}

export interface Dropped {
  pointIndex: number;
  template: string;
  issues: Issue[];
  repairs: number;
}

export interface FillResult {
  filled: Filled[];
  dropped: Dropped[];
  asks: number;
  error: string | null;
  figureRequests: unknown[];
}

export interface FillOptions {
  ask: AskCopy;
  library: Library;
  wanted: Wanted[];
  language: string | null;
  length?: RecapLength | null;
  figures?: FigureHint[];
  onRepair?(points: number[], round: number): Promise<void>;
}

interface Attempt {
  wanted: Wanted;
  entry: VisualEntry | null;
  issues: Issue[];
  warnings: Issue[];
  repairs: number;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function templateList(templates: CatalogEntry[]): string {
  return templates.map((entry) => `- ${entry.name}: ${oneLine(entry.summary)}`).join("\n");
}

export function selectWanted(presentation: Presentation, templates: CatalogEntry[], limit = maxVisuals()): { wanted: Wanted[]; skipped: Skipped[]; replaced: Replaced[] } {
  const known = new Set(templates.map((entry) => entry.name));
  const wanted: Wanted[] = [];
  const skipped: Skipped[] = [];
  const replaced: Replaced[] = [];
  presentation.points.forEach((point, pointIndex) => {
    const asked = (point.template ?? "").trim();
    if (asked === "") return;
    const template = known.has(asked) ? asked : standIn(asked, known);
    if (template === null) skipped.push({ pointIndex, template: asked, reason: `there is no template "${asked}"` });
    else if (point.ask === undefined && wanted.filter((entry) => entry.point.ask === undefined).length >= limit) skipped.push({ pointIndex, template, reason: `the show already has ${limit === 1 ? "1 visual" : `${limit} visuals`}` });
    else {
      if (template !== asked) replaced.push({ pointIndex, asked, template });
      wanted.push({ pointIndex, point, template });
    }
  });
  return { wanted, skipped, replaced };
}

export function bareLongPoints(presentation: Presentation): number[] {
  const bare: number[] = [];
  presentation.points.forEach((point, pointIndex) => {
    if ((point.template ?? "").trim() !== "" || point.ask !== undefined || point.intro === true) return;
    if (point.beats.some((beat) => beat.kind === "do")) return;
    const spoken = point.beats.reduce((total, beat) => total + (beat.kind === "say" && beat.muted !== true ? beat.text.length : 0), 0);
    if (spoken * SPOKEN_MS_PER_CHAR > 6000) bare.push(pointIndex);
  });
  return bare;
}

export function beatLine(beat: Beat, index: number): string {
  if (beat.kind === "show") return `${index + 1}. show step ${beat.step ?? "?"}: ${oneLine(beat.text)}`;
  if (beat.kind === "do") return `${index + 1}. do ${beat.action}${beat.query ? ` "${beat.query}"` : ""}${beat.value ? ` ${beat.value}` : ""}: ${oneLine(beat.text)}`;
  return `${index + 1}. say: ${oneLine(beat.text)}`;
}

function pointBlock(wanted: Wanted): string {
  const beats = wanted.point.beats.map(beatLine).join("\n");
  return `<point number="${wanted.pointIndex + 1}" template="${wanted.template}" title="${oneLine(wanted.point.title).replace(/"/g, "'")}">\n${beats}\n</point>`;
}

export function fillPrompt(wanted: Wanted[], files: Map<string, string>, language: string | null, length: RecapLength | null = null, figures: FigureHint[] = []): string {
  const templates = [...files.entries()].map(([name, file]) => `<template name="${name}">\n${file.trim()}\n</template>`).join("\n\n");
  return `Now fill in the animated visuals you asked for. RECAPP plays one step of each at its "show" beats, on the whole stage: from a "show" beat until the next "do" beat the visual takes the place of the page.

The templates you picked, each with what it is for, the JSON Schema of its "data" and of one step, and an example:

${templates}

The points that get a visual, with their beats as you wrote them:

${wanted.map(pointBlock).join("\n\n")}

Answer with "points" as an empty list and one entry in "visuals" for each of these points:
- "point": the point's number.
- "template": the template's name.
- "data": every field of the scene except "template" and "steps", as the schema and the example show, such as "title", "nodes" and "edges".
- "steps": what changes, one step at a time. A step is a state: the picture at a step must make sense to someone who jumps straight to it.
- "illustrative": true when the picture needs example data that the thread, the code and the commits do not have, such as a small made-up graph to show how a walk works; false otherwise. RECAPP then puts a visible "example" chip on the picture, and the narration must not present such a picture as measured.
- "beats": all of the point's beats again, in order, with a "show" beat where each step plays. A show beat has kind "show", "step" the number of the step counted from 0, "text", and empty strings in the other fields. Its "text" is said aloud while the step plays and is its caption: one short sentence, in the voice of the one who built it, saying what happens in the step: what goes from where to where and why, or what changes and what it means, such as "The form posts the drop-off to my server, which takes one at a time", or, at a step that brings a part in, what that part is there for. It starts with the step, so say it as the picture moves, not after. Keep it under twelve words: the picture holds its last state until the sentence is said. Never leave a step in which something moves or changes without its sentence. Show every step once, in order. The say beats around the show beats carry only what the steps' sentences leave out, such as what a step means for them: none leads into a step or repeats what its sentence says. Keep the do beats exactly as they are and keep the say beats, rewording one only where it has to match the picture or to leave out what a step's sentence now says. Set "step" to 0 on say and do beats.

What makes a good visual:
- It shows the real thing this work built or changed. Name the parts as they are in the code, such as the route, the function and the file where data is kept, and give "ref" with the file for the parts you can point to. Mark what this work added or changed with "change".
- It is true. Numbers, ids, addresses, files and symbols come from the thread, the code or the commits; never invent a production number. Where the picture needs example data, mark the entry "illustrative" and label the made-up part as an example; real names may still be used for real things. What was not verified keeps its caveat on the picture, as a badge or a callout such as "not run here" or "compared file lists only".
- It is small enough to read at a glance: three to eight nodes, labels of at most 28 characters, packet labels of at most 18, ${stepRule(length)}. An algorithm may use up to sixteen nodes and up to twenty steps, with camera moves to keep it readable.
- Every number said aloud is on the picture at the step whose sentence says it: as a badge, a cell, a callout, a value on an axis or a tile.
- The picture never stands still for long. No stretch of about eight seconds of narration, some two sentences, plays over an unchanged picture: put a show beat between them, even if its step only moves the eye with "focus", "pulse", "callout" or "camera". The first show beat comes within the first two beats of the point.
- Each step shows one change worth seeing: a request that travels along the edges ("send", with "tone" "response" for an answer and "error" for a refusal), a part that comes in ("enter"), a status or a badge that changes ("set"), what to look at ("focus"), or a short note pinned to an object ("callout").
- Steps carry no "say": what you say goes into the show beats and the say beats, which are spoken, together with the rest of the show, within ${MAX_NARRATION_CHARACTERS.toLocaleString("en-US")} characters.
- Every id a step names exists in "data". "focus", "pulse", "callout", "camera" and "send" name only objects that are visible at that step.

A scheme builds up as you tell it. Plan the whole picture in "data", every part in its final place, but do not show it all at once: each part comes in at the moment the narration first talks about it, and is lit while that is said.
- "enter" on a step: the ids of the parts its sentence brings in. RECAPP keeps each of them off the picture until that step, fades it in at its place there and lights it for that step, with its lines to the parts already on the picture, while the rest is dimmed. A step with its own "focus" lights what that names instead. A part enters once and then stays on the picture.
- A line comes in by itself with its later end, and the parts of a group or a table come in with it. Enter a line on its own only where the narration reaches that connection after both its ends; to bring the parts of a group in one by one, enter the group with its first part.
- Enter the parts of every flow, sequence, state diagram, tree and other picture of parts and how they connect, in the order the narration reaches them, parts named in one sentence together. Only the one or two parts the story starts from, such as where a request comes in, may be drawn from the start; or enter them at step 0 and make its show beat the first beat of the point, so that the picture is never empty while something is said.
- The step that brings a part in can also show what it does: a packet sent through it flies once the part has appeared, and "set" gives it its status or badge.
- A picture whose whole is the point is drawn whole from the start: a table or a chart of values, the graph an algorithm walks, a comparison of before and after.
For example, { "enter": ["queue"], "send": [{ "path": ["api", "queue"], "label": "job" }] } brings the queue in with its arrow from the API as the narration reaches it, and sends the first job into it.

The steps can also move the view and draw the eye. Use each only where it helps the viewer follow:
- "camera": zoom to the objects the step talks about when the picture is too large to read at once, then "camera": "all" to go back to the whole picture. A picture is large when it has more than about eight nodes or rows, or when it is drawn beside the page, which gives it about half the width: a point with do beats is drawn beside the page, one without them alone. A small picture needs no camera moves: it is already drawn as large as the zoom goes. Every picture starts on the whole of it, so a step gives "camera" only to change the view.
- "inside" and "open" (flow only): when the work happened inside one block and its inner parts matter, such as the functions inside one route, give that node an "inside" with those parts, show the block among the others first, open it with "open" and its id when the narration turns to its parts, and close it with "open": null when it comes back out. Opening and closing move the camera by themselves.
- "mark": "added", "changed" or "removed" on what this work added, changed or removed, at the step where the narration gets to it. "change" in "data" marks it from the start instead.
- "pulse": the one object a sentence is about.
- "hide": take a part off the picture where the story is done with it, such as the old path after a fix; "show" brings it back.
- Never move the view in every step: one or two camera moves, or one opening and its closing, are enough for a visual.
For example, { "camera": ["form", "api"], "focus": ["api"] } zooms to two nodes and { "camera": "all" } goes back; { "open": "api", "send": [{ "path": ["validate", "limit"], "label": "request" }] } goes inside the node "api", whose "inside" holds "validate" and "limit", and { "open": null } comes back out.

Algorithms and math get pictures of the algorithm and the math themselves, not boxes about them:
- Show the state the algorithm keeps, not the components that run it. For a walk over a graph that is the graph, the current node, the queue or frontier, the visited set and the value written at each node; for a cache the slots; for a retry the attempts on a time axis; for a threshold the value against the thresholds over iterations.
- One step is one iteration, or one meaningful group of iterations, said in the sentence of its show beat.
- When a fix changes an algorithm, play the old behaviour and then the new one on the same picture, with the same ids, so that only the difference moves. Name the chapters with "part": "Before" and "part": "After".
- Math is a derivation revealed term by term: the formula first, then each value substituted at the sentence that says it, then the result, with units. A conversion between two scales, such as seconds and blocks, is two aligned scales.
- A counterfactual, such as "without that rule thousands of pools would drop to zero", is drawn as a faded or dashed version of the bad outcome next to the real one, and removed at the next step.
- Drill-down follows the narration: when it moves from the whole to one part, open that part; when it comes back, close it.

${VOICE} The show beats and any say beat you reword are said this way too.

${languageRule(language)} The labels, titles and notes in the pictures are prose too.

${figureRequestRule(figures)}`;
}

function issueLine(issue: Issue): string {
  const where = issue.path === "" ? "" : `${issue.path}: `;
  return `- ${where}${oneLine(issue.message)}${issue.hint ? ` ${oneLine(issue.hint)}` : ""}`;
}

export function repairPrompt(attempts: Attempt[]): string {
  const blocks = attempts.map((attempt) => {
    const lines = [`Point ${attempt.wanted.pointIndex + 1} (${attempt.entry?.template ?? attempt.wanted.template}):`, ...attempt.issues.map(issueLine)];
    if (attempt.warnings.length > 0) lines.push("Worth fixing too, though the visual would work without it:", ...attempt.warnings.map(issueLine));
    return lines.join("\n");
  });
  return `RECAPP checked the visuals and found problems that stop these from being drawn. Correct each one and give its whole entry again in "visuals", with "point", "template", "data", "steps" and "beats", and "points" as an empty list. Leave out the entries that are not listed here: they are fine.

${blocks.join("\n\n")}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function normalBeat(raw: unknown): Beat {
  const beat = isRecord(raw) ? raw : {};
  const chip = typeof beat.chip === "string" ? { chip: beat.chip } : {};
  const question = typeof beat.question === "string" && beat.question.trim() !== "" ? { question: beat.question, ...(typeof beat.asker === "string" ? { asker: beat.asker } : {}) } : {};
  const mark = typeof beat.mark === "string" && beat.mark.trim() !== "" ? { mark: beat.mark } : {};
  const change = isRecord(beat.change) && typeof beat.change.text === "string" && (beat.change.step === 1 || beat.change.step === 2 || beat.change.step === 3) ? { change: { text: beat.change.text, step: beat.change.step as 1 | 2 | 3 } } : {};
  return { ...plainBeat(beat), ...chip, ...question, ...mark, ...change };
}

function plainBeat(beat: Record<string, unknown>): Beat {
  const kind = beat.kind === "do" || beat.kind === "show" ? beat.kind : "say";
  if (kind === "show") {
    const step = typeof beat.step === "number" && Number.isFinite(beat.step) ? beat.step : -1;
    return { kind, text: text(beat.text), action: "", find: "", role: "", query: "", value: "", step, ...keptStaged(beat) };
  }
  return {
    kind,
    text: text(beat.text),
    action: text(beat.action) as Beat["action"],
    find: text(beat.find) as Beat["find"],
    role: text(beat.role),
    query: text(beat.query),
    value: text(beat.value),
    ...(kind === "say" && beat.muted === true ? { muted: true as const } : {}),
    ...(kind === "say" && beat.outro === true ? { outro: true as const } : {}),
    ...(kind === "say" && beat.mic === true ? { mic: true as const } : {}),
    ...(kind === "say" && beat.chips === true ? { chips: true as const } : {}),
    ...(kind === "say" && beat.asked === true ? { asked: true as const } : {}),
    ...(kind === "say" && typeof beat.note === "string" && beat.note.trim() !== "" ? { note: beat.note } : {}),
    ...(kind === "say" && turnFrom(beat.turn) ? { turn: turnFrom(beat.turn) as Turn } : {}),
    ...(kind === "say" && typeof beat.chat === "string" && (CHAT_PHASES as readonly string[]).includes(beat.chat) ? { chat: beat.chat as ChatPhase } : {}),
    ...(kind === "say" && typeof beat.hold === "number" && Number.isFinite(beat.hold) && beat.hold > 0 ? { hold: Math.round(beat.hold) } : {}),
    ...(kind === "say" && typeof beat.card === "string" && beat.card.trim() !== "" ? { card: beat.card.trim() } : {}),
    ...keptStaged(beat),
    ...(kind === "say" && isRecord(beat.wait) && typeof beat.wait.ms === "number" ? { wait: beat.wait as unknown as Beat["wait"] } : {}),
  };
}

export function beatIssues(beats: Beat[], steps: number): Issue[] {
  const issues: Issue[] = [];
  let next = 0;
  beats.forEach((beat, index) => {
    if (beat.kind !== "show") return;
    const step = beat.step ?? -1;
    const path = `beats[${index}].step`;
    if (!Number.isInteger(step) || step < 0 || step >= steps) {
      const range = steps > 0 ? `This visual has steps 0 to ${steps - 1}.` : "This visual has no steps.";
      issues.push({ path, message: `The visual has no step ${step}.`, hint: `Steps are counted from 0. ${range}` });
      return;
    }
    if (step !== next) issues.push({ path, message: `This show beat names step ${step}, but the next step to show is ${next}.`, hint: "Show every step once, in order, starting from 0." });
    next = Math.max(next, step + 1);
  });
  if (next === 0 && issues.length === 0) {
    issues.push({ path: "beats", message: "No beat shows a step of the visual, so it would never move.", hint: 'Add a beat of kind "show" for each step, with "step" its number counted from 0.' });
  } else if (next < steps) {
    issues.push({ path: "beats", message: `Steps ${next} to ${steps - 1} are never shown.`, hint: "Show every step once, in order, or leave out the steps you do not show." });
  }
  return issues;
}

const DO_FIELDS = ["action", "find", "role", "query", "value"] as const;

function doLine(beat: Beat): string {
  return `${beat.action}${beat.find ? ` ${beat.find}` : ""}${beat.role ? ` ${beat.role}` : ""}${beat.query ? ` "${beat.query}"` : ""}${beat.value ? ` ${beat.value}` : ""}`;
}

export function keptBeats(beats: Beat[], original: Beat[]): { beats: Beat[]; issues: Issue[] } {
  const issues: Issue[] = [];
  const before = original.filter((beat) => beat.kind === "do");
  const after = beats.filter((beat) => beat.kind === "do");
  if (after.length !== before.length) {
    const expected = before.length === 0 ? "This point has no do beats: leave them out." : `This point has ${before.length}: ${before.map(doLine).join("; ")}.`;
    issues.push({ path: "beats", message: `The do beats changed: there are ${after.length} instead of ${before.length}.`, hint: `Keep the do beats exactly as they were, in the same order. ${expected}` });
  }
  const said = original.filter((beat) => beat.kind === "say").length;
  const saying = beats.filter((beat) => beat.kind === "say").length;
  if (saying < said) {
    issues.push({ path: "beats", message: `There are ${saying} say beats instead of at least ${said}.`, hint: "Keep the narration: every say beat of the point, reworded only where it has to match the picture." });
  }
  if (issues.length > 0) return { beats, issues };
  let index = 0;
  const restored = beats.map((beat) => {
    if (beat.kind !== "do") return beat;
    const source = before[index++] as Beat;
    const same = DO_FIELDS.every((field) => beat[field] === source[field]);
    return same ? beat : { ...source };
  });
  return { beats: restored, issues };
}

export function quietIssues(beats: Beat[]): Issue[] {
  const issues: Issue[] = [];
  const first = beats.findIndex((beat) => beat.kind === "show");
  if (first > 2) issues.push({ path: `beats[${first}]`, message: `The first show beat is beat ${first + 1}, so the picture waits at its start for ${first} beats.`, hint: "Show the first step within the first two beats of the point." });
  let quiet = 0;
  let from = 0;
  beats.forEach((beat, index) => {
    if (beat.kind !== "say") {
      quiet = 0;
      from = index + 1;
      return;
    }
    if (beat.muted === true) return;
    quiet += beat.text.length * SPOKEN_MS_PER_CHAR;
    const next = beats[index + 1];
    if (quiet > QUIET_MS && (next === undefined || next.kind !== "say")) {
      issues.push({ path: `beats[${from}]`, message: `Beats ${from + 1} to ${index + 1} are about ${Math.round(quiet / 1000)} s of narration over a picture that does not change.`, hint: "Put a show beat between them whose step moves the eye with focus, pulse, callout or camera, or shows the next change." });
    }
  });
  return issues;
}

export function visualOf(entry: VisualEntry): SceneVisual {
  return { template: entry.template, data: entry.data, steps: entry.steps };
}

export function languageIssues(beats: Beat[], language: string | null): Issue[] {
  const wrote = wrongLanguage(language, beats.map((beat) => beat.text));
  if (!language || !wrote) return [];
  return [{ path: "beats", message: `The beats are written in ${wrote}, but this recap is in ${language}.`, hint: `Write all the prose in ${language}: the beats and the labels, titles and notes in the picture.` }];
}

export function emptyStartIssues(visual: SceneVisual, beats: Beat[]): Issue[] {
  const first = beats.findIndex((beat) => beat.kind === "show");
  if (first <= 0 || !startsEmpty(visual)) return [];
  return [{ path: "beats[0]", message: `Every part of the picture enters with a step, so ${first === 1 ? "beat 1 plays" : `beats 1 to ${first} play`} over an empty picture.`, hint: 'Make the show beat of step 0 the first beat of the point, or leave the part the story starts from out of "enter" so that it is drawn from the start.' }];
}

export function entryIssues(entry: VisualEntry, library: Library, original: Beat[], language: string | null = null): { issues: Issue[]; warnings: Issue[] } {
  const checked = revealedVisual(visualOf(entry), library);
  entry.data = checked.visual.data;
  entry.steps = checked.visual.steps;
  const steps = Array.isArray(entry.steps) ? entry.steps.length : 0;
  const kept = keptBeats(entry.beats, original);
  entry.beats = kept.beats;
  return { issues: [...checked.issues, ...beatIssues(entry.beats, steps), ...kept.issues, ...languageIssues(entry.beats, language)], warnings: [...checked.warnings, ...quietIssues(entry.beats), ...emptyStartIssues(checked.visual, entry.beats)] };
}

function entryOf(raw: unknown): VisualEntry | null {
  if (!isRecord(raw)) return null;
  const point = raw.point;
  if (typeof point !== "number" || !Number.isInteger(point)) return null;
  return {
    point,
    template: text(raw.template),
    data: raw.data as Record<string, unknown>,
    steps: raw.steps as Record<string, unknown>[],
    beats: Array.isArray(raw.beats) ? raw.beats.map(normalBeat) : [],
    ...(raw.illustrative === true ? { illustrative: true as const } : {}),
  };
}

function absorb(answer: ShowAnswer, attempts: Attempt[], library: Library, language: string | null): void {
  const entries = Array.isArray(answer.visuals) ? answer.visuals.map(entryOf).filter((entry): entry is VisualEntry => entry !== null) : [];
  for (const attempt of attempts) {
    const entry = entries.find((candidate) => candidate.point === attempt.wanted.pointIndex + 1);
    if (!entry) {
      if (!attempt.entry) {
        attempt.issues = [{ path: "", message: `There is no entry in "visuals" for point ${attempt.wanted.pointIndex + 1}.`, hint: "Give one entry for it." }];
      }
      continue;
    }
    attempt.entry = entry;
    const checked = entryIssues(entry, library, attempt.wanted.point.beats, language);
    attempt.issues = checked.issues;
    attempt.warnings = checked.warnings;
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function fillVisuals(options: FillOptions): Promise<FillResult> {
  const { library, language } = options;
  const length = options.length ?? null;
  const figureRequests: unknown[] = [];
  const ask: AskCopy = async (prompt) => {
    const answer = await options.ask(prompt);
    figureRequests.push(...requestsOf(answer));
    return answer;
  };
  const files = new Map<string, string>();
  const dropped: Dropped[] = [];
  const attempts: Attempt[] = [];
  for (const wanted of options.wanted) {
    if (!files.has(wanted.template)) {
      const file = await library.templateFile(wanted.template);
      if (file !== null) files.set(wanted.template, file);
    }
    if (files.has(wanted.template)) attempts.push({ wanted, entry: null, issues: [], warnings: [], repairs: 0 });
    else dropped.push({ pointIndex: wanted.pointIndex, template: wanted.template, repairs: 0, issues: [{ path: "template", message: `The file of the template "${wanted.template}" could not be read.` }] });
  }
  let asks = 0;
  let error: string | null = null;
  if (attempts.length > 0) {
    try {
      asks++;
      absorb(await ask(fillPrompt(attempts.map((attempt) => attempt.wanted), files, language, length, options.figures)), attempts, library, language);
      for (let round = 1; round <= MAX_REPAIRS; round++) {
        const failing = attempts.filter((attempt) => attempt.issues.length > 0);
        if (failing.length === 0) break;
        for (const attempt of failing) attempt.repairs++;
        await options.onRepair?.(
          failing.map((attempt) => attempt.wanted.pointIndex),
          round,
        );
        asks++;
        absorb(await ask(repairPrompt(failing)), failing, library, language);
      }
    } catch (caught) {
      error = message(caught);
      for (const attempt of attempts) {
        if (!attempt.entry) attempt.issues = [{ path: "", message: `The copy did not answer: ${error}` }];
      }
    }
  }
  const filled: Filled[] = [];
  for (const attempt of attempts) {
    const { wanted, entry } = attempt;
    if (!entry || attempt.issues.length > 0) {
      dropped.push({ pointIndex: wanted.pointIndex, template: entry?.template || wanted.template, issues: attempt.issues, repairs: attempt.repairs });
      continue;
    }
    const visual = visualOf(entry);
    let stepMs: number[];
    try {
      stepMs = library.stepMs(visual);
    } catch (caught) {
      dropped.push({ pointIndex: wanted.pointIndex, template: entry.template, repairs: attempt.repairs, issues: [{ path: "steps", message: `The library could not time the steps: ${message(caught)}` }] });
      continue;
    }
    filled.push({ pointIndex: wanted.pointIndex, template: entry.template, scene: { visual, stepMs, ...(entry.illustrative ? { illustrative: true as const } : {}) }, beats: entry.beats, repairs: attempt.repairs, warnings: attempt.warnings });
  }
  dropped.sort((a, b) => a.pointIndex - b.pointIndex);
  return { filled, dropped, asks, error, figureRequests };
}

export function applyFill(presentation: Presentation, result: FillResult): void {
  for (const filled of result.filled) {
    const point = presentation.points[filled.pointIndex];
    if (!point) continue;
    point.beats = filled.beats;
    point.scene = filled.scene;
  }
  for (const dropped of result.dropped) {
    const point = presentation.points[dropped.pointIndex];
    if (point) point.scene = null;
  }
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function fillNote(result: FillResult, skipped: Skipped[], seconds: number, replaced: Replaced[] = [], bare: number[] = []): string {
  const parts: string[] = [];
  const drawn = result.filled.map((filled) => {
    const repaired = filled.repairs > 0 ? `, after ${plural(filled.repairs, "repair", "repairs")}` : "";
    return `point ${filled.pointIndex + 1} (${filled.template}, ${plural(filled.scene.visual.steps.length, "step", "steps")}${repaired})`;
  });
  parts.push(drawn.length > 0 ? `${plural(drawn.length, "visual", "visuals")} drawn in ${seconds} s: ${drawn.join(", ")}.` : `No visual could be drawn (${seconds} s).`);
  for (const dropped of result.dropped) {
    const first = dropped.issues[0];
    const why = first ? `${first.path ? `${first.path}: ` : ""}${oneLine(first.message)}` : "it did not pass the check";
    const tries = dropped.repairs > 0 ? ` after ${plural(dropped.repairs, "repair", "repairs")}` : "";
    parts.push(`Point ${dropped.pointIndex + 1} is told without its ${dropped.template} visual${tries}: ${why}${dropped.issues.length > 1 ? ` (and ${dropped.issues.length - 1} more)` : ""}.`);
  }
  for (const skip of skipped) parts.push(`Point ${skip.pointIndex + 1} is told without a visual: ${skip.reason}.`);
  for (const swap of replaced) parts.push(`Point ${swap.pointIndex + 1} asked for ${swap.asked}, which the library does not draw yet, and gets ${swap.template} instead.`);
  if (bare.length > 0) parts.push(`${bare.length === 1 ? "Point" : "Points"} ${bare.map((index) => index + 1).join(", ")} ${bare.length === 1 ? "has" : "have"} no visual although nothing is shown on a page there.`);
  return parts.join(" ");
}
