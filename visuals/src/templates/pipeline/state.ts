import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { article, quote } from "../../core/words.js";
import { END, START, type PipelineModel } from "./model.js";
import type { PipelineStep } from "./types.js";

export interface PipelineLasting {
  at: string;
  position: number;
}

export type PipelineState = StepState<PipelineLasting, null>;

export const TOKEN_ACTION = "token";

export function derivedStatus(position: number, index: number, count: number): "ok" | "active" | "idle" {
  if (position >= count || index < position) return "ok";
  return index === position ? "active" : "idle";
}

export function pipelineHooks(model: PipelineModel): TemplateHooks<PipelineStep, PipelineLasting, null> {
  return {
    initial: () => ({ at: START, position: -1 }),
    lasting: (previous, step, objects) => {
      const at = step.at !== undefined && model.isPlace(step.at) ? step.at : previous.at;
      const position = model.position(at);
      model.stages.forEach((id, i) => {
        const state = objects.get(id);
        if (state) state.status = derivedStatus(position, i, model.count);
      });
      return at === previous.at ? previous : { at, position };
    },
    moment: () => null,
    nameable: (id, field) => {
      if (field !== "show" && field !== "hide") return undefined;
      const type = model.get(id)?.type ?? "stage";
      return {
        message: `${quote(id)} is ${article(type)}, and a pipeline draws every stage and lane at every step, so "${field}" cannot name it.`,
        hint: `Remove ${quote(id)} from "${field}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`,
      };
    },
    seeds: (context): ActionSeed[] => {
      const { prev, cur } = context;
      if (prev.lasting.at === cur.lasting.at) return [];
      const at = cur.lasting.at;
      const targets = at !== START && at !== END && model.isStage(at) ? [at] : [];
      return [{ id: TOKEN_ACTION, kind: "token", targets, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: TIMING.main, arrives: targets }], self: null } }];
    },
    carries: (id, key, context) => (key === "status" && model.isStage(id) && context.prev.lasting.at !== context.cur.lasting.at ? TOKEN_ACTION : undefined),
  };
}
