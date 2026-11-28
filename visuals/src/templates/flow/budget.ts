import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { TEXT } from "../../render/fonts.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeFlowLayout, REFERENCE_ASPECT } from "./layout.js";
import { FlowModel } from "./model.js";
import type { FlowScene } from "./types.js";

const CACHE = new Map<string, SizeEstimate>();
const CACHE_SIZE = 64;

export function estimateFlowSize(scene: FlowScene): SizeEstimate {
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

function computeEstimate(scene: FlowScene): SizeEstimate {
  const model = new FlowModel(scene);
  const layout = computeFlowLayout(model, estimateMeasure, REFERENCE_ASPECT);
  const unit = TEXT.label.size;
  let width = layout.top.width / unit;
  let height = layout.top.height / unit;
  let where = "the top level";
  const opened = new Set<string>();
  for (const step of scene.steps) if (typeof step.open === "string") for (const id of [...model.ancestors(step.open), step.open]) opened.add(id);
  for (const id of opened) {
    const frame = layout.frames.get(id);
    if (!frame) continue;
    const w = frame.bounds.width / unit;
    const h = frame.bounds.height / unit;
    if (Math.max(w / 110, h / 60) > Math.max(width / 110, height / 60)) {
      width = w;
      height = h;
      where = `the inside of "${id}"`;
    }
  }
  const labels = [...model.objects.values()]
    .filter((o) => o.type === "node" && typeof o.label === "string")
    .map((o) => o.label as string)
    .sort((a, b) => b.length - a.length || a.localeCompare(b))
    .slice(0, 3);
  const longest = labels.length > 0 ? ` (the longest: ${quoteList(labels)})` : "";
  return {
    width,
    height,
    narrower: `Make ${where} narrower: shorten the longest labels${longest}, leave out nodes and edges the story does not need, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${where} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`,
  };
}
