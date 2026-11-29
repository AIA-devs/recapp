import type { Beat, Role } from "../presentation.js";
import { TourError, type TourPoint } from "./show.js";

type Raw = Record<string, unknown>;

const RECAP_ID = /^[a-f0-9]{8}$/;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function beatCues(beat: Raw, where: string): Pick<Beat, "chip" | "question" | "asker"> {
  const cues: Pick<Beat, "chip" | "question" | "asker"> = {};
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

export function pointCues(point: Raw, where: string, drawn: boolean): Pick<TourPoint, "roles" | "links"> {
  const cues: Pick<TourPoint, "roles" | "links"> = {};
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

export function checkLinks(points: readonly Pick<TourPoint, "links">[]): void {
  points.forEach((point, index) => {
    for (const [id, target] of Object.entries(point.links ?? {})) {
      if (target >= points.length || target === index) throw new TourError(`points[${index}].links.${id} must name another point of the show, from 0 to ${points.length - 1}`);
    }
  });
}
