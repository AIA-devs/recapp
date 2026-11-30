import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import { quote } from "../../core/words.js";
import type { RulerEngine } from "./engine.js";
import { gapFacts, pinFacts, refOf, windowFacts } from "./facts.js";
import type { RulerFrame } from "./frame.js";
import { toDer, type RulerModel } from "./model.js";
import { authorText, convertedText, roundedNumber } from "./numbers.js";
import type { RulerState } from "./state.js";

const EPSILON = 1e-9;

function definitionOf(model: RulerModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const def = model.scaleDef(id) ?? model.rateDef(id) ?? model.windowDef(id) ?? model.pinDef(id) ?? model.gapDef(id);
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (def?.note !== undefined) out.note = def.note;
  if (def?.ref !== undefined) out.ref = def.ref;
  if (def?.data !== undefined) out.data = def.data;
  return out;
}

export function sideOfRef(model: RulerModel, r: number): "left" | "right" | null {
  return r < model.reference.from - EPSILON ? "left" : r > model.reference.to + EPSILON ? "right" : null;
}

function windowRefs(model: RulerModel, state: RulerState, id: string): { lo: number; hi: number } | null {
  const def = model.windowDef(id);
  const pos = state.lasting.windows.get(id);
  if (!def || !pos) return null;
  const m = model.mapping(state.lasting.rate);
  return { lo: refOf(model, m, def.scale, pos.from), hi: refOf(model, m, def.scale, pos.to) };
}

function pinRef(model: RulerModel, state: RulerState, id: string): number | null {
  const def = model.pinDef(id);
  const at = state.lasting.pins.get(id);
  return def && at !== undefined ? refOf(model, model.mapping(state.lasting.rate), def.scale, at) : null;
}

function holders(model: RulerModel, state: RulerState, drawn: ReadonlySet<string>, pin: string): string[] {
  const r = pinRef(model, state, pin);
  if (r === null) return [];
  return model.windows.filter((id) => {
    const span = windowRefs(model, state, id);
    return drawn.has(id) && span !== null && r >= span.lo - EPSILON && r <= span.hi + EPSILON;
  });
}

function scaleFacts(model: RulerModel, id: string, at: SelectionAt, state: RulerState): ItemFacts {
  const m = model.mapping(state.lasting.rate);
  const reference = id === model.reference.id;
  const def = model.scaleDef(id);
  const unit = def?.unit ?? "";
  const from = reference ? model.reference.from : toDer(m, model.reference.from);
  const to = reference ? model.reference.to : toDer(m, model.reference.to);
  const relations: Relation[] = [];
  for (const part of [...model.windows, ...model.pins]) if (model.scaleOf(part) === id && at.drawn.has(part)) relations.push({ role: "contains", id: part, label: at.label(part) });
  const inline = reference
    ? [`Reference scale in ${unit}, from ${authorText(from)} to ${authorText(to)}.`]
    : [`Derived scale in ${unit}; ${authorText(model.derived.align.derived)} lies under ${authorText(model.derived.align.reference)} ${model.reference.unit}.`, `At this step it runs from ${convertedText(from)} to ${convertedText(to)}.`];
  inline.push(`Rate in effect: ${at.label(state.lasting.rate)}.`);
  const extra: Record<string, unknown> = { role: reference ? "reference" : "derived", unit, from: reference ? from : roundedNumber(from), to: reference ? to : roundedNumber(to), rate: state.lasting.rate };
  return { type: "scale", noun: "Scale", ...definitionOf(model, id), extra, relations, inline };
}

function rateFacts(model: RulerModel, id: string): ItemFacts | undefined {
  const def = model.rateDef(id);
  if (!def) return undefined;
  return {
    type: "rate",
    noun: "Rate",
    ...definitionOf(model, id),
    extra: { reference: def.reference, derived: def.derived },
    relations: [],
    inline: [`In effect: ${authorText(def.reference)} ${model.reference.unit} matches ${authorText(def.derived)} ${model.derived.unit}.`],
  };
}

function windowItem(model: RulerModel, id: string, at: SelectionAt, state: RulerState): ItemFacts | undefined {
  const facts = windowFacts(model, id, state.lasting);
  const def = model.windowDef(id);
  if (!facts || !def) return undefined;
  const span = windowRefs(model, state, id);
  const previous = at.step >= 0 && state.lasting.named.includes(id) ? model.lasting(at.step - 1).windows.get(id) : undefined;
  const relations: Relation[] = [{ role: "on", id: def.scale, label: at.label(def.scale) }];
  for (const pin of model.pins) if (at.drawn.has(pin) && holders(model, state, at.drawn, pin).includes(id)) relations.push({ role: "holds", id: pin, label: at.label(pin) });
  const extra: Record<string, unknown> = {
    scale: def.scale,
    from: facts.from,
    to: facts.to,
    length: facts.length,
    projected: { scale: facts.other.scale, from: roundedNumber(facts.other.from), to: roundedNumber(facts.other.to), length: roundedNumber(facts.other.length) },
  };
  if (previous) extra["previous"] = { from: previous.from, to: previous.to };
  const inline = [
    `On ${quote(at.label(def.scale))} from ${authorText(facts.from)} to ${authorText(facts.to)}: ${facts.ownText}.`,
    `On ${quote(at.label(facts.other.scale))} from ${convertedText(facts.other.from)} to ${convertedText(facts.other.to)}: ${facts.projectedText}.`,
  ];
  if (previous) inline.push(`Before this step: from ${authorText(previous.from)} to ${authorText(previous.to)}.`);
  if (span && sideOfRef(model, span.lo) === "left") inline.push("Beyond the left end of the ruler.");
  if (span && sideOfRef(model, span.hi) === "right") inline.push("Beyond the right end of the ruler.");
  return { type: "window", noun: "Window", ...definitionOf(model, id), extra, relations, inline };
}

function pinItem(model: RulerModel, id: string, at: SelectionAt, state: RulerState): ItemFacts | undefined {
  const facts = pinFacts(model, id, state.lasting);
  const def = model.pinDef(id);
  if (!facts || !def) return undefined;
  const r = pinRef(model, state, id);
  const outside = r === null ? null : sideOfRef(model, r);
  const previous = at.step >= 0 && state.lasting.named.includes(id) ? model.lasting(at.step - 1).pins.get(id) : undefined;
  const relations: Relation[] = [{ role: "on", id: def.scale, label: at.label(def.scale) }];
  for (const window of holders(model, state, at.drawn, id)) relations.push({ role: "within", id: window, label: at.label(window) });
  for (const gap of model.gaps) {
    const g = model.gapDef(gap);
    if (!g || !at.drawn.has(gap) || (g.from !== id && g.to !== id)) continue;
    const other = g.from === id ? g.to : g.from;
    relations.push({ role: "measured-to", id: other, label: at.label(other), via: gap, viaLabel: at.label(gap) });
  }
  const extra: Record<string, unknown> = { scale: def.scale, at: facts.at, projected: { scale: facts.other.scale, at: roundedNumber(facts.other.at) }, outside };
  if (previous !== undefined) extra["previous"] = { at: previous };
  const inline = [`On ${quote(at.label(def.scale))} at ${authorText(facts.at)}; on ${quote(at.label(facts.other.scale))} at ${facts.readoutText}.`];
  if (previous !== undefined) inline.push(`Before this step: at ${authorText(previous)}.`);
  if (outside !== null) inline.push(`Beyond the ${outside} end of the ruler.`);
  return { type: "pin", noun: "Pin", ...definitionOf(model, id), extra, relations, inline };
}

function gapItem(model: RulerModel, id: string, at: SelectionAt, state: RulerState): ItemFacts | undefined {
  const facts = gapFacts(model, id, state.lasting);
  if (!facts) return undefined;
  const relations: Relation[] = [
    { role: "from", id: facts.from, label: at.label(facts.from) },
    { role: "to", id: facts.to, label: at.label(facts.to) },
  ];
  return {
    type: "gap",
    noun: "Gap",
    ...definitionOf(model, id),
    extra: { from: facts.from, to: facts.to, length: facts.lengths },
    relations,
    inline: [`From ${quote(at.label(facts.from))} to ${quote(at.label(facts.to))}: ${facts.measures[0]} · ${facts.measures[1]}.`],
  };
}

export function rulerSelection(engine: RulerEngine): SelectionSource<RulerFrame> {
  const model = engine.model;
  const labelOf = (id: string, state: AnyState): string => {
    const own = state.objects.get(id)?.label;
    if (own !== null && own !== undefined) return own;
    const gap = model.gapDef(id);
    if (!gap) return id;
    return `${state.objects.get(gap.from)?.label ?? gap.from} → ${state.objects.get(gap.to)?.label ?? gap.to}`;
  };
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => [...model.scales, ...model.rates, ...model.windows, ...model.pins, ...model.gaps].filter((id) => drawn.has(id)),
    label: labelOf,
    facts: (id, at) => {
      const state = at.state as RulerState;
      switch (model.typeOf(id)) {
        case "scale":
          return scaleFacts(model, id, at, state);
        case "rate":
          return rateFacts(model, id);
        case "window":
          return windowItem(model, id, at, state);
        case "pin":
          return pinItem(model, id, at, state);
        case "gap":
          return gapItem(model, id, at, state);
        default:
          return undefined;
      }
    },
  };
}
