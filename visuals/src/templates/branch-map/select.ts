import type { AnyState, ItemFacts, Relation, SelectionAt, SelectionSource } from "../../core/selection.js";
import { plural, quote } from "../../core/words.js";
import type { BmEngine } from "./engine.js";
import type { BmFrame } from "./frame.js";
import type { BmModel } from "./model.js";
import { runText, shaShown } from "./numbers.js";
import type { BmState } from "./state.js";

export function bmLabel(model: BmModel, id: string, state: AnyState): string {
  const own = state.objects.get(id)?.label;
  if (own !== null && own !== undefined) return own;
  const link = model.linkOf(id);
  if (link) return `${plainOf(model, link.from, state)} → ${plainOf(model, link.to, state)}`;
  return model.commitOf(id) ? plainOf(model, id, state) : id;
}

function plainOf(model: BmModel, id: string, state: AnyState): string {
  const commit = model.commitOf(id);
  if (!commit) return id;
  if (commit.count !== undefined) return state.objects.get(id)?.label ?? runText(commit.count);
  return shaShown(commit.sha ?? id);
}

function definitionOf(model: BmModel, id: string): Pick<ItemFacts, "note" | "ref" | "data"> {
  const fields = model.definitionOf(id) as { note?: string; ref?: ItemFacts["ref"]; data?: ItemFacts["data"] } | undefined;
  const out: Pick<ItemFacts, "note" | "ref" | "data"> = {};
  if (fields?.note !== undefined) out.note = fields.note;
  if (fields?.ref !== undefined) out.ref = fields.ref;
  if (fields?.data !== undefined) out.data = fields.data;
  return out;
}

function named(model: BmModel, id: string, at: SelectionAt): string {
  const plain = plainOf(model, id, at.state);
  const label = at.state.objects.get(id)?.label;
  return label !== null && label !== undefined && label !== plain ? `${plain} ${quote(label)}` : plain;
}

function drawnBefore(model: BmModel, id: string, at: SelectionAt, step: -1 | 1): string | undefined {
  const info = model.commits.get(id);
  if (!info) return undefined;
  const list = info.branch.commits;
  for (let i = info.position + step; i >= 0 && i < list.length; i += step) {
    const other = list[i];
    if (other && at.drawn.has(other.id)) return other.id;
  }
  return undefined;
}

function branchFacts(model: BmModel, id: string, at: SelectionAt, state: BmState): ItemFacts | undefined {
  const branch = model.branchOf(id);
  if (!branch) return undefined;
  const lane = model.laneOf(id);
  const base = branch.base === undefined ? undefined : model.commits.get(branch.base);
  const counters = state.moment.counters.get(id) ?? null;
  const mergedBy = state.moment.mergedBy.get(id) ?? null;
  const inline: string[] = [];
  const relations: Relation[] = [];
  if (lane === 0) inline.push("The trunk");
  else if (base) {
    inline.push(`Forks from ${named(model, base.commit.id, at)} on ${quote(at.label(base.branch.id))}`);
    if (counters) inline.push(`${counters.text.replace(" · ", " and ")} ${quote(at.label(base.branch.id))}`);
    else if (mergedBy !== null) inline.push(`Merged by ${named(model, mergedBy, at)}`);
    if (at.drawn.has(base.commit.id)) relations.push({ role: "forks-from", id: base.commit.id, label: at.label(base.commit.id) });
  }
  for (const commit of branch.commits) if (at.drawn.has(commit.id)) relations.push({ role: "contains", id: commit.id, label: at.label(commit.id) });
  for (const chip of model.chips) if (chip.branch === id && at.drawn.has(chip.id)) relations.push({ role: "contains", id: chip.id, label: at.label(chip.id) });
  if (mergedBy !== null && at.drawn.has(mergedBy)) relations.push({ role: "merged-by", id: mergedBy, label: at.label(mergedBy) });
  return {
    type: "branch",
    noun: "Branch",
    ...definitionOf(model, id),
    extra: { trunk: lane === 0, base: lane === 0 ? null : (branch.base ?? null), commits: branch.commits.map((commit) => commit.id), ahead: counters?.ahead ?? null, behind: counters?.behind ?? null, mergedBy },
    relations,
    inline,
  };
}

function commitFacts(model: BmModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const info = model.commits.get(id);
  if (!info) return undefined;
  const { commit, branch, position } = info;
  const run = commit.count !== undefined;
  const where = `${String(position + 1)} of ${String(branch.commits.length)} on ${quote(at.label(branch.id))}`;
  const inline = [run ? `${runText(commit.count ?? 0)} shown as one, ${where}` : `Commit ${shaShown(commit.sha ?? id)}, ${where}`];
  if (commit.merge !== undefined) inline.push(`Merges ${quote(at.label(commit.merge))}`);
  const relations: Relation[] = [];
  const add = (role: string, other: string | undefined, via?: { id: string; label: string | null }) => {
    if (other === undefined || !at.drawn.has(other)) return;
    relations.push({ role, id: other, label: at.label(other), ...(via ? { via: via.id, viaLabel: via.label } : {}) });
  };
  if (at.drawn.has(branch.id)) add("inside", branch.id);
  add("after", drawnBefore(model, id, at, -1) ?? (position === 0 ? branch.base : undefined));
  add("before", drawnBefore(model, id, at, 1));
  for (const other of model.branches) if (other.base === id) add("base-of", other.id);
  if (commit.merge !== undefined) add("merges", commit.merge);
  for (const bracket of model.brackets) if (bracket.branch === branch.id && groupedIds(model, bracket.id).includes(id)) add("in", bracket.id);
  for (const link of model.links) {
    if (!at.drawn.has(link.id)) continue;
    const via = { id: link.id, label: at.state.objects.get(link.id)?.label ?? null };
    if (link.from === id) add(link.kind === "landed" ? "landed-as" : link.kind === "replaced" ? "replaced-by" : "related-to", link.to, via);
    if (link.to === id) add(link.kind === "landed" ? "landing-of" : link.kind === "replaced" ? "replaces" : "related-to", link.from, via);
  }
  return {
    type: "commit",
    noun: run ? "Run" : "Commit",
    ...definitionOf(model, id),
    extra: { branch: branch.id, sha: commit.sha ?? null, count: commit.count ?? 1, merge: commit.merge ?? null, position: position + 1 },
    relations,
    inline,
  };
}

function groupedIds(model: BmModel, id: string): string[] {
  const bracket = model.bracketOf(id);
  const branch = bracket ? model.branchOf(bracket.branch) : undefined;
  if (!bracket || !branch) return [];
  const from = branch.commits.findIndex((commit) => commit.id === bracket.from);
  const to = branch.commits.findIndex((commit) => commit.id === bracket.to);
  return from < 0 || to < from ? [] : branch.commits.slice(from, to + 1).map((commit) => commit.id);
}

function chipFacts(model: BmModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const chip = model.chipOf(id);
  if (!chip) return undefined;
  const inline = [`On ${quote(at.label(chip.branch))}`];
  if (chip.tone === "strong") inline.push("Needs action");
  if (chip.tone === "unsure") inline.push("Not certain");
  return { type: "chip", noun: "Chip", ...definitionOf(model, id), extra: { branch: chip.branch, tone: chip.tone }, relations: at.drawn.has(chip.branch) ? [{ role: "on", id: chip.branch, label: at.label(chip.branch) }] : [], inline };
}

function bracketFacts(model: BmModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const bracket = model.bracketOf(id);
  if (!bracket) return undefined;
  const ids = groupedIds(model, id);
  const total = ids.reduce((sum, other) => sum + (model.commitOf(other)?.count ?? 1), 0);
  const inline = [`Groups ${plural(total, "commit")} on ${quote(at.label(bracket.branch))}: ${plainOf(model, bracket.from, at.state)} to ${plainOf(model, bracket.to, at.state)}`];
  const relations: Relation[] = [];
  if (at.drawn.has(bracket.branch)) relations.push({ role: "on", id: bracket.branch, label: at.label(bracket.branch) });
  for (const other of ids) if (at.drawn.has(other)) relations.push({ role: "groups", id: other, label: at.label(other) });
  return { type: "bracket", noun: "Bracket", ...definitionOf(model, id), extra: { branch: bracket.branch, from: bracket.from, to: bracket.to, commits: ids }, relations, inline };
}

const VERBS = { landed: "landed as", replaced: "is probably replaced by", related: "is related to" } as const;

function linkFacts(model: BmModel, id: string, at: SelectionAt): ItemFacts | undefined {
  const link = model.linkOf(id);
  if (!link) return undefined;
  const relations: Relation[] = [{ role: "from", id: link.from, label: at.label(link.from) }, { role: "to", id: link.to, label: at.label(link.to) }];
  return { type: "link", noun: "Link", ...definitionOf(model, id), extra: { from: link.from, to: link.to, kind: link.kind }, relations, inline: [`${named(model, link.from, at)} ${VERBS[link.kind]} ${named(model, link.to, at)}`] };
}

export function bmOrder(model: BmModel, drawn: ReadonlySet<string>): string[] {
  const ids = [...model.branches.flatMap((branch) => [branch.id, ...branch.commits.map((commit) => commit.id)]), ...model.chips.map((chip) => chip.id), ...model.brackets.map((bracket) => bracket.id), ...model.links.map((link) => link.id)];
  return ids.filter((id) => drawn.has(id));
}

export function bmSelection(engine: BmEngine): SelectionSource<BmFrame> {
  const model = engine.model;
  return {
    state: (step) => engine.state(step) as AnyState,
    order: (drawn) => bmOrder(model, drawn),
    label: (id, state) => bmLabel(model, id, state),
    facts: (id, at) => {
      switch (model.typeOf(id)) {
        case "branch":
          return branchFacts(model, id, at, at.state as BmState);
        case "commit":
          return commitFacts(model, id, at);
        case "chip":
          return chipFacts(model, id, at);
        case "bracket":
          return bracketFacts(model, id, at);
        case "link":
          return linkFacts(model, id, at);
        default:
          return undefined;
      }
    },
  };
}
