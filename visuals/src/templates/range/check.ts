import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote } from "../../core/words.js";
import { RangeModel } from "./model.js";
import { signedText } from "./numbers.js";
import { RANGE_LIMITS, type RangeSceneInput } from "./schema.js";
import { isSide, rangeHooks, SIDE_LIST, type RangeState } from "./state.js";
import type { RangeScene, Side } from "./types.js";

function list(ids: readonly string[]): string {
  return ids.join(", ");
}

function checkAxis(scene: RangeScene, sink: IssueSink): boolean {
  const axis = scene.plot.axis;
  if (!(axis.from < axis.to)) {
    sink.error(["plot", "axis"], `The axis runs from ${signedText(axis.from)} to ${signedText(axis.to)}.`, '"from" must be smaller than "to".');
    return false;
  }
  return true;
}

function checkBands(scene: RangeScene, sink: IssueSink): boolean {
  const { axis, bands } = scene.plot;
  let ok = true;
  bands.forEach((band, i) => {
    const path: PathPart[] = ["plot", "bands", i];
    if (!(band.from < band.to) || band.from < axis.from || band.to > axis.to) {
      sink.error(path, !(band.from < band.to) ? `Band ${quote(band.id)} runs from ${signedText(band.from)} to ${signedText(band.to)}.` : `Band ${quote(band.id)} runs from ${signedText(band.from)} to ${signedText(band.to)}, outside the axis, ${signedText(axis.from)} to ${signedText(axis.to)}.`, '"from" must be smaller than "to", both within the axis.');
      ok = false;
    }
    if (band.value < 0) {
      sink.error([...path, "value"], `Band ${quote(band.id)} has the value ${signedText(band.value)}.`, "Heights are at least 0. Leave a gap out instead of writing 0.");
      ok = false;
    }
    warnLength(sink, [...path, "label"], band.label, RANGE_LIMITS.bandLabel, "The label");
    checkObjectFields(sink, path, band);
    if (band.from < band.to && band.to - band.from < (axis.to - axis.from) / 100) {
      sink.warn(path, `Band ${quote(band.id)} is narrower than a hundredth of the axis and will be hard to see.`, "Merge it with a neighbour, or leave it out.");
    }
  });
  for (let i = 1; i < bands.length; i++) {
    const before = bands[i - 1];
    const band = bands[i];
    if (!before || !band || !(before.from < before.to) || !(band.from < band.to)) continue;
    if (band.from < before.to) {
      const apart = band.to <= before.from;
      sink.error(["plot", "bands", i], `Bands ${quote(before.id)} and ${quote(band.id)} ${apart ? "are out of order" : "overlap"}: ${signedText(before.from)} to ${signedText(before.to)} and ${signedText(band.from)} to ${signedText(band.to)}.`, apart ? 'List the bands in increasing order of "from".' : 'Bands may touch but not overlap. List them in increasing order of "from".');
      ok = false;
    }
  }
  if (ok && bands.every((band) => band.value === 0)) {
    sink.error(["plot", "bands"], "Every band has the value 0, so the value axis has no range.", "Give at least one band a value greater than 0.");
    ok = false;
  }
  countLimit(sink, ["plot", "bands"], bands.length, RANGE_LIMITS.bands, "bands", "Merge neighbouring bands, or show a part of the axis in another scene.");
  return ok;
}

function checkCursor(scene: RangeScene, sink: IssueSink): void {
  const plot = scene.plot;
  const needs = (field: "sides" | "active", present: boolean) => {
    if (present && !plot.cursor) sink.error(["plot", field], `${quote(field)} needs a cursor.`, 'Add "cursor": { "at": …, "label": … } to the plot.');
  };
  needs("sides", plot.sides !== undefined);
  needs("active", plot.active !== undefined);
  if (plot.cursor && (plot.cursor.at < plot.axis.from || plot.cursor.at > plot.axis.to)) {
    sink.error(["plot", "cursor", "at"], `The cursor at ${signedText(plot.cursor.at)} is outside the axis, ${signedText(plot.axis.from)} to ${signedText(plot.axis.to)}.`, 'Put it between "from" and "to".');
  }
  if (plot.sides) {
    warnLength(sink, ["plot", "sides", "below"], plot.sides.below, RANGE_LIMITS.words, "The words");
    warnLength(sink, ["plot", "sides", "above"], plot.sides.above, RANGE_LIMITS.words, "The words");
  }
  warnLength(sink, ["plot", "active"], plot.active, RANGE_LIMITS.words, "The words");
  warnLength(sink, ["plot", "axis", "unit"], plot.axis.unit, RANGE_LIMITS.unit, "The unit");
  warnLength(sink, ["plot", "quantity", "unit"], plot.quantity.unit, RANGE_LIMITS.unit, "The unit");
}

function checkStructure(model: RangeModel, scene: RangeScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: the plot, its bands, the tiles, the comparisons and the ghosts together. Rename one of the two.");
  }
  if (scene.plot.hidden === true) sink.error(["plot", "hidden"], "The plot cannot be hidden.", "Hide its bands, or keep the camera on the tiles.");
  checkObjectFields(sink, ["plot"], scene.plot);
  countLimit(sink, ["tiles"], scene.tiles.length, RANGE_LIMITS.tiles, "tiles", "Keep the numbers the story is about, and say the others.");
  countLimit(sink, ["comparisons"], scene.comparisons.length, RANGE_LIMITS.comparisons, "comparisons", "Keep the one check the story needs.");
  countLimit(sink, ["ghosts"], scene.ghosts.length, RANGE_LIMITS.ghosts, "ghosts", "Keep the one counterfactual the story needs.");
  scene.tiles.forEach((tile, i) => {
    checkObjectFields(sink, ["tiles", i], tile);
    warnLength(sink, ["tiles", i, "unit"], tile.unit, RANGE_LIMITS.unit, "The unit");
  });
}

function checkComparisons(model: RangeModel, scene: RangeScene, sink: IssueSink): void {
  const tiles = model.tiles.map((tile) => tile.id);
  scene.comparisons.forEach((row, i) => {
    const path: PathPart[] = ["comparisons", i];
    checkObjectFields(sink, path, row);
    if (!(row.within > 0)) sink.error([...path, "within"], `"within" of ${quote(row.id)} must be greater than 0.`, "Write the tolerance, such as 0.01 for a hundredth of a percent.");
    for (const key of ["a", "b"] as const) {
      const id = row[key];
      if (!model.tileOf(id)) {
        sink.error([...path, key], `Comparison ${quote(row.id)} compares ${quote(id)}, which is not a tile.`, `${didYouMean(id, tiles) ?? ""} ${'"a" is the result, "b" the number it is checked against.'} Tiles: ${list(tiles)}.`.trim());
      }
    }
    if (row.a === row.b) sink.error(path, `Comparison ${quote(row.id)} compares ${quote(row.a)} with itself.`, '"a" is the result, "b" the number it is checked against.');
  });
}

function checkGhosts(model: RangeModel, scene: RangeScene, input: RangeSceneInput, sink: IssueSink): void {
  const seen = new Map<string, string>();
  const tiles = model.tiles.map((tile) => tile.id);
  scene.ghosts.forEach((ghost, i) => {
    const path: PathPart[] = ["ghosts", i];
    if (input.ghosts?.[i]?.hidden !== true) sink.error([...path, "hidden"], `The ghost ${quote(ghost.id)} is not hidden at the start.`, 'Add "hidden": true, "show" it at the step that says what would have happened, and "hide" it at the next.');
    if (input.ghosts?.[i]?.change !== undefined) sink.error([...path, "change"], 'A ghost has no "change".', "Mark the real object; the ghost is what did not happen.");
    if (input.ghosts?.[i]?.ref !== undefined) sink.error([...path, "ref"], 'A ghost has no "ref".', "Put the code reference on the real object.");
    if (!model.tileOf(ghost.of)) {
      sink.error([...path, "of"], model.index.get(ghost.of) ? `Ghost ${quote(ghost.id)} stands beside ${quote(ghost.of)}.` : `No object with id ${quote(ghost.of)}.`, `In a range, a ghost stands beside a tile. ${didYouMean(ghost.of, tiles) ?? ""} Tiles: ${list(tiles)}.`.replace(/\s+/g, " ").trim());
    } else {
      const known = seen.get(ghost.of);
      if (known !== undefined) sink.error([...path, "of"], `Ghosts ${quote(known)} and ${quote(ghost.id)} both stand beside ${quote(ghost.of)}.`, 'Keep one; say the other in "say".');
      else seen.set(ghost.of, ghost.id);
    }
    warnLength(sink, [...path, "label"], ghost.label, { recommended: 24, hard: 60 }, "The label");
    checkObjectFields(sink, path, { note: ghost.note, data: ghost.data });
    const shown = scene.steps.some((step) => step.show?.includes(ghost.id));
    const hidden = scene.steps.some((step) => step.hide?.includes(ghost.id));
    if (!shown) sink.warn(path, `The ghost ${quote(ghost.id)} is never shown.`, "Show it at the step that says what would have happened.");
    else if (!hidden) sink.warn(path, `The ghost ${quote(ghost.id)} is shown and never hidden again.`, "Hide it at the step after the one that says what would have happened.");
  });
}

function checkCursorFields(model: RangeModel, scene: RangeScene, sink: IssueSink): boolean {
  let ok = true;
  const axis = scene.plot.axis;
  const tiles = model.tiles.map((tile) => tile.id);
  scene.steps.forEach((step, index) => {
    const path: PathPart[] = ["steps", index];
    if (step.cursor !== undefined && step.cursor !== null) {
      if (!scene.plot.cursor) {
        sink.error([...path, "cursor"], '"cursor" needs a cursor.', 'Add "cursor": { "at": …, "label": … } to the plot.');
        ok = false;
      } else if (step.cursor < axis.from || step.cursor > axis.to) {
        sink.error([...path, "cursor"], `The cursor at ${signedText(step.cursor)} is outside the axis, ${signedText(axis.from)} to ${signedText(axis.to)}.`, 'Put it between "from" and "to".');
        ok = false;
      }
    } else if (step.cursor === null && !scene.plot.cursor) {
      sink.error([...path, "cursor"], '"cursor" needs a cursor.', 'Add "cursor": { "at": …, "label": … } to the plot.');
      ok = false;
    }
    const entries = Object.entries(step.drain ?? {});
    if (entries.length > 0 && !scene.plot.cursor) {
      sink.error([...path, "drain"], '"drain" needs a cursor.', 'Add "cursor": { "at": …, "label": … } to the plot.');
      ok = false;
    }
    if (entries.length > RANGE_LIMITS.drain.hard) {
      sink.error([...path, "drain"], `${String(entries.length)} entries in "drain"; the limit is ${String(RANGE_LIMITS.drain.hard)}.`, "Drain one side in each step.");
      ok = false;
    } else if (entries.length > RANGE_LIMITS.drain.recommended) {
      sink.warn([...path, "drain"], `${String(entries.length)} entries in "drain"; up to ${String(RANGE_LIMITS.drain.recommended)} reads best.`, "Drain one side, let the narration say its total, then the other side in the next step.");
    }
    for (const [side, tile] of entries) {
      if (!isSide(side)) {
        sink.error([...path, "drain", side], `"drain" has the side ${quote(side)}.`, 'The sides are "below" and "above" the cursor.');
        ok = false;
      } else if (tile !== null && !model.tileOf(tile)) {
        sink.error([...path, "drain", side], `"drain.${side}" names ${quote(tile)}, which is not a tile.`, `${didYouMean(tile, tiles) ?? ""} Tiles: ${list(tiles)}.`.trim());
        ok = false;
      }
    }
  });
  return ok;
}

function checkDrainFlow(model: RangeModel, scene: RangeScene, states: readonly RangeState[], sink: IssueSink): void {
  const since: Record<Side, number> = { below: -1, above: -1 };
  scene.steps.forEach((step, index) => {
    const prev = states[index];
    const cur = states[index + 1];
    if (!prev || !cur) return;
    const path: PathPart[] = ["steps", index];
    for (const [side, tile] of Object.entries(step.drain ?? {})) {
      if (!isSide(side)) continue;
      const was = prev.lasting.drains[side];
      if (tile !== null && was !== null && was !== tile) {
        sink.error([...path, "drain", side], `Step ${String(index)} drains ${quote(side)} into ${quote(tile)}, but it is drained into ${quote(was)} since step ${String(since[side])}.`, `Restore it with ${quote(side)}: null in an earlier step.`);
      }
      if (tile === null && was === null) sink.warn([...path, "drain", side], `${quote(side)} is not drained here, so this entry changes nothing.`, "Remove the entry.");
      if (tile !== null && was === tile) sink.warn([...path, "drain", side], `${quote(side)} is drained into ${quote(tile)} since step ${String(since[side])}, so this entry changes nothing.`, "Remove the entry.");
    }
    const { below, above } = cur.lasting.drains;
    if (below !== null && below === above && !(prev.lasting.drains.below === below && prev.lasting.drains.above === above)) {
      sink.error([...path, "drain"], `Step ${String(index)} drains both sides into ${quote(below)}.`, "Give each side a tile of its own.");
    }
    const drained = SIDE_LIST.filter((side) => cur.lasting.drains[side] !== null);
    if (drained.length > 0 && cur.lasting.cursor !== prev.lasting.cursor) {
      sink.error([...path, "cursor"], `Step ${String(index)} moves the cursor while ${drained.map(quote).join(" and ")} ${drained.length === 1 ? "is" : "are"} drained.`, `Restore ${drained.length === 1 ? "the side" : "the sides"} with ${drained.map((side) => `${quote(side)}: null`).join(" and ")} in this step or before, and drain ${drained.length === 1 ? "it" : "them"} again after the move.`);
    }
    if (step.cursor !== undefined && prev.lasting.cursor === cur.lasting.cursor && model.plot.cursor) {
      sink.warn([...path, "cursor"], `The cursor is already at ${signedText(cur.lasting.cursor ?? 0)} here, so this entry changes nothing.`, "Remove the entry, or give the position it moves to.");
    }
    for (const side of SIDE_LIST) if (cur.lasting.drains[side] !== null && prev.lasting.drains[side] !== cur.lasting.drains[side]) since[side] = index;
    const filled = new Set<string>();
    for (const side of SIDE_LIST) {
      const tile = cur.lasting.drains[side];
      if (tile !== null && prev.lasting.drains[side] !== tile && !prev.lasting.filled.has(tile)) filled.add(tile);
    }
    for (const tile of filled) {
      const pulses = (step.pulse ?? []).includes(tile);
      const pins = (step.callout ?? []).some((callout) => callout.at === tile);
      if (pulses || pins) sink.warn(path, `Step ${String(index)} ${pulses ? "pulses" : ""}${pulses && pins ? " and " : ""}${pins ? "pins a callout to" : ""} ${quote(tile)} at once, before the drain fills it. ${pulses ? "Pulse" : "Pin"} it in the next step.`, "A pulse or a callout on the tile belongs to the step after the drain.");
    }
  });
}

function checkVisibility(model: RangeModel, scene: RangeScene, states: readonly RangeState[], sink: IssueSink): void {
  const reported = new Set<string>();
  scene.steps.forEach((_step, index) => {
    const cur = states[index + 1];
    if (!cur) return;
    for (const row of model.comparisons) {
      if (!cur.drawn.has(row.id)) continue;
      for (const id of [row.a, row.b]) {
        const key = `${row.id}\u0000${id}`;
        if (!model.tileOf(id) || cur.drawn.has(id) || reported.has(key)) continue;
        reported.add(key);
        sink.error(["steps", index], `Comparison ${quote(row.id)} is drawn at step ${String(index)}, but tile ${quote(id)} is hidden there.`, `Show ${quote(id)} in step ${String(index)} or before, or show the comparison later.`);
      }
    }
    for (const ghost of model.ghosts) {
      if (cur.drawn.has(ghost.id) && model.tileOf(ghost.of) && !cur.drawn.has(ghost.of) && !reported.has(ghost.id)) {
        reported.add(ghost.id);
        sink.warn(["steps", index], `Ghost ${quote(ghost.id)} is drawn at step ${String(index)}, but its tile ${quote(ghost.of)} is hidden there.`, `Show ${quote(ghost.of)} in step ${String(index)} or before.`);
      }
    }
  });
  for (const id of model.drainTargets) {
    if (!states.some((state) => state.index >= 0 && state.drawn.has(id))) sink.warn(["tiles", model.tiles.findIndex((tile) => tile.id === id)], `Tile ${quote(id)} is filled by a drain but hidden at every step.`, `Show ${quote(id)} in the step that drains into it.`);
  }
}

export function checkRange(input: RangeSceneInput, scene: RangeScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new RangeModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  const axisOk = checkAxis(scene, sink);
  if (axisOk) checkBands(scene, sink);
  checkCursor(scene, sink);
  checkComparisons(model, scene, sink);
  checkGhosts(model, scene, input, sink);
  const stepsOk = checkCursorFields(model, scene, sink);
  if (sink.errors.length > 0 || !stepsOk) return;
  const machine = new StepMachine(model.index, scene.steps, rangeHooks(model));
  const refs = machine.refs(sink);
  scene.steps.forEach((step, index) => refs.checkCommon(index, step));
  checkDrainFlow(model, scene, machine.states, sink);
  checkVisibility(model, scene, machine.states, sink);
}
