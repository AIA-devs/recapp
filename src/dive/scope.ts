import { visualElement } from "../ask/element.js";
import type { Moment } from "../ask/types.js";
import { diveAsked, diveOf, sameDiveAnchor, type DiveAnchor, type DiveScope, type Recap } from "../recap.js";

/** A recap of a part of a recap of a part, and so on: at most this many levels below the recap of the thread. */
export const MAX_DIVE_DEPTH = 4;
export const MAX_DIVE_TEXT = 1000;
/** Recaps of parts asked for one recap, so a looping page or copy cannot start them without end. */
export const MAX_DIVES = 24;

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function screenPath(address: string | null): string | null {
  if (!address || !URL.canParse(address)) return null;
  const { pathname, protocol } = new URL(address);
  return (protocol === "http:" || protocol === "https:") && pathname.length <= 240 ? pathname : null;
}

export function anchorAt(parent: Pick<Recap, "presentation">, at: Moment, liveUrl: string | null = null): DiveAnchor {
  const point = parent.presentation?.points[at.pointIndex];
  const openedId = at.openPath?.at(-1);
  const opened = openedId ? visualElement(point?.scene?.visual, openedId) : null;
  const selected = at.selected ?? (opened && openedId ? { ...opened, id: openedId } : null);
  const path = screenPath(at.onPage ? liveUrl : at.url);
  const screen = !selected && (at.onPage || path) ? { path, live: at.onPage === true } : undefined;
  return {
    time: at.time,
    pointIndex: point ? at.pointIndex : null,
    pointTitle: point ? oneLine(point.title) : null,
    element: selected ? { id: selected.id, type: oneLine(selected.type), label: oneLine(selected.label) } : null,
    ...(screen ? { screen } : {}),
  };
}

export function diveScope(parent: Pick<Recap, "id" | "presentation" | "language" | "brief" | "scope">, text: string, at: Moment, liveUrl: string | null = null): DiveScope {
  const prs = parent.scope?.kind === "focus" ? parent.scope.prs : (diveOf(parent.scope)?.prs ?? []);
  return {
    kind: "dive",
    parent: parent.id,
    text: oneLine(text).slice(0, MAX_DIVE_TEXT),
    anchor: anchorAt(parent, at, liveUrl),
    language: parent.language ?? null,
    parentTitle: parent.brief?.title ?? null,
    run: parent.brief?.run ?? null,
    ...(prs.length > 0 ? { prs } : {}),
  };
}

/** What the part is, in words: the element they picked, else the point they were at. */
export function partName(anchor: DiveAnchor): string {
  if (anchor.element) return `the ${anchor.element.type} "${anchor.element.label}"${anchor.pointTitle ? ` in the picture of the point "${anchor.pointTitle}"` : ""}`;
  if (anchor.pointTitle) return `the point "${anchor.pointTitle}"`;
  return "the part of the show they were at";
}

export { diveAsked as askedText };

/** How many recaps of parts lie between this recap and the recap of its thread. */
export function depthOf(recap: Pick<Recap, "scope">, get: (id: string) => Pick<Recap, "scope"> | null): number {
  let depth = 0;
  let scope = diveOf(recap.scope);
  const seen = new Set<string>();
  while (scope && !seen.has(scope.parent) && depth <= MAX_DIVE_DEPTH) {
    seen.add(scope.parent);
    depth += 1;
    scope = diveOf(get(scope.parent)?.scope);
  }
  return depth;
}

/** A recap of the same part asked in the same words, so a second press or a repeated request opens the one there is. */
export function sameDive(existing: Pick<Recap, "scope">, wanted: DiveScope): boolean {
  const scope = diveOf(existing.scope);
  return scope !== null && scope.parent === wanted.parent && sameDiveAnchor(scope.anchor, wanted.anchor) && diveAsked(scope).toLowerCase() === diveAsked(wanted).toLowerCase();
}

/** The parent's copy of the thread, when it has one of its own: it holds the show and the talk about it. */
export function copyOf(parent: Pick<Recap, "session" | "copyId">): string | null {
  return parent.copyId && parent.copyId !== parent.session.sessionId ? parent.copyId : null;
}
