import { SIZE_BUDGET } from "../../core/limits.js";
import { PICTURE } from "../../core/picture.js";
import type { SizeEstimate } from "../../core/template.js";
import { quoteList } from "../../core/words.js";
import { titleInset } from "../../render/hud-layout.js";
import { estimateMeasure } from "../../render/measure.js";
import { computeFlowLayout, REFERENCE_ASPECT, SMALLEST_LABEL } from "./layout.js";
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

export function pictureInLabels(width: number, height: number, top: number): { width: number; height: number } {
  const zoom = PICTURE.minText / SMALLEST_LABEL;
  return {
    width: ((width * zoom + 2 * PICTURE.pad) / PICTURE.width) * SIZE_BUDGET.width,
    height: ((height * zoom + 2 * PICTURE.pad + top) / PICTURE.height) * SIZE_BUDGET.height,
  };
}

function computeEstimate(scene: FlowScene): SizeEstimate {
  const model = new FlowModel(scene);
  const layout = computeFlowLayout(model, estimateMeasure, REFERENCE_ASPECT);
  const top = titleInset(scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : [])), PICTURE.width, estimateMeasure);
  const over = (size: { width: number; height: number }) => Math.max(size.width / SIZE_BUDGET.width, size.height / SIZE_BUDGET.height);
  let size = pictureInLabels(layout.top.width, layout.top.height, top);
  let where = "the top level";
  const opened = new Set<string>();
  for (const step of scene.steps) if (typeof step.open === "string") for (const id of [...model.ancestors(step.open), step.open]) opened.add(id);
  for (const id of opened) {
    const frame = layout.frames.get(id);
    if (!frame) continue;
    const inner = pictureInLabels(frame.bounds.width, frame.bounds.height, top);
    if (over(inner) > over(size)) {
      size = inner;
      where = `the inside of "${id}"`;
    }
  }
  const labels = [...model.objects.values()]
    .filter((o) => o.type === "node" && typeof o.label === "string")
    .map((o) => o.label as string)
    .sort((a, b) => b.length - a.length || a.localeCompare(b))
    .slice(0, 3);
  const longest = labels.length > 0 ? ` (the longest: ${quoteList(labels)})` : "";
  const groups = [...model.objects.values()].filter((o) => o.type === "group").length;
  const grouped = groups > 0 ? ", fewer groups" : "";
  return {
    width: size.width,
    height: size.height,
    narrower: `Make ${where} narrower: shorten the longest labels${longest}, leave out nodes and edges the story does not need${grouped}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${where} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`,
  };
}
