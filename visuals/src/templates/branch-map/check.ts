import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import type { Patch } from "../../core/state.js";
import { didYouMean, quote } from "../../core/words.js";
import { BM_LIMITS, SHA_PATTERN } from "./limits.js";
import { BmModel } from "./model.js";
import type { BranchMapSceneInput } from "./schema.js";
import { bmHooks, type BmState } from "./state.js";
import type { BmScene, BmStep } from "./types.js";

function fieldsOf(object: { sublabel?: string; note?: string; ref?: readonly unknown[]; data?: Record<string, string | number | boolean> }): Parameters<typeof checkObjectFields>[2] {
  return { sublabel: object.sublabel, note: object.note, ref: object.ref, data: object.data };
}

function list(ids: readonly string[]): string {
  return ids.join(", ");
}

function checkBranches(model: BmModel, scene: BmScene, sink: IssueSink): void {
  const names = model.branches.map((branch) => branch.id);
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: branches, commits, chips, brackets and links together. A sha is not an id. Rename one of the two.");
  }
  countLimit(sink, ["branches"], scene.branches.length, BM_LIMITS.branches, "branches", "Draw the branches the story is about and say the others.");
  scene.branches.forEach((branch, bi) => {
    const path: PathPart[] = ["branches", bi];
    checkObjectFields(sink, path, fieldsOf(branch));
    warnLength(sink, [...path, "label"], branch.label, BM_LIMITS.branchLabel, "The branch name");
    if (branch.commits.length === 0) sink.error([...path, "commits"], `Branch ${quote(branch.id)} has no commits.`, "Give it at least one commit. A branch with nothing of its own is a chip on the commit's branch.");
    countLimit(sink, [...path, "commits"], branch.commits.length, BM_LIMITS.commits, `commits on ${quote(branch.id)}`, "Draw the commits nobody names as a run, with a count.");
    if (bi === 0) {
      if (branch.base !== undefined) sink.error([...path, "base"], `The trunk ${quote(branch.id)} has "base".`, 'The first branch is the trunk and forks from nothing. Remove "base", or move the branch down.');
      return;
    }
    if (branch.base === undefined) {
      sink.error([...path, "base"], `Branch ${quote(branch.id)} has no "base".`, "Every branch except the first forks from a commit of a branch listed before it. Write that commit's id in \"base\".");
      return;
    }
    const base = model.commits.get(branch.base);
    if (!base) {
      sink.error([...path, "base"], `No commit with id ${quote(branch.base)}.`, `${didYouMean(branch.base, model.commitIds()) ?? ""} "base" is the id of a commit, not of a branch, and not a sha.`.trim());
    } else if (base.lane >= bi) {
      sink.error([...path, "base"], `Branch ${quote(branch.id)} forks from ${quote(branch.base)}, which is on ${base.lane === bi ? "the branch itself" : "a branch listed after it"}.`, `List ${quote(branch.id)} after the branch of ${quote(branch.base)}, or fork it from an earlier commit. Branches: ${list(names)}.`);
    }
  });
}

function checkCommits(model: BmModel, sink: IssueSink): void {
  const seen = new Map<string, string>();
  let labelled = 0;
  model.branches.forEach((branch, bi) => {
    branch.commits.forEach((commit, ci) => {
      const path: PathPart[] = ["branches", bi, "commits", ci];
      checkObjectFields(sink, path, fieldsOf(commit));
      warnLength(sink, [...path, "label"], commit.label, BM_LIMITS.commitLabel, "The label");
      if (commit.label !== undefined) labelled++;
      if (commit.count !== undefined) {
        if (!Number.isInteger(commit.count) || commit.count < 2) sink.error([...path, "count"], `Run ${quote(commit.id)} has "count" ${String(commit.count)}.`, 'A single commit has a sha instead of a count. "count" is a whole number of at least 2.');
        if (commit.sha !== undefined) sink.error([...path, "sha"], `Run ${quote(commit.id)} has the sha ${quote(commit.sha)}.`, 'A run stands for several commits and has no sha. Remove "sha", or remove "count".');
        return;
      }
      if (commit.sha === undefined) {
        sink.error([...path, "sha"], `Commit ${quote(commit.id)} has no sha.`, 'Write the short sha as git log prints it, or give "count" for a run of commits nobody names.');
        return;
      }
      if (!SHA_PATTERN.test(commit.sha)) {
        const lower = commit.sha.toLowerCase();
        sink.error([...path, "sha"], `Commit ${quote(commit.id)} has the sha ${quote(commit.sha)}.`, SHA_PATTERN.test(lower) ? `Write the sha in lower case: ${quote(lower)}.` : "A sha is 4 to 40 characters of 0-9a-f, as git prints it.");
        return;
      }
      const same = seen.get(commit.sha);
      if (same !== undefined) sink.error([...path, "sha"], `Commits ${quote(same)} and ${quote(commit.id)} have the same sha ${quote(commit.sha)}.`, "A commit is drawn once. Use a link to show where else its work is.");
      else seen.set(commit.sha, commit.id);
    });
  });
  if (labelled > BM_LIMITS.labelled.recommended) sink.warn(["branches"], `${String(labelled)} commits have a label; up to ${String(BM_LIMITS.labelled.recommended)} reads best.`, "Label the commits the narration names and draw the rest as a run.");
}

function checkMerges(model: BmModel, sink: IssueSink): void {
  const by = new Map<string, string>();
  model.branches.forEach((branch, bi) => {
    branch.commits.forEach((commit, ci) => {
      if (commit.merge === undefined) return;
      const path: PathPart[] = ["branches", bi, "commits", ci, "merge"];
      const merged = model.branchOf(commit.merge);
      if (!merged) {
        sink.error(path, `No branch with id ${quote(commit.merge)}.`, `${didYouMean(commit.merge, model.branches.map((entry) => entry.id)) ?? ""} "merge" is the id of a branch.`.trim());
        return;
      }
      const base = merged.base === undefined ? undefined : model.commits.get(merged.base);
      const hint = "A merge commit comes after the commit its branch forks from, on the same branch.";
      if (model.laneOf(merged.id) === 0) sink.error(path, `Commit ${quote(commit.id)} merges the trunk ${quote(merged.id)}.`, "The trunk is merged into nothing. Only a branch that forks from this commit's branch can be merged.");
      else if (!base || base.branch.id !== branch.id) sink.error(path, `Commit ${quote(commit.id)} merges ${quote(merged.id)}, which does not fork from ${quote(branch.id)}.`, hint);
      else if (base.position >= ci) sink.error(path, `Commit ${quote(commit.id)} merges ${quote(merged.id)}, which forks from ${quote(base.commit.id)}${base.position === ci ? " itself" : ", after it"}.`, hint);
      const earlier = by.get(merged.id);
      if (earlier !== undefined) sink.error(path, `Branch ${quote(merged.id)} is merged twice, by ${quote(earlier)} and ${quote(commit.id)}.`, "A branch is merged once. Draw the second merge as a link of kind \"landed\".");
      else by.set(merged.id, commit.id);
    });
  });
}

function checkAttachments(model: BmModel, scene: BmScene, sink: IssueSink): void {
  const branches = model.branches.map((branch) => branch.id);
  const commits = [...model.commitIds()];
  const noBranch = (path: PathPart[], noun: string, owner: string, wrong: string) => {
    sink.error(path, `${noun} ${quote(owner)} is on ${quote(wrong)}, which is not a branch.`, `${didYouMean(wrong, branches) ?? ""} Branches: ${list(branches)}.`.trim());
  };
  scene.chips.forEach((chip, i) => {
    const path: PathPart[] = ["chips", i];
    checkObjectFields(sink, path, fieldsOf(chip));
    warnLength(sink, [...path, "label"], chip.label, BM_LIMITS.chipLabel, "The label");
    if (!model.branchOf(chip.branch)) noBranch([...path, "branch"], "Chip", chip.id, chip.branch);
  });
  for (const branch of model.branches) countLimit(sink, ["chips"], model.chips.filter((chip) => chip.branch === branch.id).length, BM_LIMITS.chips, `chips on ${quote(branch.id)}`, "Say the rest in the narration.");
  countLimit(sink, ["brackets"], scene.brackets.length, BM_LIMITS.brackets, "brackets", "Keep the groups the narration names.");
  countLimit(sink, ["links"], scene.links.length, BM_LIMITS.links, "links", "Keep the links the narration names.");
  scene.brackets.forEach((bracket, i) => {
    const path: PathPart[] = ["brackets", i];
    checkObjectFields(sink, path, bracket);
    const branch = model.branchOf(bracket.branch);
    if (!branch) {
      noBranch([...path, "branch"], "Bracket", bracket.id, bracket.branch);
      return;
    }
    const ends = (["from", "to"] as const).map((key) => {
      const id = bracket[key];
      const info = model.commits.get(id);
      if (!info) sink.error([...path, key], `Bracket ${quote(bracket.id)} starts or ends at ${quote(id)}, which is not a commit.`, `${didYouMean(id, commits) ?? ""} Commits of ${quote(branch.id)}: ${list(branch.commits.map((commit) => commit.id))}.`.trim());
      else if (info.branch.id !== branch.id) sink.error([...path, key], `Bracket ${quote(bracket.id)} is on ${quote(branch.id)}, but ${quote(id)} is on ${quote(info.branch.id)}.`, `Name commits of ${quote(branch.id)}: ${list(branch.commits.map((commit) => commit.id))}.`);
      return info?.branch.id === branch.id ? info.position : -1;
    });
    const [from, to] = ends as [number, number];
    if (from >= 0 && to >= 0 && to < from) sink.error(path, `Bracket ${quote(bracket.id)} runs from ${quote(bracket.from)} back to ${quote(bracket.to)}.`, 'Write the older commit in "from".');
  });
  scene.links.forEach((link, i) => {
    const path: PathPart[] = ["links", i];
    checkObjectFields(sink, path, link);
    for (const key of ["from", "to"] as const) {
      if (!model.commits.has(link[key])) sink.error([...path, key], `Link ${quote(link.id)} joins ${quote(link[key])}, which is not a commit.`, `${didYouMean(link[key], commits) ?? ""} Commits: ${list(commits)}.`.trim());
    }
    if (link.from === link.to) sink.error(path, `Link ${quote(link.id)} joins ${quote(link.from)} to itself.`, "A link joins two different commits.");
  });
}

function checkGutters(model: BmModel, sink: IssueSink): boolean {
  const byGutter = new Map<number, ReturnType<BmModel["connectors"]>>();
  for (const connector of model.connectors()) byGutter.set(connector.gutter, [...(byGutter.get(connector.gutter) ?? []), connector]);
  let ok = true;
  for (const [gutter, connectors] of byGutter) {
    if (connectors.length <= BM_LIMITS.gutter.recommended) continue;
    const forks = connectors.filter((connector) => connector.kind === "fork");
    const bases = new Set(forks.map((connector) => model.branchOf(connector.id)?.base));
    const word = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"][connectors.length] ?? String(connectors.length);
    const fromOne = forks.length === connectors.length && bases.size === 1;
    const base = quote([...bases][0] ?? "");
    if (connectors.length > BM_LIMITS.gutter.hard) {
      const what = fromOne ? `${word} branches fork from ${base}` : `${word} connectors run in the gutter after column ${String(gutter)}`;
      sink.error(["branches"], `${what}, but a gutter holds three connectors.`, "Fork one of them from another commit, or leave one out.");
      ok = false;
    } else {
      const what = fromOne ? `${word} branches fork from ${base}, so ${word.toLowerCase()} connectors run in the gutter after it` : `${word} connectors run in the gutter after column ${String(gutter)}, over the recommended two`;
      sink.warn(["branches"], `${what}.`, "Fork one of them from a later commit, or leave one out.");
    }
  }
  return ok;
}

function drawnPrefix(model: BmModel, state: BmState, step: number, sink: IssueSink, reported: Set<string>): void {
  const where = step < 0 ? "at the start" : `at step ${String(step)}`;
  for (const branch of model.branches) {
    if (!state.drawn.has(branch.id)) continue;
    const drawn = branch.commits.map((commit) => state.drawn.has(commit.id));
    const hole = drawn.indexOf(false);
    const later = hole < 0 ? -1 : drawn.indexOf(true, hole);
    const first = branch.commits[hole];
    const second = branch.commits[later];
    if (hole >= 0 && later >= 0 && first && second && !reported.has(`${first.id}:${second.id}`)) {
      reported.add(`${first.id}:${second.id}`);
      sink.error(step < 0 ? ["branches"] : ["steps", step], `${quote(first.id)} is hidden ${where} but ${quote(second.id)} after it on ${quote(branch.id)} is drawn.`, `Commits are drawn from the oldest. Show ${quote(first.id)} ${step < 0 ? "from the start" : `at step ${String(step)} or earlier`}.`);
    }
    const base = branch.base;
    if (base !== undefined && model.commits.has(base) && !state.drawn.has(base) && !reported.has(`base:${branch.id}:${base}`)) {
      reported.add(`base:${branch.id}:${base}`);
      sink.error(step < 0 ? ["branches"] : ["steps", step], `Branch ${quote(branch.id)} is drawn ${where} but its base ${quote(base)} is hidden.`, `Show ${quote(base)} ${step < 0 ? "from the start" : "in this step or earlier"}.`);
    }
  }
  for (const { commit, merged } of model.mergers()) {
    const last = model.lastOf(merged);
    if (state.drawn.has(commit.id) && last && !state.drawn.has(last.id) && !reported.has(`merge:${commit.id}:${last.id}`)) {
      reported.add(`merge:${commit.id}:${last.id}`);
      sink.error(step < 0 ? ["branches"] : ["steps", step], `${quote(commit.id)} is drawn ${where} but ${quote(merged.id)}'s last commit ${quote(last.id)} is not.`, `Show the branch first, or hide the merge commit until it is.`);
    }
  }
}

function withoutCommitBadges(model: BmModel, step: BmStep, index: number, sink: IssueSink): BmStep {
  if (!step.set) return step;
  const set: Record<string, Patch> = {};
  for (const [id, patch] of Object.entries(step.set)) {
    if (model.typeOf(id) === "commit" && patch.badge !== undefined) {
      sink.error(["steps", index, "set", id, "badge"], "A commit has no badge.", "Put the text in a chip, a bracket or a callout.");
      set[id] = { ...patch, badge: undefined };
    } else set[id] = patch;
  }
  return { ...step, set };
}

function checkLandings(model: BmModel, sink: IssueSink): void {
  for (const { commit, merged } of model.mergers()) {
    const link = model.links.find((entry) => entry.kind === "landed" && entry.to === commit.id && model.commits.get(entry.from)?.branch.id === merged.id);
    if (link) sink.warn(["links", model.links.indexOf(link)], `${quote(commit.id)} merges ${quote(merged.id)} and a link says ${quote(link.from)} landed as it. Keep one.`, "A merge commit already joins the branch to the trunk. Use a link of kind \"landed\" for a squash merge or a cherry-pick only.");
  }
}

export function checkBranchMap(_input: BranchMapSceneInput, scene: BmScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new BmModel(scene);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  checkBranches(model, scene, sink);
  checkCommits(model, sink);
  checkMerges(model, sink);
  checkAttachments(model, scene, sink);
  if (sink.errors.length > 0) return;
  countLimit(sink, ["branches"], model.columnCount, BM_LIMITS.columns, "columns", "Draw the commits nobody names as a run, or split the story into two scenes.");
  if (!checkGutters(model, sink) || sink.errors.length > 0) return;
  checkLandings(model, sink);
  const machine = new StepMachine(model.index, scene.steps, bmHooks(model));
  const reported = new Set<string>();
  machine.states.forEach((state, i) => drawnPrefix(model, state, i - 1, sink, reported));
  const steps = scene.steps.map((step, i) => withoutCommitBadges(model, step, i, sink));
  const refs = machine.refs(sink);
  steps.forEach((step, index) => refs.checkCommon(index, step));
}

