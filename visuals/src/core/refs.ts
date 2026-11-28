import { checkStepTexts, formatSteps } from "./check-common.js";
import type { StepFields, StepState } from "./fold.js";
import type { IssueSink, PathPart } from "./issues.js";
import type { ObjectIndex, ObjectType, SceneObject } from "./objects.js";
import { STATUSES } from "./schema.js";
import { article, capitalise, didYouMean, quote, quoteList } from "./words.js";

export type Narrowing = string | { message: string; hint?: string };

export interface RefHooks<L, M> {
  gateReason?(id: string, state: StepState<L, M>): string | undefined;
  gateHint?(id: string): string | undefined;
  drawnReason?(id: string, state: StepState<L, M>): string | undefined;
  nameable?(id: string, field: string): Narrowing | undefined;
}

function accepts(type: ObjectType): string {
  const parts: string[] = [];
  if (type.patch.status) parts.push(type.patch.status.length === STATUSES.length ? "status" : `status (${type.patch.status.join(", ")})`);
  if (type.patch.badge) parts.push("badge");
  if (type.patch.label) parts.push("label");
  if (type.patch.sublabel) parts.push("sublabel");
  return parts.length > 0 ? parts.join(", ") : "nothing";
}

const LINE_ID = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;

export class RefChecker<L, M> {
  constructor(
    readonly index: ObjectIndex<SceneObject>,
    readonly states: readonly StepState<L, M>[],
    readonly sink: IssueSink,
    readonly hooks: RefHooks<L, M> = {},
  ) {}

  drawnSteps(id: string): number[] {
    const out: number[] = [];
    for (const state of this.states) if (state.index >= 0 && state.drawn.has(id)) out.push(state.index);
    return out;
  }

  reason(id: string, state: StepState<L, M>): string {
    const object = this.index.get(id);
    const own = state.objects.get(id);
    if (!object || !own) return "it does not exist";
    if (own.hidden) return "it is hidden";
    if (state.visible.has(id) && !state.drawn.has(id)) return this.hooks.drawnReason?.(id, state) ?? "it is not drawn at this step";
    const gate = this.hooks.gateReason?.(id, state);
    if (gate !== undefined) return gate;
    for (const container of state.graph.containers(id)) {
      const target = this.index.get(container);
      if (target && !state.visible.has(container)) return `its ${target.type} ${quote(container)} is ${state.objects.get(container)?.hidden ? "hidden" : "not visible"}`;
    }
    if (object.ends) {
      const end = object.ends.find((e) => !state.visible.has(e));
      if (end !== undefined) return `its end ${quote(end)} is not visible`;
    }
    return "it is not drawn";
  }

  visibilityHint(id: string): string {
    const steps = this.drawnSteps(id);
    if (steps.length > 0) return `It is visible at ${formatSteps(steps)}.`;
    const hiddenThroughout = this.states.every((state) => state.objects.get(id)?.hidden !== false);
    const gate = this.hooks.gateHint?.(id);
    if (hiddenThroughout) return `It is not visible at any step. Reveal it with "show"${gate ? ` and ${gate}` : ""} first.`;
    if (gate) return `It is not visible at any step. ${capitalise(gate)} first.`;
    return "It is not visible at any step.";
  }

  private lineHint(id: string): string | undefined {
    const match = LINE_ID.exec(id);
    if (!match) return undefined;
    const [, a, b] = match as unknown as [string, string, string];
    if (!this.index.get(a) || !this.index.get(b)) return undefined;
    const joining = this.index.linesAt(a).filter((line) => {
      const ends = this.index.ends(line);
      return ends !== undefined && ((ends[0] === a && ends[1] === b) || (ends[0] === b && ends[1] === a));
    });
    const lineTypes = [...this.index.types.values()].filter((t) => t.line);
    const noun = (id: string | undefined) => (id === undefined ? lineTypes[0]?.noun : this.index.typeOf(id)?.noun) ?? "line";
    if (joining.length === 0) return `No ${noun(undefined)} joins ${quote(a)} and ${quote(b)}.`;
    const described = joining.map((line) => {
      const ends = this.index.ends(line);
      return `${quote(line)} (from ${quote(ends?.[0] ?? "")} to ${quote(ends?.[1] ?? "")})`;
    });
    const word = noun(joining[0]);
    return `${joining.length === 1 ? `The ${word}` : `The ${word}s`} between ${quote(a)} and ${quote(b)}: ${described.join(", ")}. Use ${joining.length === 1 ? "its" : "one of their"} id${joining.length === 1 ? "" : "s"}.`;
  }

  exists(path: PathPart[], id: string, field: string, candidates?: Iterable<string>): SceneObject | undefined {
    const object = this.index.get(id);
    if (!object) {
      this.sink.error(path, `No object with id ${quote(id)}.`, this.lineHint(id) ?? didYouMean(id, candidates ?? this.index.ids()));
      return undefined;
    }
    const narrowed = this.hooks.nameable?.(id, field);
    if (narrowed !== undefined) {
      const message = typeof narrowed === "string" ? narrowed : narrowed.message;
      const hint = typeof narrowed === "string" ? undefined : narrowed.hint;
      this.sink.error(path, message, hint ?? `Remove ${quote(id)} from ${quote(field)}.`);
      return undefined;
    }
    return object;
  }

  visible(path: PathPart[], id: string, state: StepState<L, M>, field: string): SceneObject | undefined {
    const object = this.exists(path, id, field);
    if (!object) return undefined;
    if (!state.drawn.has(id)) {
      this.sink.error(path, `${quote(id)} is not visible at this step, so ${field === "callout" ? "a callout" : quote(field)} cannot name it: ${this.reason(id, state)}.`, this.visibilityHint(id));
      return undefined;
    }
    return object;
  }

  private blockedBy(object: SceneObject, state: StepState<L, M>): string | undefined {
    for (const container of state.graph.containers(object.id)) {
      const target = this.index.get(container);
      if (target && !state.placed.has(container)) return `its ${target.type} ${quote(container)} is hidden`;
    }
    for (const end of object.ends ?? []) {
      if (this.index.get(end) && !state.placed.has(end)) return `its end ${quote(end)} is hidden`;
    }
    return undefined;
  }

  checkCommon(stepIndex: number, step: StepFields & { say?: string | undefined; part?: string | undefined }): void {
    const prev = this.states[stepIndex];
    const cur = this.states[stepIndex + 1];
    if (!prev || !cur) return;
    const base: PathPart[] = ["steps", stepIndex];
    checkStepTexts(this.sink, base, step);
    const shown = new Set(step.show ?? []);
    const hideable = [...this.index.types.values()].filter((t) => t.hideable).map((t) => t.name);
    for (const field of ["show", "hide"] as const) {
      (step[field] ?? []).forEach((id, i) => {
        const path = [...base, field, i];
        const object = this.exists(path, id, field);
        if (!object) return;
        const type = this.index.types.get(object.type);
        if (type && !type.hideable) {
          this.sink.error(path, `${quote(id)} is ${article(object.type)}, which "${field}" does not take.`, `"show" and "hide" take objects of these types: ${hideable.join(", ")}.`);
          return;
        }
        if (field === "show") {
          if (prev.objects.get(id)?.hidden === false) {
            this.sink.warn(path, `${quote(id)} is not hidden at this point, so showing it changes nothing.`, "Remove it from \"show\", or mark it \"hidden\": true in its definition.");
          }
          const blocker = this.blockedBy(object, cur);
          if (blocker) this.sink.error(path, `${quote(id)} cannot be shown here: ${blocker} at this step.`, "Show it in the same step or earlier.");
        } else if (shown.has(id)) {
          this.sink.error(path, `${quote(id)} is both shown and hidden in this step.`, "Keep it in only one of \"show\" and \"hide\".");
        }
      });
    }
    for (const [id, patch] of Object.entries(step.set ?? {})) {
      const path = [...base, "set", id];
      const object = this.exists(path, id, "set");
      const type = object ? this.index.types.get(object.type) : undefined;
      if (!object || !type) continue;
      const subject = capitalise(article(object.type));
      for (const key of ["status", "badge", "label", "sublabel"] as const) {
        if (patch[key] === undefined) continue;
        const allowed = key === "status" ? type.patch.status !== null : type.patch[key];
        if (!allowed) this.sink.error([...path, key], `${subject} has no ${quote(key)} to set.`, `${subject} accepts: ${accepts(type)}.`);
      }
      const status = patch.status;
      if (typeof status === "string" && type.patch.status && !type.patch.status.includes(status)) {
        this.sink.error([...path, "status"], `${subject} cannot have the status ${quote(status)}.`, `${subject} accepts the statuses ${quoteList(type.patch.status)}.`);
      }
    }
    for (const id of Object.keys(step.mark ?? {})) this.exists([...base, "mark", id], id, "mark");
    if (Array.isArray(step.camera)) step.camera.forEach((id, i) => this.visible([...base, "camera", i], id, cur, "camera"));
    (step.focus ?? []).forEach((id, i) => this.visible([...base, "focus", i], id, cur, "focus"));
    (step.pulse ?? []).forEach((id, i) => this.visible([...base, "pulse", i], id, cur, "pulse"));
    (step.callout ?? []).forEach((callout, i) => this.visible([...base, "callout", i, "at"], callout.at, cur, "callout"));
  }
}
