import type { TemplateHooks } from "../../core/machine.js";
import { clamp01, tween, type Motion, type Tween } from "../../core/frame.js";
import { actionProgress, leaveOpacity, TIMING, type Action, type ActionSeed, type StepTimeline } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import { ANATOMY_KINDS } from "./limits.js";
import type { AnStep } from "./types.js";
import { figureText, type AnModel } from "./model.js";
import type { Figure } from "./types.js";

export interface AnLasting {
  texts: ReadonlyMap<string, string | null>;
  evaluated: ReadonlySet<string>;
  outcomes: ReadonlyMap<string, string | null>;
}

export type AnMoment = Record<string, never>;

export interface AnFields {
  figures?: unknown;
  evaluate?: unknown;
  decide?: unknown;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function initialLasting(model: AnModel): AnLasting {
  const texts = new Map<string, string | null>();
  for (const id of model.figureIdsAll()) texts.set(id, model.initialText(id));
  return { texts, evaluated: new Set(), outcomes: new Map(model.decisionId === null ? [] : [[model.decisionId, null]]) };
}

export function applyFields(model: AnModel, previous: AnLasting, fields: AnFields): AnLasting {
  const figures = record(fields.figures);
  const evaluate = record(fields.evaluate);
  const decide = record(fields.decide);
  if (Object.keys(figures).length === 0 && Object.keys(evaluate).length === 0 && Object.keys(decide).length === 0) return previous;
  const texts = new Map(previous.texts);
  for (const [id, value] of Object.entries(figures)) {
    if (!model.isFigureLike(id)) continue;
    if (value === null) texts.set(id, model.initialText(id));
    else if (typeof value === "number" || typeof value === "string") texts.set(id, figureText(value as Figure));
  }
  const evaluated = new Set(previous.evaluated);
  for (const [id, value] of Object.entries(evaluate)) {
    if (id !== model.ruleId) continue;
    if (value === true) evaluated.add(id);
    else if (value === null) evaluated.delete(id);
  }
  const outcomes = new Map(previous.outcomes);
  for (const [id, value] of Object.entries(decide)) {
    if (id !== model.decisionId) continue;
    if (value === null) outcomes.set(id, null);
    else if (typeof value === "string" && model.outcome(value) !== undefined) outcomes.set(id, value);
  }
  return { texts, evaluated, outcomes };
}

export class AnInstance {
  readonly lastings: AnLasting[];

  constructor(
    readonly model: AnModel,
    steps: readonly object[],
  ) {
    let current = initialLasting(model);
    this.lastings = [current];
    for (const step of steps) {
      current = applyFields(model, current, step as AnFields);
      this.lastings.push(current);
    }
  }

  lasting(step: number): AnLasting {
    return this.lastings[Math.max(0, Math.min(this.lastings.length - 1, step + 1))] as AnLasting;
  }

  text(step: number, id: string): string | null {
    return this.lasting(step).texts.get(id) ?? null;
  }

  allTexts(id: string): string[] {
    return [...new Set(this.lastings.map((lasting) => lasting.texts.get(id) ?? null).filter((text): text is string => text !== null))];
  }

  changes(id: string): [string, string][] {
    const out: [string, string][] = [];
    for (let i = 1; i < this.lastings.length; i++) {
      const before = this.lastings[i - 1]?.texts.get(id) ?? null;
      const after = this.lastings[i]?.texts.get(id) ?? null;
      if (before !== null && before !== after) out.push([before, after ?? "—"]);
    }
    return out;
  }

  everEvaluated(): boolean {
    return this.lastings.some((lasting) => lasting.evaluated.size > 0);
  }
}

export function figureAction(id: string): string {
  return `figure:${id}`;
}

export function evaluateAction(id: string): string {
  return `evaluate:${id}`;
}

export function decideAction(id: string): string {
  return `decide:${id}`;
}

export function anSeeds(model: AnModel, fields: AnFields, order: (id: string) => number): ActionSeed[] {
  const out: ActionSeed[] = [];
  const timing = { at: "t0", duration: TIMING.main } as const;
  Object.keys(record(fields.figures)).forEach((id, i) => {
    if (model.isFigureLike(id)) out.push({ id: figureAction(id), kind: "figure", targets: [id], stepOrder: i, sceneOrder: order(id), timing });
  });
  Object.keys(record(fields.evaluate)).forEach((id, i) => {
    if (id === model.ruleId) out.push({ id: evaluateAction(id), kind: "evaluate", targets: [id], stepOrder: i, sceneOrder: order(id), timing });
  });
  Object.keys(record(fields.decide)).forEach((id, i) => {
    if (id === model.decisionId) out.push({ id: decideAction(id), kind: "decide", targets: [id], stepOrder: i, sceneOrder: order(id), timing });
  });
  return out;
}

export interface FigureFrame {
  text: Tween<string | null>;
  struck: { text: string; opacity: number } | null;
}

export interface AnPaint {
  texts: Map<string, FigureFrame>;
  evaluated: Map<string, number>;
  outcomes: Map<string, Tween<string | null>>;
}

export interface AnSide {
  lasting: AnLasting;
  drawn: ReadonlySet<string>;
}

function struckOf(from: string | null, to: string | null, was: boolean, is: boolean): string | null {
  return from !== null && from !== to && was && is ? from : null;
}

function struckIn(action: Action | undefined, t: number): number {
  if (!action) return 1;
  const half = action.duration / 2;
  const fade = Math.min(TIMING.short, half);
  return fade > 0 ? clamp01((t - action.start - half) / fade) : t >= action.start ? 1 : 0;
}

export function paintAnatomy(model: AnModel, prev: AnSide, cur: AnSide, timeline: StepTimeline, t: number, motion: Motion, older: AnSide | null = null): AnPaint {
  const leaving = leaveOpacity(t, motion);
  const texts = new Map<string, FigureFrame>();
  for (const id of model.figureIdsAll()) {
    const before = prev.lasting.texts.get(id) ?? null;
    const after = cur.lasting.texts.get(id) ?? null;
    const action = timeline.byId.get(figureAction(id));
    const p = before === after || !prev.drawn.has(id) ? 1 : actionProgress(action, t);
    let struck: FigureFrame["struck"] = null;
    const now = struckOf(before, after, prev.drawn.has(id), cur.drawn.has(id));
    if (now !== null) struck = { text: now, opacity: struckIn(action, t) };
    else if (older !== null && before === after) {
      const last = struckOf(older.lasting.texts.get(id) ?? null, before, older.drawn.has(id), prev.drawn.has(id));
      if (last !== null && leaving > 0) struck = { text: last, opacity: leaving };
    }
    texts.set(id, { text: tween(before, after, p), struck });
  }
  const evaluated = new Map<string, number>();
  if (model.ruleId !== null) {
    const was = prev.lasting.evaluated.has(model.ruleId) ? 1 : 0;
    const is = cur.lasting.evaluated.has(model.ruleId) ? 1 : 0;
    evaluated.set(model.ruleId, was === is || !prev.drawn.has(model.ruleId) ? is : was + (is - was) * actionProgress(timeline.byId.get(evaluateAction(model.ruleId)), t));
  }
  const outcomes = new Map<string, Tween<string | null>>();
  if (model.decisionId !== null) {
    const before = prev.lasting.outcomes.get(model.decisionId) ?? null;
    const after = cur.lasting.outcomes.get(model.decisionId) ?? null;
    outcomes.set(model.decisionId, tween(before, after, before === after || !prev.drawn.has(model.decisionId) ? 1 : actionProgress(timeline.byId.get(decideAction(model.decisionId)), t)));
  }
  return { texts, evaluated, outcomes };
}

export function settledPaint(model: AnModel, prev: AnSide | null, cur: AnSide, t: number, motion: Motion, momentary: boolean): AnPaint {
  const amount = momentary ? leaveOpacity(t, motion) : 0;
  const texts = new Map<string, FigureFrame>();
  for (const id of model.figureIdsAll()) {
    const after = cur.lasting.texts.get(id) ?? null;
    const old = amount > 0 && prev !== null ? struckOf(prev.lasting.texts.get(id) ?? null, after, prev.drawn.has(id), cur.drawn.has(id)) : null;
    texts.set(id, { text: tween(after, after, 1), struck: old !== null ? { text: old, opacity: amount } : null });
  }
  const evaluated = new Map<string, number>();
  if (model.ruleId !== null) evaluated.set(model.ruleId, cur.lasting.evaluated.has(model.ruleId) ? 1 : 0);
  const outcomes = new Map<string, Tween<string | null>>();
  if (model.decisionId !== null) {
    const outcome = cur.lasting.outcomes.get(model.decisionId) ?? null;
    outcomes.set(model.decisionId, tween(outcome, outcome, 1));
  }
  return { texts, evaluated, outcomes };
}

export function anatomyHooks(instance: AnInstance, order: (id: string) => number): TemplateHooks<AnStep, AnLasting, AnMoment> {
  const model = instance.model;
  return {
    kinds: ANATOMY_KINDS,
    initial: () => instance.lasting(-1),
    lasting: (_previous, _step, _objects, index) => instance.lasting(index),
    moment: () => ({}),
    nameable: (id, field) => {
      if (field === "mark" && model.kindOf(id) === "ghost") return { message: `${quote(id)} is a ghost, which cannot be marked.`, hint: "Mark the real object; the ghost is what did not happen." };
      return undefined;
    },
    seeds: (_context, step) => anSeeds(model, step, order),
  };
}
