import { defineTemplate } from "../../core/define.js";
import type { TemplateDefinition } from "../../core/template.js";
import { quote } from "../../core/words.js";
import { estimateRulerSize } from "./budget.js";
import { checkRuler } from "./check.js";
import { RulerEngine } from "./engine.js";
import type { RulerFrame } from "./frame.js";
import { normaliseRuler } from "./normalise.js";
import { rulerSceneSchema, type RulerSceneInput } from "./schema.js";
import { RULER_CSS } from "./style.js";
import type { RulerScene } from "./types.js";

const base = defineTemplate<RulerSceneInput, RulerScene, RulerFrame>({
  name: "ruler",
  summary:
    "Two parallel scales in different units, aligned by a rate, such as time and blocks, time and log lines, or seconds and frames: a window counted in one unit shown on the other, how it shrinks or grows when the rate changes, stored positions as pins, and the gap between two pins written in both units. Not for when things happen on one time axis and how long they take (timeline), or measured numbers compared before and after (chart).",
  example: "ruler-replay-window.json",
  schema: rulerSceneSchema,
  css: RULER_CSS,
  normalise: normaliseRuler,
  check: checkRuler,
  size: (scene) => estimateRulerSize(scene),
  engine: (scene) => new RulerEngine(scene),
});

const RANGE = {
  from: 'Its range follows from the reference scale and the rate. Remove "from", and give "align" instead.',
  to: 'Its range follows from the reference scale and the rate. Remove "to", and give "align" instead.',
  tick: 'Its ticks follow from its range. Remove "tick"; the reference scale takes "tick".',
} as const;

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export const ruler: TemplateDefinition = {
  ...base,
  validate(input, ctx) {
    const scene = object(input);
    const derived = scene ? object(scene["derived"]) : null;
    if (!scene || !derived) return base.validate(input, ctx);
    const before = ctx.sink.errors.length;
    const { from, to, tick, ...cleaned } = derived;
    for (const [key, value] of [["from", from], ["to", to], ["tick", tick]] as const) {
      if (value !== undefined) ctx.sink.error(["derived", key], `The derived scale has ${quote(key)}.`, RANGE[key]);
    }
    if (cleaned["align"] === undefined) {
      ctx.sink.error(["derived"], 'The derived scale needs "align".', 'Say which of its values lies under which reference value, such as { "reference": 0, "derived": 62655732 }.');
      cleaned["align"] = { reference: 0, derived: 0 };
    }
    const result = base.validate({ ...scene, derived: cleaned }, ctx);
    return ctx.sink.errors.length > before ? undefined : result;
  },
};
