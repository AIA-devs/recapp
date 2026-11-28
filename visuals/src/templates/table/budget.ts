import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { estimateScene, valueText, type SceneEstimate } from "./estimate.js";
import { foldLasting } from "./layout.js";
import { TableModel } from "./model.js";
import type { CellValue, TableScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function estimateTableSize(scene: TableScene): SizeEstimate {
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

function longestValues(scene: TableScene): string[] {
  const values = new Set<string>();
  const add = (value: CellValue) => values.add(valueText(value));
  for (const table of scene.tables) for (const row of table.rows) Object.values(row.cells).forEach(add);
  for (const step of scene.steps) {
    for (const entry of step.apply ?? []) {
      if (entry.insert) Object.values(entry.insert.cells).forEach(add);
      if (entry.cells) Object.values(entry.cells).forEach(add);
      if (entry.fill !== undefined) add(entry.fill);
    }
  }
  return [...values].sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 3);
}

export function tableSizeInLabels(scene: TableScene): SceneEstimate {
  const model = new TableModel(scene);
  return estimateScene(model, foldLasting(model));
}

function computeEstimate(scene: TableScene): SizeEstimate {
  const size = tableSizeInLabels(scene);
  const longest = longestValues(scene);
  const several = scene.tables.length > 1;
  return {
    width: size.pictureWidth,
    height: size.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${longest.length > 0 ? ` (the longest: ${quoteList(longest)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${several ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${several ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`,
  };
}
