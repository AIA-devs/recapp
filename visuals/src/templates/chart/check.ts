import { checkObjectFields, checkStepCount, formatSteps, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { article, didYouMean, quote } from "../../core/words.js";
import { foldNumbers, valueRange } from "./budget.js";
import { ChartModel, valueId } from "./model.js";
import { signedText } from "./numbers.js";
import { CHART_LIMITS, type ChartSceneInput } from "./schema.js";
import { chartHooks, numberAt, type ChartState } from "./state.js";
import type { ChartScene, ChartStep } from "./types.js";

type Limit = { recommended: number; hard: number };

function limit(sink: IssueSink, path: PathPart[], count: number, bound: Limit, what: string, hint: string): void {
  if (count > bound.hard) sink.error(path, `${String(count)} ${what}; the limit is ${String(bound.hard)}.`, hint);
  else if (count > bound.recommended) sink.warn(path, `${String(count)} ${what}; up to ${String(bound.recommended)} reads best.`, hint);
}

function stepWord(index: number): string {
  return index < 0 ? "in the definition" : `at step ${String(index)}`;
}

function exampleValue(model: ChartModel): string {
  const first = model.values[0];
  return first ? first.id : "after.list";
}

function checkTiles(scene: ChartScene, sink: IssueSink): void {
  if (scene.tiles.length > CHART_LIMITS.tiles.recommended) {
    sink.warn(["tiles"], `${String(scene.tiles.length)} tiles; up to ${String(CHART_LIMITS.tiles.recommended)} reads best.`, "Keep the headline numbers the story is about, and say the others.");
  }
  scene.tiles.forEach((tile, i) => {
    const path: PathPart[] = ["tiles", i];
    checkObjectFields(sink, path, tile);
    warnLength(sink, [...path, "unit"], tile.unit, CHART_LIMITS.unit, "The unit");
    if (tile.better !== undefined && tile.before === undefined) {
      sink.error([...path, "better"], `Tile ${quote(tile.id)} has "better" but no "before".`, 'Add "before", or remove "better".');
    }
  });
}

function checkPlot(model: ChartModel, scene: ChartScene, sink: IssueSink): void {
  const plot = scene.plot;
  if (!plot) return;
  const path: PathPart[] = ["plot"];
  checkObjectFields(sink, path, plot);
  warnLength(sink, [...path, "unit"], plot.unit, CHART_LIMITS.unit, "The unit");
  if (plot.kind === "line") {
    for (const field of ["stacked", "horizontal"] as const) {
      if (plot[field]) sink.error([...path, field], `${quote(field)} is only for bar plots.`, 'Remove it, or use "kind": "bar".');
    }
  }
  const categoryIds = plot.categories.map((category) => category.id);
  const categoryLimit = plot.kind === "line" ? CHART_LIMITS.lineCategories : CHART_LIMITS.barCategories;
  limit(sink, [...path, "categories"], plot.categories.length, categoryLimit, `categories on a ${plot.kind} plot`, plot.kind === "line" ? "Keep the points the story needs, or show a range of them in another scene." : 'Keep the categories the story compares; with many short ones, a line plot or "horizontal": true reads better.');
  if (plot.series.length > CHART_LIMITS.series.hard) {
    sink.error([...path, "series"], "A plot has at most three series.", "Split the comparison into two scenes, or drop a series.");
  } else {
    const recommended = plot.stacked && plot.kind === "bar" ? CHART_LIMITS.series.recommendedStacked : CHART_LIMITS.series.recommended;
    if (plot.series.length > recommended) {
      sink.warn([...path, "series"], `${String(plot.series.length)} series; up to ${String(recommended)} read best${plot.stacked ? "" : " on bars side by side or a line plot"}.`, "Keep the runs the story compares, or stack the parts of one total.");
    }
  }
  if (plot.thresholds.length > CHART_LIMITS.thresholds.recommended) {
    sink.warn([...path, "thresholds"], `${String(plot.thresholds.length)} thresholds; up to ${String(CHART_LIMITS.thresholds.recommended)} read best.`, "Keep the target or budget the story is measured against.");
  }
  plot.categories.forEach((category, i) => checkObjectFields(sink, [...path, "categories", i], category));
  plot.thresholds.forEach((threshold, i) => checkObjectFields(sink, [...path, "thresholds", i], threshold));
  const roles = new Map<string, string>();
  plot.series.forEach((entry, i) => {
    const seriesPath: PathPart[] = [...path, "series", i];
    checkObjectFields(sink, seriesPath, entry);
    if (entry.role !== undefined) {
      const first = roles.get(entry.role);
      if (first !== undefined) sink.error([...seriesPath, "role"], `Series ${quote(first)} and ${quote(entry.id)} both have the role ${quote(entry.role)}.`, "Give the role to one series.");
      else roles.set(entry.role, entry.id);
    }
    for (const [key, value] of Object.entries(entry.values)) {
      if (!categoryIds.includes(key)) {
        const guess = didYouMean(key, categoryIds);
        sink.error([...seriesPath, "values", key], `Series ${quote(entry.id)} has a value for ${quote(key)}, which is not a category.`, `${guess ? `${guess} ` : ""}Categories: ${categoryIds.join(", ")}.`);
        continue;
      }
      if (model.stacked && value !== null && value < 0) {
        sink.error([...seriesPath, "values", key], `Value ${quote(valueId(entry.id, key))} is ${signedText(value)} in the definition, but stacked bars need numbers of at least 0.`, "Use side-by-side bars for numbers below 0.");
      }
    }
  });
  if (plot.delta && (plot.kind !== "bar" || plot.stacked || !roles.has("before") || !roles.has("after"))) {
    sink.error([...path, "delta"], '"delta" needs bars side by side and a series with each of the roles "before" and "after".', 'Give one series "role": "before" and one "role": "after", or remove "delta".');
  }
}

function checkStructure(model: ChartModel, scene: ChartScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    if (model.typeOf(duplicate.id) === "value") continue;
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: tiles, the plot, its series, categories and thresholds together. Rename one of the two.");
  }
  if (scene.tiles.length === 0 && !scene.plot) {
    sink.error([], "A chart needs at least one tile or a plot.", 'Add a "plot", or at least one tile.');
  }
  checkTiles(scene, sink);
  checkPlot(model, scene, sink);
}

function checkValuesKeys(model: ChartModel, step: ChartStep, index: number, sink: IssueSink): void {
  const entries = Object.entries(step.values ?? {});
  const path: PathPart[] = ["steps", index, "values"];
  limit(sink, path, entries.length, CHART_LIMITS.values, 'entries in "values"', "Change fewer numbers in one step: one comparison per step reads best.");
  const example = exampleValue(model);
  for (const [id] of entries) {
    if (model.valueOf.has(id) || model.tileOf.has(id)) continue;
    const type = model.typeOf(id);
    if (type !== undefined) {
      const sample = type === "series" ? (model.categories[0] ? valueId(id, model.categories[0].id) : example) : type === "category" ? (model.series[0] ? valueId(model.series[0].id, id) : example) : example;
      sink.error([...path, id], `${quote(id)} is ${article(type)}. "values" takes value ids and tile ids.`, `Write "<series>.<category>", for example ${quote(sample)}.`);
      continue;
    }
    const guess = didYouMean(id, [...model.valueOf.keys(), ...model.tileOf.keys()]);
    sink.error([...path, id], `No value or tile with id ${quote(id)}.`, `${guess ? `${guess} ` : ""}Value ids are "<series>.<category>", for example ${quote(example)}.`);
  }
}

function checkStepNumbers(model: ChartModel, step: ChartStep, index: number, prev: ChartState, cur: ChartState, sink: IssueSink): void {
  const path: PathPart[] = ["steps", index, "values"];
  for (const [id, value] of Object.entries(step.values ?? {})) {
    if (!model.valueOf.has(id) && !model.tileOf.has(id)) continue;
    const before = numberAt(prev.lasting, id);
    const after = numberAt(cur.lasting, id);
    if (model.stacked && model.valueOf.has(id) && after !== null && after < 0) {
      sink.error([...path, id], `Value ${quote(id)} is ${signedText(after)} at step ${String(index)}, but stacked bars need numbers of at least 0.`, "Use side-by-side bars for numbers below 0.");
    }
    if (before === after) {
      const what = after === null ? "no number" : `the number ${signedText(after)}`;
      sink.warn([...path, id], `${quote(id)} already has ${what} here, so this entry changes nothing${value === null ? ": null returns it to its definition" : ""}.`, "Remove the entry, or give the number it changes to.");
    }
  }
}

function checkStack(model: ChartModel, scene: ChartScene, states: readonly ChartState[], sink: IssueSink): void {
  if (!model.stacked || model.series.length < 2) return;
  const series = model.series.map((entry) => entry.id);
  let reported = new Set<string>();
  states.forEach((state) => {
    const now = new Set<string>();
    for (let lower = 0; lower < series.length; lower++) {
      const low = series[lower] as string;
      if (state.objects.get(low)?.hidden !== true) continue;
      for (let upper = lower + 1; upper < series.length; upper++) {
        const high = series[upper] as string;
        if (state.objects.get(high)?.hidden !== false) continue;
        const key = `${low}\u0000${high}`;
        now.add(key);
        if (reported.has(key)) continue;
        const index = state.index;
        const step = index >= 0 ? scene.steps[index] : undefined;
        const shownAt = step?.show?.indexOf(high) ?? -1;
        const hiddenAt = step?.hide?.indexOf(low) ?? -1;
        const path: PathPart[] = index < 0 ? ["plot", "series", upper, "hidden"] : shownAt >= 0 ? ["steps", index, "show", shownAt] : hiddenAt >= 0 ? ["steps", index, "hide", hiddenAt] : ["steps", index];
        sink.error(path, `Series ${quote(low)} is hidden ${stepWord(index)}, but ${quote(high)}, stacked above it, is ${state.drawn.has(high) ? "drawn" : "not hidden"}.`, `On a stacked plot, series appear from the bottom up. Put ${quote(low)} after ${quote(high)} in "series", or show both at the same step.`);
      }
    }
    reported = now;
  });
}

function checkRange(model: ChartModel, scene: ChartScene, sink: IssueSink): void {
  if (!model.plot || valueRange(model, scene) !== null) return;
  const numbered = model.thresholds.length > 0 || foldNumbers(model, scene).some((lasting) => model.values.some((value) => numberAt(lasting, value.id) !== null));
  if (numbered) sink.error(["plot"], "All values and thresholds are 0, so the axis has no range.", "Give at least one value or threshold a number other than 0, or show the numbers as tiles.");
  else sink.error(["plot"], "No value or threshold has a number, so the axis has no range.", 'Give the values numbers in "series", or show the numbers as tiles.');
}

const NAMING = ["focus", "pulse", "camera"] as const;

function checkDrawnValues(model: ChartModel, step: ChartStep, index: number, cur: ChartState, drawnAt: (id: string) => number[], sink: IssueSink): ChartStep {
  const without = new Set<string>();
  const report = (path: PathPart[], id: string) => {
    if (!model.valueOf.has(id) || numberAt(cur.lasting, id) !== null) return false;
    const steps = drawnAt(id);
    const hint = steps.length > 0 ? `It is drawn at ${formatSteps(steps)}, where it has a number. Name it there, or give it a number with "values" at this step.` : 'It has no number at any step. Give it a number with "values" first, or name its series or its category instead.';
    sink.error(path, `Value ${quote(id)} has no number at step ${String(index)}.`, hint);
    without.add(id);
    return true;
  };
  for (const field of NAMING) {
    const list = step[field];
    if (!Array.isArray(list)) continue;
    list.forEach((id, i) => report(["steps", index, field, i], id));
  }
  (step.callout ?? []).forEach((callout, i) => report(["steps", index, "callout", i, "at"], callout.at));
  if (without.size === 0) return step;
  const keep = (list: string[] | undefined) => list?.filter((id) => !without.has(id));
  const filtered: ChartStep = { ...step };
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
  return filtered;
}

export function checkChart(_input: ChartSceneInput, scene: ChartScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new ChartModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  scene.steps.forEach((step, index) => checkValuesKeys(model, step, index, sink));
  if (sink.errors.length > 0) return;
  checkRange(model, scene, sink);
  const machine = new StepMachine(model.index, scene.steps, chartHooks(model));
  const refs = machine.refs(sink);
  checkStack(model, scene, machine.states, sink);
  scene.steps.forEach((step, index) => {
    const cur = machine.state(index);
    const filtered = checkDrawnValues(model, step, index, cur, (id) => refs.drawnSteps(id), sink);
    refs.checkCommon(index, filtered);
    checkStepNumbers(model, step, index, machine.state(index - 1), cur, sink);
  });
}
