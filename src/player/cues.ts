import type { Beat, ChangeCue, Point, Prepared, Role } from "../presentation.js";
import type { Intro, IntroStart } from "./intro.js";

export const ROLE_PICK_MS = 6000;

export interface RolePick {
  roles: Role[];
  share: number;
}

export function chipAt(beats: readonly Beat[] | undefined, beatIndex: number): string | null {
  if (!beats) return null;
  for (let index = Math.min(beatIndex, beats.length - 1); index >= 0; index--) {
    const chip = beats[index]?.chip;
    if (chip !== undefined) return chip === "" ? null : chip;
  }
  return null;
}

export const ASKER = "You asked";

export function questionAt(beats: readonly Beat[] | undefined, beatIndex: number): { text: string; asker: string } | null {
  const beat = beats?.[beatIndex];
  return beat?.question ? { text: beat.question, asker: beat.asker ?? ASKER } : null;
}

export function changeAt(beats: readonly Beat[] | undefined, beatIndex: number): ChangeCue | null {
  if (!beats) return null;
  for (let index = Math.min(beatIndex, beats.length - 1); index >= 0; index--) {
    const change = beats[index]?.change;
    if (change) return change;
  }
  return null;
}

export function preparedOf(points: readonly Pick<Point, "prepared">[]): Prepared[] {
  return points.flatMap((point) => point.prepared ?? []);
}

export function linkedPoint(links: Record<string, number> | undefined, id: string): number | null {
  if (!links) return null;
  let found: number | null = null;
  let length = -1;
  for (const [key, target] of Object.entries(links)) {
    const matches = id === key || id.startsWith(`${key}.`);
    if (matches && key.length > length) {
      found = target;
      length = key.length;
    }
  }
  return found;
}

export function rolesAt(points: readonly Pick<Point, "roles">[], intro: Pick<Intro, "start"> | null, time: number, start: IntroStart): RolePick | null {
  const roles = points[0]?.roles;
  if (!intro || !roles || roles.length < 2 || start.loading || time < intro.start) return null;
  const share = (time - intro.start) / ROLE_PICK_MS;
  if (share >= 1) return null;
  return { roles, share: start.started ? share : 0 };
}
