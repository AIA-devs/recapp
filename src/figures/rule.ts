import { MAX_LISTED, type FigureHint } from "./figure-index.js";
import { MAX_FIGURE_REQUESTS } from "./request.js";

const LISTED_CHARACTERS = 120;

function clipped(summary: string): string {
  const line = summary.replace(/\s+/g, " ").trim();
  return line.length > LISTED_CHARACTERS ? `${line.slice(0, LISTED_CHARACTERS - 1).trimEnd()}…` : line;
}

export function figureRequestRule(entries: readonly FigureHint[]): string {
  const rule = `Figure requests, optional and never a reason to leave a point without a picture: when the best template there is loses something the narration relies on, such as the state of an algorithm, a quantity on an axis or a drill-down, add an entry to "figureRequests" that describes the figure that would show it. Draw the point with the best template there is anyway, and say in "fallbackUsed" which one and in "lostByFallback" what the viewer does not see. Ask only when it matters, at most ${MAX_FIGURE_REQUESTS} in the whole show. When one of the figures already requested is the one you mean, use its slug. Describe a figure in generic words, with no names from this project in "summary".`;
  const listed = entries.slice(0, MAX_LISTED);
  if (listed.length === 0) return rule;
  return `${rule}\n\nFigures already requested:\n${listed.map((entry) => `- ${entry.slug}: ${clipped(entry.summary)}`).join("\n")}`;
}
