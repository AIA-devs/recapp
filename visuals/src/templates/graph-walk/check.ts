import { checkObjectFields, countLimit, warnLength, type Limit } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS, SIZE_BUDGET } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { Patch } from "../../core/state.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { termSetError } from "../formula/check.js";
import { openedFrames } from "./frames.js";
import { GW_LIMITS, INSIDE_FIELDS, INSIDE_TEMPLATES, WALK_FIELDS, type InsideTemplate } from "./limits.js";
import { GwModel, valueText, type GwObject } from "./model.js";
import type { GraphWalkSceneInput } from "./schema.js";
import { gwHooks, type GwLasting, type GwMoment, type GwState } from "./state.js";
import type { GwInside, GwScene, GwStep, Value } from "./types.js";
import { FormulaInside } from "./inside-formula.js";
import { eachKit, kitOf } from "./insides.js";
import { usable, visibilityOf, writtenValue, type Visibility } from "./walk.js";

const INSIDE_ALLOWED: Readonly<Partial<Record<InsideTemplate, readonly string[]>>> = { table: ["tables"], code: ["panes"], formula: ["lines", "align"] };

function stepWord(index: number): string {
  return `Step ${String(index + 1)}`;
}

function list(ids: readonly string[]): string {
  return ids.length > 0 ? ids.join(", ") : "none";
}

function count(sink: IssueSink, path: PathPart[], value: number, limit: Limit, what: string, hint: string): void {
  countLimit(sink, path, value, limit, what, hint);
}

function valueLength(sink: IssueSink, path: PathPart[], owner: string, value: Value | undefined | null, what: "value" | "weight"): void {
  if (value === undefined || value === null) return;
  const text = valueText(value);
  const limit = what === "value" ? GW_LIMITS.value : GW_LIMITS.weight;
  if (text.length > limit.hard) {
    sink.error(path, `The ${what} of ${quote(owner)} is ${String(text.length)} characters long.`, `Keep a ${what} to about ${String(limit.recommended)} characters, such as "$97.2k"; put the exact figure in the ${what === "value" ? "node" : "edge"}'s "data".`);
  } else if (text.length > limit.recommended) {
    sink.warn(path, `The ${what} of ${quote(owner)} has ${String(text.length)} characters; more than ${String(limit.recommended)} widen its ${what === "value" ? "column" : "edge"}.`);
  }
}

function checkInside(sink: IssueSink, id: string, inside: GwInside | undefined, path: PathPart[], noun: string): void {
  if (!inside) return;
  const at = [...path, "inside"];
  const template = inside.template;
  if (template === undefined) {
    sink.error(at, `The inside of ${quote(id)} has no "template".`, `A node or an edge of a graph-walk holds ${quoteList([...INSIDE_TEMPLATES])}, such as { "template": "table", "tables": [ … ] }.`);
    return;
  }
  if (!(INSIDE_TEMPLATES as readonly string[]).includes(template)) {
    sink.error([...at, "template"], `A graph-walk ${noun} cannot hold a ${quote(template)}.`, `It holds ${quoteList([...INSIDE_TEMPLATES])}. To show a second graph, give it a scene of its own.`);
    return;
  }
  for (const field of ["direction", "nodes", "edges", "groups"]) {
    if (inside[field] !== undefined) sink.error([...at, field], `An inside of ${quote(template)} has no field ${quote(field)}.`, `Write the content of a ${quote(template)} scene, without "title", "summary", "steps" and "illustrative".`);
  }
  const kit = kitOf(template);
  kit?.checkContent(inside, sink, at, id);
  const allowed = INSIDE_ALLOWED[template as InsideTemplate];
  if (allowed) {
    for (const field of Object.keys(inside)) {
      if (field === "template" || allowed.includes(field) || (kit !== undefined && field === "illustrative")) continue;
      sink.error([...at, field], `An inside of ${quote(template)} has no field ${quote(field)}.`, `A ${quote(template)} inside takes ${quoteList(allowed)}${allowed.length > 1 ? "" : " only"}.`);
    }
  }
}

function checkStructure(input: GraphWalkSceneInput, scene: GwScene, model: GwModel, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    const queue = duplicate.id === scene.queue.id;
    sink.error(
      [...duplicate.path, ...(duplicate.path[duplicate.path.length - 1] === "id" ? [] : ["id"])],
      queue ? `${quote(duplicate.id)} is ${model.kindOf(duplicate.id) === "node" ? "a node" : "an object"} and the id of the queue panel.` : `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`,
      queue ? "Give the panel another id with \"queue\": { \"id\": \"frontier\" }, or rename the node." : "Ids are unique in the whole scene: nodes, edges, ghosts, the queue and the objects of an inside together. Rename one of the two.",
    );
  }
  const nodeIds = model.nodes;
  const seen = new Map<string, string>();
  scene.edges.forEach((edge, i) => {
    const path: PathPart[] = ["edges", i];
    for (const end of ["from", "to"] as const) {
      const target = edge[end];
      if (!model.node(target)) sink.error([...path, end], `No node with id ${quote(target)}.`, `${didYouMean(target, nodeIds) ?? ""} Nodes: ${list(nodeIds)}.`.trim());
    }
    if (edge.from === edge.to) {
      sink.error(path, `Edge ${quote(edge.id)} joins ${quote(edge.from)} to itself.`, "A walk link joins two nodes. Leave it out, or put what it says in the node's \"note\".");
      return;
    }
    const key = [edge.from, edge.to].sort().join("\u0000");
    const first = seen.get(key);
    if (first !== undefined) sink.error(path, `${quote(first)} and ${quote(edge.id)} both join ${quote(edge.from)} and ${quote(edge.to)}.`, "Bundle them into one edge with \"count\": 2 and one \"weight\".");
    else seen.set(key, edge.id);
    const raw = input.edges?.[i]?.count;
    if (raw !== undefined && !(Number.isInteger(raw) && raw >= GW_LIMITS.count.min && raw <= GW_LIMITS.count.max)) {
      sink.error([...path, "count"], `"count" of ${quote(edge.id)} must be a whole number of at least 1.`, "It counts the links the edge bundles, such as 96 pools.");
    }
    valueLength(sink, [...path, "weight"], edge.id, edge.weight, "weight");
    warnLength(sink, [...path, "label"], edge.label, GW_LIMITS.edgeLabel, "The label");
    checkObjectFields(sink, path, { note: edge.note, ref: edge.ref, data: edge.data });
    checkInside(sink, edge.id, edge.inside, path, "edge");
  });
  scene.nodes.forEach((node, i) => {
    const path: PathPart[] = ["nodes", i];
    warnLength(sink, [...path, "label"], node.label, GW_LIMITS.nodeLabel, "The label");
    warnLength(sink, [...path, "sublabel"], node.sublabel, GW_LIMITS.sublabel, "The sublabel");
    valueLength(sink, [...path, "value"], node.id, node.value, "value");
    checkObjectFields(sink, path, { note: node.note, ref: node.ref, data: node.data });
    checkInside(sink, node.id, node.inside, path, "node");
  });
  const seenOf = new Map<string, string>();
  scene.ghosts.forEach((ghost, i) => {
    const path: PathPart[] = ["ghosts", i];
    if (input.ghosts?.[i]?.hidden !== true) sink.error([...path, "hidden"], `The ghost ${quote(ghost.id)} is not hidden at the start.`, "Add \"hidden\": true, \"show\" it at the step that says what would have happened, and \"hide\" it at the next.");
    if (ghost.change !== undefined) sink.error([...path, "change"], `A ghost has no "change".`, "Mark the real object; the ghost is what did not happen.");
    if (input.ghosts?.[i]?.ref !== undefined) sink.error([...path, "ref"], `A ghost has no "ref".`, "Put the code reference on the real object.");
    const kind = model.kindOf(ghost.of);
    if (kind !== "node" && kind !== "edge") {
      sink.error([...path, "of"], kind === undefined ? `No object with id ${quote(ghost.of)}.` : `${quote(ghost.of)} is ${kind === "ghost" ? "a ghost" : kind === "queue" ? "the queue" : "an object of an inside"}, and a ghost stands beside a node or an edge.`, `${didYouMean(ghost.of, [...model.nodes, ...model.edges]) ?? ""} Nodes: ${list(model.nodes)}. Edges: ${list(model.edges)}.`.trim());
    } else {
      const known = seenOf.get(ghost.of);
      if (known !== undefined) sink.error([...path, "of"], `Ghosts ${quote(known)} and ${quote(ghost.id)} both stand beside ${quote(ghost.of)}.`, "Keep one; say the other in \"say\".");
      else seenOf.set(ghost.of, ghost.id);
    }
    warnLength(sink, [...path, "label"], ghost.label, GW_LIMITS.ghostLabel, "The label");
    checkObjectFields(sink, path, { note: ghost.note, data: ghost.data });
  });
  scene.ghosts.forEach((ghost, i) => {
    const shown = scene.steps.some((step) => step.show?.includes(ghost.id));
    const hidden = scene.steps.some((step) => step.hide?.includes(ghost.id));
    if (!shown) sink.warn(["ghosts", i], `The ghost ${quote(ghost.id)} is never shown.`, "Show it at the step that says what would have happened.");
    else if (!hidden) sink.warn(["ghosts", i], `The ghost ${quote(ghost.id)} is shown and never hidden again.`, "Hide it at the step after the one that says what would have happened.");
  });
  count(sink, ["nodes"], scene.nodes.length, GW_LIMITS.nodes, "nodes", "Show the nodes the story is about, or split the walk into two scenes.");
  count(sink, ["edges"], scene.edges.length, GW_LIMITS.edges, "edges", "Bundle parallel links into one edge with \"count\", or show fewer nodes.");
  count(sink, ["ghosts"], scene.ghosts.length, GW_LIMITS.ghosts, "ghosts", "Keep the one or two counterfactuals the story needs.");
  count(sink, ["nodes"], model.seeds.length, { recommended: GW_LIMITS.seeds.recommended, hard: Infinity }, "seeds", "A walk reads best from one to four seed nodes.");
  count(sink, ["nodes"], model.holders.length, GW_LIMITS.insides, "nodes and edges with an inside", "Give an inside only to the one or two objects the story goes into.");
  if (model.seeds.length === 0) sink.warn(["nodes"], `No node is a seed, so the walk has no start, and ${quote(model.nodes[0] ?? "")} is placed first.`, "Mark the nodes where it starts with \"seed\": true.");
  for (const id of model.layers().unreached) sink.warn(["nodes", scene.nodes.findIndex((node) => node.id === id)], `${quote(id)} cannot be reached from a seed, so it is drawn after the last layer.`);
  const layers = model.layers().layers;
  const down = scene.direction === "down";
  const layerLimit = down ? GW_LIMITS.layersDown : GW_LIMITS.layersRight;
  if (layers.length > layerLimit.recommended) sink.warn(["nodes"], `The graph has ${String(layers.length)} layers; with "${scene.direction}" more than ${String(layerLimit.recommended)} make the text small.`, "Show fewer nodes, or split the walk into two scenes.");
  const wide = down ? GW_LIMITS.perLayerDown : GW_LIMITS.perLayerRight;
  layers.forEach((layer, k) => {
    if (layer.length > wide.recommended) sink.warn(["nodes"], `Layer ${String(k)} holds ${String(layer.length)} nodes; with "${scene.direction}" more than ${String(wide.recommended)} make the text small.`, down ? "Show fewer nodes." : "Use \"direction\": \"down\", or show fewer nodes.");
  });
}

function nodeHint(model: GwModel, id: string): string {
  return `${didYouMean(id, model.nodes) ?? ""} Nodes: ${list(model.nodes)}.`.trim();
}

function edgeHint(model: GwModel, id: string): string {
  return `${didYouMean(id, model.edges) ?? ""} Edges: ${list(model.edges)}.`.trim();
}

function isNode(model: GwModel, sink: IssueSink, path: PathPart[], id: string, field: string): boolean {
  const kind = model.kindOf(id);
  if (kind === "node") return true;
  if (kind === undefined) sink.error(path, `No node with id ${quote(id)}.`, nodeHint(model, id));
  else sink.error(path, `${quote(field)} names ${quote(id)}, ${kind === "edge" ? "an edge" : kind === "ghost" ? "a ghost" : kind === "queue" ? "the queue" : "an object of an inside"}.`, `${quote(field)} takes nodes. ${kind === "edge" ? `The nodes of ${quote(id)}: ${model.edge(id)?.from ?? ""}, ${model.edge(id)?.to ?? ""}.` : `Nodes: ${list(model.nodes)}.`}`);
  return false;
}

function isEdge(model: GwModel, sink: IssueSink, path: PathPart[], id: string, field: string): boolean {
  const kind = model.kindOf(id);
  if (kind === "edge") return true;
  if (kind === undefined) sink.error(path, `No edge with id ${quote(id)}.`, edgeHint(model, id));
  else sink.error(path, `${quote(field)} names ${quote(id)}, ${kind === "node" ? "a node" : kind === "ghost" ? "a ghost" : kind === "queue" ? "the queue" : "an object of an inside"}.`, `${quote(field)} takes edges. ${kind === "node" ? `The edges of ${quote(id)}: ${list(model.edgesAt(id))}.` : `Edges: ${list(model.edges)}.`}`);
  return false;
}

function shownFrom(states: readonly GwState[], from: number, id: string): number | null {
  for (let i = from; i < states.length; i++) {
    const state = states[i];
    if (state && state.objects.get(id)?.hidden === false) return (state.index as number) >= 0 ? state.index : null;
  }
  return null;
}

function checkStatusPatches(model: GwModel, sink: IssueSink, step: GwStep, index: number): GwStep {
  const set = step.set;
  if (!set) return step;
  let changed = false;
  const out: Record<string, Patch> = {};
  for (const [id, patch] of Object.entries(set)) {
    const kind = model.kindOf(id);
    const status = patch.status;
    const path: PathPart[] = ["steps", index, "set", id, "status"];
    const holder = model.insideOwning(id);
    if (holder instanceof FormulaInside && holder.model.kindOf(id) === "term") {
      termSetError(sink, index, id);
      changed = true;
      continue;
    }
    if (kind === "node" && status === "active") {
      sink.error(path, "A node cannot have the status \"active\" from \"set\".", "The current node and the hops show where the walk is. Use \"visit\".");
    } else if (kind === "edge" && (status === "active" || status === "error")) {
      sink.error(path, `An edge cannot have the status ${quote(status)} from "set".`, status === "error" ? "Use \"fail\": { \"wbnb-x\": \"ring too short\" }, which shows the error and lets the taint see it." : "A hop shows travel along an edge.");
    } else {
      out[id] = patch;
      continue;
    }
    const { status: _status, ...rest } = patch;
    out[id] = rest;
    changed = true;
  }
  return changed ? { ...step, set: out } : step;
}

function checkWalkFields(model: GwModel, scene: GwScene, states: readonly GwState[], sink: IssueSink): void {
  const holders = new Set<string>();
  for (const id of model.holders) {
    const template = model.insideOf(id)?.template;
    if (typeof template === "string") holders.add(template);
  }
  const known = new Set<string>(["say", "part", "title", "show", "hide", "set", "mark", "camera", "focus", "pulse", "callout", ...WALK_FIELDS]);
  scene.steps.forEach((step, i) => {
    const prev = states[i];
    const cur = states[i + 1];
    if (!prev || !cur) return;
    const base: PathPart[] = ["steps", i];
    const word = stepWord(i);
    const before = prev.lasting.walk;
    const walk = cur.lasting.walk;
    const hiddenNow = (id: string) => cur.objects.get(id)?.hidden === true;
    const vis: Visibility = visibilityOf(model, hiddenNow);
    for (const field of Object.keys(step)) {
      if (known.has(field)) continue;
      const owners = (Object.entries(INSIDE_FIELDS) as [InsideTemplate, readonly string[]][]).filter(([, fields]) => fields.includes(field)).map(([name]) => name);
      if (owners.some((name) => holders.has(name))) continue;
      sink.error([...base, field], `No template of this scene has the step field ${quote(field)}.`, `This scene's own step fields are ${quoteList([...WALK_FIELDS])}.`);
    }
    if (step.restart === false) sink.error([...base, "restart"], "\"restart\" is true or left out.", "Leave it out for a step that continues the walk.");
    const notHidden = (path: PathPart[], id: string, verb: string): void => {
      if (!hiddenNow(id)) return;
      const from = shownFrom(states, i + 2, id);
      sink.error(path, `${word} ${verb} ${quote(id)}, which is hidden at ${word.toLowerCase()}.`, from === null ? "Show it in this step or earlier." : `Show it in this step or earlier. It is shown from step ${String(from + 1)} on.`);
    };
    let visitNames: string[] = [];
    if (step.visit !== undefined && step.visit !== null) {
      visitNames = Array.isArray(step.visit) ? step.visit : [step.visit];
      if (visitNames.length === 0) sink.error([...base, "visit"], `"visit" at ${word.toLowerCase()} is empty.`, "Write \"visit\": null for no current node.");
      const seen = new Set<string>();
      visitNames.forEach((id, k) => {
        const path: PathPart[] = Array.isArray(step.visit) ? [...base, "visit", k] : [...base, "visit"];
        if (!isNode(model, sink, path, id, "visit")) return;
        if (seen.has(id)) sink.error(path, `"visit" names ${quote(id)} twice at ${word.toLowerCase()}.`, "Name a node once.");
        seen.add(id);
        notHidden(path, id, "visits");
      });
      if (visitNames.length > GW_LIMITS.visit.hard) sink.error([...base, "visit"], `"visit" names ${String(visitNames.length)} nodes; the limit is ${String(GW_LIMITS.visit.hard)}.`, "Take a level at a time, or one node.");
      else if (visitNames.length > GW_LIMITS.visit.recommended) sink.warn([...base, "visit"], `"visit" names ${String(visitNames.length)} nodes; 1, or 2 before a race, reads best.`);
    }
    const queueAfterVisit = before.queue.filter((id) => !visitNames.includes(id));
    const named = new Set<string>();
    (step.enqueue ?? []).forEach((id, k) => {
      const path: PathPart[] = [...base, "enqueue", k];
      if (!isNode(model, sink, path, id, "enqueue")) return;
      if (named.has(id)) sink.error(path, `"enqueue" names ${quote(id)} twice at ${word.toLowerCase()}.`, "A node is queued once.");
      named.add(id);
      notHidden(path, id, "queues");
      const position = queueAfterVisit.indexOf(id);
      const hint = `A node is queued once. Leave it out of "enqueue", and say in "say" that it was queued already.`;
      if (position >= 0) sink.error(path, `${quote(id)} is already in the queue at ${word.toLowerCase()}, position ${String(position + 1)}.`, hint);
      else if (visitNames.includes(id)) sink.error(path, `${quote(id)} is current at ${word.toLowerCase()}.`, hint);
    });
    for (const id of step.hide ?? []) {
      const where = walk.current.includes(id) ? "current" : walk.queue.includes(id) ? "in the queue" : walk.visited.includes(id) ? "visited" : null;
      if (where !== null && model.kindOf(id) === "node") sink.error([...base, "hide", (step.hide ?? []).indexOf(id)], `${word} hides ${quote(id)}, which is ${where === "visited" ? "visited" : where}.`, "Take it out of the walk first with \"restart\", or do not hide it.");
    }
    for (const [id, entry] of Object.entries(step.write ?? {})) {
      const path: PathPart[] = [...base, "write", id];
      if (!isNode(model, sink, path, id, "write")) continue;
      const text = writtenValue(entry);
      if (typeof text === "string" && text.length > GW_LIMITS.value.hard) valueLength(sink, path, id, text, "value");
      else if (typeof text === "string" && text.length > GW_LIMITS.value.recommended) sink.warn(path, `The value of ${quote(id)} has ${String(text.length)} characters; more than ${String(GW_LIMITS.value.recommended)} widen its column.`);
      if (entry !== null && typeof entry === "object") {
        if (!isEdge(model, sink, [...path, "via"], entry.via, "via")) continue;
        const from = model.other(entry.via, id);
        if (from === null || !usable(model, vis, walk.failures, entry.via, from, id)) {
          sink.error([...path, "via"], `${quote(entry.via)} does not reach ${quote(id)}.`, `"via" is an edge of ${quote(id)}: ${list(model.edgesAt(id))}. It must be visible and not failed${model.directed ? ", and lead to it" : ""}.`);
        }
      }
    }
    if (step.race) {
      const race = step.race;
      const path: PathPart[] = [...base, "race"];
      const toOk = isNode(model, sink, [...path, "to"], race.to, "race");
      if (toOk) {
        notHidden([...path, "to"], race.to, "races into");
        if (visitNames.includes(race.to)) sink.error([...path, "to"], `${word} races into ${quote(race.to)}, which is current.`, "A race ends at a node the walk has not taken yet.");
        if (step.write?.[race.to] !== undefined) sink.error([...base, "write", race.to], `${word} writes ${quote(race.to)} and races to it.`, `The race writes the winner's value. Leave ${quote(race.to)} out of "write".`);
      }
      const sides = [["winner", race.winner], ["loser", race.loser]] as const;
      if (race.winner.via === race.loser.via) sink.error([...path, "loser", "via"], `The two sides of the race both travel along ${quote(race.winner.via)}.`, "Race two different edges into the same node.");
      for (const [role, side] of sides) {
        valueLength(sink, [...path, role, "value"], race.to, side.value, "value");
        if (!isEdge(model, sink, [...path, role, "via"], side.via, "via") || !toOk) continue;
        const from = model.other(side.via, race.to);
        if (from === null) {
          sink.error([...path, role, "via"], `${quote(race.winner.via)} and ${quote(race.loser.via)} do not both reach ${quote(race.to)}.`, `Both edges of a race end at "to". Edges into ${quote(race.to)}: ${list(model.edgesAt(race.to))}.`);
        } else if (!usable(model, vis, walk.failures, side.via, from, race.to)) {
          sink.error([...path, role, "via"], `${quote(side.via)} cannot carry a value into ${quote(race.to)} at ${word.toLowerCase()}.`, `It must be visible and not failed${model.directed ? ", and lead to it" : ""}. Edges into ${quote(race.to)}: ${list(model.edgesAt(race.to))}.`);
        }
      }
    }
    for (const [id, text] of Object.entries(step.fail ?? {})) {
      const path: PathPart[] = [...base, "fail", id];
      if (!isEdge(model, sink, path, id, "fail") || text === null) continue;
      if (text.length === 0 || text.length > GW_LIMITS.failure.hard) sink.error(path, text.length === 0 ? `The failure of ${quote(id)} is empty.` : `The failure of ${quote(id)} is ${String(text.length)} characters long.`, `Keep the error to about ${String(GW_LIMITS.failure.recommended)} characters, such as "ring too short"; put the rest in the edge's "note".`);
      else if (text.length > GW_LIMITS.failure.recommended) sink.warn(path, `The failure of ${quote(id)} has ${String(text.length)} characters; more than ${String(GW_LIMITS.failure.recommended)} widen its edge.`);
    }
    if (step.taint !== undefined && step.taint !== null) {
      const field = step.taint;
      const spreads = field === "spread" || (typeof field === "object" && !Array.isArray(field));
      if (typeof field === "object" && !Array.isArray(field)) {
        if (field.spread !== true || (field.add === undefined && field.except === undefined)) sink.error([...base, "taint"], "The object form of \"taint\" needs \"spread\": true and \"add\" or \"except\".", "Write \"taint\": \"spread\" for the rule alone, or a list of nodes.");
        for (const key of ["add", "except"] as const) (field[key] ?? []).forEach((id, k) => isNode(model, sink, [...base, "taint", key, k], id, "taint"));
      } else if (Array.isArray(field)) field.forEach((id, k) => isNode(model, sink, [...base, "taint", k], id, "taint"));
      if (spreads && !model.seeds.some((id) => vis.node(id))) sink.error([...base, "taint"], `${word} spreads the taint, but no seed is visible at ${word.toLowerCase()}.`, "Mark the nodes where the walk starts with \"seed\": true, or name the tainted nodes in a list.");
    }
    if (step.open !== undefined && step.open !== null) {
      const path: PathPart[] = [...base, "open"];
      const kind = model.kindOf(step.open);
      if (kind === undefined) sink.error(path, `No node or edge with id ${quote(step.open)}.`, `Objects that open: ${list(model.holders)}.`);
      else if (!model.isHolder(step.open)) sink.error(path, `${quote(step.open)} has no inside to open.`, model.holders.length > 0 ? `Objects that open: ${list(model.holders)}.` : "Give a node or an edge an \"inside\" first.");
      else if (hiddenNow(step.open) || (kind === "edge" && !vis.edge(step.open))) sink.error(path, `${quote(step.open)} is hidden at ${word.toLowerCase()}, so it cannot be open.`, "Show it in this step or earlier.");
    }
    for (const conflict of cur.moment.conflicts) {
      sink.error(base, `${word} sends two hops along ${quote(conflict.edge)}: ${conflict.first === "fail" ? "a failure" : conflict.first === "write" ? "a value" : conflict.first === "queue" ? "a queued node" : "a race value"} and ${conflict.second === "fail" ? "a failure" : conflict.second === "write" ? "a value" : conflict.second === "queue" ? "a queued node" : "a race value"}.`, "An edge carries one hop in a step. Fail it in one step and write through it in another.");
    }
  });
}

function checkWalkWarnings(model: GwModel, scene: GwScene, states: readonly GwState[], sink: IssueSink): void {
  let visitedSinceRestart = new Set<string>();
  let queuedSinceRestart = new Set<string>();
  scene.steps.forEach((step, i) => {
    const prev = states[i];
    const cur = states[i + 1];
    if (!prev || !cur) return;
    const base: PathPart[] = ["steps", i];
    const word = stepWord(i);
    const before = prev.lasting.walk;
    const walk = cur.lasting.walk;
    if (step.restart === true) {
      visitedSinceRestart = new Set();
      queuedSinceRestart = new Set();
    }
    const usesQueue = scene.steps.some((entry) => entry.enqueue !== undefined);
    const startQueue = step.restart === true ? [] : before.queue;
    const visits = step.visit === undefined || step.visit === null ? [] : Array.isArray(step.visit) ? step.visit : [step.visit];
    visits.forEach((id, k) => {
      const path: PathPart[] = Array.isArray(step.visit) ? [...base, "visit", k] : [...base, "visit"];
      const queued = startQueue.includes(id);
      const next = visits.length === 1 ? startQueue[0] : startQueue.find((entry) => !visits.includes(entry));
      const skipped = visits.length === 1 ? next !== id : !startQueue.slice(0, visits.length).includes(id);
      if (queued && next !== undefined && skipped) {
        sink.warn(path, `${word} visits ${quote(id)}, but ${quote(next)} is next in the queue.`, "If the walk takes nodes by another rule, say so in \"say\", or queue them in the order it takes them.");
      }
      if (!queued && usesQueue && !queuedSinceRestart.has(id) && !visitedSinceRestart.has(id) && !(model.node(id)?.seed === true)) sink.warn(path, `${word} visits ${quote(id)}, which was never queued.`);
      if (visitedSinceRestart.has(id)) sink.warn(path, `${word} visits ${quote(id)}, which was visited before.`);
    });
    (step.enqueue ?? []).forEach((id, k) => {
      const path: PathPart[] = [...base, "enqueue", k];
      if (visitedSinceRestart.has(id)) sink.warn(path, `${word} queues ${quote(id)}, which was visited earlier.`);
      if (walk.current.length > 0 && !cur.moment.hops.some((hop) => hop.to === id) && id !== step.race?.to && model.kindOf(id) === "node") {
        const c = walk.current[0] ?? "";
        const back = model.directed ? model.edgesJoining(c, id).find((e) => model.edge(e)?.from === id) : undefined;
        const failed = model.edgesJoining(c, id).find((e) => walk.failures.has(e));
        const tail = failed !== undefined ? ` ${quote(failed)} has failed.` : back !== undefined ? ` ${quote(`${c}->${id}`)} is missing; ${quote(back)} points the other way.` : "";
        sink.warn(path, `${word} queues ${quote(id)}, but no edge leads to it from ${quote(c)}, so no hop is drawn.${tail}`, failed !== undefined ? `Clear the failure of ${quote(failed)}, or queue the node where the walk reaches it.` : back !== undefined ? "Turn the edge round, or queue the node where the walk reaches it." : `Add an edge between ${quote(c)} and ${quote(id)}, or queue the node where the walk reaches it.`);
      }
    });
    for (const id of visits) visitedSinceRestart.add(id);
    for (const id of step.enqueue ?? []) queuedSinceRestart.add(id);
    const failsWithHop = cur.moment.hops.find((hop) => hop.kind === "fail");
    if (failsWithHop && step.taint !== undefined && step.taint !== null) {
      sink.warn(base, `${word} fails ${quote(failsWithHop.edge)} and spreads the taint in the same step, so the taint spreads while the failure is still on its way.`, "Fail the edge in one step and spread the taint in the next.");
    }
    const cleared = Object.entries(step.fail ?? {}).filter(([id, text]) => text === null && before.failures.has(id));
    if (cleared.length > 0 && step.taint === undefined && [...walk.taint.values()].includes("rule")) {
      sink.warn([...base, "fail"], `${word} clears the failure of ${quote(cleared[0]?.[0] ?? "")}, but the nodes it tainted stay tainted.`, "Write \"taint\": \"spread\" again, or \"taint\": null.");
    }
    if (step.taint === "spread" && sameKeys(before.taint, walk.taint) && step.restart !== true) {
      sink.warn([...base, "taint"], `"taint" at ${word.toLowerCase()} finds the nodes that are tainted already.`, "Leave it out, or fail an edge first.");
    }
    const holder = cur.lasting.open;
    const walkChanged = (step.visit !== undefined || step.enqueue !== undefined || step.write !== undefined || step.race !== undefined || step.fail !== undefined || step.restart === true);
    if (holder !== null && cur.moment.hops.length > 0) {
      sink.warn(base, `${word} queues or writes nodes while ${quote(holder)} is open, so the hop is not drawn.`, "Close the object first.");
    } else if (walkChanged && prev.lasting.open !== cur.lasting.open && (holder !== null || prev.lasting.open !== null)) {
      sink.warn(base, `${word} ${holder !== null ? "opens" : "closes"} ${quote(holder ?? prev.lasting.open ?? "")} and changes the walk outside it. The graph is not drawn while it is open, so the change is not seen.`, "Change the walk in the step before or after.");
    }
    const longest = Math.max(walk.queue.length, 0);
    if (longest > GW_LIMITS.queue.hard) sink.error(base, `The queue holds ${String(longest)} nodes at ${word.toLowerCase()}; the limit is ${String(GW_LIMITS.queue.hard)}.`, "Show a smaller graph, or a level at a time.");
    else if (longest > GW_LIMITS.queue.recommended) sink.warn(base, `The queue holds ${String(longest)} nodes at ${word.toLowerCase()}; more than ${String(GW_LIMITS.queue.recommended)} make the panel tall.`, "Show a smaller graph, or a level at a time.");
    if (cur.moment.hops.length > GW_LIMITS.hops.hard) sink.error(base, `${word} runs ${String(cur.moment.hops.length)} hops; the limit is ${String(GW_LIMITS.hops.hard)}.`, "Queue fewer nodes in one step.");
    else if (cur.moment.hops.length > GW_LIMITS.hops.recommended) sink.warn(base, `${word} runs ${String(cur.moment.hops.length)} hops; up to ${String(GW_LIMITS.hops.recommended)} reads best.`);
  });
}

function sameKeys(a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>): boolean {
  if (a.size !== b.size) return false;
  for (const key of a.keys()) if (!b.has(key)) return false;
  return true;
}

function checkOpened(model: GwModel, machine: StepMachine<GwObject, GwStep, GwLasting, GwMoment>, scene: GwScene, sink: IssueSink): void {
  for (const frame of openedFrames(model, machine)) {
    const wide = frame.width > SIZE_BUDGET.width;
    const tall = frame.height > SIZE_BUDGET.height;
    if (!wide && !tall) continue;
    const path = model.get(frame.id)?.path ?? [];
    const over = [wide ? `${String(Math.ceil(frame.width))} label sizes wide` : "", tall ? `${String(Math.ceil(frame.height))} label sizes high` : ""].filter(Boolean).join(" and ");
    sink.warn(path, `Opened, ${frame.kind} ${quote(frame.id)} is about ${over} (the budget is ${String(SIZE_BUDGET.width)} by ${String(SIZE_BUDGET.height)}).`, frame.kind === "edge" ? "Use fewer parts inside it, shorten its end nodes' labels and values, or show it in a scene of its own." : "Use fewer parts inside it, shorten the labels of its edges and of the nodes at their other ends, or show it in a scene of its own.");
  }
  scene.steps.forEach((step, i) => {
    const holder = step.open;
    const inside = typeof holder === "string" ? model.insides.get(holder) : undefined;
    if (typeof holder !== "string" || !inside) return;
    const named = INSIDE_FIELDS[inside.template].some((field) => Object.keys((step[field] as Record<string, unknown> | undefined) ?? {}).some((id) => model.insideOwning(id) === inside));
    if (named) sink.warn(["steps", i], `Step ${String(i + 1)} opens ${quote(holder)} and changes what is inside it.`, "Those changes come in with the opening, without their own animation. Open it in one step and change its inside in the next.");
  });
}

export function checkGraphWalk(input: GraphWalkSceneInput, scene: GwScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const before = sink.errors.length;
  const model = new GwModel(scene);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  warnLength(sink, ["taintLabel"], scene.taintLabel, GW_LIMITS.taintLabel, "The taint label");
  warnLength(sink, ["queue", "label"], scene.queue.label, GW_LIMITS.queueLabel, "The queue label");
  if (typeof scene.queue.visited === "string") warnLength(sink, ["queue", "visited"], scene.queue.visited, GW_LIMITS.queueLabel, "The visited header");
  checkObjectFields(sink, ["queue"], { note: scene.queue.note, ref: scene.queue.ref, data: scene.queue.data });
  const stepRange = { min: ctx.inDeck ? 2 : 4, max: GW_LIMITS.steps.recommended };
  if (scene.steps.length > stepRange.max) sink.warn(["steps"], `The scene has ${String(scene.steps.length)} steps; more than ${String(stepRange.max)} are hard to follow.`, "Show a level at a time, or split the walk into two scenes.");
  else if (scene.steps.length < stepRange.min) sink.warn(["steps"], `The scene has ${String(scene.steps.length)} ${scene.steps.length === 1 ? "step" : "steps"}; ${String(stepRange.min)} to ${String(stepRange.max)} read best${ctx.inDeck ? " inside a deck" : ""}.`);
  checkStructure(input, scene, model, sink);
  if (sink.errors.length > before) return;
  const steps = scene.steps.map((step, i) => checkStatusPatches(model, sink, step, i));
  const machine = new StepMachine(model.index, steps, gwHooks(model));
  const refs = machine.refs(sink);
  steps.forEach((step, index) => refs.checkCommon(index, step));
  scene.steps.forEach((step, i) => {
    for (const id of step.show ?? []) {
      const ghost = model.ghost(id);
      const cur = machine.states[i + 1];
      if (ghost && cur?.objects.get(ghost.of)?.hidden === true) sink.error(["steps", i, "show", (step.show ?? []).indexOf(id)], `The ghost ${quote(id)} cannot be shown here: ${quote(ghost.of)} is hidden at this step.`, "Show it in the same step or earlier.");
    }
  });
  const insides = [...model.insides.values()];
  eachKit(insides, (kit, group) => kit.checkEntries(group, steps, sink, (id) => model.describe(id)));
  checkWalkFields(model, scene, machine.states, sink);
  if (sink.errors.length > before) return;
  checkWalkWarnings(model, scene, machine.states, sink);
  if (insides.length > 0) {
    eachKit(insides, (kit, group) => kit.checkWarnings(group, steps, machine.states, sink));
    checkOpened(model, machine, scene, sink);
  }
}
