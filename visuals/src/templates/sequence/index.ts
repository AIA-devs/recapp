import { defineTemplate } from "../../core/define.js";
import type { TemplateDefinition } from "../../core/template.js";
import { estimateSequenceSize } from "./budget.js";
import { checkHiddenMessages, checkSequence } from "./check.js";
import { SequenceEngine } from "./engine.js";
import type { SequenceFrame } from "./frame.js";
import { normaliseSequence } from "./normalise.js";
import { sequenceSceneSchema, type SequenceSceneInput } from "./schema.js";
import { SEQUENCE_CSS } from "./style.js";
import type { SequenceScene } from "./types.js";

const defined = defineTemplate<SequenceSceneInput, SequenceScene, SequenceFrame>({
  name: "sequence",
  summary:
    "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: sequenceSceneSchema,
  css: SEQUENCE_CSS,
  normalise: normaliseSequence,
  check: (_parsed, scene, ctx) => {
    checkSequence(scene, ctx);
  },
  size: (scene) => estimateSequenceSize(scene),
  engine: (scene) => new SequenceEngine(scene),
});

export const sequence: TemplateDefinition = {
  ...defined,
  validate(input, ctx) {
    const before = ctx.sink.errors.length;
    const cleaned = checkHiddenMessages(input, ctx.sink);
    const scene = defined.validate(cleaned, ctx);
    return ctx.sink.errors.length > before ? undefined : scene;
  },
};
