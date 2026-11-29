import type { ActionName, Beat, FindBy } from "./presentation.js";

export type StagedStep =
  | { kind: "say"; text: string }
  | { kind: "do"; text: string; action: ActionName; find: FindBy | ""; role: string; query: string; value: string }
  | { kind: "point"; pointIndex: number; ids: string[]; within: string | null; text: string; pick: boolean }
  | { kind: "change"; request: string; understood: string }
  | { kind: "panel"; tab: "changes" | "ask" | null }
  | { kind: "apply"; look: string }
  | { kind: "progress"; status: "sent" | "working" | "done"; result: string }
  | { kind: "wait"; ms: number };

export interface StagedQuestion {
  text: string;
  who: string;
  after: number;
  typed: boolean;
  chip: boolean;
  wait: number;
  goOn: boolean;
  answer: StagedStep[];
}

export class StagedError extends Error {}

export const STAGED_FILE = "staged.json";
export const STAGED_WHO = "Viewer";
export const STAGED_CHIP_WAIT_MS = 6000;
export const STAGED_LOOK_KEY = "recapp-staged-look";
export const PART_ENDED = "recapp:part-ended";

const ACTIONS: readonly ActionName[] = ["goto", "click", "fill", "press", "select", "hover"];
const TARGETS: readonly Exclude<FindBy, "">[] = ["role", "label", "text", "placeholder", "css"];
const TABS = new Set(["changes", "ask"]);

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, where: string, empty = false): string {
  if (typeof value !== "string" || (!empty && value.trim() === "")) throw new StagedError(`${where} must be ${empty ? "a string" : "a string that is not empty"}`);
  return value;
}

function whole(value: unknown, where: string, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new StagedError(`${where} must be a whole number of milliseconds or left out`);
  return value;
}

function stepOf(raw: unknown, where: string): StagedStep {
  if (!isRecord(raw)) throw new StagedError(`${where} must be an object`);
  if ("say" in raw) return { kind: "say", text: text(raw.say, `${where}.say`) };
  if ("wait" in raw) return { kind: "wait", ms: whole(raw.wait, `${where}.wait`, 0) };
  if ("panel" in raw) {
    if (raw.panel !== null && (typeof raw.panel !== "string" || !TABS.has(raw.panel))) throw new StagedError(`${where}.panel must be "changes", "ask" or null`);
    return { kind: "panel", tab: raw.panel as "changes" | "ask" | null };
  }
  if ("progress" in raw) {
    if (raw.progress !== "sent" && raw.progress !== "working" && raw.progress !== "done") throw new StagedError(`${where}.progress must be "sent", "working" or "done"`);
    return { kind: "progress", status: raw.progress, result: text(raw.result ?? "", `${where}.result`, true) };
  }
  if ("apply" in raw) return { kind: "apply", look: text(raw.apply, `${where}.apply`) };
  if ("change" in raw) return { kind: "change", request: text(raw.change, `${where}.change`), understood: text(raw.understood ?? "", `${where}.understood`, true) };
  if ("point" in raw) {
    const ids = Array.isArray(raw.point) ? raw.point.map((id, index) => text(id, `${where}.point[${index}]`)) : [];
    if (ids.length === 0) throw new StagedError(`${where}.point must list the ids of the visual to point at`);
    const pointIndex = raw.visual;
    if (typeof pointIndex !== "number" || !Number.isInteger(pointIndex) || pointIndex < 0) throw new StagedError(`${where}.visual must be the number of the point whose visual it points at, counted from 0`);
    return { kind: "point", pointIndex, ids, within: raw.within === undefined ? null : text(raw.within, `${where}.within`), text: text(raw.text ?? "", `${where}.text`, true), pick: raw.pick === true };
  }
  const action = ACTIONS.find((name) => name in raw);
  if (!action) throw new StagedError(`${where} must say something, wait, open a panel, apply a look, note a change, point at a visual or do one of ${ACTIONS.join(", ")}`);
  const caption = text(raw.text, `${where}.text`);
  if (action === "goto" || action === "press") return { kind: "do", text: caption, action, find: "", role: "", query: "", value: text(raw[action], `${where}.${action}`) };
  const target = raw[action];
  if (!isRecord(target)) throw new StagedError(`${where}.${action} must be an object`);
  const find = TARGETS.find((name) => name in target);
  if (!find) throw new StagedError(`${where}.${action} must find its element by one of ${TARGETS.join(", ")}`);
  const value = action === "fill" || action === "select" ? text(raw.value, `${where}.value`, true) : "";
  if (find === "role") return { kind: "do", text: caption, action, find, role: text(target.role, `${where}.${action}.role`), query: text(target.name, `${where}.${action}.name`), value };
  return { kind: "do", text: caption, action, find, role: "", query: text(target[find], `${where}.${action}.${find}`), value };
}

export function stagedOf(raw: unknown, where: string, chip = false): StagedQuestion {
  if (!isRecord(raw)) throw new StagedError(`${where} must be an object`);
  const steps = raw.answer;
  if (!Array.isArray(steps) || steps.length === 0) throw new StagedError(`${where}.answer must list what recapp does and says`);
  const flag = (name: string): boolean => {
    const value = raw[name];
    if (value === undefined || value === false) return false;
    if (value !== true) throw new StagedError(`${where}.${name} must be true or left out`);
    return true;
  };
  const asChip = chip || flag("chip");
  return {
    text: text(raw.viewer, `${where}.viewer`),
    who: text(raw.who ?? STAGED_WHO, `${where}.who`),
    after: whole(raw.after, `${where}.after`, 0),
    typed: asChip || flag("typed"),
    chip: asChip,
    wait: whole(raw.wait, `${where}.wait`, STAGED_CHIP_WAIT_MS),
    goOn: flag("goOn"),
    answer: steps.map((step, index) => stepOf(step, `${where}.answer[${index}]`)),
  };
}

export function chipsOf(raw: unknown, where: string): StagedQuestion[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new StagedError(`${where} must list the questions offered as chips`);
  return raw.map((entry, index) => stagedOf(entry, `${where}[${index}]`, true));
}

function isStaged(value: unknown): value is StagedQuestion {
  return isRecord(value) && typeof value.text === "string" && Array.isArray(value.answer);
}

export function fieldOf(raw: unknown, where: string): string {
  return text(raw, where);
}

export function keptStaged(beat: Raw): Partial<Pick<Beat, "viewer" | "chips" | "field">> {
  const kept: Partial<Pick<Beat, "viewer" | "chips" | "field">> = {};
  if (typeof beat.field === "string" && beat.field.trim() !== "") kept.field = beat.field;
  if (isStaged(beat.viewer)) kept.viewer = beat.viewer;
  if (Array.isArray(beat.chips) && beat.chips.every(isStaged)) kept.chips = beat.chips as StagedQuestion[];
  return kept;
}

export type StagedShow = { points: readonly { beats: readonly Beat[] }[] } | null | undefined;

export interface StagedAt {
  pointIndex: number;
  beatIndex: number;
  question: StagedQuestion;
}

export function stagedQuestions(presentation: StagedShow): StagedAt[] {
  const found: StagedAt[] = [];
  presentation?.points.forEach((point, pointIndex) =>
    point.beats.forEach((beat, beatIndex) => {
      if (beat.viewer) found.push({ pointIndex, beatIndex, question: beat.viewer });
      for (const chip of beat.chips ?? []) found.push({ pointIndex, beatIndex, question: chip });
    }),
  );
  return found;
}

export interface StagedTexts {
  agent: string[];
  viewer: string[];
}

export function stagedTexts(presentation: StagedShow): StagedTexts {
  const agent = new Set<string>();
  const viewer = new Set<string>();
  for (const { question } of stagedQuestions(presentation)) {
    if (!question.typed) viewer.add(question.text);
    for (const step of question.answer) if (step.kind === "say") agent.add(step.text);
  }
  return { agent: [...agent], viewer: [...viewer] };
}

export function findStaged(presentation: StagedShow, asked: string): StagedQuestion | null {
  const wanted = asked.trim();
  return stagedQuestions(presentation).find(({ question }) => question.text.trim() === wanted)?.question ?? null;
}
