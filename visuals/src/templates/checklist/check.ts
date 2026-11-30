import { checkObjectFields, checkStepCount, warnLength, type Limit } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { Patch } from "../../core/state.js";
import type { CheckContext } from "../../core/template.js";
import { closest, quote, quoteList } from "../../core/words.js";
import { CHECKLIST_LIMITS, isLevel, isResult, LEVELS, RESULTS, type Result } from "./limits.js";
import { ChecklistModel, TYPE_NAMES } from "./model.js";
import type { ChecklistSceneInput } from "./schema.js";
import { checklistHooks, type ChecklistState } from "./state.js";
import type { ChecklistScene, ChecklistStep } from "./types.js";

function or(values: readonly string[]): string {
  const quoted = values.map(quote);
  return quoted.length <= 1 ? (quoted[0] ?? "") : `${quoted.slice(0, -1).join(", ")} or ${quoted[quoted.length - 1] ?? ""}`;
}

function suggestion(value: string, candidates: readonly string[]): string {
  const match = closest(value, candidates);
  return match === undefined ? "" : `Did you mean ${quote(match)}? `;
}

function resultHint(value: string): string {
  return `${suggestion(value, RESULTS)}Use ${or(RESULTS)}.`;
}

function count(sink: IssueSink, path: PathPart[], value: number, limit: Limit, what: string, hint: string): void {
  if (value > limit.recommended) sink.warn(path, `${String(value)} ${what}; up to ${String(limit.recommended)} reads best.`, hint);
}

function checkItem(sink: IssueSink, path: PathPart[], item: { label: string; details?: string[] | undefined; note?: string | undefined; ref?: unknown[] | undefined; data?: Record<string, string | number | boolean> | undefined }): void {
  checkObjectFields(sink, path, item);
  const details = item.details ?? [];
  count(sink, [...path, "details"], details.length, CHECKLIST_LIMITS.details, "details", "Keep the one or two lines that matter; the rest can go into \"note\".");
  details.forEach((detail, i) => warnLength(sink, [...path, "details", i], detail, CHECKLIST_LIMITS.detail, "The detail"));
}

function checkStructure(model: ChecklistModel, scene: ChecklistScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: asks, work items and risks together. Rename one of the two.");
  }
  count(sink, ["asks"], scene.asks.length, CHECKLIST_LIMITS.asks, "asks", "Merge small asks into one, or keep the asks the person cares about most.");
  count(sink, ["work"], scene.work.length, CHECKLIST_LIMITS.work, "work items", "Group the work into the pieces that answer the asks: a module, an endpoint, a migration, a test suite.");
  count(sink, ["risks"], scene.risks.length, CHECKLIST_LIMITS.risks, "risks", "Keep the risks the person must act on.");
  const askIds = scene.asks.map((ask) => ask.id);
  const askList = `Asks: ${askIds.join(", ")}.`;
  scene.asks.forEach((ask, i) => {
    const path: PathPart[] = ["asks", i];
    checkItem(sink, path, ask);
    if (ask.change !== undefined) sink.error([...path, "change"], `Ask ${quote(ask.id)} has "change".`, "An ask's result says what the work did. Remove \"change\", and use \"check\" for the result.");
    if (ask.result !== undefined && !isResult(ask.result)) sink.error([...path, "result"], `Unknown result ${quote(ask.result)}.`, resultHint(ask.result));
    warnLength(sink, [...path, "outcome"], ask.outcome, CHECKLIST_LIMITS.outcome, "The outcome");
  });
  scene.work.forEach((work, i) => {
    const path: PathPart[] = ["work", i];
    checkItem(sink, path, work);
    count(sink, [...path, "answers"], work.answers.length, CHECKLIST_LIMITS.answers, "asks in \"answers\"", "A work item that answers many asks is often several pieces of work; split it.");
    const seen = new Set<string>();
    work.answers.forEach((ask, k) => {
      const at: PathPart[] = [...path, "answers", k];
      if (!model.isAsk(ask)) {
        sink.error(at, `Work item ${quote(work.id)} answers ${quote(ask)}, which is not an ask.`, `${suggestion(ask, askIds)}${askList}`);
        return;
      }
      if (seen.has(ask)) sink.error(at, `Work item ${quote(work.id)} lists ${quote(ask)} twice in "answers".`, "List it once.");
      seen.add(ask);
    });
  });
  const aboutIds = [...model.asks, ...model.work];
  scene.risks.forEach((risk, i) => {
    const path: PathPart[] = ["risks", i];
    checkItem(sink, path, risk);
    if (risk.level !== undefined && !isLevel(risk.level)) sink.error([...path, "level"], `Unknown level ${quote(risk.level)}.`, `${suggestion(risk.level, LEVELS)}Use ${or(LEVELS)}, or leave "level" out.`);
    count(sink, [...path, "about"], risk.about.length, CHECKLIST_LIMITS.about, "ids in \"about\"", "Name the ask or work item the risk is mostly about.");
    risk.about.forEach((id, k) => {
      const kind = model.kindOf(id);
      if (kind === "ask" || kind === "work") return;
      const hint = suggestion(id, aboutIds).trim();
      sink.error([...path, "about", k], `Risk ${quote(risk.id)} is about ${quote(id)}, which is neither an ask nor a work item.`, hint !== "" ? hint : `Asks and work items: ${aboutIds.join(", ")}.`);
    });
  });
}

function checkEntries(model: ChecklistModel, scene: ChecklistScene, sink: IssueSink): void {
  const askIds = model.asks;
  scene.steps.forEach((step, i) => {
    for (const [id, value] of Object.entries(step.check ?? {})) {
      const path: PathPart[] = ["steps", i, "check", id];
      const kind = model.kindOf(id);
      if (kind === undefined) {
        sink.error(path, `No ask with id ${quote(id)}.`, `${suggestion(id, askIds)}"check" takes ask ids. Asks: ${askIds.join(", ")}.`);
      } else if (kind === "work") {
        sink.error(path, `"check" names ${quote(id)}, a work item.`, `Results belong to asks. Give ${quote(id)} a status with "set" instead.`);
      } else if (kind !== "ask") {
        sink.error(path, `"check" names ${quote(id)}, a ${TYPE_NAMES[kind]}.`, `Results belong to asks. Asks: ${askIds.join(", ")}.`);
      }
      if (value !== null && !isResult(value)) sink.error(path, `Unknown result ${quote(value)}.`, resultHint(value));
    }
  });
}

function withoutAskStatus(model: ChecklistModel, step: ChecklistStep, index: number, sink: IssueSink): ChecklistStep {
  const set = step.set;
  if (!set) return step;
  let changed = false;
  const out: Record<string, Patch> = {};
  for (const [id, patch] of Object.entries(set)) {
    if (model.kindOf(id) === "ask" && patch.status !== undefined) {
      sink.error(["steps", index, "set", id, "status"], "An ask has no status.", "Use \"check\" to set its result.");
      const { status: _status, ...rest } = patch;
      out[id] = rest;
      changed = true;
    } else out[id] = patch;
  }
  return changed ? { ...step, set: out } : step;
}

const RESULT_WORDS: Readonly<Record<Result, string>> = { done: "done", partly: "partly done", "not-done": "not done", changed: "done differently", dropped: "dropped" };

const OUTCOME_SAYS: Partial<Readonly<Record<Result, string>>> = { partly: "what is missing", changed: "what was done instead and whether the person agreed", dropped: "why" };

function checkWarnings(model: ChecklistModel, scene: ChecklistScene, states: readonly ChecklistState[], sink: IssueSink): void {
  const withoutWork = new Set<string>();
  const withoutOutcome = new Set<string>();
  model.asks.forEach((ask) => {
    const initial = model.initialResult(ask);
    const says = initial !== null ? OUTCOME_SAYS[initial] : undefined;
    if (says !== undefined && model.outcome(ask) === null) {
      withoutOutcome.add(ask);
      sink.warn(["asks", scene.asks.findIndex((entry) => entry.id === ask), "result"], `${quote(ask)} is ${RESULT_WORDS[initial as Result]} but has no "outcome" saying ${says}.`, "Add \"outcome\" to the ask: one line of up to 48 characters.");
    }
  });
  scene.steps.forEach((step, i) => {
    const prev = states[i];
    const cur = states[i + 1];
    if (!prev || !cur) return;
    for (const [id, value] of Object.entries(step.check ?? {})) {
      if (!model.isAsk(id) || (value !== null && !isResult(value))) continue;
      const before = prev.lasting.results.get(id) ?? null;
      const after = cur.lasting.results.get(id) ?? null;
      if (before === after) {
        sink.warn(["steps", i, "check", id], `The "check" entry for ${quote(id)} changes nothing: ${after === null ? "it is not judged" : `its result is ${quote(after)}`} here already.`, "Remove it from \"check\".");
      }
    }
    for (const ask of model.asks) {
      const result = cur.lasting.results.get(ask) ?? null;
      if (result === null) continue;
      const named = step.check?.[ask] !== undefined;
      const path: PathPart[] = named ? ["steps", i, "check", ask] : ["steps", i];
      const says = OUTCOME_SAYS[result];
      if (says !== undefined && model.outcome(ask) === null && !withoutOutcome.has(ask)) {
        withoutOutcome.add(ask);
        sink.warn(path, `${quote(ask)} is ${RESULT_WORDS[result]} at steps[${String(i)}] but has no "outcome" saying ${says}.`, "Add \"outcome\" to the ask: one line of up to 48 characters.");
      }
      if (result !== "done" || withoutWork.has(ask) || !cur.drawn.has(ask)) continue;
      if (model.linksOfAsk(ask).some((link) => cur.drawn.has(link.work))) continue;
      withoutWork.add(ask);
      const answering = model.linksOfAsk(ask).map((link) => link.work);
      const hint = answering.length > 0 ? `Show ${quoteList(answering)} in this step or earlier, or give the ask another result.` : `Add the work item that answers it to "work", with "answers": [${quote(ask)}], or give the ask another result.`;
      sink.warn(path, `${quote(ask)} is done at steps[${String(i)}], but no work item drawn there answers it.`, hint);
    }
  });
}

export function checkChecklist(_input: ChecklistSceneInput, scene: ChecklistScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const before = sink.errors.length;
  const model = new ChecklistModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  checkEntries(model, scene, sink);
  const steps = scene.steps.map((step, i) => withoutAskStatus(model, step, i, sink));
  const machine = new StepMachine(model.index, steps, checklistHooks(model));
  const refs = machine.refs(sink);
  steps.forEach((step, index) => refs.checkCommon(index, step));
  if (sink.errors.length > before) return;
  checkWarnings(model, scene, machine.states, sink);
}
