import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import { isResult, type Result } from "./limits.js";
import type { ChecklistModel } from "./model.js";
import type { ChecklistStep } from "./types.js";

export type TallyKey = Result | "none";

export const TALLY_ORDER: readonly TallyKey[] = ["done", "partly", "changed", "dropped", "not-done", "none"];

export const TALLY_WORDS: Readonly<Record<TallyKey, string>> = { done: "done", partly: "partly", changed: "changed", dropped: "dropped", "not-done": "not done", none: "to check" };

export interface TallyPart {
  key: TallyKey;
  count: number;
}

export interface Tally {
  asked: number;
  parts: TallyPart[];
  text: string;
}

export interface ChecklistLasting {
  results: ReadonlyMap<string, Result | null>;
}

export interface ChecklistMoment {
  tally: Tally;
}

export type ChecklistState = StepState<ChecklistLasting, ChecklistMoment>;

export const CHECK_KINDS = ["check", "tally"] as const;
export const TALLY_ACTION = "tally";

export function checkAction(ask: string): string {
  return `check:${ask}`;
}

export function tallyText(asked: number, parts: readonly TallyPart[]): string {
  return [`${String(asked)} asked`, ...parts.map((part) => `${String(part.count)} ${TALLY_WORDS[part.key]}`)].join(" · ");
}

export function computeTally(model: ChecklistModel, results: ReadonlyMap<string, Result | null>, drawn: ReadonlySet<string>): Tally {
  const counts = new Map<TallyKey, number>();
  let asked = 0;
  for (const ask of model.asks) {
    if (!drawn.has(ask)) continue;
    asked++;
    const key: TallyKey = results.get(ask) ?? "none";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const parts = TALLY_ORDER.flatMap((key): TallyPart[] => {
    const count = counts.get(key) ?? 0;
    return count > 0 ? [{ key, count }] : [];
  });
  return { asked, parts, text: tallyText(asked, parts) };
}

export function initialResults(model: ChecklistModel): Map<string, Result | null> {
  return new Map(model.asks.map((ask) => [ask, model.initialResult(ask)]));
}

export function applyCheck(model: ChecklistModel, previous: ReadonlyMap<string, Result | null>, check: ChecklistStep["check"]): ReadonlyMap<string, Result | null> {
  if (!check) return previous;
  const next = new Map(previous);
  for (const [id, value] of Object.entries(check)) {
    if (!model.isAsk(id)) continue;
    if (value === null) next.set(id, model.initialResult(id));
    else if (isResult(value)) next.set(id, value);
  }
  return next;
}

export function checklistHooks(model: ChecklistModel): TemplateHooks<ChecklistStep, ChecklistLasting, ChecklistMoment> {
  return {
    kinds: CHECK_KINDS,
    initial: () => ({ results: initialResults(model) }),
    lasting: (previous, step) => (step.check ? { results: applyCheck(model, previous.results, step.check) } : previous),
    moment: (_step, context) => ({ tally: computeTally(model, context.lasting.results, context.drawn) }),
    nameable: (id, field) => {
      if (field !== "show" && field !== "hide") return undefined;
      const link = model.link(id);
      if (!link) return undefined;
      return {
        message: `A link cannot be shown or hidden by itself: ${quote(id)} is drawn while its ask and its work item are.`,
        hint: `Show or hide its ask ${quote(link.ask)} or its work item ${quote(link.work)}.`,
      };
    },
    seeds: (context, step): ActionSeed[] => {
      const out: ActionSeed[] = [];
      Object.keys(step.check ?? {}).forEach((id, i) => {
        if (!model.isAsk(id)) return;
        out.push({ id: checkAction(id), kind: "check", targets: [id], stepOrder: i, sceneOrder: model.index.order(id), timing: { at: "t1", duration: TIMING.short } });
      });
      if (context.prev.moment.tally.text !== context.cur.moment.tally.text) {
        out.push({ id: TALLY_ACTION, kind: "tally", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t1", duration: TIMING.short } });
      }
      return out;
    },
  };
}
