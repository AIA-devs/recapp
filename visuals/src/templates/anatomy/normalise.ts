import type { AnatomySceneInput } from "./schema.js";
import type { AnContent, AnScene, AnStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseContent(content: Record<string, unknown>): AnContent {
  const { template: _template, ...rest } = content;
  return strip({ ...rest, parts: Array.isArray(rest["parts"]) ? rest["parts"] : [], ghosts: Array.isArray(rest["ghosts"]) ? rest["ghosts"] : [] }) as unknown as AnContent;
}

export function normaliseAnatomy(scene: AnatomySceneInput): AnScene {
  const { steps, version: _version, template: _template, title, id, summary, illustrative, ...content } = scene;
  const out: AnScene = {
    version: 1,
    template: "anatomy",
    title,
    ...normaliseContent(content),
    steps: steps.map((step) => strip({ ...step }) as AnStep),
  } as AnScene;
  if (id !== undefined) out.id = id;
  if (summary !== undefined) out.summary = summary;
  if (illustrative !== undefined) out.illustrative = illustrative;
  return out;
}
