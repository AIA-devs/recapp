import { checkObjectFields, checkStepCount, warnLength } from "../../core/check-common.js";
import type { IssueSink, PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote } from "../../core/words.js";
import { scaleAxis } from "./layout.js";
import { RESERVED, TR_LIMITS } from "./limits.js";
import { TrModel } from "./model.js";
import { signedText } from "./numbers.js";
import type { ThresholdRailsSceneInput } from "./schema.js";
import { trHooks, type TrState } from "./state.js";
import type { TrScene, TrStep } from "./types.js";

const GHOST_LABEL = { recommended: 24, hard: 60 } as const;

function listOf(ids: readonly string[]): string {
  return ids.join(", ");
}

function checkIterations(model: TrModel, scene: TrScene, sink: IssueSink): void {
  const count = scene.iterations.length;
  if (count < TR_LIMITS.iterations.min || count > TR_LIMITS.iterations.hard) {
    sink.error(["iterations"], `A threshold-rails scene has ${String(TR_LIMITS.iterations.min)} to ${String(TR_LIMITS.iterations.hard)} iterations; this one has ${String(count)}.`, count < TR_LIMITS.iterations.min ? "Plot at least the iteration before and the one after the change." : "Plot the iterations the story needs, or split it into two scenes.");
  } else if (count < TR_LIMITS.iterations.recommendedMin || count > TR_LIMITS.iterations.recommended) {
    sink.warn(["iterations"], `${String(count)} iterations; ${String(TR_LIMITS.iterations.recommendedMin)} to ${String(TR_LIMITS.iterations.recommended)} read best.`, "Keep the iterations the narration talks about.");
  }
  scene.iterations.forEach((iteration, i) => {
    const path: PathPart[] = ["iterations", i];
    checkObjectFields(sink, path, { note: iteration.note, ref: iteration.ref, data: iteration.data });
    warnLength(sink, [...path, "label"], iteration.label, TR_LIMITS.label, "The label");
    warnLength(sink, [...path, "failed"], iteration.failed, TR_LIMITS.failed, "The error text");
    if (iteration.value !== undefined && iteration.failed !== undefined) {
      sink.error(path, `Iteration ${quote(iteration.id)} has both "value" and "failed".`, 'A failed iteration has no value: keep "failed" and remove "value".');
    } else if (iteration.value === undefined && iteration.failed === undefined) {
      sink.error(path, `Iteration ${quote(iteration.id)} has neither "value" nor "failed".`, 'Write the measured number as "value", or the error as "failed".');
    }
    if (iteration.hidden === true) sink.error([...path, "hidden"], "Iterations cannot be hidden.", 'Use "upto" to plot iterations up to one of them.');
    if ((RESERVED as readonly string[]).includes(iteration.id)) sink.error([...path, "id"], `An iteration cannot have the id ${quote(iteration.id)}.`, `"start" and "end" are values of "upto". Rename it, such as ${quote(`n-${iteration.id}`)}.`);
  });
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${duplicate.first.join(".")}.`, "Ids are unique in the whole scene: rails, iterations and ghosts together. Rename one of the two.");
  }
}

function checkRails(scene: TrScene, sink: IssueSink): void {
  const rails = scene.rails;
  if (rails.length < 1 || rails.length > TR_LIMITS.rails.hard) {
    sink.error(["rails"], `A threshold-rails scene has one or two rails; this one has ${String(rails.length)}.`, "One rail enters, the other, if any, stays: \"role\": \"stay\".");
    return;
  }
  const roles = new Map<string, string>();
  rails.forEach((rail, i) => {
    const path: PathPart[] = ["rails", i];
    checkObjectFields(sink, path, { note: rail.note, ref: rail.ref, data: rail.data });
    const first = roles.get(rail.role);
    if (first !== undefined) sink.error([...path, "role"], `Rails ${quote(first)} and ${quote(rail.id)} both have the role ${quote(rail.role)}.`, 'One rail enters, the other, if any, stays: "role": "stay".');
    else roles.set(rail.role, rail.id);
    if (rail.role === "enter" && rail.hidden === true) sink.error([...path, "hidden"], "The enter rail cannot be hidden.", "Hide the stay rail to judge every iteration against the enter rail.");
  });
  const enter = rails.find((rail) => rail.role === "enter");
  const stay = rails.find((rail) => rail.role === "stay");
  if (!enter) sink.error(["rails"], 'No rail has the role "enter".', 'One rail enters, the other, if any, stays: "role": "stay".');
  if (enter && stay) {
    const lower = scene.better === "lower";
    const wrong = lower ? stay.value < enter.value : stay.value > enter.value;
    if (wrong) {
      sink.error(["rails", rails.indexOf(stay), "value"], `With "better": ${quote(scene.better)}, the stay rail (${signedText(stay.value)}) must not be ${lower ? "below" : "above"} the enter rail (${signedText(enter.value)}).`, "The stay rail is the looser one: below the enter rail when higher is better, above it when lower is better.");
    }
  }
}

function checkGhosts(model: TrModel, scene: TrScene, input: ThresholdRailsSceneInput, sink: IssueSink): void {
  const seen = new Map<string, string>();
  scene.ghosts.forEach((ghost, i) => {
    const path: PathPart[] = ["ghosts", i];
    if (input.ghosts?.[i]?.hidden !== true) sink.error([...path, "hidden"], `The ghost ${quote(ghost.id)} is not hidden at the start.`, 'Add "hidden": true, "show" it at the step that says what would have happened, and "hide" it at the next.');
    if (input.ghosts?.[i]?.ref !== undefined) sink.error([...path, "ref"], 'A ghost has no "ref".', "Put the code reference on the real object.");
    if (input.ghosts?.[i]?.change !== undefined) sink.error([...path, "change"], 'A ghost has no "change".', "Mark the real object; the ghost is what did not happen.");
    const type = model.typeOf(ghost.of);
    if (type !== "iteration") {
      const ids = model.iterations.map((iteration) => iteration.id);
      sink.error([...path, "of"], type === undefined ? `No iteration with id ${quote(ghost.of)}.` : `Ghost ${quote(ghost.id)} stands beside ${quote(ghost.of)}.`, type === undefined ? `${didYouMean(ghost.of, ids) ?? ""} Iterations: ${listOf(ids)}.`.trim() : "In threshold-rails, a ghost stands beside an iteration.");
    } else {
      const known = seen.get(ghost.of);
      if (known !== undefined) sink.error([...path, "of"], `Ghosts ${quote(known)} and ${quote(ghost.id)} both stand beside ${quote(ghost.of)}.`, 'Keep one; say the other in "say".');
      else seen.set(ghost.of, ghost.id);
    }
    warnLength(sink, [...path, "label"], ghost.label, GHOST_LABEL, "The label");
    if (ghost.sublabel !== undefined) warnLength(sink, [...path, "sublabel"], ghost.sublabel, LIMITS.sublabel, "The sublabel");
    checkObjectFields(sink, path, { note: ghost.note, data: ghost.data });
  });
  if (scene.ghosts.length > TR_LIMITS.ghosts.recommended) sink.warn(["ghosts"], `${String(scene.ghosts.length)} ghosts; up to ${String(TR_LIMITS.ghosts.recommended)} read best.`, "Keep the one or two consequences the story needs.");
  scene.ghosts.forEach((ghost, i) => {
    const shown = scene.steps.some((step) => step.show?.includes(ghost.id));
    const hidden = scene.steps.some((step) => step.hide?.includes(ghost.id));
    if (!shown) sink.warn(["ghosts", i], `The ghost ${quote(ghost.id)} is never shown.`, "Show it at the step that says what would have happened.");
    else if (!hidden) sink.warn(["ghosts", i], `The ghost ${quote(ghost.id)} is shown and never hidden again.`, "Hide it at the step after the one that says what would have happened.");
  });
}

function checkWords(scene: TrScene, sink: IssueSink): void {
  warnLength(sink, ["y", "unit"], scene.y.unit, TR_LIMITS.unit, "The unit");
}

function plottedFrom(states: readonly TrState[], id: string): number | undefined {
  return states.find((state) => state.index >= 0 && state.drawn.has(id))?.index;
}

function checkUpto(model: TrModel, step: TrStep, index: number, sink: IssueSink): void {
  if (step.upto === undefined || step.upto === "start" || step.upto === "end" || model.typeOf(step.upto) === "iteration") return;
  const ids = model.iterations.map((iteration) => iteration.id);
  const type = model.typeOf(step.upto);
  sink.error(["steps", index, "upto"], type === undefined ? `No iteration with id ${quote(step.upto)}.` : `${quote(step.upto)} is ${type === "rail" ? "a rail" : "a ghost"}, not an iteration.`, `${didYouMean(step.upto, ids) ?? ""} Iterations: ${listOf(ids)}.`.trim());
}

const NAMING = ["focus", "pulse", "camera"] as const;

function checkPlotted(model: TrModel, step: TrStep, index: number, cur: TrState, states: readonly TrState[], sink: IssueSink): TrStep {
  const without = new Set<string>();
  const report = (path: PathPart[], id: string) => {
    if (model.typeOf(id) !== "iteration" || cur.drawn.has(id)) return;
    const from = plottedFrom(states, id);
    sink.error(path, `Iteration ${quote(id)} is not plotted at step ${String(index)}.`, from === undefined ? `No step plots it: move "upto" to ${quote(id)} or past it.` : `It is plotted from step ${String(from)}, where "upto" reaches it.`);
    without.add(id);
  };
  for (const field of NAMING) {
    const list = step[field];
    if (Array.isArray(list)) list.forEach((id, i) => report(["steps", index, field, i], id));
  }
  (step.callout ?? []).forEach((callout, i) => report(["steps", index, "callout", i, "at"], callout.at));
  const statuses = Object.entries(step.set ?? {}).filter(([id, patch]) => model.typeOf(id) === "iteration" && patch.status !== undefined);
  for (const [id] of statuses) sink.error(["steps", index, "set", id, "status"], 'An iteration takes no "status".', 'Its verdict and standing come from the rule. Use a badge for a consequence, such as "unpriced".');
  if (without.size === 0 && statuses.length === 0) return step;
  const keep = (list: string[] | undefined) => list?.filter((id) => !without.has(id));
  const filtered: TrStep = { ...step };
  if (step.focus) {
    const focus = keep(step.focus) ?? [];
    if (focus.length > 0) filtered.focus = focus;
    else delete filtered.focus;
  }
  if (step.pulse) filtered.pulse = keep(step.pulse) ?? [];
  if (Array.isArray(step.camera)) {
    const camera = keep(step.camera) ?? [];
    if (camera.length > 0) filtered.camera = camera;
    else delete filtered.camera;
  }
  if (step.callout) filtered.callout = step.callout.filter((callout) => !without.has(callout.at));
  if (step.set && statuses.length > 0) {
    const bad = new Set(statuses.map(([id]) => id));
    filtered.set = Object.fromEntries(Object.entries(step.set).map(([id, patch]) => (bad.has(id) ? [id, { ...patch, status: undefined }] : [id, patch])));
  }
  return filtered;
}

function checkGhostsDrawn(model: TrModel, states: readonly TrState[], sink: IssueSink): void {
  for (const ghost of model.ghosts) {
    if (model.typeOf(ghost.of) !== "iteration") continue;
    let offending = false;
    for (const state of states) {
      if (state.index < 0) continue;
      const bad = state.drawn.has(ghost.id) && !state.drawn.has(ghost.of);
      if (bad && !offending) {
        sink.error(["steps", state.index], `Ghost ${quote(ghost.id)} is drawn at step ${String(state.index)}, but ${quote(ghost.of)} is not plotted there.`, `Show the ghost at a step where "upto" has reached ${quote(ghost.of)}, and hide it before the cursor goes back.`);
      }
      offending = bad;
    }
  }
}

function checkRule(scene: TrScene, input: ThresholdRailsSceneInput, model: TrModel, sink: IssueSink): void {
  if (!model.failing && input.carry !== undefined) sink.warn(["carry"], '"carry" changes nothing: no iteration failed.', 'Remove it, or add a failed iteration with "failed".');
  let carry = scene.carry;
  scene.steps.forEach((step, i) => {
    if (step.carry === undefined) return;
    const next = step.carry === null ? scene.carry : step.carry;
    if (!model.failing) sink.warn(["steps", i, "carry"], '"carry" changes nothing: no iteration failed.', 'Remove it, or add a failed iteration with "failed".');
    else if (next === carry) sink.warn(["steps", i, "carry"], `"carry" is already ${String(carry)} here, so this entry changes nothing.`, 'Remove it, or change the rule: true keeps the standing through a failed iteration, false resets it.');
    carry = next;
  });
}

export function checkThresholdRails(input: ThresholdRailsSceneInput, scene: TrScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new TrModel(scene);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkIterations(model, scene, sink);
  checkRails(scene, sink);
  checkWords(scene, sink);
  checkGhosts(model, scene, input, sink);
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  scene.steps.forEach((step, i) => checkUpto(model, step, i, sink));
  if (sink.errors.length > 0) return;
  if (scaleAxis(model) === null) sink.error([], "Every value and rail is 0, so the axis has no range.", "Give at least one value or rail a number other than 0.");
  if (sink.errors.length > 0) return;
  checkRule(scene, input, model, sink);
  if (!scene.steps.some((step) => step.upto !== undefined && step.upto !== "start")) sink.warn(["steps"], 'No step sets "upto", so no iteration is ever plotted.', 'Add "upto": "<iteration id>" to a step, or "end" for all of them.');
  const machine = new StepMachine(model.index, scene.steps, trHooks(model));
  const refs = machine.refs(sink);
  checkGhostsDrawn(model, machine.states, sink);
  scene.steps.forEach((step, index) => {
    const cur = machine.state(index);
    const filtered = checkPlotted(model, step, index, cur, machine.states, sink);
    refs.checkCommon(index, filtered);
    const prev = machine.state(index - 1);
    for (const [k, callout] of (step.callout ?? []).entries()) {
      if (model.typeOf(callout.at) === "iteration" && !prev.drawn.has(callout.at) && cur.drawn.has(callout.at)) {
        sink.warn(["steps", index, "callout", k, "at"], `Step ${String(index)} pins a callout to ${quote(callout.at)} at once, before its point is plotted.`, "Pin it in the next step, or on a rail.");
      }
    }
  });
}
