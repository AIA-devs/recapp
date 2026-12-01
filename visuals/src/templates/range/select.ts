import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import { quote } from "../../core/words.js";
import type { RangeEngine } from "./engine.js";
import type { RangeFrame } from "./frame.js";
import { placeOf, type RangeModel } from "./model.js";
import { compare, signedText, tileNumberText, withinText, withUnit } from "./numbers.js";
import { drainedIds, filledFrom, SIDE_LIST, tileNumberAt, type RangeState } from "./state.js";

export function rangeLabel(model: RangeModel, id: string, state: AnyState): string {
  const own = state.objects.get(id)?.label;
  if (own !== null && own !== undefined) return own;
  const band = model.bandOf(id);
  return band ? `${signedText(band.from)} to ${signedText(band.to)}` : id;
}

function definitionOf(model: RangeModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.definitionOf(id) as { note?: string; ref?: ItemFacts["ref"]; data?: ItemFacts["data"] } | undefined;
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function drainedMap(state: RangeState): Record<string, string> {
  const out: Record<string, string> = {};
  for (const side of SIDE_LIST) {
    const tile = state.lasting.drains[side];
    if (tile !== null) out[side] = tile;
  }
  return out;
}

function plotFacts(model: RangeModel, at: SelectionAt, state: RangeState): ItemFacts {
  const plot = model.plot;
  const axisUnit = plot.axis.unit ?? null;
  const quantityUnit = plot.quantity.unit ?? null;
  const cursor = state.lasting.cursor;
  const lead: string[] = [];
  const sentences: string[] = [];
  if (plot.cursor && cursor !== null) {
    lead.push(`Cursor ${quote(plot.cursor.label)} at ${withUnit(signedText(cursor), axisUnit)}`);
    if (plot.active !== undefined) lead.push(`${plot.active} at the cursor: ${withUnit(signedText(model.activeValue(cursor)), quantityUnit)}`);
  }
  if (plot.sides) sentences.push(`Below the cursor: ${plot.sides.below}. Above: ${plot.sides.above}`);
  const drained = drainedMap(state);
  const parts = SIDE_LIST.filter((side) => drained[side] !== undefined).map((side) => `${side} into ${quote(at.label(drained[side] as string))}`);
  if (parts.length > 0) sentences.push(`Drained: ${parts.join(", ")}`);
  const relations: Relation[] = model.bands.filter((band) => at.drawn.has(band.id)).map((band) => ({ role: "contains", id: band.id, label: at.label(band.id) }));
  return {
    type: "plot",
    noun: "Plot",
    ...definitionOf(model, plot.id),
    extra: {
      axis: { label: plot.axis.label, unit: axisUnit, from: plot.axis.from, to: plot.axis.to },
      quantity: { label: plot.quantity.label, unit: quantityUnit },
      cursor: plot.cursor && cursor !== null ? { at: cursor, label: plot.cursor.label } : null,
      active: plot.active !== undefined && cursor !== null ? model.activeValue(cursor) : null,
      drained,
    },
    where: [`${plot.quantity.label} over ${plot.axis.label}, from ${signedText(plot.axis.from)} to ${withUnit(signedText(plot.axis.to), axisUnit)}`],
    lead,
    relations,
    sentences,
  };
}

function bandFacts(model: RangeModel, id: string, at: SelectionAt, state: RangeState): ItemFacts | undefined {
  const band = model.bandOf(id);
  if (!band) return undefined;
  const plot = model.plot;
  const cursor = state.lasting.cursor;
  const side = cursor === null ? null : placeOf(band, cursor);
  const drained = drainedIds(model, state.lasting).has(id);
  const unit = plot.quantity.unit ?? null;
  const into = drained && side !== null && side !== "at" ? state.lasting.drains[side] : null;
  const lead: string[] = [];
  if (side !== null) {
    const words = side === "at" ? "" : plot.sides?.[side];
    lead.push(side === "at" ? "At the cursor" : `${side === "below" ? "Below" : "Above"} the cursor${words ? `: ${words}` : ""}`);
  }
  if (into !== null) lead.push(`Drained into ${quote(at.label(into))}`);
  const relations: Relation[] = [];
  if (at.drawn.has(plot.id)) relations.push({ role: "inside", id: plot.id, label: at.label(plot.id) });
  if (into !== null && at.drawn.has(into)) relations.push({ role: "drained-into", id: into, label: at.label(into) });
  return {
    type: "band",
    noun: "Band",
    ...definitionOf(model, id),
    extra: { from: band.from, to: band.to, value: band.value, unit, side, drained },
    where: [`in ${quote(at.label(plot.id))}: ${withUnit(signedText(band.value), unit)} from ${signedText(band.from)} to ${withUnit(signedText(band.to), plot.axis.unit ?? null)}`],
    lead,
    told: ["inside", "drained-into"],
    relations,
  };
}

function tileFacts(model: RangeModel, id: string, state: RangeState): ItemFacts | undefined {
  const tile = model.tileOf(id);
  if (!tile) return undefined;
  const number = tileNumberAt(model, state.lasting, id);
  const from = filledFrom(state.lasting, id);
  const unit = tile.unit ?? null;
  return {
    type: "tile",
    noun: "Tile",
    ...definitionOf(model, id),
    extra: { value: number, unit, filledFrom: from },
    where: [number === null ? "not filled yet" : withUnit(tileNumberText(number), unit)],
    lead: from === null ? [] : [`Filled by draining the side ${from} the cursor`],
    relations: [],
  };
}

function comparisonFacts(model: RangeModel, id: string, at: SelectionAt, state: RangeState): ItemFacts | undefined {
  const row = model.comparisonOf(id);
  if (!row) return undefined;
  const a = tileNumberAt(model, state.lasting, row.a);
  const b = tileNumberAt(model, state.lasting, row.b);
  const unit = model.tileOf(row.b)?.unit ?? null;
  const result = compare(a, b, row.within, row.relative, unit);
  const shown = (tile: string, value: typeof a) => `${at.label(tile)} ${tileNumberText(value)}`;
  const missing = typeof a !== "number" ? row.a : row.b;
  let verdict: string;
  if (result === null) verdict = `Not compared at this step: ${quote(at.label(missing))} has no number`;
  else if (result.holds) verdict = result.difference === null ? "Holds: both are 0" : `Holds: they differ by ${result.difference}`;
  else verdict = result.difference === null ? `Does not hold: ${quote(at.label(row.b))} is 0` : `Does not hold: they differ by ${result.difference}`;
  const relations: Relation[] = [row.a, row.b].filter((tile) => at.drawn.has(tile)).map((tile) => ({ role: "compares", id: tile, label: at.label(tile) }));
  return {
    type: "comparison",
    noun: "Comparison",
    ...definitionOf(model, id),
    extra: { a: row.a, b: row.b, within: row.within, relative: row.relative, holds: result === null ? null : result.holds, difference: result?.difference ?? null },
    where: [`${shown(row.a, a)} ≈ ${shown(row.b, b)}, ${withinText(row.within, row.relative, unit)}`],
    lead: [verdict],
    told: ["compares"],
    relations,
  };
}

function ghostFacts(model: RangeModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const ghost = model.ghostOf(id);
  if (!ghost) return undefined;
  return {
    type: "ghost",
    noun: "Ghost",
    ...definitionOf(model, id),
    extra: { of: ghost.of },
    where: [`beside tile ${quote(at.label(ghost.of))}: what would have happened otherwise, not what happened`],
    told: ["beside"],
    relations: at.drawn.has(ghost.of) ? [{ role: "beside", id: ghost.of, label: at.label(ghost.of) }] : [],
  };
}

export function rangeOrder(model: RangeModel, drawn: ReadonlySet<string>): string[] {
  const ids = [...model.tiles.map((tile) => tile.id), ...model.comparisons.map((row) => row.id), model.plot.id, ...model.bands.map((band) => band.id), ...model.ghosts.map((ghost) => ghost.id)];
  return ids.filter((id) => drawn.has(id));
}

export function rangeSelection(engine: RangeEngine): SelectionSource<RangeFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => rangeOrder(model, drawn),
    label: (id, state) => rangeLabel(model, id, state),
    facts: (id, at) => {
      const state = at.state as RangeState;
      switch (model.typeOf(id)) {
        case "plot":
          return plotFacts(model, at, state);
        case "band":
          return bandFacts(model, id, at, state);
        case "tile":
          return tileFacts(model, id, state);
        case "comparison":
          return comparisonFacts(model, id, at, state);
        case "ghost":
          return ghostFacts(model, id, at);
        default:
          return undefined;
      }
    },
  };
}
