import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { chars, estimateChecklist, itemTexts } from "./estimate.js";
import { ChecklistModel } from "./model.js";
import type { ChecklistScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function longestTexts(model: ChecklistModel): string[] {
  const texts = new Set<string>();
  for (const id of [...model.asks, ...model.work, ...model.risks]) for (const text of itemTexts(model, id)) texts.add(text);
  return [...texts].sort((a, b) => chars(b) - chars(a) || a.localeCompare(b)).slice(0, 3);
}

function computeEstimate(scene: ChecklistScene): SizeEstimate {
  const model = new ChecklistModel(scene);
  const estimate = estimateChecklist(model);
  const longest = longestTexts(model);
  const cameras = "Steps whose \"camera\" names a few items still show those readable.";
  return {
    width: estimate.budget.width,
    height: estimate.budget.height,
    narrower: `Make the checklist narrower: shorten the longest details and outcomes${longest.length > 0 ? ` (the longest: ${quoteList(longest)})` : ""}, or pin callouts to fewer kinds of items. ${cameras}`,
    lower: `Make the checklist lower: use fewer asks or work items, or fewer details on each. ${cameras}`,
  };
}

export function estimateChecklistSize(scene: ChecklistScene): SizeEstimate {
  const key = JSON.stringify(scene);
  const known = CACHE.get(key);
  if (known) return known;
  const estimate = computeEstimate(scene);
  if (CACHE.size >= CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  CACHE.set(key, estimate);
  return estimate;
}
