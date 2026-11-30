import type { RulerSceneInput } from "./schema.js";
import type { PlacePatch, RulerDerived, RulerGap, RulerPin, RulerRate, RulerReference, RulerScene, RulerStep, RulerWindow } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

function normaliseStep(step: RulerSceneInput["steps"][number]): RulerStep {
  const { place, ...rest } = step;
  const out = strip({ ...rest }) as RulerStep;
  if (place !== undefined) {
    const copy: Record<string, PlacePatch | null> = {};
    for (const [id, patch] of Object.entries(place)) copy[id] = patch === null ? null : strip({ ...patch });
    out.place = copy;
  }
  return out;
}

export function normaliseRuler(scene: RulerSceneInput): RulerScene {
  const out: RulerScene = {
    version: 1,
    template: "ruler",
    title: scene.title,
    reference: strip({ ...scene.reference, ...(scene.reference.subunit ? { subunit: { ...scene.reference.subunit } } : {}) }) as RulerReference,
    derived: strip({ ...scene.derived, align: { ...scene.derived.align }, ...(scene.derived.subunit ? { subunit: { ...scene.derived.subunit } } : {}) }) as RulerDerived,
    rates: scene.rates.map((rate) => strip({ ...rate }) as RulerRate),
    windows: (scene.windows ?? []).map((window) => strip({ ...window }) as RulerWindow),
    pins: (scene.pins ?? []).map((pin) => strip({ ...pin, readout: pin.readout ?? false }) as RulerPin),
    gaps: (scene.gaps ?? []).map((gap) => strip({ ...gap }) as RulerGap),
    steps: scene.steps.map(normaliseStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  if (scene.illustrative !== undefined) out.illustrative = scene.illustrative;
  return out;
}
