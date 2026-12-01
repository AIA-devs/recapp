import type { PathPart } from "../../core/issues.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { LINE_STATUSES } from "../../core/schema.js";
import { BRANCH_STATUSES, COMMIT_STATUSES } from "./limits.js";
import { runText, shaShown } from "./numbers.js";
import type { BmBracket, BmBranch, BmChip, BmCommit, BmLink, BmScene } from "./types.js";

export type BmType = "branch" | "commit" | "chip" | "bracket" | "link";

export const BM_TYPES: readonly ObjectType[] = [
  { name: "branch", line: false, hideable: true, noun: "branch", patch: { status: BRANCH_STATUSES, badge: true, label: true, sublabel: true } },
  { name: "commit", line: false, hideable: true, noun: "commit", patch: { status: COMMIT_STATUSES, badge: false, label: true, sublabel: false } },
  { name: "chip", line: false, hideable: true, noun: "chip", patch: { status: null, badge: false, label: true, sublabel: false } },
  { name: "bracket", line: false, hideable: true, noun: "bracket", patch: { status: null, badge: false, label: true, sublabel: false } },
  { name: "link", line: true, hideable: true, noun: "link", patch: { status: LINE_STATUSES, badge: false, label: true, sublabel: false } },
];

export interface BmObject extends SceneObject {
  type: BmType;
}

export interface CommitInfo {
  commit: BmCommit;
  branch: BmBranch;
  lane: number;
  position: number;
}

export interface Connector {
  kind: "fork" | "merge";
  id: string;
  gutter: number;
  fromLane: number;
  toLane: number;
}

export class BmModel {
  readonly index = new ObjectIndex<BmObject>(BM_TYPES);
  readonly branches: BmBranch[] = [];
  readonly chips: BmChip[] = [];
  readonly brackets: BmBracket[] = [];
  readonly links: BmLink[] = [];
  readonly commits = new Map<string, CommitInfo>();
  readonly columns = new Map<string, number>();
  private readonly lanes = new Map<string, number>();
  private readonly defs = new Map<string, BmBranch | BmCommit | BmChip | BmBracket | BmLink>();
  private readonly commitOrder: string[] = [];
  columnCount = 0;

  constructor(readonly scene: BmScene) {
    let order = 0;
    const add = (id: string, type: BmType, path: PathPart[], def: { label?: string; sublabel?: string; hidden?: boolean; change?: BmBranch["change"] }, containers: string[], ends: [string, string] | null) => {
      const fresh = !this.index.get(id);
      this.index.add({ id, type, order: order++, path, containers, ends, label: def.label ?? null, sublabel: def.sublabel ?? null, hidden: def.hidden === true, change: def.change ?? null });
      return fresh;
    };
    scene.branches.forEach((branch, bi) => {
      if (!add(branch.id, "branch", ["branches", bi], branch, [], null)) return;
      const lane = this.branches.length;
      this.branches.push(branch);
      this.lanes.set(branch.id, lane);
      this.defs.set(branch.id, branch);
      branch.commits.forEach((commit, ci) => {
        if (!add(commit.id, "commit", ["branches", bi, "commits", ci], commit, [branch.id], null)) return;
        this.commits.set(commit.id, { commit, branch, lane, position: ci });
        this.commitOrder.push(commit.id);
        this.defs.set(commit.id, commit);
      });
    });
    scene.chips.forEach((chip, i) => {
      if (!add(chip.id, "chip", ["chips", i], chip, [chip.branch], null)) return;
      this.chips.push(chip);
      this.defs.set(chip.id, chip);
    });
    scene.brackets.forEach((bracket, i) => {
      if (!add(bracket.id, "bracket", ["brackets", i], bracket, [bracket.branch], null)) return;
      this.brackets.push(bracket);
      this.defs.set(bracket.id, bracket);
    });
    scene.links.forEach((link, i) => {
      if (!add(link.id, "link", ["links", i], link, [], [link.from, link.to])) return;
      this.links.push(link);
      this.defs.set(link.id, link);
    });
    this.index.seal();
    const memo = new Map<string, number>();
    const visiting = new Set<string>();
    for (const id of this.commitOrder) this.columns.set(id, this.columnOf(id, memo, visiting));
    this.columnCount = this.columns.size === 0 ? 0 : Math.max(...this.columns.values()) + 1;
  }

  private columnOf(id: string, memo: Map<string, number>, visiting: Set<string>): number {
    const known = memo.get(id);
    if (known !== undefined) return known;
    const info = this.commits.get(id);
    if (!info || visiting.has(id)) return 0;
    visiting.add(id);
    let column = 0;
    if (info.position === 0) {
      const base = info.branch.base;
      column = base !== undefined && this.commits.has(base) ? this.columnOf(base, memo, visiting) + 1 : 0;
    } else {
      const before = info.branch.commits[info.position - 1];
      column = before ? this.columnOf(before.id, memo, visiting) + 1 : 0;
    }
    const merged = info.commit.merge === undefined ? undefined : this.branchOf(info.commit.merge);
    const last = merged?.commits[merged.commits.length - 1];
    if (last) column = Math.max(column, this.columnOf(last.id, memo, visiting) + 1);
    visiting.delete(id);
    memo.set(id, column);
    return column;
  }

  typeOf(id: string): BmType | undefined {
    return this.index.get(id)?.type;
  }

  laneOf(branch: string): number {
    return this.lanes.get(branch) ?? -1;
  }

  branchOf(id: string): BmBranch | undefined {
    return this.typeOf(id) === "branch" ? (this.defs.get(id) as BmBranch) : undefined;
  }

  commitOf(id: string): BmCommit | undefined {
    return this.commits.get(id)?.commit;
  }

  chipOf(id: string): BmChip | undefined {
    return this.typeOf(id) === "chip" ? (this.defs.get(id) as BmChip) : undefined;
  }

  bracketOf(id: string): BmBracket | undefined {
    return this.typeOf(id) === "bracket" ? (this.defs.get(id) as BmBracket) : undefined;
  }

  linkOf(id: string): BmLink | undefined {
    return this.typeOf(id) === "link" ? (this.defs.get(id) as BmLink) : undefined;
  }

  definitionOf(id: string): BmBranch | BmCommit | BmChip | BmBracket | BmLink | undefined {
    return this.defs.get(id);
  }

  columnOfCommit(id: string): number {
    return this.columns.get(id) ?? 0;
  }

  isRun(id: string): boolean {
    return this.commits.get(id)?.commit.count !== undefined;
  }

  baseBranch(branch: BmBranch): BmBranch | undefined {
    const base = branch.base === undefined ? undefined : this.commits.get(branch.base);
    return base?.branch;
  }

  lastOf(branch: BmBranch): BmCommit | undefined {
    return branch.commits[branch.commits.length - 1];
  }

  mergers(): { commit: BmCommit; merged: BmBranch }[] {
    const out: { commit: BmCommit; merged: BmBranch }[] = [];
    for (const id of this.commitOrder) {
      const commit = this.commits.get(id)?.commit;
      const merged = commit?.merge === undefined ? undefined : this.branchOf(commit.merge);
      if (commit && merged) out.push({ commit, merged });
    }
    return out;
  }

  connectors(): Connector[] {
    const out: Connector[] = [];
    for (const branch of this.branches) {
      const base = branch.base === undefined ? undefined : this.commits.get(branch.base);
      if (!base) continue;
      out.push({ kind: "fork", id: branch.id, gutter: this.columnOfCommit(base.commit.id), fromLane: base.lane, toLane: this.laneOf(branch.id) });
    }
    for (const { commit, merged } of this.mergers()) {
      const info = this.commits.get(commit.id);
      if (info) out.push({ kind: "merge", id: commit.id, gutter: this.columnOfCommit(commit.id) - 1, fromLane: this.laneOf(merged.id), toLane: info.lane });
    }
    return out;
  }

  commitIds(): readonly string[] {
    return this.commitOrder;
  }

  shaOf(id: string): string | null {
    const sha = this.commits.get(id)?.commit.sha;
    return sha === undefined ? null : shaShown(sha);
  }

  plainLabel(id: string): string {
    const commit = this.commitOf(id);
    if (!commit) return id;
    return commit.label ?? (commit.count !== undefined ? runText(commit.count) : shaShown(commit.sha ?? id));
  }

  variants(id: string, key: "label" | "sublabel" | "badge"): string[] {
    const out = new Set<string>();
    const base = key === "badge" ? null : this.index.get(id)?.[key];
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.[key];
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  get hasCallout(): boolean {
    return this.scene.steps.some((step) => (step.callout?.length ?? 0) > 0);
  }
}
