import type { DiveAnchor } from "../../../src/recap.js";

export interface StartedRecap {
  id: string;
  parent: string;
  asked: string | null;
  anchor: DiveAnchor | null;
  questionId: string | null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function anchorOf(raw: unknown): DiveAnchor | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.time !== "number" || !Number.isFinite(value.time)) return null;
  const screen = value.screen as DiveAnchor["screen"];
  const element = value.element as Record<string, unknown> | null | undefined;
  return {
    time: value.time,
    pointIndex: typeof value.pointIndex === "number" ? value.pointIndex : null,
    pointTitle: textOrNull(value.pointTitle),
    ...(screen && typeof screen.live === "boolean" ? { screen: { path: textOrNull(screen.path), live: screen.live } } : {}),
    element: element && typeof element.id === "string" && typeof element.type === "string" && typeof element.label === "string" ? { id: element.id, type: element.type, label: element.label } : null,
  };
}

export function startedFrom(data: string): StartedRecap | null {
  try {
    const value = JSON.parse(data) as Record<string, unknown> | null;
    if (typeof value !== "object" || value === null || typeof value.id !== "string" || typeof value.parent !== "string") return null;
    return { id: value.id, parent: value.parent, asked: textOrNull(value.asked), anchor: anchorOf(value.anchor), questionId: textOrNull(value.questionId) };
  } catch {
    return null;
  }
}

export function subjectOf(recap: { asked: string | null; anchor: DiveAnchor | null }): string | null {
  return recap.asked ?? recap.anchor?.element?.label ?? recap.anchor?.pointTitle ?? null;
}
