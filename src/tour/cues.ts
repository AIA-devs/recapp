import type { Beat, ChangeCue, Prepared, Role } from "../presentation.js";
import { TourError, type TourPoint } from "./show.js";

type Raw = Record<string, unknown>;

const RECAP_ID = /^[a-f0-9]{8}$/;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function beatCues(beat: Raw, where: string): Pick<Beat, "chip" | "question" | "asker" | "change"> {
  const cues: Pick<Beat, "chip" | "question" | "asker" | "change"> = {};
  if (beat.change !== undefined) cues.change = changeOf(beat.change, `${where}.change`);
  if (beat.chip !== undefined) {
    if (typeof beat.chip !== "string" || beat.chip.length > 60) throw new TourError(`${where}.chip must be a short text of at most 60 characters, or "" to take the chip away`);
    cues.chip = beat.chip.trim();
  }
  if (beat.question !== undefined) {
    if (typeof beat.question !== "string" || beat.question.trim() === "" || beat.question.length > 120) throw new TourError(`${where}.question must be what the viewer asks, at most 120 characters`);
    cues.question = beat.question.trim();
  }
  if (beat.asker !== undefined) {
    if (cues.question === undefined) throw new TourError(`${where}.asker names who asks the question, so it needs a "question"`);
    if (typeof beat.asker !== "string" || beat.asker.trim() === "" || beat.asker.length > 30) throw new TourError(`${where}.asker must be a short label of at most 30 characters, such as "Maya asks"`);
    cues.asker = beat.asker.trim();
  }
  return cues;
}

function changeOf(raw: unknown, where: string): ChangeCue {
  if (!isRecord(raw) || typeof raw.text !== "string" || raw.text.trim() === "" || raw.text.length > 120) throw new TourError(`${where} must be { "text": the change, at most 120 characters, "step": 1, 2 or 3 }`);
  if (raw.step !== 1 && raw.step !== 2 && raw.step !== 3) throw new TourError(`${where}.step must be 1 (noted), 2 (sent to the agent) or 3 (a new recap comes)`);
  return { text: raw.text.trim(), step: raw.step };
}

function preparedOf(raw: unknown, where: string): Prepared[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 4) throw new TourError(`${where} must be a list of one to four prepared questions`);
  return raw.map((value: unknown, index) => {
    const at = `${where}[${index}]`;
    if (!isRecord(value)) throw new TourError(`${at} must be an object`);
    if (typeof value.question !== "string" || value.question.trim() === "" || value.question.length > 80) throw new TourError(`${at}.question must be a short question, at most 80 characters`);
    if (typeof value.answer !== "string" || value.answer.trim() === "" || value.answer.length > 300) throw new TourError(`${at}.answer must be the answer recapp says, at most 300 characters`);
    const item: Prepared = { question: value.question.trim(), answer: value.answer.trim() };
    if (value.play !== undefined) {
      const play = value.play;
      if (!isRecord(play) || !Number.isInteger(play.point) || !Number.isInteger(play.beat) || (play.point as number) < 0 || (play.beat as number) < 0) throw new TourError(`${at}.play must be { "point": n, "beat": m }, the beat of the show that does it on the app`);
      item.play = { point: play.point as number, beat: play.beat as number };
    }
    if (value.change !== undefined) {
      if (value.change !== true) throw new TourError(`${at}.change must be true or left out`);
      item.change = true;
    }
    return item;
  });
}

function rolesOf(raw: unknown, where: string): Role[] {
  if (!Array.isArray(raw)) throw new TourError(`${where} must be a list`);
  const roles = raw.map((value: unknown, index) => {
    if (!isRecord(value)) throw new TourError(`${where}[${index}] must be an object`);
    const demo = value.demo ?? null;
    if (typeof value.label !== "string" || value.label.trim() === "") throw new TourError(`${where}[${index}].label must be a string that is not empty`);
    if (demo !== null && (typeof demo !== "string" || !RECAP_ID.test(demo))) throw new TourError(`${where}[${index}].demo must be the 8-character id of another recap, or null for this show`);
    return { label: value.label, demo: demo as string | null };
  });
  if (roles.length < 2) throw new TourError(`${where} must offer at least two roles`);
  if (roles.filter((role) => role.demo === null).length !== 1) throw new TourError(`${where} must have exactly one role with "demo": null, the one this show plays`);
  return roles;
}

function linksOf(raw: unknown, where: string): Record<string, number> {
  if (!isRecord(raw)) throw new TourError(`${where} must be an object`);
  const entries = Object.entries(raw);
  if (entries.length === 0) throw new TourError(`${where} must link at least one part of the visual`);
  for (const [id, target] of entries) {
    if (id.trim() === "") throw new TourError(`${where} has a link without the id of a part of the visual`);
    if (typeof target !== "number" || !Number.isInteger(target) || target < 0) throw new TourError(`${where}.${id} must be the number of a point of the show, counted from 0`);
  }
  return raw as Record<string, number>;
}

export function pointCues(point: Raw, where: string, drawn: boolean): Pick<TourPoint, "roles" | "links" | "prepared"> {
  const cues: Pick<TourPoint, "roles" | "links" | "prepared"> = {};
  if (point.prepared !== undefined) cues.prepared = preparedOf(point.prepared, `${where}.prepared`);
  if (point.roles !== undefined) {
    if (point.intro !== true) throw new TourError(`${where}.roles can only be offered by the intro`);
    cues.roles = rolesOf(point.roles, `${where}.roles`);
  }
  if (point.links !== undefined) {
    if (!drawn) throw new TourError(`${where}.links needs a visual whose parts it links`);
    cues.links = linksOf(point.links, `${where}.links`);
  }
  return cues;
}

export function checkLinks(points: readonly Pick<TourPoint, "links" | "prepared" | "beats">[]): void {
  points.forEach((point, index) => {
    for (const item of point.prepared ?? []) {
      if (item.play && !points[item.play.point]?.beats[item.play.beat]) throw new TourError(`points[${index}].prepared plays point ${item.play.point}, beat ${item.play.beat}, which the show does not have`);
    }
    for (const [id, target] of Object.entries(point.links ?? {})) {
      if (target >= points.length || target === index) throw new TourError(`points[${index}].links.${id} must name another point of the show, from 0 to ${points.length - 1}`);
    }
  });
}
