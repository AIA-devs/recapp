import { chapterOf, scopeAt, type SelectionScope, type SelectionSource } from "./selection.js";
import type { SceneBase } from "./template.js";
import { quote } from "./words.js";

export interface PlaceNode {
  id: string;
  label: string;
}

export interface Place {
  sceneId: string | null;
  step: number;
  openPath: PlaceNode[];
  byViewer: boolean;
  text: string;
}

export interface PlaceWhere {
  index: number;
  step: number;
  sceneNumber: number;
  sceneCount: number;
}

function placeText(scope: SelectionScope, path: readonly PlaceNode[], byViewer: boolean): string {
  const where = [`in the picture ${quote(scope.scene.title)} (${scope.picture})`];
  if (scope.sceneCount > 1) where.push(`scene ${String(scope.sceneNumber)} of ${String(scope.sceneCount)}`);
  if (scope.step < 0) where.push("before the first step");
  else {
    where.push(`at step ${String(scope.step + 1)} of ${String(scope.scene.steps.length)}`);
    const part = chapterOf(scope.scene, scope.step);
    if (part !== null) where.push(`chapter ${quote(part)}`);
  }
  const first = `The viewer is looking inside ${path.map((node) => quote(node.label)).join(" › ")} ${where.join(", ")}.`;
  const second = byViewer ? "The viewer opened it." : "The show opened it at this step.";
  return `${first} ${second}`;
}

export function placeAt(scene: SceneBase, source: SelectionSource | undefined, where: PlaceWhere, open: string | null | undefined): Place | null {
  const drill = source?.drill;
  if (!source || !drill) return null;
  const scope = scopeAt(scene, source, where, open);
  if (scope.openPath.length === 0) return null;
  const openPath = scope.openPath.map((id) => ({ id, label: source.label(id, source.state(scope.step, id)) }));
  const byViewer = open !== undefined && open !== drill.open(scope.step);
  return { sceneId: scene.id ?? null, step: scope.step, openPath, byViewer, text: placeText(scope, openPath, byViewer) };
}

export function placeKey(place: Place | null): string {
  return place === null ? "null" : JSON.stringify(place);
}
