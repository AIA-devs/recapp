import type { ChecklistSceneInput } from "./schema.js";
import type { ChecklistAsk, ChecklistRisk, ChecklistScene, ChecklistStep, ChecklistWork } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseChecklist(scene: ChecklistSceneInput): ChecklistScene {
  const out: ChecklistScene = {
    version: 1,
    template: "checklist",
    title: scene.title,
    asks: scene.asks.map((ask) => strip({ ...ask }) as ChecklistAsk),
    work: (scene.work ?? []).map((work) => strip({ ...work, answers: work.answers ?? [] }) as ChecklistWork),
    risks: (scene.risks ?? []).map((risk) => strip({ ...risk, about: risk.about ?? [] }) as ChecklistRisk),
    steps: scene.steps.map((step) => strip({ ...step }) as ChecklistStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  return out;
}
