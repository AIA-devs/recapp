import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import type { TrModel } from "./model.js";
import { judge, sameJudgement, type Judgement } from "./standing.js";
import type { TrStep } from "./types.js";

export interface TrLasting {
  carry: boolean;
  plotted: number;
}

export interface TrMoment {
  judgements: readonly Judgement[];
}

export type TrState = StepState<TrLasting, TrMoment>;

export const TR_KINDS = ["judge", "cursor", "plot"] as const;
export const SEGMENT_MS = 600;
export const BACK_MS = 800;

export function plotAction(id: string): string {
  return `plot:${id}`;
}

export function plottedAfter(model: TrModel, upto: string | undefined, previous: number): number {
  if (upto === undefined) return previous;
  if (upto === "start") return 0;
  if (upto === "end") return model.iterations.length;
  const at = model.positionOf(upto);
  return at < 0 ? previous : at + 1;
}

export function judgementsOf(model: TrModel, carry: boolean, stayDrawn: boolean): Judgement[] {
  return judge(model.iterations, { better: model.scene.better, carry, start: model.scene.standing.start === "in", enter: model.enter, stay: stayDrawn ? model.stay : undefined });
}

export function judgementOf(state: TrState, id: string): Judgement | undefined {
  return state.moment.judgements.find((entry) => entry.id === id);
}

export function trHooks(model: TrModel): TemplateHooks<TrStep, TrLasting, TrMoment> {
  return {
    kinds: [...TR_KINDS],
    initial: () => ({ carry: model.scene.carry, plotted: 0 }),
    lasting: (previous, step) => {
      const carry = step.carry === undefined ? previous.carry : step.carry === null ? model.scene.carry : step.carry;
      const plotted = plottedAfter(model, step.upto, previous.plotted);
      return carry === previous.carry && plotted === previous.plotted ? previous : { carry, plotted };
    },
    moment: (_step, context) => {
      const stay = model.stay;
      const stayDrawn = stay !== undefined && context.objects.get(stay.id)?.hidden === false;
      return { judgements: judgementsOf(model, context.lasting.carry, stayDrawn) };
    },
    gate: (id, lasting) => {
      const at = model.positionOf(id);
      return at < 0 || model.typeOf(id) !== "iteration" || at < lasting.plotted;
    },
    gateReason: (id, state) => (model.typeOf(id) === "iteration" && model.positionOf(id) >= state.lasting.plotted ? '"upto" has not reached it' : undefined),
    gateHint: (id) => (model.typeOf(id) === "iteration" ? `move "upto" to ${quote(id)} or past it` : undefined),
    nameable: (id, field) => {
      const type = model.typeOf(id);
      if (type === "iteration" && (field === "show" || field === "hide")) return { message: "Iterations cannot be hidden.", hint: 'Use "upto" to plot iterations up to one of them.' };
      if (type === "rail" && (field === "show" || field === "hide") && model.railById(id)?.role === "enter") return { message: "The enter rail cannot be hidden.", hint: "Hide the stay rail to judge every iteration against the enter rail." };
      if (type === "ghost" && field === "mark") return { message: `${quote(id)} is a ghost, which cannot be marked.`, hint: "Mark the real object; the ghost is what did not happen." };
      return undefined;
    },
    seeds: (context): ActionSeed[] => {
      const { prev, cur } = context;
      const seeds: ActionSeed[] = [];
      const before = prev.lasting.plotted;
      const after = cur.lasting.plotted;
      const judged: string[] = [];
      model.iterations.forEach((iteration, i) => {
        if (i < before && i < after && !sameJudgement(prev.moment.judgements[i], cur.moment.judgements[i])) judged.push(iteration.id);
      });
      if (judged.length > 0) seeds.push({ id: "judge", kind: "judge", targets: judged, stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: TIMING.main } });
      if (before !== after) {
        const reached = after > before ? model.iterations.slice(before, after).map((iteration) => iteration.id) : [];
        const segments = after > before ? reached.map((id) => ({ duration: SEGMENT_MS, arrives: [id] })) : [{ duration: BACK_MS, arrives: [] }];
        const target = after > 0 ? [(model.iterations[after - 1] as { id: string }).id] : [];
        seeds.push({ id: "cursor", kind: "cursor", targets: target, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments, self: null } });
        for (const id of reached) {
          seeds.push({ id: plotAction(id), kind: "plot", targets: [id], stepOrder: 0, sceneOrder: model.index.order(id), timing: { at: "t0", duration: TIMING.short }, waitFor: id });
        }
      }
      return seeds;
    },
  };
}
