import type { Issue, VisualsLibrary } from "../product/library";
import type { SceneEntry } from "./scenes";
import { sceneOf } from "./visual";

export type Embed = "mount" | "createViz" | "none";

export interface EntryCheck {
  embed: Embed;
  issues: Issue[];
  warnings: Issue[];
  reason: string;
}

export const REASON_DECK = "A deck of several scenes. The product mounts one scene per visual, so the deck is played through createViz instead of mount.";
export const REASON_NOT_BUILT = "This build of the library does not draw this template. The product would refuse the visual; the library's placeholder is shown through createViz.";
export const REASON_INVALID = "The scene does not pass validation in this build, so nothing is drawn.";

export function checkEntry(library: Pick<VisualsLibrary, "validateVisual" | "validateScene">, entry: Pick<SceneEntry, "visual" | "input" | "deck">): EntryCheck {
  if (entry.visual && !entry.deck) {
    const asVisual = library.validateVisual(entry.visual);
    if (asVisual.ok) return { embed: "mount", issues: [], warnings: asVisual.warnings, reason: "" };
    const asScene = library.validateScene(sceneOf(entry.input));
    if (asScene.ok) return { embed: "createViz", issues: asVisual.issues, warnings: asScene.warnings, reason: REASON_NOT_BUILT };
    return { embed: "none", issues: asVisual.issues, warnings: asVisual.warnings, reason: REASON_INVALID };
  }
  const asScene = library.validateScene(entry.input);
  if (asScene.ok) return { embed: "createViz", issues: [], warnings: asScene.warnings, reason: REASON_DECK };
  return { embed: "none", issues: asScene.issues, warnings: asScene.warnings, reason: REASON_INVALID };
}
