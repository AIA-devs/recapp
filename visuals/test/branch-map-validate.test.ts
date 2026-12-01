import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { TEMPLATES } from "../src/templates/index.js";
import { clone, example, type Json } from "./helpers.js";
import { bmScene, errorsOf, result, warningsOf, withStep } from "./branch-map-fixtures.js";

function scene(edit: (copy: Json) => void): Json {
  const copy = clone(bmScene());
  edit(copy);
  return copy;
}

const branches = (copy: Json) => copy["branches"] as Json[];
const solid = (copy: Json) => {
  for (const commit of ((branches(copy)[0] as Json)["commits"] as Json[]).slice(1)) delete commit["hidden"];
};
const commitsOf = (copy: Json, branch: number) => (branches(copy)[branch] as Json)["commits"] as Json[];

describe("branch-map: the examples and the fixtures", () => {
  it("the two examples are valid; open-branches carries the warning for five branches", () => {
    expect(result(example("branch-map-local-fixes")).errors).toEqual([]);
    expect(result(example("branch-map-open-branches")).errors).toEqual([]);
    expect(warningsOf(example("branch-map-open-branches"))).toContain("5 branches; up to 4 reads best.");
    expect(warningsOf(example("branch-map-local-fixes")).filter((message) => /label sizes|branches|commits/.test(message))).toEqual([]);
  });

  it("the base scene is clean", () => {
    expect(result(bmScene())).toMatchObject({ errors: [], warnings: [] });
  });

  it("every fixture is valid", () => {
    for (const file of readdirSync("test/fixtures/branch-map")) {
      const out = validateScene(JSON.parse(readFileSync(`test/fixtures/branch-map/${file}`, "utf8")));
      expect(out.ok, file).toBe(true);
    }
  });

  it("defaults are filled in: tone, kind, and the lists", () => {
    const out = result(scene((copy) => {
      delete copy["chips"];
      delete copy["brackets"];
      delete copy["links"];
      copy["steps"] = [{ say: "One." }];
    })).scene;
    expect(out?.chips).toEqual([]);
    expect(out?.brackets).toEqual([]);
    expect(out?.links).toEqual([]);
    expect(result(bmScene()).scene?.chips[0]?.tone).toBe("plain");
    expect(result(bmScene()).scene?.links[0]?.kind).toBe("related");
  });

  it("has the summary of the guidance", () => {
    const summary = TEMPLATES.get("branch-map")?.summary ?? "";
    const guidance = readFileSync(new URL("../gen/guidance/branch-map.md", import.meta.url), "utf8");
    const source = /## Summary\s+([\s\S]*?)\n## /.exec(guidance)?.[1] ?? "";
    expect(summary.replace(/\s+/g, " ")).toBe(source.replace(/\s+/g, " ").trim());
  });

  it("a scene field ghosts is refused as unknown, illustrative is taken", () => {
    expect(result({ ...bmScene(), ghosts: [] }).errors.map((issue) => issue.path)).toContain("ghosts");
    expect(result({ ...bmScene(), illustrative: true }).scene?.illustrative).toBe(true);
  });
});

describe("branch-map: validation errors of section 13", () => {
  it("base on the trunk", () => {
    const errors = errorsOf(scene((copy) => Object.assign(branches(copy)[0] as Json, { base: "base" })));
    expect(errors.join("\n")).toContain('The trunk "main" has "base".');
    expect(errors.join("\n")).toContain("Remove \"base\", or move the branch down.");
  });

  it("a branch without base, with an unknown base, or a base on a later or the same branch", () => {
    expect(errorsOf(scene((copy) => delete (branches(copy)[1] as Json)["base"])).join("\n")).toContain('Branch "work" has no "base".');
    expect(errorsOf(scene((copy) => Object.assign(branches(copy)[1] as Json, { base: "nothing" }))).join("\n")).toContain('No commit with id "nothing".');
    const later = scene((copy) => {
      branches(copy).push({ id: "late", label: "late", base: "w1", commits: [{ id: "l1", sha: "c0ffee1" }] });
      Object.assign(branches(copy)[1] as Json, { base: "l1" });
    });
    expect(errorsOf(later).join("\n")).toContain('Branch "work" forks from "l1", which is on a branch listed after it.');
    expect(errorsOf(later).join("\n")).toContain('List "work" after the branch of "l1", or fork it from an earlier commit.');
    expect(errorsOf(scene((copy) => Object.assign(branches(copy)[1] as Json, { base: "w1" }))).join("\n")).toContain("which is on the branch itself");
  });

  it("a branch without commits", () => {
    const errors = errorsOf(scene((copy) => Object.assign(branches(copy)[1] as Json, { commits: [] })));
    expect(errors.join("\n")).toContain('Branch "work" has no commits.');
  });

  it("a sha that is missing, on a run, upper case or too short", () => {
    expect(errorsOf(scene((copy) => delete commitsOf(copy, 0)[0]?.["sha"])).join("\n")).toContain('Commit "base" has no sha.');
    expect(errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[2] as Json, { sha: "abcdef0" }))).join("\n")).toContain('Run "w3" has the sha "abcdef0".');
    const upper = errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { sha: "B27D9E1" })));
    expect(upper.join("\n")).toContain('Commit "w2" has the sha "B27D9E1".');
    expect(upper.join("\n")).toContain('Write the sha in lower case: "b27d9e1".');
    expect(errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { sha: "abc" }))).join("\n")).toContain('has the sha "abc".');
    expect(errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { sha: "xyz1234" }))).join("\n")).toContain("4 to 40 characters of 0-9a-f");
  });

  it("the same sha twice", () => {
    const errors = errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { sha: "3fa91c2" })));
    expect(errors.join("\n")).toContain('Commits "base" and "w2" have the same sha "3fa91c2".');
    expect(errors.join("\n")).toContain("A commit is drawn once. Use a link to show where else its work is.");
  });

  it("a count below 2 or not whole", () => {
    const errors = errorsOf(scene((copy) => Object.assign(commitsOf(copy, 0)[1] as Json, { count: 1 })));
    expect(errors.join("\n")).toContain('Run "more" has "count" 1.');
    expect(errors.join("\n")).toContain("A single commit has a sha instead of a count.");
    expect(errorsOf(scene((copy) => Object.assign(commitsOf(copy, 0)[1] as Json, { count: 2.5 }))).join("\n")).toContain('"count" 2.5');
  });

  const merging = (merge: string, edit: (copy: Json) => void = () => undefined) =>
    scene((copy) => {
      commitsOf(copy, 0).push({ id: "merge-commit", sha: "e41b2c0", merge, hidden: true });
      edit(copy);
    });

  it("a merge of a branch that forks elsewhere, at or after the commit, of the trunk, twice, or of nothing", () => {
    expect(errorsOf(merging("work")).join("\n")).toEqual("");
    expect(errorsOf(merging("main")).join("\n")).toContain('Commit "merge-commit" merges the trunk "main".');
    expect(errorsOf(merging("nothing")).join("\n")).toContain('No branch with id "nothing".');
    const other = merging("other", (copy) => {
      branches(copy).push({ id: "other", label: "other", base: "w1", commits: [{ id: "o1", sha: "d00d001" }] });
    });
    expect(errorsOf(other).join("\n")).toContain('Commit "merge-commit" merges "other", which does not fork from "main".');
    const itself = scene((copy) => {
      commitsOf(copy, 0).splice(1, 0, { id: "fork-here", sha: "e41b2c0", merge: "work" });
      Object.assign(branches(copy)[1] as Json, { base: "fork-here" });
    });
    expect(errorsOf(itself).join("\n")).toContain('Commit "fork-here" merges "work", which forks from "fork-here" itself.');
    expect(errorsOf(itself).join("\n")).toContain("A merge commit comes after the commit its branch forks from, on the same branch.");
    const twice = merging("work", (copy) => commitsOf(copy, 0).push({ id: "merge-again", sha: "e41b2c1", merge: "work" }));
    expect(errorsOf(twice).join("\n")).toContain('Branch "work" is merged twice, by "merge-commit" and "merge-again".');
  });

  it("a chip, a bracket or a link that names nothing of the right type", () => {
    const chip = errorsOf(scene((copy) => Object.assign((copy["chips"] as Json[])[0] as Json, { branch: "wrk" })));
    expect(chip.join("\n")).toContain('Chip "unpushed" is on "wrk", which is not a branch.');
    expect(chip.join("\n")).toContain('Did you mean "work"?');
    expect(chip.join("\n")).toContain("Branches: main, work.");
    expect(errorsOf(scene((copy) => Object.assign((copy["brackets"] as Json[])[0] as Json, { from: "nope" }))).join("\n")).toContain('"nope", which is not a commit');
    expect(errorsOf(scene((copy) => Object.assign((copy["brackets"] as Json[])[0] as Json, { branch: "w1" }))).join("\n")).toContain('Bracket "both" is on "w1", which is not a branch.');
    expect(errorsOf(scene((copy) => Object.assign((copy["links"] as Json[])[0] as Json, { to: "work" }))).join("\n")).toContain('Link "same" joins "work", which is not a commit.');
    expect(errorsOf(scene((copy) => Object.assign((copy["brackets"] as Json[])[0] as Json, { from: "base" }))).join("\n")).toContain('Bracket "both" is on "work", but "base" is on "main".');
  });

  it("a bracket that runs backwards, a link to itself", () => {
    const back = errorsOf(scene((copy) => Object.assign((copy["brackets"] as Json[])[0] as Json, { from: "w2", to: "w1" })));
    expect(back.join("\n")).toContain('Bracket "both" runs from "w2" back to "w1".');
    expect(back.join("\n")).toContain('Write the older commit in "from".');
    const itself = errorsOf(scene((copy) => Object.assign((copy["links"] as Json[])[0] as Json, { from: "tip", to: "tip" })));
    expect(itself.join("\n")).toContain('Link "same" joins "tip" to itself.');
    expect(itself.join("\n")).toContain("A link joins two different commits.");
  });

  it("a hidden commit followed by a drawn one, a drawn branch with a hidden base, a drawn merge without its branch", () => {
    const hole = scene((copy) => Object.assign(commitsOf(copy, 1)[0] as Json, { hidden: true }));
    expect(errorsOf(withStep(1, { show: ["work", "w2"] }, hole)).join("\n")).toContain('"w1" is hidden at step 1 but "w2" after it on "work" is drawn.');
    expect(errorsOf(withStep(1, { show: ["work", "w2"] }, hole)).join("\n")).toContain('Commits are drawn from the oldest. Show "w1" at step 1 or earlier.');
    const noBase = scene((copy) => {
      Object.assign(commitsOf(copy, 0)[0] as Json, { hidden: true });
      Object.assign(branches(copy)[1] as Json, { hidden: false });
    });
    expect(errorsOf(noBase).join("\n")).toContain('Branch "work" is drawn at the start but its base "base" is hidden.');
    expect(errorsOf(noBase).join("\n")).toContain('Show "base" from the start.');
    const orphan = scene((copy) => {
      commitsOf(copy, 0).push({ id: "merge-commit", sha: "e41b2c0", merge: "work", hidden: true });
      Object.assign(commitsOf(copy, 1)[2] as Json, { hidden: true });
    });
    const shown = withStep(2, { show: ["merge-commit"] }, orphan);
    expect(errorsOf(shown).join("\n")).toContain('"merge-commit" is drawn at step 2 but "work"\'s last commit "w3" is not.');
    expect(errorsOf(shown).join("\n")).toContain("Show the branch first, or hide the merge commit until it is.");
  });

  it("four connectors in one gutter; three over the recommended two", () => {
    const forks = (count: number) =>
      scene((copy) => {
        for (let i = 0; i < count; i++) branches(copy).push({ id: `extra-${String(i)}`, label: `extra ${String(i)}`, base: "base", commits: [{ id: `e${String(i)}`, sha: `ee0000${String(i)}` }] });
      });
    expect(errorsOf(forks(3)).join("\n")).toContain('Four branches fork from "base", but a gutter holds three connectors.');
    expect(errorsOf(forks(3)).join("\n")).toContain("Fork one of them from another commit, or leave one out.");
    expect(warningsOf(forks(2))).toContain('Three branches fork from "base", so three connectors run in the gutter after it.');
    expect(warningsOf(forks(1)).filter((message) => /connectors/.test(message))).toEqual([]);
  });

  it("a status a commit cannot have, a badge on a commit, a link with the status busy", () => {
    expect(errorsOf(withStep(1, { set: { w1: { status: "busy" } } })).join("\n")).toContain('A commit cannot have the status "busy".');
    const badge = errorsOf(withStep(1, { set: { w1: { badge: "x" } } }));
    expect(badge).toHaveLength(1);
    expect(badge.join("\n")).toContain("A commit has no badge. Put the text in a chip, a bracket or a callout.");
    expect(errorsOf(withStep(3, { set: { same: { status: "ok" } } })).join("\n")).toContain('A link cannot have the status "ok".');
    expect(errorsOf(withStep(1, { set: { work: { status: "busy" } } })).join("\n")).toContain('A branch cannot have the status "busy".');
    expect(result(withStep(1, { set: { work: { badge: "not built", status: "off" }, w1: { status: "ok", label: "x" } } })).errors).toEqual([]);
  });

  it("ids repeat, a sha is not an id", () => {
    expect(errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { id: "base" }))).join("\n")).toContain('The id "base" is already used');
  });
});

describe("branch-map: limits and warnings", () => {
  it("columns, commits of a branch, chips, brackets and links", () => {
    const long = scene((copy) => {
      solid(copy);
      for (let i = 0; i < 12; i++) commitsOf(copy, 0).push({ id: `m${String(i)}`, sha: `1c0000${String(i).padStart(2, "0")}` });
    });
    expect(warningsOf(long)).toContain("15 columns; up to 14 reads best.");
    expect(warningsOf(scene((copy) => {
      solid(copy);
      commitsOf(copy, 0).push(...Array.from({ length: 9 }, (_, i) => ({ id: `n${String(i)}`, sha: `2c0000${String(i)}` })));
    })).filter((m) => /commits on "main"/.test(m))).toHaveLength(1);
    const chips = scene((copy) => {
      copy["chips"] = Array.from({ length: 5 }, (_, i) => ({ id: `chip-${String(i)}`, branch: "work", label: `chip ${String(i)}` }));
    });
    expect(errorsOf(chips).join("\n")).toContain('5 chips on "work"; the limit is 4.');
    expect(warningsOf(scene((copy) => (copy["chips"] = Array.from({ length: 3 }, (_, i) => ({ id: `chip-${String(i)}`, branch: "work", label: `chip ${String(i)}` }))))).join("\n")).toContain('3 chips on "work"; up to 2 reads best.');
    const links = scene((copy) => {
      copy["links"] = Array.from({ length: 9 }, (_, i) => ({ id: `link-${String(i)}`, from: "w1", to: "base" }));
    });
    expect(errorsOf(links).join("\n")).toContain("9 links; the limit is 8.");
  });

  it("a commit label of 17 characters, a branch name of 33, a chip of 25, more than 8 labelled commits", () => {
    expect(warningsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { label: "x".repeat(17) })))).toContain("The label is 17 characters long; up to 16 reads best.");
    expect(warningsOf(scene((copy) => Object.assign(branches(copy)[1] as Json, { label: "x".repeat(33) })))).toContain("The branch name is 33 characters long; up to 32 reads best.");
    expect(warningsOf(scene((copy) => Object.assign(branches(copy)[1] as Json, { label: "x".repeat(30) }))).filter((m) => /characters long/.test(m))).toEqual([]);
    expect(warningsOf(scene((copy) => Object.assign((copy["chips"] as Json[])[0] as Json, { label: "x".repeat(25) })))).toContain("The label is 25 characters long; up to 24 reads best.");
    expect(errorsOf(scene((copy) => Object.assign(commitsOf(copy, 1)[1] as Json, { label: "x".repeat(29) }))).length).toBeGreaterThan(0);
    const many = scene((copy) => {
      solid(copy);
      for (let i = 0; i < 9; i++) commitsOf(copy, 0).push({ id: `lab${String(i)}`, sha: `3c0000${String(i)}`, label: `c${String(i)}` });
    });
    expect(warningsOf(many)).toContain("11 commits have a label; up to 8 reads best.");
  });

  it("a merge commit and a landed link to it say the same thing twice", () => {
    const both = scene((copy) => {
      commitsOf(copy, 0).push({ id: "merge-commit", sha: "e41b2c0", merge: "work", hidden: true });
      (copy["links"] as Json[]).push({ id: "landed-link", from: "w3", to: "merge-commit", kind: "landed", hidden: true });
    });
    expect(warningsOf(both)).toContain('"merge-commit" merges "work" and a link says "w3" landed as it. Keep one.');
  });

  it("a scene over the size budget warns with the measures that are over", () => {
    const wide = scene((copy) => {
      solid(copy);
      for (let i = 0; i < 12; i++) commitsOf(copy, 0).push({ id: `w-${String(i)}`, sha: `4c0000${String(i).padStart(2, "0")}`, label: "a label of sixteen" });
    });
    const message = result(wide).warnings.find((issue) => /label sizes wide/.test(issue.message));
    expect(message?.message).toMatch(/would be \d+ label sizes wide \(the budget is 110\)/);
    expect(message?.hint).toMatch(/Label fewer commits, draw the commits nobody names as a run/);
  });
});
