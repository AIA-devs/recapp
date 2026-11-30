import { checkObjectFields, checkStepCount, countLimit, warnLength, type Limit } from "../../core/check-common.js";
import type { IssueSink, PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { article, didYouMean, numberText, quote } from "../../core/words.js";
import { RULER_LIMITS } from "./limits.js";
import { RulerModel, type RulerLasting, type RulerObject, type RulerType } from "./model.js";
import { tickCount } from "./numbers.js";
import type { RulerSceneInput } from "./schema.js";
import { rulerHooks } from "./state.js";
import type { PlacePatch, RulerScene, RulerStep, Subunit } from "./types.js";

function listOf(ids: readonly string[]): string {
  return ids.length > 0 ? ids.join(", ") : "none";
}

function plain(value: number): string {
  return numberText(value);
}

function checkScale(sink: IssueSink, field: "reference" | "derived", unit: string, subunit: Subunit | undefined): void {
  warnLength(sink, [field, "unit"], unit, RULER_LIMITS.unit as Limit, "The unit");
  if (!subunit) return;
  warnLength(sink, [field, "subunit", "unit"], subunit.unit, RULER_LIMITS.unit as Limit, "The subunit");
  if (!(subunit.per > 1)) sink.error([field, "subunit", "per"], '"subunit.per" must be greater than 1.', "Write how many subunits make one unit, such as 60 minutes in an hour.");
}

function suggestedTick(range: number): string {
  const raw = range / (RULER_LIMITS.ticks.hard.max - 1);
  const digits = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
  return plain(Math.ceil(raw / digits - 1e-9) * digits);
}

function checkReference(scene: RulerScene, sink: IssueSink): void {
  const { from, to, tick } = scene.reference;
  checkScale(sink, "reference", scene.reference.unit, scene.reference.subunit);
  checkScale(sink, "derived", scene.derived.unit, scene.derived.subunit);
  if (!(from < to)) {
    sink.error(["reference", "from"], `The reference scale runs from ${plain(from)} to ${plain(to)}.`, 'Write the smaller number in "from".');
    return;
  }
  if (tick === undefined) return;
  if (!(tick > 0)) {
    sink.error(["reference", "tick"], `"tick" ${plain(tick)} is not positive.`, 'Write a positive distance between ticks, or leave "tick" out.');
    return;
  }
  const count = tickCount(from, to, tick);
  const { hard, recommended } = RULER_LIMITS.ticks;
  if (count > hard.max) {
    sink.error(["reference", "tick"], `"tick" ${plain(tick)} gives ${String(count)} ticks on a ruler from ${plain(from)} to ${plain(to)}.`, `Use a tick step of at least ${suggestedTick(to - from)}, or leave "tick" out.`);
  } else if (count < hard.min) {
    sink.error(["reference", "tick"], `"tick" ${plain(tick)} gives ${String(count)} tick${count === 1 ? "" : "s"} on a ruler from ${plain(from)} to ${plain(to)}.`, `Use a tick step of at most ${plain(to - from)}, or leave "tick" out.`);
  } else if (count < recommended.min || count > recommended.max) {
    sink.warn(["reference", "tick"], `"tick" ${plain(tick)} gives ${String(count)} ticks; ${String(recommended.min)} to ${String(recommended.max)} read best.`, 'Choose another step, or leave "tick" out.');
  }
}

function checkStructure(model: RulerModel, scene: RulerScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${duplicate.first.join(".")}.`, "Ids are unique in the whole scene: the two scales, rates, windows, pins and gaps together. Rename one of the two.");
  }
  countLimit(sink, ["rates"], scene.rates.length, RULER_LIMITS.rates, "rates", "Keep the rate the work assumed and the one it found.");
  countLimit(sink, ["windows"], scene.windows.length, RULER_LIMITS.windows, "windows", "Keep the windows the story names, or split the picture into two scenes.");
  countLimit(sink, ["pins"], scene.pins.length, RULER_LIMITS.pins, "pins", "Keep the positions the story names.");
  countLimit(sink, ["gaps"], scene.gaps.length, RULER_LIMITS.gaps, "gaps", "Keep the distances the story names.");
  const readouts = scene.pins.filter((pin) => pin.readout).length;
  if (readouts > RULER_LIMITS.readouts.recommended) sink.warn(["pins"], `${String(readouts)} pins have a readout; up to ${String(RULER_LIMITS.readouts.recommended)} reads best.`, 'Give "readout" only to the pins whose position the narration says.');
  checkObjectFields(sink, ["reference"], scene.reference);
  checkObjectFields(sink, ["derived"], scene.derived);
  scene.rates.forEach((rate, i) => {
    checkObjectFields(sink, ["rates", i], rate);
    warnLength(sink, ["rates", i, "label"], rate.label, RULER_LIMITS.rateLabel, "The rate's label");
    for (const field of ["reference", "derived"] as const) {
      if (!(rate[field] > 0)) sink.error(["rates", i, field], `Rate ${quote(rate.id)} has ${quote(field)} ${plain(rate[field])}.`, 'Both numbers are positive: "reference" units of the top scale match "derived" units of the bottom one.');
    }
  });
  const scales = model.scales;
  const wrongScale = (kind: string, id: string, scale: string, path: PathPart[]) => {
    if (!model.isScale(scale)) sink.error(path, `${kind} ${quote(id)} is on ${quote(scale)}, which is not a scale.`, `Use ${quote(scales[0])} or ${quote(scales[1])}.`);
  };
  scene.windows.forEach((window, i) => {
    checkObjectFields(sink, ["windows", i], window);
    wrongScale("Window", window.id, window.scale, ["windows", i, "scale"]);
  });
  scene.pins.forEach((pin, i) => {
    checkObjectFields(sink, ["pins", i], pin);
    wrongScale("Pin", pin.id, pin.scale, ["pins", i, "scale"]);
  });
  scene.gaps.forEach((gap, i) => {
    checkObjectFields(sink, ["gaps", i], gap);
    const ends = [gap.from, gap.to];
    ends.forEach((end, e) => {
      const field = e === 0 ? "from" : "to";
      const type = model.typeOf(end);
      if (type === "pin") return;
      if (type === undefined) sink.error(["gaps", i, field], `No pin with id ${quote(end)}.`, [didYouMean(end, model.pins), `Pins: ${listOf(model.pins)}.`].filter(Boolean).join(" "));
      else sink.error(["gaps", i, field], `Gap ${quote(gap.id)} ends at ${quote(end)}, which is ${article(type)}.`, type === "window" ? "A gap joins two pins. Add a pin at the window's end." : `A gap joins two pins. Pins: ${listOf(model.pins)}.`);
    });
    if (gap.from === gap.to && model.typeOf(gap.from) === "pin") sink.error(["gaps", i, "to"], `Gap ${quote(gap.id)} starts and ends at ${quote(gap.from)}.`, "A gap joins two different pins.");
  });
}

function patchExample(model: RulerModel, id: string): string {
  const pin = model.pinDef(id);
  if (pin) return `{ "at": ${plain(pin.at)} }`;
  const window = model.windowDef(id);
  return window ? `{ "from": ${plain(window.from)}, "to": ${plain(window.to)} }` : "{}";
}

function checkPatch(model: RulerModel, sink: IssueSink, path: PathPart[], id: string, patch: PlacePatch): void {
  const type = model.typeOf(id) as RulerType;
  const keys = Object.keys(patch);
  const wrong = type === "pin" ? keys.filter((key) => key !== "at") : keys.filter((key) => key !== "from" && key !== "to");
  const name = `"place.${id}"`;
  if (keys.length === 0) {
    sink.error(path, `${name} is empty.`, type === "pin" ? `Write ${patchExample(model, id)}, or null to return the pin to its definition.` : `Give the window a new "from", "to" or both, as in ${patchExample(model, id)}, or write null to return it to its definition.`);
  } else if (wrong.length > 0) {
    sink.error(path, `${name} is ${article(type)}; it takes ${type === "pin" ? '"at" only' : '"from" and "to" only'}.`, type === "pin" ? `Write ${patchExample(model, id)}.` : `Write ${patchExample(model, id)}, or leave out the one that stays.`);
  }
}

function checkSteps(model: RulerModel, scene: RulerScene, sink: IssueSink): void {
  scene.steps.forEach((step, s) => {
    const base: PathPart[] = ["steps", s];
    if (step.rate !== undefined && !model.rateDef(step.rate)) {
      const type = model.typeOf(step.rate);
      sink.error([...base, "rate"], type === undefined ? `No rate with id ${quote(step.rate)}.` : `${quote(step.rate)} is ${article(type)}, not a rate.`, [type === undefined ? didYouMean(step.rate, model.rates) : undefined, `Rates: ${listOf(model.rates)}.`].filter(Boolean).join(" "));
    }
    const entries = Object.entries(step.place ?? {});
    if (entries.length > RULER_LIMITS.place.hard) sink.error([...base, "place"], `"place" has ${String(entries.length)} entries; the limit is ${String(RULER_LIMITS.place.hard)}.`, "Move fewer windows and pins in one step.");
    else if (entries.length > RULER_LIMITS.place.recommended) sink.warn([...base, "place"], `"place" has ${String(entries.length)} entries; up to ${String(RULER_LIMITS.place.recommended)} reads best.`, "Move what one change moves in one step and the rest in the next.");
    const movable = [...model.windows, ...model.pins];
    for (const [id, patch] of entries) {
      const path: PathPart[] = [...base, "place", id];
      const type = model.typeOf(id);
      if (type === undefined) {
        sink.error(path, `No window or pin with id ${quote(id)}.`, [didYouMean(id, movable), `Windows and pins: ${listOf(movable)}.`].filter(Boolean).join(" "));
      } else if (type !== "window" && type !== "pin") {
        sink.error(path, `"place.${id}" is ${article(type)}; "place" moves windows and pins.`, `Windows and pins: ${listOf(movable)}.`);
      } else if (patch !== null) checkPatch(model, sink, path, id, patch);
    }
  });
}

function checkPositions(model: RulerModel, scene: RulerScene, sink: IssueSink): void {
  scene.windows.forEach((window, i) => {
    if (!(window.from < window.to)) sink.error(["windows", i], `Window ${quote(window.id)} runs from ${plain(window.from)} to ${plain(window.to)} at step -1.`, '"to" must be greater than "from".');
  });
  scene.steps.forEach((_step, s) => {
    const lasting = model.lasting(s);
    for (const id of lasting.named) {
      const pos = lasting.windows.get(id);
      if (pos && !(pos.from < pos.to)) sink.error(["steps", s, "place", id], `Window ${quote(id)} runs from ${plain(pos.from)} to ${plain(pos.to)} at step ${String(s)}.`, '"to" must be greater than "from". A key left out keeps its value from the step before.');
    }
  });
}

function warnSteps(model: RulerModel, scene: RulerScene, sink: IssueSink): void {
  scene.steps.forEach((step, s) => {
    const before = model.lasting(s - 1);
    const after = model.lasting(s);
    if (step.rate !== undefined && step.rate === before.rate) sink.warn(["steps", s, "rate"], `Step ${String(s)} puts ${quote(step.rate)} in effect, which already is.`, 'Remove "rate", or name the rate that comes next.');
    for (const id of after.named) {
      const path: PathPart[] = ["steps", s, "place", id];
      const was = before.windows.get(id);
      const is = after.windows.get(id);
      if (was && is && was.from === is.from && was.to === is.to) sink.warn(path, `"place.${id}" changes nothing: window ${quote(id)} already runs from ${plain(is.from)} to ${plain(is.to)} here.`, "Remove the entry, or give the window its new positions.");
      const pinWas = before.pins.get(id);
      const pinIs = after.pins.get(id);
      if (pinWas !== undefined && pinWas === pinIs) sink.warn(path, `"place.${id}" changes nothing: pin ${quote(id)} is already at ${plain(pinIs)} here.`, "Remove the entry, or give the pin its new position.");
    }
  });
}

function warnBeyond(model: RulerModel, machine: StepMachine<RulerObject, RulerStep, RulerLasting, null>, scene: RulerScene, sink: IssueSink): void {
  const { from, to } = model.reference;
  const warned = new Set<string>();
  scene.steps.forEach((_step, s) => {
    const state = machine.state(s);
    const lasting = model.lasting(s);
    const m = model.mapping(lasting.rate);
    for (const id of model.windows) {
      const def = model.windowDef(id);
      const pos = lasting.windows.get(id);
      if (!def || !pos || warned.has(id) || !state.drawn.has(id) || !model.isScale(def.scale)) continue;
      const lo = def.scale === model.reference.id ? pos.from : m.r0 + (pos.from - m.d0) / m.k;
      const hi = def.scale === model.reference.id ? pos.to : m.r0 + (pos.to - m.d0) / m.k;
      const side = hi <= from ? "left" : lo >= to ? "right" : null;
      if (side === null) continue;
      warned.add(id);
      sink.warn(["steps", s], `Window ${quote(id)} lies wholly beyond the ${side} end at step ${String(s)}; only a chevron is drawn.`, "Widen the reference scale, or say in a callout how far it reaches.");
    }
  });
}

const STATUS_HINT: Readonly<Record<string, string>> = {
  window: 'Use "busy", "ok", "error" or "off", or a pulse to draw attention.',
  pin: 'Use "ok", "error" or "off", or a pulse to draw attention.',
};

export function checkRuler(_input: RulerSceneInput, scene: RulerScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new RulerModel(scene);
  const before = sink.errors.length;
  checkReference(scene, sink);
  checkStructure(model, scene, sink);
  checkSteps(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  if (sink.errors.length === before) checkPositions(model, scene, sink);
  const machine = new StepMachine(model.index, scene.steps, rulerHooks(model));
  const refs = machine.refs(sink);
  const mark = sink.errors.length;
  scene.steps.forEach((step, index) => refs.checkCommon(index, step));
  for (const issue of sink.errors.slice(mark)) {
    const match = /^A (window|pin) cannot have the status "(active|busy)"\.$/.exec(issue.message);
    const hint = match ? STATUS_HINT[match[1] as string] : undefined;
    if (hint !== undefined) issue.hint = hint;
  }
  if (sink.errors.length === before) {
    warnSteps(model, scene, sink);
    warnBeyond(model, machine, scene, sink);
  }
}
