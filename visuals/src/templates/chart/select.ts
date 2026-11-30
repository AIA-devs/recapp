import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import { quote } from "../../core/words.js";
import type { ChartEngine } from "./engine.js";
import { drawnMark, pillLook, type ChartFrame } from "./frame.js";
import { valueId, type ChartModel } from "./model.js";
import { changeOf, plainText, verdictOf, withUnit } from "./numbers.js";
import { numberAt, type ChartState } from "./state.js";

function stateLabel(state: AnyState, id: string): string {
  return state.objects.get(id)?.label ?? id;
}

export function chartLabel(model: ChartModel, id: string, state: AnyState): string {
  const value = model.valueOf.get(id);
  if (value) return `${stateLabel(state, value.series)}, ${stateLabel(state, value.category)}`;
  return stateLabel(state, id);
}

function definitionOf(model: ChartModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.definitionOf(id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function inChart(model: ChartModel, at: SelectionAt): string[] {
  return model.plot ? [`in chart ${quote(at.label(model.plot.id))}`] : [];
}

function numberWords(value: number | null, unit: string | null): string {
  return value === null ? "no value" : withUnit(plainText(value), unit);
}

function tileFacts(model: ChartModel, id: string, state: ChartState): ItemFacts | undefined {
  const tile = model.tileOf.get(id);
  if (!tile) return undefined;
  const unit = tile.unit ?? null;
  const value = numberAt(state.lasting, id) ?? tile.value;
  const shown = withUnit(plainText(value), unit);
  const extra: Record<string, unknown> = { value, unit, before: tile.before ?? null, better: tile.better ?? null, delta: tile.before === undefined ? null : pillLook(tile.before, value, unit, tile.better ?? null).text };
  const change = state.moment.changed.get(id);
  if (change) extra["previous"] = change.previous;
  let first = `${shown}.`;
  if (tile.before !== undefined) {
    const difference = changeOf(tile.before, value, unit);
    const verdict = verdictOf(difference, tile.better ?? null);
    const from = withUnit(plainText(tile.before), unit);
    first = difference.sign === 0 ? `${shown}, from ${from}: no change.` : `${shown}, from ${from}: ${difference.text}${verdict === "improvement" ? ", an improvement" : verdict === "regression" ? ", a regression" : ""}.`;
  }
  const lead = [first];
  if (change) lead.push(`Before this step: ${withUnit(plainText(change.previous), unit)}.`);
  return { type: "tile", noun: "Tile", ...definitionOf(model, id), extra, lead, relations: [] };
}

function plotFacts(model: ChartModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const plot = model.plot;
  if (!plot || plot.id !== id) return undefined;
  const horizontal = model.horizontal;
  const stacked = model.stacked;
  const words = [plot.kind === "line" ? "Line chart" : stacked ? "Stacked bar chart" : "Bar chart"];
  if (horizontal) words.push("horizontal");
  if (plot.unit !== undefined) words.push(`values in ${plot.unit}`);
  const relations: Relation[] = [];
  const groups: string[] = [];
  const add = (ids: readonly string[], noun: string) => {
    const drawn = ids.filter((part) => at.drawn.has(part));
    for (const part of drawn) relations.push({ role: "contains", id: part, label: at.label(part) });
    if (drawn.length > 0) groups.push(`${noun} ${drawn.map((part) => at.label(part)).join(", ")}`);
  };
  add(model.series.map((entry) => entry.id), "series");
  add(model.categories.map((entry) => entry.id), "categories");
  add(model.thresholds.map((entry) => entry.id), "thresholds");
  return {
    type: "plot",
    noun: "Chart",
    ...definitionOf(model, id),
    extra: { kind: plot.kind, stacked, horizontal, delta: plot.delta, unit: plot.unit ?? null },
    lead: [words.join(", ")],
    told: ["contains"],
    relations,
    sentences: groups.length > 0 ? [`Contains: ${groups.join("; ")}.`] : [],
  };
}

function seriesFacts(model: ChartModel, id: string, at: SelectionAt, state: ChartState): ItemFacts | undefined {
  const series = model.seriesById(id);
  const plot = model.plot;
  if (!series || !plot) return undefined;
  const values: Record<string, number | null> = {};
  const words: string[] = [];
  for (const category of model.categories) {
    const number = numberAt(state.lasting, valueId(id, category.id));
    values[category.id] = number;
    words.push(`${at.label(category.id)} ${numberWords(number, model.unit)}`);
  }
  return {
    type: "series",
    noun: "Series",
    ...definitionOf(model, id),
    extra: { role: series.role ?? null, values },
    where: inChart(model, at),
    lead: series.role ? [`Role: ${series.role}`] : [],
    told: ["series-of"],
    relations: at.drawn.has(plot.id) ? [{ role: "series-of", id: plot.id, label: at.label(plot.id) }] : [],
    sentences: words.length > 0 ? [`Values: ${words.join(", ")}.`] : [],
  };
}

function categoryFacts(model: ChartModel, id: string, at: SelectionAt, state: ChartState): ItemFacts | undefined {
  const plot = model.plot;
  if (!model.categoryById(id) || !plot) return undefined;
  const values: Record<string, number | null> = {};
  const words: string[] = [];
  for (const series of model.series) {
    const number = numberAt(state.lasting, valueId(series.id, id));
    values[series.id] = number;
    words.push(`${at.label(series.id)} ${numberWords(number, model.unit)}`);
  }
  return {
    type: "category",
    noun: "Category",
    ...definitionOf(model, id),
    extra: { values },
    where: inChart(model, at),
    told: ["category-of"],
    relations: at.drawn.has(plot.id) ? [{ role: "category-of", id: plot.id, label: at.label(plot.id) }] : [],
    sentences: words.length > 0 ? [`Values: ${words.join(", ")}.`] : [],
  };
}

function valueFacts(model: ChartModel, id: string, at: SelectionAt, state: ChartState): ItemFacts | undefined {
  const info = model.valueOf.get(id);
  const number = numberAt(state.lasting, id);
  if (!info || number === null) return undefined;
  const unit = model.unit;
  const extra: Record<string, unknown> = { series: info.series, category: info.category, value: number };
  const lead = [`${withUnit(plainText(number), unit)}.`];
  const change = state.moment.changed.get(id);
  if (change) {
    extra["previous"] = change.previous;
    lead.push(`Before this step: ${withUnit(plainText(change.previous), unit)}.`);
  }
  const pair = model.delta;
  if (pair && pair.after === info.series) {
    const before = valueId(pair.before, info.category);
    const old = numberAt(state.lasting, before);
    const text = state.drawn.has(before) && state.drawn.has(id) && old !== null ? pillLook(old, number, unit, null).text : null;
    extra["delta"] = text;
    if (text !== null) lead.push(`Change from before: ${text}.`);
  }
  extra["unit"] = unit;
  const relations: Relation[] = [];
  if (at.drawn.has(info.series)) relations.push({ role: "value-of", id: info.series, label: at.label(info.series) });
  if (at.drawn.has(info.category)) relations.push({ role: "value-of", id: info.category, label: at.label(info.category) });
  if (!model.stacked) {
    for (const threshold of model.thresholds) {
      if (!at.drawn.has(threshold.id) || threshold.value === number) continue;
      relations.push({ role: threshold.value < number ? "above" : "below", id: threshold.id, label: at.label(threshold.id) });
    }
  }
  return {
    type: "value",
    noun: "Value",
    extra,
    where: [`in series ${quote(at.label(info.series))} and category ${quote(at.label(info.category))}`],
    lead,
    told: ["value-of"],
    mark: drawnMark(model, state, id),
    relations,
  };
}

function thresholdFacts(model: ChartModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const threshold = model.thresholdById(id);
  const plot = model.plot;
  if (!threshold || !plot) return undefined;
  return {
    type: "threshold",
    noun: "Threshold",
    ...definitionOf(model, id),
    extra: { value: threshold.value, unit: model.unit },
    where: inChart(model, at),
    lead: [`At ${withUnit(plainText(threshold.value), model.unit)}`],
    told: ["inside"],
    relations: at.drawn.has(plot.id) ? [{ role: "inside", id: plot.id, label: at.label(plot.id) }] : [],
  };
}

export function chartOrder(model: ChartModel, drawn: ReadonlySet<string>): string[] {
  const ids = [...model.tiles.map((tile) => tile.id), ...(model.plot ? [model.plot.id] : []), ...model.series.map((entry) => entry.id), ...model.categories.map((entry) => entry.id), ...model.thresholds.map((entry) => entry.id)];
  return ids.filter((id) => drawn.has(id));
}

export function chartSelection(engine: ChartEngine): SelectionSource<ChartFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => chartOrder(model, drawn),
    label: (id, state) => chartLabel(model, id, state),
    facts: (id, at) => {
      const state = at.state as ChartState;
      switch (model.typeOf(id)) {
        case "tile":
          return tileFacts(model, id, state);
        case "plot":
          return plotFacts(model, id, at);
        case "series":
          return seriesFacts(model, id, at, state);
        case "category":
          return categoryFacts(model, id, at, state);
        case "value":
          return valueFacts(model, id, at, state);
        case "threshold":
          return thresholdFacts(model, id, at);
        default:
          return undefined;
      }
    },
  };
}
