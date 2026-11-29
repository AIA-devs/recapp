import { readFile } from "node:fs/promises";
import type { UserRequest } from "../agents/types.js";
import type { BriefAnswer } from "../pipeline/brief.js";
import type { ActionName, Beat, FindBy, Role, SceneVisual, ShowAnswer } from "../presentation.js";
import type { Brief } from "../recap.js";

export interface TourProduct {
  start: string;
  url: string;
  portEnv: string;
}

export interface TourPoint {
  title: string;
  beats: Beat[];
  visual: SceneVisual | null;
  intro?: true;
  roles?: Role[];
  links?: Record<string, number>;
}

export type TourBrief = Omit<Brief, "run" | "demo"> & { install: string; notes: string };

export interface Tour {
  language: string;
  requests: string[];
  knowledge: string[];
  product: TourProduct;
  brief: TourBrief;
  points: TourPoint[];
}

export class TourError extends Error {}

const ACTIONS: readonly ActionName[] = ["goto", "click", "fill", "press", "select", "hover"];
const TARGETS: readonly Exclude<FindBy, "">[] = ["role", "label", "text", "placeholder", "css"];
const RECAP_ID = /^[a-f0-9]{8}$/;
const STATUSES = new Set(["done", "done_differently", "partly_done", "not_done", "not_verified"]);

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function record(value: unknown, where: string): Raw {
  if (!isRecord(value)) throw new TourError(`${where} must be an object`);
  return value;
}

function text(value: unknown, where: string, empty = false): string {
  if (typeof value !== "string" || (!empty && value.trim() === "")) throw new TourError(`${where} must be ${empty ? "a string" : "a string that is not empty"}`);
  return value;
}

function list(value: unknown, where: string): unknown[] {
  if (!Array.isArray(value)) throw new TourError(`${where} must be a list`);
  return value;
}

function texts(value: unknown, where: string): string[] {
  return list(value, where).map((item, index) => text(item, `${where}[${index}]`));
}

function blank(): Pick<Beat, "action" | "find" | "role" | "query" | "value"> {
  return { action: "", find: "", role: "", query: "", value: "" };
}

function flag<Name extends "muted" | "outro" | "mic">(beat: Raw, name: Name, where: string): Partial<Record<Name, true>> {
  const value = beat[name];
  if (value === undefined || value === false) return {};
  if (value !== true) throw new TourError(`${where}.${name} must be true or left out`);
  return { [name]: true } as Partial<Record<Name, true>>;
}

function chipOf(beat: Raw, where: string): { chip?: string } {
  if (beat.chip === undefined) return {};
  if (typeof beat.chip !== "string" || beat.chip.length > 60) throw new TourError(`${where}.chip must be a short text of at most 60 characters, or "" to take the chip away`);
  return { chip: beat.chip.trim() };
}

function questionOf(beat: Raw, where: string): { question?: string } {
  if (beat.question === undefined) return {};
  if (typeof beat.question !== "string" || beat.question.trim() === "" || beat.question.length > 120) throw new TourError(`${where}.question must be what the viewer asks, at most 120 characters`);
  return { question: beat.question.trim() };
}

export function beatOf(raw: unknown, where: string): Beat {
  const beat = record(raw, where);
  return { ...plainBeatOf(raw, where), ...chipOf(beat, where), ...questionOf(beat, where) };
}

function plainBeatOf(raw: unknown, where: string): Beat {
  const beat = record(raw, where);
  if ("say" in beat) {
    return { kind: "say", text: text(beat.say, `${where}.say`), ...blank(), ...flag(beat, "muted", where), ...flag(beat, "outro", where), ...flag(beat, "mic", where) };
  }
  if (beat.outro !== undefined && beat.outro !== false) throw new TourError(`${where} is not a "say" beat, but only a "say" beat can be part of the outro`);
  if ("show" in beat) {
    const step = beat.show;
    if (typeof step !== "number" || !Number.isInteger(step) || step < 0) throw new TourError(`${where}.show must be the number of a step of the visual, counted from 0`);
    return { kind: "show", step, text: text(beat.text, `${where}.text`), ...blank() };
  }
  const action = ACTIONS.find((name) => name in beat);
  if (!action) throw new TourError(`${where} must say something ("say"), show a step of the visual ("show") or do one of ${ACTIONS.join(", ")}`);
  const caption = text(beat.text, `${where}.text`);
  if (action === "goto" || action === "press") return { kind: "do", text: caption, ...blank(), action, value: text(beat[action], `${where}.${action}`) };
  const target = record(beat[action], `${where}.${action}`);
  const find = TARGETS.find((name) => name in target);
  if (!find) throw new TourError(`${where}.${action} must find its element by one of ${TARGETS.join(", ")}`);
  const value = action === "fill" || action === "select" ? text(beat.value, `${where}.value`, true) : "";
  if (find === "role") {
    return { kind: "do", text: caption, action, find, role: text(target.role, `${where}.${action}.role`), query: text(target.name, `${where}.${action}.name`), value };
  }
  return { kind: "do", text: caption, action, find, role: "", query: text(target[find], `${where}.${action}.${find}`), value };
}

function visualOf(raw: unknown, where: string): SceneVisual | null {
  if (raw === undefined || raw === null) return null;
  const visual = record(raw, where);
  return {
    template: text(visual.template, `${where}.template`),
    data: record(visual.data, `${where}.data`),
    steps: list(visual.steps, `${where}.steps`).map((step, index) => record(step, `${where}.steps[${index}]`)),
  };
}

function rolesOf(raw: unknown, where: string): Role[] {
  const roles = list(raw, where).map((value, index) => {
    const role = record(value, `${where}[${index}]`);
    const demo = role.demo ?? null;
    if (demo !== null && (typeof demo !== "string" || !RECAP_ID.test(demo))) throw new TourError(`${where}[${index}].demo must be the 8-character id of another recap, or null for this show`);
    return { label: text(role.label, `${where}[${index}].label`), demo: demo as string | null };
  });
  if (roles.length < 2) throw new TourError(`${where} must offer at least two roles`);
  if (roles.filter((role) => role.demo === null).length !== 1) throw new TourError(`${where} must have exactly one role with "demo": null, the one this show plays`);
  return roles;
}

function linksOf(raw: unknown, where: string): Record<string, number> {
  const links = record(raw, where);
  const entries = Object.entries(links);
  if (entries.length === 0) throw new TourError(`${where} must link at least one part of the visual`);
  for (const [id, target] of entries) {
    if (id.trim() === "") throw new TourError(`${where} has a link without the id of a part of the visual`);
    if (typeof target !== "number" || !Number.isInteger(target) || target < 0) throw new TourError(`${where}.${id} must be the number of a point of the show, counted from 0`);
  }
  return links as Record<string, number>;
}

function pointOf(raw: unknown, index: number): TourPoint {
  const where = `points[${index}]`;
  const point = record(raw, where);
  const beats = list(point.beats, `${where}.beats`).map((beat, at) => beatOf(beat, `${where}.beats[${at}]`));
  if (beats.length === 0) throw new TourError(`${where}.beats must not be empty`);
  const visual = visualOf(point.visual, `${where}.visual`);
  if (!visual && beats.some((beat) => beat.kind === "show")) throw new TourError(`${where} shows steps of a visual but has none`);
  const title = text(point.title, `${where}.title`);
  const muted = beats.findIndex((beat) => beat.muted);
  const outro = beats.findIndex((beat) => beat.outro);
  if (outro >= 0) {
    if (point.intro === true) throw new TourError(`${where}.beats[${outro}] is part of the outro, but an intro cannot hold the outro`);
    const after = beats.findIndex((beat, at) => at > outro && !beat.outro);
    if (after >= 0) throw new TourError(`${where}.beats[${after}] follows the outro, but the outro must be the last beats of the show`);
  }
  if (point.roles !== undefined && point.intro !== true) throw new TourError(`${where}.roles can only be offered by the intro`);
  if (point.links !== undefined && !visual) throw new TourError(`${where}.links needs a visual whose parts it links`);
  if (point.intro === undefined || point.intro === false) {
    if (muted >= 0) throw new TourError(`${where}.beats[${muted}] is muted, but only the lines of an intro can be`);
    return { title, beats, visual, ...(point.links === undefined ? {} : { links: linksOf(point.links, `${where}.links`) }) };
  }
  if (point.intro !== true) throw new TourError(`${where}.intro must be true or left out`);
  if (index !== 0) throw new TourError(`${where} is an intro, but only the first point of the show may be one`);
  if (visual) throw new TourError(`${where} is an intro, which is spoken over a black screen, so it cannot have a visual`);
  const other = beats.findIndex((beat) => beat.kind !== "say");
  if (other >= 0) throw new TourError(`${where}.beats[${other}] is not a "say" beat, but an intro only speaks: give it "say" beats alone`);
  return { title, beats, visual, intro: true, ...(point.roles === undefined ? {} : { roles: rolesOf(point.roles, `${where}.roles`) }) };
}

function briefOf(raw: unknown): TourBrief {
  const brief = record(raw, "brief");
  return {
    title: text(brief.title, "brief.title"),
    summary: text(brief.summary, "brief.summary"),
    items: list(brief.items, "brief.items").map((value, index) => {
      const where = `brief.items[${index}]`;
      const item = record(value, where);
      const status = text(item.status, `${where}.status`);
      if (!STATUSES.has(status)) throw new TourError(`${where}.status must be one of ${[...STATUSES].join(", ")}`);
      return { request: text(item.request, `${where}.request`), sourceMessages: [], status: status as Brief["items"][number]["status"], result: text(item.result, `${where}.result`), evidence: text(item.evidence, `${where}.evidence`) };
    }),
    decisions: list(brief.decisions, "brief.decisions").map((value, index) => {
      const entry = record(value, `brief.decisions[${index}]`);
      return { decision: text(entry.decision, `brief.decisions[${index}].decision`), reason: text(entry.reason, `brief.decisions[${index}].reason`) };
    }),
    questions: list(brief.questions, "brief.questions").map((value, index) => {
      const entry = record(value, `brief.questions[${index}]`);
      return { question: text(entry.question, `brief.questions[${index}].question`), answer: text(entry.answer, `brief.questions[${index}].answer`) };
    }),
    risks: texts(brief.risks, "brief.risks"),
    install: text(brief.install ?? "", "brief.install", true),
    notes: text(brief.notes ?? "", "brief.notes", true),
  };
}

export function parseTour(raw: unknown): Tour {
  const tour = record(raw, "The show");
  const product = record(tour.product, "product");
  const points = list(tour.points, "points").map(pointOf);
  if (points.length === 0) throw new TourError("points must not be empty");
  if (points.length === 1 && points[0]?.intro) throw new TourError("points[0] is an intro, so the show needs at least one point after it");
  points.forEach((point, index) => {
    for (const [id, target] of Object.entries(point.links ?? {})) {
      if (target >= points.length || target === index) throw new TourError(`points[${index}].links.${id} must name another point of the show, from 0 to ${points.length - 1}`);
    }
  });
  const early = points.findIndex((point, index) => index < points.length - 1 && point.beats.some((beat) => beat.outro));
  if (early >= 0) throw new TourError(`points[${early}] has beats of the outro, but only the last point of the show may end with an outro`);
  const requests = texts(tour.requests, "requests");
  if (requests.length === 0) throw new TourError("requests must not be empty");
  return {
    language: text(tour.language, "language"),
    requests,
    knowledge: texts(tour.knowledge ?? [], "knowledge"),
    product: { start: text(product.start, "product.start"), url: text(product.url, "product.url"), portEnv: text(product.portEnv ?? "", "product.portEnv", true) },
    brief: briefOf(tour.brief),
    points,
  };
}

export async function loadTour(file: string): Promise<Tour> {
  const source = await readFile(file, "utf8").catch(() => null);
  if (source === null) throw new TourError(`There is no show definition at ${file}`);
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch (error) {
    throw new TourError(`${file} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return parseTour(raw);
  } catch (error) {
    if (error instanceof TourError) throw new TourError(`${file}: ${error.message}`);
    throw error;
  }
}

export function tourRequests(tour: Tour): UserRequest[] {
  return tour.requests.map((request, index) => ({ index: index + 1, text: request, timestamp: null }));
}

export function briefAnswer(tour: Tour): BriefAnswer {
  const { install, notes, ...brief } = tour.brief;
  return {
    ...brief,
    run: { kind: "web_app", install, start: tour.product.start, url: tour.product.url, portEnv: tour.product.portEnv, reset: "", notes },
    demo: tour.points.map((point) => ({ title: point.title, shows: [], steps: point.beats.filter((beat) => beat.kind === "do").map((beat) => beat.text) })),
    notWrittenByPerson: [],
  };
}

export function showAnswer(tour: Tour): ShowAnswer {
  return {
    points: tour.points.map((point) => ({
      title: point.title,
      relatesTo: [],
      beats: point.beats.map((beat) => ({ ...beat })),
      visual: { kind: "none", source: "", caption: "" },
      template: point.visual?.template ?? "",
      ...(point.intro ? { intro: true as const } : {}),
      ...(point.roles ? { roles: point.roles.map((role) => ({ ...role })) } : {}),
      ...(point.links ? { links: { ...point.links } } : {}),
    })),
    visuals: tour.points.flatMap((point, index) =>
      point.visual ? [{ point: index + 1, template: point.visual.template, data: point.visual.data, steps: point.visual.steps, beats: point.beats.map((beat) => ({ ...beat, step: beat.step ?? 0 })) }] : [],
    ),
  };
}
