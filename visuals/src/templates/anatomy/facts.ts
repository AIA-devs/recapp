import type { MarkValue } from "../../core/schema.js";
import type { Callout, Patch } from "../../core/state.js";
import { FIGURE_NAMES, type FigureName } from "./limits.js";
import type { AnModel } from "./model.js";

export interface StepFacts {
  set?: Record<string, Patch> | undefined;
  mark?: Record<string, MarkValue> | undefined;
  callout?: Callout[] | undefined;
  title?: string | undefined;
  figures?: unknown;
}

function unique(values: readonly (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => typeof value === "string"))];
}

export class AnFacts {
  readonly callouts: boolean;
  readonly lines: FigureName[];

  constructor(
    readonly model: AnModel,
    private readonly steps: readonly StepFacts[],
  ) {
    this.callouts = steps.some((step) => (step.callout ?? []).some((callout) => model.owns(callout.at)));
    const used = new Set<FigureName>();
    for (const id of model.parts.flatMap((part) => model.figureIds(part))) {
      const object = model.get(id);
      if (object?.field && model.initialText(id) !== null) used.add(object.field);
    }
    for (const step of steps) {
      const figures = step.figures;
      if (typeof figures !== "object" || figures === null) continue;
      for (const [id, value] of Object.entries(figures)) {
        const object = model.get(id);
        if (value !== null && object?.kind === "figure" && object.field) used.add(object.field);
      }
    }
    this.lines = FIGURE_NAMES.filter((name) => used.has(name));
  }

  labels(id: string): string[] {
    return unique([this.model.get(id)?.label, ...this.steps.map((step) => step.set?.[id]?.label)]);
  }

  sublabels(id: string): string[] {
    return unique([this.model.get(id)?.sublabel, ...this.steps.map((step) => step.set?.[id]?.sublabel)]);
  }

  badges(id: string): string[] {
    return unique(this.steps.map((step) => step.set?.[id]?.badge));
  }

  marked(id: string): boolean {
    return this.model.get(id)?.change != null || this.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  hasStatus(id: string): boolean {
    return this.steps.some((step) => {
      const status = step.set?.[id]?.status;
      return typeof status === "string" && status !== "idle";
    });
  }
}
