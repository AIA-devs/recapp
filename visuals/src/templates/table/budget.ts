import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import { foldLasting, REFERENCE_ASPECT, SMALLEST_TEXT, TableSizes, valueText } from "./layout.js";
import { TableModel } from "./model.js";
import type { CellValue, TableScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function tablePictureInLabels(width: number, height: number, top: number): { width: number; height: number } {
  const zoom = PICTURE.minText / SMALLEST_TEXT;
  return {
    width: ((width * zoom + 2 * PICTURE.pad) / PICTURE.width) * SIZE_BUDGET.width,
    height: ((height * zoom + 2 * PICTURE.pad + top) / PICTURE.height) * SIZE_BUDGET.height,
  };
}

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

function computeEstimate(scene: TableScene): SizeEstimate {
  const model = new TableModel(scene);
  const layout = new TableSizes(model, foldLasting(model), estimateMeasure).layout(REFERENCE_ASPECT);
  const top = titleInset(scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.width, estimateMeasure);
  const size = tablePictureInLabels(layout.all.width, layout.all.height, top);
  const longest = longestValues(scene);
  const several = scene.tables.length > 1;
  return {
    width: size.width,
    height: size.height,
    narrower: `Make the tables narrower: shorten the longest values${longest.length > 0 ? ` (the longest: ${quoteList(longest)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${several ? " Tables beside each other add up: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${several ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`,
  };
}
