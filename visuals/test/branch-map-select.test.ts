import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { example } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { bmScene } from "./branch-map-fixtures.js";

const local = (): Record<string, unknown> => example("branch-map-local-fixes");
const open = (): Record<string, unknown> => example("branch-map-open-branches");

describe("branch-map: payload and text (section 9)", () => {
  it("the trunk", () => {
    const { element, item } = described(local(), "main", 5);
    expect(item).toMatchObject({ type: "branch", trunk: true, base: null, commits: ["design", "main-more", "reorg-fix"], ahead: null, behind: null, mergedBy: null });
    expect(element.text).toContain('Branch "main" (id main). The trunk.');
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["contains:design", "contains:main-more", "contains:reorg-fix"]);
    expect(element.text).toContain("Contains: design merged, 7 commits, reorg fix.");
  });

  it("a branch with counters: where it forks from, how far ahead and behind", () => {
    const { element, item } = described(local(), "fixes", 5);
    expect(item).toMatchObject({ trunk: false, base: "design", ahead: 9, behind: 8, mergedBy: null, sublabel: "local, 26–27 Nov" });
    expect(item["commits"]).toHaveLength(7);
    expect(element.text).toContain('Badge: "not built". Forks from 3fa91c2 "design merged" on "main". 9 ahead and 8 behind "main".');
    expect(element.text).toContain("Forks from: design merged.");
    expect(element.text).toContain("Contains: a81f2c4, own failures, empty reads, drain ranges, keep standing, sort by depth, 3 commits, not pushed, needs rebase.");
    expect(item.relations.map((r) => r.role)).toEqual(["forks-from", ...Array<string>(9).fill("contains")]);
  });

  it("a merged branch has no counters and says by which commit", () => {
    const { element, item } = described(open(), "design", 1);
    expect(item).toMatchObject({ ahead: null, behind: null, mergedBy: "design-merge" });
    expect(element.text).toContain('In focus. Forks from 8e21b07 "release 3.2" on "main". Merged by c3a424b "merge design".');
    expect(element.text).toContain("Merged by: merge design.");
    expect(item.relations.at(-1)).toEqual({ role: "merged-by", id: "design-merge", label: "merge design" });
  });

  it("a commit: its place on its branch, its neighbours, the brackets and the branches that fork from it", () => {
    const { element, item } = described(local(), "fx-carry", 5);
    expect(item).toMatchObject({ type: "commit", branch: "fixes", sha: "b27d9e1", count: 1, merge: null, position: 2, label: "own failures" });
    expect(element.text).toContain('Commit "own failures" (id fx-carry). Commit b27d9e1, 2 of 7 on "fix/sync-failures".');
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["inside:fixes", "after:fx-tests", "before:fx-empty", "in:the-fixes"]);
    expect(element.text).toContain("In: the five fixes.");
    const base = described(local(), "design", 5);
    expect(base.item.relations.map((r) => `${r.role}:${r.id}`)).toContain("base-of:fixes");
    expect(base.element.text).toContain("Base of: fix/sync-failures.");
    expect(described(local(), "fx-tests", 5).item.relations.map((r) => `${r.role}:${r.id}`)).toContain("after:design");
  });

  it("a commit without a label is named by its sha, a run by its count", () => {
    expect(described(local(), "fx-tests", 5).item.label).toBe("a81f2c4");
    const { element, item } = described(local(), "fx-rest", 5);
    expect(item).toMatchObject({ type: "commit", label: "3 commits", sha: null, count: 3, position: 7 });
    expect(element.text).toContain('Run "3 commits" (id fx-rest). 3 commits shown as one, 7 of 7 on "fix/sync-failures".');
  });

  it("a merge commit says which branch it merges", () => {
    const { element, item } = described(open(), "design-merge", 1);
    expect(item).toMatchObject({ merge: "design", position: 2 });
    expect(element.text).toContain('Commit c3a424b, 2 of 4 on "main". Merges "feat/event-design".');
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["inside:main", "after:base", "before:main-more", "base-of:hooks", "base-of:experiment", "merges:design"]);
  });

  it("a chip: its branch, and whether it needs action or is not certain", () => {
    const plain = described(local(), "unpushed", 5);
    expect(plain.item).toMatchObject({ type: "chip", branch: "fixes", tone: "plain" });
    expect(plain.element.text).toContain('On "fix/sync-failures".');
    expect(plain.element.text).not.toContain("Needs action");
    expect(described(local(), "rebase", 5).element.text).toContain('On "fix/sync-failures". Needs action.');
    expect(described(open(), "superseded", 2).element.text).toContain('On "fix/hook-reads". Not certain.');
    expect(described(open(), "superseded", 2).item).toMatchObject({ tone: "unsure" });
  });

  it("a bracket: the commits it groups and their shas", () => {
    const { element, item } = described(local(), "the-fixes", 5);
    expect(item).toMatchObject({ type: "bracket", branch: "fixes", from: "fx-carry", to: "fx-order", commits: ["fx-carry", "fx-empty", "fx-drain", "fx-standing", "fx-order"] });
    expect(element.text).toContain('Groups 5 commits on "fix/sync-failures": b27d9e1 to f61a0b3.');
    expect(element.text).toContain("Groups: own failures, empty reads, drain ranges, keep standing, sort by depth.");
    expect(item.relations[0]).toEqual({ role: "on", id: "fixes", label: "fix/sync-failures" });
  });

  it("a link: the kind in words, the label as the item label, and its ends", () => {
    const { element, item } = described(open(), "replaced", 2);
    expect(item).toMatchObject({ type: "link", from: "hook-fix", to: "reads-fix", kind: "replaced", label: "file lists only" });
    expect(element.text).toContain('6f66b51 "hook read paths" is probably replaced by f3312f8 "reads vs reorgs".');
    expect(item.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["from:hook-fix", "to:reads-fix"]);
    const hook = described(open(), "hook-fix", 2);
    expect(hook.element.text).toContain("Replaced by: reads vs reorgs (file lists only).");
    expect(hook.item.relations.at(-1)).toEqual({ role: "replaced-by", id: "reads-fix", label: "reads vs reorgs", via: "replaced", viaLabel: "file lists only" });
    expect(described(open(), "reads-fix", 2).element.text).toContain("Replaces: hook read paths (file lists only).");
  });

  it("a link without a label is named by the shas of its ends, landed and related read as the contract says", () => {
    const scene = bmScene();
    (scene["links"] as Record<string, unknown>[])[0] = { id: "same", from: "w2", to: "tip", kind: "landed", hidden: true };
    const { element, item } = described(scene, "same", 3);
    expect(item.label).toBe("b27d9e1 → 7c0d2e9");
    expect(element.text).toContain("b27d9e1 landed as 7c0d2e9.");
    expect(described(scene, "w2", 3).item.relations.map((r) => `${r.role}:${r.id}`)).toContain("landed-as:tip");
    expect(described(scene, "tip", 3).item.relations.map((r) => `${r.role}:${r.id}`)).toContain("landing-of:w2");
    const related = bmScene();
    expect(described(related, "same", 3).element.text).toContain('b27d9e1 is related to 7c0d2e9.');
  });

  it("the text says the picture is an example when the scene is marked so", () => {
    const { element } = described({ ...local(), illustrative: true }, "fixes", 1);
    expect(element.payload.illustrative).toBe(true);
    expect(element.text).toContain("This picture is marked as an example");
    expect(described(local(), "fixes", 1).element.payload).not.toHaveProperty("illustrative");
  });

  it("only drawn objects are described", () => {
    expect(describeElement(visualOf(local()), "fixes", 0)).toBeNull();
    expect(describeElement(visualOf(local()), "reorg-fix", 1)).toBeNull();
    expect(describeElement(visualOf(local()), "reorg-fix", 2)?.type).toBe("commit");
  });
});

describe("branch-map: the viewer, the agent and the Tab order", () => {
  it("describes every drawn object of both examples at every step", () => {
    describesEveryObject("branch-map-local-fixes");
    describesEveryObject("branch-map-open-branches");
  });

  it("the Tab order is each branch followed by its drawn commits, then the chips, the brackets and the links", () => {
    expect(order(local(), 4)).toEqual(["main", "design", "main-more", "reorg-fix", "fixes", "fx-tests", "fx-carry", "fx-empty", "fx-drain", "fx-standing", "fx-order", "fx-rest", "unpushed", "rebase", "in-prod", "the-fixes"]);
    expect(order(local(), 0)).toEqual(["main", "design", "in-prod"]);
    expect(order(open(), 2).slice(-3)).toEqual(["merged", "superseded", "replaced"]);
  });

  viewerChecks(local, 3, "fx-carry", "unpushed", "the-fixes");
  agentChecks(local, 3, "fx-carry", "unpushed");
});
