import { StepMachine } from "../../core/machine.js";
import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { chars, estimateTree } from "./estimate.js";
import { TreeModel } from "./model.js";
import { treeHooks } from "./state.js";
import type { TreeScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

function longestTexts(model: TreeModel): string[] {
  const texts = new Set<string>();
  for (const id of model.ids) for (const text of [...model.labels(id), ...model.sublabels(id)]) texts.add(text);
  return [...texts].sort((a, b) => chars(b) - chars(a) || a.localeCompare(b)).slice(0, 3);
}

function computeEstimate(scene: TreeScene): SizeEstimate {
  const model = new TreeModel(scene);
  const machine = new StepMachine(model.index, scene.steps, treeHooks(model));
  const estimate = estimateTree(model, machine.states);
  const longest = longestTexts(model);
  const cameras = "Steps whose \"camera\" names a few nodes still show those readable.";
  const list = scene.look === "list";
  return {
    width: estimate.pictureWidth,
    height: estimate.pictureHeight,
    narrower: `Shorten the labels and sublabels${longest.length > 0 ? ` (the longest: ${quoteList(longest)})` : ""}, ${list ? "give fewer nodes a badge or a callout" : "collapse a subtree the story does not need, or pin callouts to fewer nodes"}. ${cameras}`,
    lower: list ? `Fold the folders the change did not touch, or show fewer nodes at once: the list is as tall as its longest step. ${cameras}` : `Use fewer levels, shorten the labels, or pin shorter callouts to the nodes. ${cameras}`,
  };
}

export function estimateTreeSize(scene: TreeScene): SizeEstimate {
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
