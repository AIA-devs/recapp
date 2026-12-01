import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import type { BmModel } from "./model.js";
import { countersText } from "./numbers.js";
import type { BmStep } from "./types.js";

export const COUNT_KIND = "count";

export function countAction(branch: string): string {
  return `${COUNT_KIND}:${branch}`;
}

export interface Counters {
  ahead: number;
  behind: number;
  text: string;
}

export interface BmMoment {
  counters: ReadonlyMap<string, Counters | null>;
  mergedBy: ReadonlyMap<string, string | null>;
}

export type BmLasting = Record<string, never>;
export type BmState = StepState<BmLasting, BmMoment>;

function weigh(model: BmModel, ids: readonly string[], drawn: ReadonlySet<string>): number {
  let sum = 0;
  for (const id of ids) if (drawn.has(id)) sum += model.commitOf(id)?.count ?? 1;
  return sum;
}

export function momentOf(model: BmModel, drawn: ReadonlySet<string>): BmMoment {
  const counters = new Map<string, Counters | null>();
  const mergedBy = new Map<string, string | null>();
  for (const branch of model.branches) mergedBy.set(branch.id, null);
  for (const { commit, merged } of model.mergers()) if (drawn.has(commit.id) && mergedBy.get(merged.id) === null) mergedBy.set(merged.id, commit.id);
  model.branches.forEach((branch, lane) => {
    const base = branch.base === undefined ? undefined : model.commits.get(branch.base);
    if (lane === 0 || !base || !drawn.has(branch.id) || mergedBy.get(branch.id) !== null) {
      counters.set(branch.id, null);
      return;
    }
    const ahead = weigh(model, branch.commits.map((commit) => commit.id), drawn);
    const behind = weigh(model, base.branch.commits.slice(base.position + 1).map((commit) => commit.id), drawn);
    counters.set(branch.id, { ahead, behind, text: countersText(ahead, behind) });
  });
  return { counters, mergedBy };
}

export function countersAt(state: BmState, branch: string): Counters | null {
  return state.moment.counters.get(branch) ?? null;
}

export function bmHooks(model: BmModel): TemplateHooks<BmStep, BmLasting, BmMoment> {
  return {
    kinds: [COUNT_KIND],
    initial: () => ({}),
    lasting: (previous) => previous,
    moment: (_step, context) => momentOf(model, context.drawn),
    seeds: (context): ActionSeed[] => {
      const seeds: ActionSeed[] = [];
      for (const branch of model.branches) {
        if (!context.prev.drawn.has(branch.id) || !context.cur.drawn.has(branch.id)) continue;
        if (countersAt(context.prev, branch.id)?.text === countersAt(context.cur, branch.id)?.text) continue;
        seeds.push({ id: countAction(branch.id), kind: COUNT_KIND, targets: [branch.id], stepOrder: 0, sceneOrder: model.index.order(branch.id), timing: { at: "t1", duration: TIMING.short } });
      }
      return seeds;
    },
  };
}
