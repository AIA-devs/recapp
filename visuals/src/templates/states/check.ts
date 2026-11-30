import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type Issue, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { RefChecker } from "../../core/refs.js";
import type { CheckContext } from "../../core/template.js";
import { closest, quote } from "../../core/words.js";
import { STATES_LIMITS } from "./limits.js";
import { SIDE_WORDS, StatesModel, type Side } from "./model.js";
import type { StatesSceneInput } from "./schema.js";
import { statesHooks, visibleBetween, type StatesLasting, type StatesMoment } from "./state.js";
import type { StatesScene, StatesStep } from "./types.js";

type Refs = RefChecker<StatesLasting, StatesMoment>;

const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

export function countWord(count: number): string {
  return COUNT_WORDS[count] ?? String(count);
}

export function andList(values: readonly string[]): string {
  const quoted = values.map(quote);
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} and ${quoted[quoted.length - 1] ?? ""}`;
}

function plainList(values: readonly string[]): string {
  return values.join(", ");
}

function stepWhere(index: number): string {
  return index < 0 ? "before the first step" : `at the end of step ${String(index)}`;
}

function slug(text: string | undefined): string | null {
  if (text === undefined) return null;
  const value = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return /^[a-z][a-z0-9-]*$/.test(value) ? value : null;
}

class StatesChecks {
  private readonly sink: IssueSink;

  constructor(
    private readonly model: StatesModel,
    private readonly refs: Refs,
  ) {
    this.sink = refs.sink;
  }

  private get scene(): StatesScene {
    return this.model.scene;
  }

  noState(path: PathPart[], id: string): void {
    const states = this.model.states;
    const guess = closest(id, states);
    const list = `States: ${plainList(states)}.`;
    if (this.model.isTransition(id)) {
      this.sink.error(path, `${quote(id)} is a transition, not a state.`, list);
      return;
    }
    this.sink.error(path, `No state with id ${quote(id)}.`, guess !== undefined ? `Did you mean ${quote(guess)}? ${list}` : list);
  }

  structure(input: StatesSceneInput): void {
    const { model, scene, sink } = this;
    for (const duplicate of model.index.duplicates) {
      if (duplicate.id.includes("->")) continue;
      sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene, states and transitions together. Rename one of the two.");
    }
    const count = scene.states.length;
    if (count < STATES_LIMITS.states.recommendedMin || count > STATES_LIMITS.states.recommended) {
      sink.warn(["states"], `The scene has ${String(count)} ${count === 1 ? "state" : "states"}; ${String(STATES_LIMITS.states.recommendedMin)} to ${String(STATES_LIMITS.states.recommended)} read best.`, count > STATES_LIMITS.states.recommended ? "Leave out states the story does not visit, or split the life into two scenes." : undefined);
    }
    countLimit(sink, ["transitions"], scene.transitions.length, STATES_LIMITS.transitions, "transitions in a states scene", "Leave out transitions the story does not take, or split the life into two scenes.");
    warnLength(sink, ["item"], scene.item, STATES_LIMITS.item, "The item");
    warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
    warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
    if (scene.start !== undefined && !model.isState(scene.start)) this.noState(["start"], scene.start);
    scene.states.forEach((state, i) => {
      const path: PathPart[] = ["states", i];
      warnLength(sink, [...path, "label"], state.label, STATES_LIMITS.label, "The label");
      warnLength(sink, [...path, "sublabel"], state.sublabel, STATES_LIMITS.sublabel, "The sublabel");
      checkObjectFields(sink, path, { note: state.note, ref: state.ref, data: state.data });
    });
    scene.transitions.forEach((transition, i) => {
      const path: PathPart[] = ["transitions", i];
      warnLength(sink, [...path, "label"], transition.label, STATES_LIMITS.label, "The label");
      checkObjectFields(sink, path, { note: transition.note, ref: transition.ref, data: transition.data });
      for (const end of ["from", "to"] as const) if (!model.isState(transition[end])) this.noState([...path, end], transition[end]);
    });
    this.parallel(input);
  }

  private parallel(input: StatesSceneInput): void {
    const groups = new Map<string, number[]>();
    (input.transitions ?? []).forEach((transition, index) => {
      const key = `${transition.from}\u0000${transition.to}`;
      groups.set(key, [...(groups.get(key) ?? []), index]);
    });
    for (const indices of groups.values()) {
      if (indices.length < 2) continue;
      const lines = indices.map((index) => input.transitions?.[index]).filter((line) => line !== undefined);
      const missing = indices.find((index) => input.transitions?.[index]?.id === undefined);
      const first = lines[0];
      if (missing === undefined || !first) continue;
      const used = new Set<string>();
      const examples = lines.slice(0, 2).map((line, k) => {
        let name = line.id ?? slug(line.label) ?? (line.from === line.to ? `${line.from}-${String(k + 1)}` : `${line.from}-${line.to}-${String(k + 1)}`);
        if (used.has(name)) name = `${name}-${String(k + 1)}`;
        used.add(name);
        return quote(name);
      });
      this.sink.error(["transitions", missing, "id"], `${countWord(indices.length)} transitions go from ${quote(first.from)} to ${quote(first.to)}.`, `Give each of them an "id", for example ${examples.join(" and ")}.`);
    }
  }

  private leavingText(state: string): string {
    const leaving = this.model.leaving(state);
    return leaving.length > 0 ? plainList(leaving) : "none";
  }

  private visibleFrom(index: number, id: string): string {
    const later = this.refs.states.find((state) => state.index > index && state.drawn.has(id));
    if (later) return `It becomes visible at step ${String(later.index)}.`;
    const any = this.refs.states.find((state) => state.index >= 0 && state.drawn.has(id));
    if (any) return `It is visible at step ${String(any.index)}.`;
    return "It is not visible at any step.";
  }

  via(index: number, step: StatesStep): boolean {
    const via = step.via;
    if (via === undefined) return true;
    const { model, sink } = this;
    const base: PathPart[] = ["steps", index, "via"];
    if (via.length === 0) {
      sink.error(base, "\"via\" is empty.", "List at least one transition, or use \"at\".");
      return false;
    }
    if (via.length > STATES_LIMITS.via.recommended) sink.warn(base, `"via" lists ${String(via.length)} transitions; up to ${String(STATES_LIMITS.via.recommended)} read well.`, "Split a longer cycle over two steps.");
    const cur = this.refs.states[index + 1];
    const prev = this.refs.states[index];
    if (!cur || !prev) return false;
    let ok = true;
    via.forEach((id, k) => {
      const path = [...base, k];
      if (model.isState(id)) {
        sink.error(path, `"via[${String(k)}]" names ${quote(id)}, a state.`, `"via" lists transitions. To put the token on ${quote(id)}, write "at": ${quote(id)}.`);
        ok = false;
        return;
      }
      if (!model.isTransition(id)) {
        const guess = closest(id, model.transitions);
        sink.error(path, `No transition with id ${quote(id)}.`, `${guess !== undefined ? `Did you mean ${quote(guess)}? ` : ""}Transitions: ${plainList(model.transitions)}.`);
        ok = false;
        return;
      }
      if (!cur.drawn.has(id)) {
        const own = cur.objects.get(id)?.hidden === true;
        const message = own ? `Transition ${quote(id)} is hidden at step ${String(index)}.` : `Transition ${quote(id)} is not drawn at step ${String(index)}: ${this.refs.reason(id, cur)}.`;
        sink.error(path, message, `Show it in this step or earlier. ${this.visibleFrom(index, id)}`);
        ok = false;
      }
    });
    if (!via.every((id) => model.isTransition(id))) return false;
    const from = prev.lasting.at;
    if (from === null) {
      sink.error(base, `The token is not on any state ${stepWhere(index - 1)}.`, "Put it on a state with \"at\" in an earlier step, or use \"at\" instead of \"via\" in this step.");
      return false;
    }
    const first = model.transition(via[0] ?? "");
    if (first && first.from !== from) {
      sink.error([...base, 0], `The token is on ${quote(from)} ${stepWhere(index - 1)}, but ${quote(first.id)} leaves ${quote(first.from)}.`, `The first transition must leave ${quote(from)}. Transitions leaving it: ${this.leavingText(from)}.`);
      ok = false;
    }
    for (let k = 1; k < via.length; k++) {
      const before = model.transition(via[k - 1] ?? "");
      const next = model.transition(via[k] ?? "");
      if (!before || !next || next.from === before.to) continue;
      sink.error([...base, k], `"via[${String(k)}]" leaves ${quote(next.from)}, but "via[${String(k - 1)}]" ends at ${quote(before.to)}.`, `Each transition must leave the state where the one before it ends. Transitions leaving ${quote(before.to)}: ${this.leavingText(before.to)}.`);
      ok = false;
    }
    return ok;
  }

  at(index: number, step: StatesStep): boolean {
    const { model, sink } = this;
    const at = step.at;
    const path: PathPart[] = ["steps", index, "at"];
    if (at !== undefined && step.via !== undefined) {
      sink.error(["steps", index], "The step has both \"at\" and \"via\".", "Use \"via\" to move along transitions, or \"at\" to put the token on a state.");
      return false;
    }
    if (typeof at !== "string") return true;
    if (at === "") {
      sink.error(path, "\"at\" is empty.", "Name a state, or write null to take the token off the picture.");
      return false;
    }
    if (model.isTransition(at)) {
      sink.error(path, `${quote(at)} is a transition, not a state.`, `"at" names a state. To move the token along ${quote(at)}, write "via": [${quote(at)}].`);
      return false;
    }
    if (!model.isState(at)) {
      this.noState(path, at);
      return false;
    }
    const prev = this.refs.states[index];
    const cur = this.refs.states[index + 1];
    const from = prev?.lasting.at ?? null;
    if (!cur || from === null || from === at) return true;
    const joining = visibleBetween(model, from, at, cur.visible);
    if (joining.length >= 2) {
      sink.error(path, `${countWord(joining.length)} visible transitions go from ${quote(from)} to ${quote(at)}: ${andList(joining)}.`, `Name the one the token takes with "via", for example "via": [${quote(joining[joining.length - 1] ?? "")}].`);
      return false;
    }
    if (joining.length === 0) {
      const hidden = model.between(from, at);
      if (hidden.length > 0) sink.warn(path, `The token jumps from ${quote(from)} to ${quote(at)} because ${andList(hidden)} ${hidden.length === 1 ? "is" : "are"} hidden at step ${String(index)}.`, `Show ${hidden.length === 1 ? "it" : "one of them"} to make the token travel along it.`);
    }
    return true;
  }

  tokenState(index: number, step: StatesStep): void {
    const cur = this.refs.states[index + 1];
    const prev = this.refs.states[index];
    const at = cur?.lasting.at ?? null;
    if (!cur || !prev || at === null || cur.drawn.has(at)) return;
    const placed = step.at !== undefined || step.via !== undefined;
    const message = `The token is on ${quote(at)}, which is hidden at step ${String(index)}.`;
    if (placed) {
      this.sink.error(["steps", index, step.via !== undefined ? "via" : "at"], message, `Show ${quote(at)} in this step or earlier.`);
      return;
    }
    if (!prev.drawn.has(at) && prev.lasting.at === at) return;
    const hideIndex = (step.hide ?? []).indexOf(at);
    this.sink.error(hideIndex >= 0 ? ["steps", index, "hide", hideIndex] : ["steps", index], message, `Move the token first ("at", "via" or "at": null), or do not hide ${quote(at)}.`);
  }

  common(index: number, step: StatesStep): void {
    const { sink } = this;
    const errors = sink.errors.length;
    const warnings = sink.warnings.length;
    this.refs.checkCommon(index, step);
    const activeHints: Readonly<Record<string, string>> = {
      "A state cannot have the status \"active\".": "The token shows the current state. Move it with \"at\" or \"via\", or use \"ok\", \"busy\", \"error\" or \"off\".",
      "A transition cannot have the status \"active\".": "The taken plate already shows the transition the token travels. Move the token with \"via\", or use \"error\" or \"off\".",
    };
    for (let i = errors; i < sink.errors.length; i++) {
      const issue = sink.errors[i] as Issue;
      const hint = activeHints[issue.message];
      if (hint !== undefined) issue.hint = hint;
    }
    const lengths = new Set<string>();
    for (const id of Object.keys(step.set ?? {})) for (const key of ["label", "sublabel"]) lengths.add(formatPath(["steps", index, "set", id, key]));
    for (let i = sink.warnings.length - 1; i >= warnings; i--) if (lengths.has((sink.warnings[i] as Issue).path)) sink.warnings.splice(i, 1);
    for (const [id, patch] of Object.entries(step.set ?? {})) {
      warnLength(sink, ["steps", index, "set", id, "label"], patch.label, STATES_LIMITS.label, "The label");
      warnLength(sink, ["steps", index, "set", id, "sublabel"], patch.sublabel, STATES_LIMITS.sublabel, "The sublabel");
    }
    warnLength(sink, ["steps", index, "tag"], step.tag, STATES_LIMITS.tag, "The tag");
  }

  step(index: number): void {
    const step = this.scene.steps[index];
    if (!step) return;
    this.common(index, step);
    const placedOk = this.at(index, step);
    const viaOk = this.via(index, step);
    if (placedOk && viaOk) this.tokenState(index, step);
    const cur = this.refs.states[index + 1];
    if (typeof step.tag === "string" && cur && cur.lasting.at === null) {
      this.sink.warn(["steps", index, "tag"], `The tag ${quote(step.tag)} is set at step ${String(index)}, but the token is not on the picture there, so it is not drawn.`, "Put the token on a state with \"at\" in this step or earlier.");
    }
  }

  warnings(): void {
    const { model, scene, sink } = this;
    const root = model.root;
    if (scene.start !== undefined && model.isState(scene.start) && !scene.steps.some((step) => typeof step.at === "string" || (step.via ?? []).length > 0)) {
      sink.warn(["start"], `"start" is ${quote(scene.start)}, but no step has "at" or "via", so the token is never drawn.`, `Put the token on the picture with "at": ${quote(scene.start)} in the step where the story of the thing begins.`);
    }
    scene.transitions.forEach((transition, i) => {
      if (model.isFinal(transition.from) && model.isState(transition.to)) {
        sink.warn(["transitions", i], `${quote(transition.from)} is final, but ${quote(transition.id)} leaves it.`, `Remove "final" from ${quote(transition.from)}, or leave the transition out.`);
      }
    });
    if (root !== null) {
      for (const id of model.unreachable) {
        const index = scene.states.findIndex((state) => state.id === id);
        sink.warn(["states", index], `${quote(id)} cannot be reached from ${quote(root)}, so it is drawn after the last layer, as if it came last.`, "Lead to it from an earlier state, or begin the scene at a state from which every state can be reached.");
      }
    }
    this.crowding();
    this.sides();
  }

  private crowding(): void {
    const { model, sink } = this;
    const direction = model.direction;
    const layerLimit = STATES_LIMITS.layers[direction];
    const layers = model.layers.length;
    if (layers > layerLimit) {
      const advice = direction === "right" ? `Use "direction": "down", which takes up to ${String(STATES_LIMITS.layers.down)}, or split the life into two scenes.` : "Split the life into two scenes.";
      sink.warn(["states"], `The scene has ${String(layers)} layers; with ${quote(direction)} more than ${String(layerLimit)} make the text small when the whole scene is shown.`, advice);
    }
    const perLayer = STATES_LIMITS.perLayer[direction];
    const line = direction === "right" ? "column" : "row";
    model.layers.forEach((layer) => {
      if (layer.length <= perLayer) return;
      const parents = new Set(layer.map((id) => model.parent(id)));
      const parent = [...parents][0];
      const depth = model.layer(layer[0] ?? "");
      const unreachable = layer.every((id) => model.unreachable.includes(id));
      const why = unreachable
        ? `because none of them can be reached from ${quote(model.root ?? "")}`
        : parents.size === 1 && parent !== undefined
          ? `because each is one transition from ${quote(parent)}`
          : `because each is ${String(depth)} transitions from ${quote(model.root ?? "")}`;
      const first = model.scene.states.findIndex((state) => state.id === layer[0]);
      const other = direction === "down" ? `, or use "direction": "right", which takes ${String(STATES_LIMITS.perLayer.right)}` : "";
      sink.warn(["states", first], `${andList(layer)} stand in one ${line}, ${why}; with ${quote(direction)} more than ${String(perLayer)} states in one ${line} make the text small.`, `Lead to some of them through an intermediate state, or split the life into two scenes${other}.`);
    });
  }

  private sides(): void {
    const { model, sink } = this;
    const words = SIDE_WORDS[model.direction];
    model.scene.states.forEach((state, i) => {
      if (!model.isState(state.id)) return;
      const ends = model.sideEnds(state.id);
      for (const side of ["back", "forward", "before"] as Side[]) {
        const count = ends[side];
        if (count <= STATES_LIMITS.endsPerSide) continue;
        sink.warn(["states", i], `${countWord(count)} lines end on the ${words[side]} side of ${quote(state.id)}; the state grows to hold them and the scene gets smaller.`, "Lead some of them to an intermediate state, or split the scene.");
      }
    });
  }
}

export function checkStates(input: StatesSceneInput, scene: StatesScene, ctx: CheckContext): void {
  const model = new StatesModel(scene);
  const machine = new StepMachine(model.index, scene.steps, statesHooks(model));
  const refs = machine.refs(ctx.sink);
  const checks = new StatesChecks(model, refs);
  checks.structure(input);
  checkStepCount(ctx.sink, scene.steps.length, ctx.inDeck);
  scene.steps.forEach((_, index) => checks.step(index));
  checks.warnings();
}

