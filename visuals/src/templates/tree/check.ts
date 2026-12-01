import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { isKind, isLook, KINDS, LOOKS, TREE_LIMITS } from "./limits.js";
import { TreeModel } from "./model.js";
import type { TreeSceneInput } from "./schema.js";
import { collapsedAncestors, treeHooks, type TreeState } from "./state.js";
import type { TreeScene, TreeStep } from "./types.js";

function or(values: readonly string[]): string {
  const quoted = values.map(quote);
  return quoted.length <= 1 ? (quoted[0] ?? "") : `${quoted.slice(0, -1).join(", ")} or ${quoted[quoted.length - 1] ?? ""}`;
}

function checkNodes(model: TreeModel, scene: TreeScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    const holder = duplicate.path.slice(0, -2).join("/");
    const parent = duplicate.path.length > 2 ? [...model.index.objects.values()].find((object) => object.path.join("/") === holder)?.id : undefined;
    const suggestion = parent !== undefined ? `${parent}-${duplicate.id}` : `${duplicate.id}-2`;
    sink.error(
      [...duplicate.path, "id"],
      `Id ${quote(duplicate.id)} is used at ${formatPath(duplicate.first)} and at ${formatPath(duplicate.path)}.`,
      `Ids are unique in the whole tree. Rename one, for example ${quote(suggestion)}.`,
    );
  }
  if (!isLook(scene.look)) sink.error(["look"], `Unknown look ${quote(String(scene.look))}.`, `Use ${or(LOOKS)}.`);
  const tree = scene.look === "tree";
  const deep = model.ids.filter((id) => model.depthOf(id) > TREE_LIMITS.depth.hard);
  for (const id of deep) {
    sink.error(
      [...((model.get(id)?.path ?? []) as PathPart[]), "id"],
      `${quote(id)} is at depth ${String(model.depthOf(id))}.`,
      `A tree has at most depth ${String(TREE_LIMITS.depth.hard)}. Shorten the path, for example by writing "src/billing/refunds" as one folder label.`,
    );
  }
  const tooDeep = model.ids.find((id) => model.depthOf(id) > TREE_LIMITS.depth.recommended && model.depthOf(id) <= TREE_LIMITS.depth.hard);
  if (tooDeep !== undefined) {
    sink.warn([...((model.get(tooDeep)?.path ?? []) as PathPart[]), "id"], `${quote(tooDeep)} is at depth ${String(model.depthOf(tooDeep))}; up to ${String(TREE_LIMITS.depth.recommended)} reads best.`, "Write a chain of single folders as one folder label, for example \"db/migrations\".");
  }
  countLimit(sink, ["nodes"], model.ids.length, TREE_LIMITS.nodes, "nodes", "Fold the folders the change did not touch into one node such as \"34 other files\", or split the picture into several scenes.");
  countLimit(sink, ["nodes"], model.roots.length, TREE_LIMITS.roots, "roots", "Put the roots under one parent node.");
  if (tree) {
    const perDepth = new Map<number, number>();
    for (const id of model.ids) perDepth.set(model.depthOf(id), (perDepth.get(model.depthOf(id)) ?? 0) + 1);
    for (const [depth, count] of perDepth) countLimit(sink, ["nodes"], count, TREE_LIMITS.perDepth, `nodes at depth ${String(depth)} in the tree look`, "Collapse a subtree the story does not need, or use the list look.");
  }
  for (const id of model.ids) {
    const object = model.get(id);
    const def = model.def(id);
    if (!object || !def) continue;
    const path = object.path as PathPart[];
    if (!isKind(def.kind)) sink.error([...path, "kind"], `Unknown kind ${quote(def.kind)}.`, `Use ${or(KINDS)}.`);
    if (def.collapsed !== undefined && def.children.length === 0) {
      sink.error([...path, "collapsed"], `"collapsed" is set on ${quote(id)}, which has no children.`, "Remove \"collapsed\", or give the node children.");
    }
    if (def.kind === "file" && def.children.length > 0) {
      sink.warn([...path, "kind"], `${quote(id)} is a file with children. Did you mean the kind "folder" or "module"?`);
    }
    countLimit(sink, [...path, "children"], def.children.length, TREE_LIMITS.children, `children of ${quote(id)}`, "Group some of them under a folder node, or fold the ones the story does not need into one node.");
    checkObjectFields(sink, path, tree ? { note: def.note, ref: def.ref, data: def.data } : def);
    if (tree) {
      warnLength(sink, [...path, "label"], def.label, TREE_LIMITS.text, "The label");
      warnLength(sink, [...path, "sublabel"], def.sublabel, TREE_LIMITS.text, "The sublabel");
    }
  }
}

function checkExpansion(model: TreeModel, scene: TreeScene, sink: IssueSink): void {
  const nodeIds = model.ids;
  scene.steps.forEach((step, i) => {
    const total = (step.expand ?? []).length + (step.collapse ?? []).length;
    if (total > TREE_LIMITS.stepIds.hard) {
      sink.error(["steps", i], `Step ${String(i)} expands or collapses ${String(total)} nodes; the limit is ${String(TREE_LIMITS.stepIds.hard)}.`, "Spread the changes over several steps.");
    } else if (total > TREE_LIMITS.stepIds.recommended) {
      sink.warn(["steps", i], `Step ${String(i)} expands or collapses ${String(total)} nodes; up to ${String(TREE_LIMITS.stepIds.recommended)} reads best.`, "Spread the changes over several steps.");
    }
    for (const field of ["expand", "collapse"] as const) {
      const verb = field === "expand" ? "expands" : "collapses";
      (step[field] ?? []).forEach((id, k) => {
        const path: PathPart[] = ["steps", i, field, k];
        const object = model.get(id);
        if (!object) {
          sink.error(path, `No node with id ${quote(id)}.`, didYouMean(id, nodeIds));
          return;
        }
        if (object.children.length === 0) {
          const parent = object.parent;
          sink.error(path, `Step ${String(i)} ${verb} ${quote(id)}, which has no children.`, parent !== null ? `Expand its parent ${quote(parent)} to show it.` : `Give ${quote(id)} children, or remove it from "${field}".`);
          return;
        }
        if (field === "collapse" && (step.expand ?? []).includes(id)) {
          sink.error(path, `Step ${String(i)} both expands and collapses ${quote(id)}.`, "Keep one of them.");
        }
      });
    }
  });
}

function firstDrawn(states: readonly TreeState[], id: string): number | null {
  for (const state of states) if (state.index >= 0 && state.drawn.has(id)) return state.index;
  return null;
}

function prepared(model: TreeModel, states: readonly TreeState[], step: TreeStep, i: number, sink: IssueSink): TreeStep {
  const cur = states[i + 1];
  if (!cur) return step;
  const out: TreeStep = { ...step };
  if (step.show) {
    out.show = step.show.filter((id, k) => {
      if (!model.get(id)) return true;
      const hidden = model.ancestors(id).find((ancestor) => cur.objects.get(ancestor)?.hidden === true);
      if (hidden === undefined) return true;
      sink.error(["steps", i, "show", k], `Step ${String(i)} shows ${quote(id)}, but its ancestor ${quote(hidden)} is hidden there.`, `Show ${quote(hidden)} in this step or earlier.`);
      return false;
    });
  }
  const collapsed = (id: string, path: PathPart[]): boolean => {
    if (!model.get(id) || cur.drawn.has(id) || !cur.placed.has(id)) return true;
    const chain = collapsedAncestors(model, cur.lasting, id);
    const outer = chain[0];
    if (outer === undefined) return true;
    const from = firstDrawn(states, id);
    sink.error(
      path,
      `${quote(id)} is not drawn at step ${String(i)}: its ancestor ${quote(outer)} is collapsed.`,
      `Expand ${quoteList(chain)} in this step or earlier.${from !== null ? ` ${quote(id)} is drawn from step ${String(from)} on.` : ""}`,
    );
    return false;
  };
  if (step.focus) out.focus = step.focus.filter((id, k) => collapsed(id, ["steps", i, "focus", k]));
  if (step.pulse) out.pulse = step.pulse.filter((id, k) => collapsed(id, ["steps", i, "pulse", k]));
  if (Array.isArray(step.camera)) out.camera = step.camera.filter((id, k) => collapsed(id, ["steps", i, "camera", k]));
  if (step.callout) out.callout = step.callout.filter((callout, k) => collapsed(callout.at, ["steps", i, "callout", k, "at"]));
  return out;
}

function checkRedundant(model: TreeModel, scene: TreeScene, states: readonly TreeState[], sink: IssueSink): void {
  scene.steps.forEach((step, i) => {
    const prev = states[i];
    if (!prev) return;
    for (const field of ["expand", "collapse"] as const) {
      const was = field === "expand";
      (step[field] ?? []).forEach((id, k) => {
        if (!model.hasChildren(id) || prev.lasting.expanded.get(id) !== was) return;
        if (field === "expand" ? (step.collapse ?? []).includes(id) : (step.expand ?? []).includes(id)) return;
        sink.warn(["steps", i, field, k], `Step ${String(i)} ${field === "expand" ? "expands" : "collapses"} ${quote(id)}, which is already ${field === "expand" ? "expanded" : "collapsed"}.`, `Remove it from "${field}".`);
      });
    }
  });
}

export function checkTree(_input: TreeSceneInput, scene: TreeScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const before = sink.errors.length;
  const model = new TreeModel(scene);
  checkNodes(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  checkExpansion(model, scene, sink);
  if (sink.errors.length > before) return;
  const machine = new StepMachine(model.index, scene.steps, treeHooks(model));
  const refs = machine.refs(sink);
  scene.steps.forEach((step, i) => refs.checkCommon(i, prepared(model, machine.states, step, i, sink)));
  if (sink.errors.length > before) return;
  checkRedundant(model, scene, machine.states, sink);
}
