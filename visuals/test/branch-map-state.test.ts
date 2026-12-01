import { describe, expect, it } from "vitest";
import { example, type Json } from "./helpers.js";
import { bmScene, engineOf, errorsOf, result, settledAt, withStep } from "./branch-map-fixtures.js";

const local = () => example("branch-map-local-fixes");
const open = () => example("branch-map-open-branches");

function columns(input: Json): Record<string, number> {
  return Object.fromEntries([...engineOf(input).model.columns]);
}

function counters(input: Json, step: number, branch: string): string | null {
  return engineOf(input).state(step).moment.counters.get(branch)?.text ?? null;
}

describe("branch-map: columns (section 2)", () => {
  it("local-fixes: 0, 1, 2 on main, and the seven dots of the branch 1 to 7", () => {
    expect(columns(local())).toEqual({ design: 0, "main-more": 1, "reorg-fix": 2, "fx-tests": 1, "fx-carry": 2, "fx-empty": 3, "fx-drain": 4, "fx-standing": 5, "fx-order": 6, "fx-rest": 7 });
  });

  it("open-branches: the merge commit takes the larger of the next column and the merged branch's last + 1", () => {
    expect(columns(open())).toEqual({ base: 0, "design-merge": 4, "main-more": 5, "reads-fix": 6, "d-table": 1, "d-handlers": 2, "d-docs": 3, "hook-fix": 5, "exp-runs": 5, "exp-last": 6, "rw-start": 1, "rw-next": 2 });
  });

  it("the columns count hidden commits and never change from step to step", () => {
    const engine = engineOf(local());
    expect(engine.model.columnCount).toBe(8);
    expect(engine.state(-1).drawn.has("reorg-fix")).toBe(false);
    expect(engine.model.columnOfCommit("reorg-fix")).toBe(2);
  });
});

describe("branch-map: the counters (section 2)", () => {
  it("local-fixes: 9 ahead from the start of the branch, behind goes 0 to 8 with main's commits", () => {
    expect(counters(local(), 0, "fixes")).toBeNull();
    expect(counters(local(), 1, "fixes")).toBe("9 ahead · 0 behind");
    expect(counters(local(), 2, "fixes")).toBe("9 ahead · 8 behind");
    expect(counters(local(), 5, "fixes")).toBe("9 ahead · 8 behind");
    expect(counters(local(), 2, "main")).toBeNull();
  });

  it("open-branches: hooks is 1 ahead and 5 behind, the experiment 6 ahead, a merged branch has none", () => {
    expect(counters(open(), 2, "hooks")).toBe("1 ahead · 5 behind");
    expect(counters(open(), 3, "experiment")).toBe("6 ahead · 5 behind");
    expect(counters(open(), 4, "rewrite")).toBe("2 ahead · 6 behind");
    expect(counters(open(), 0, "design")).toBeNull();
    expect(engineOf(open()).state(0).moment.mergedBy.get("design")).toBe("design-merge");
  });

  it("a run counts as its count, and numbers of four digits or more have commas", () => {
    const scene = bmScene();
    (((scene["branches"] as Json[])[0] as Json)["commits"] as Json[])[1] = { id: "more", count: 12345 };
    expect(counters(withStep(0, { show: ["more", "tip", "work"] }, scene), 0, "work")).toBe("5 ahead · 12,346 behind");
    expect(engineOf(withStep(0, { show: ["work"] }, scene)).model.plainLabel("more")).toBe("12,345 commits");
    expect(counters(withStep(0, { show: ["more", "tip", "work"] }, scene), 0, "work")).not.toContain("12345");
  });

  it("hiding a commit takes it out of the counter; a branch that is hidden has no counters", () => {
    const hidden = { ...bmScene(), steps: [{ say: "One.", show: ["work", "more", "tip"] }, { say: "Two.", hide: ["tip"] }] };
    expect(counters(hidden, 0, "work")).toBe("5 ahead · 8 behind");
    expect(counters(hidden, 1, "work")).toBe("5 ahead · 7 behind");
    expect(counters(bmScene(), 0, "work")).toBeNull();
  });

  it("a commit that merges the branch takes its counters away, and brings them back when it is hidden", () => {
    const scene = bmScene();
    (((scene["branches"] as Json[])[0] as Json)["commits"] as Json[]).push({ id: "merged", sha: "e41b2c0", merge: "work", hidden: true });
    const stepped = { ...scene, steps: [{ say: "One.", show: ["work", "more", "tip"] }, { say: "Two.", show: ["merged"] }, { say: "Three.", hide: ["merged"] }] };
    expect(counters(stepped, 0, "work")).toBe("5 ahead · 8 behind");
    expect(counters(stepped, 1, "work")).toBeNull();
    expect(engineOf(stepped).state(1).moment.mergedBy.get("work")).toBe("merged");
    expect(counters(stepped, 2, "work")).toBe("5 ahead · 8 behind");
  });
});

describe("branch-map: visibility, containers and focus (section 6)", () => {
  it("a branch, its commits, its chips and its brackets are drawn together, a link when both ends are", () => {
    const engine = engineOf(bmScene());
    expect([...engine.state(0).drawn].sort()).toEqual(["base", "main"]);
    expect([...engine.state(1).drawn].sort()).toEqual(["base", "main", "w1", "w2", "w3", "work"]);
    expect([...engine.state(2).drawn]).toContain("tip");
    expect([...engine.state(3).drawn]).toEqual(expect.arrayContaining(["unpushed", "both", "same"]));
    expect(engine.state(2).drawn.has("same")).toBe(false);
  });

  it("hiding a branch hides what it holds and keeps their own hidden values", () => {
    const engine = engineOf(withStep(4, { hide: ["work"] }, { ...bmScene(), steps: [...(bmScene()["steps"] as Json[]), { say: "Five." }] }));
    expect(engine.state(3).drawn.has("w1")).toBe(true);
    expect(engine.state(4).drawn.has("w1")).toBe(false);
    expect(engine.state(4).objects.get("w1")?.hidden).toBe(false);
    expect(engine.state(4).drawn.has("same")).toBe(false);
  });

  it("focusing a branch keeps its commits, chips and brackets bright; the rest is dimmed", () => {
    const engine = engineOf(withStep(3, { focus: ["work"] }));
    const emphasis = engine.state(3).emphasis;
    for (const id of ["work", "w1", "w2", "w3", "unpushed", "both"]) expect(emphasis.get(id), id).toBe("focused");
    expect(emphasis.get("main")).toBe("dimmed");
    expect(emphasis.get("base")).toBe("dimmed");
  });

  it("a link is bright when both its commits are focused (rule 4), and a focused link brightens its ends (rule 3)", () => {
    const both = engineOf(withStep(3, { focus: ["w2", "tip"] })).state(3).emphasis;
    expect(both.get("same")).toBe("focused");
    expect(both.get("work")).toBe("focused");
    const one = engineOf(withStep(3, { focus: ["w2"] })).state(3).emphasis;
    expect(one.get("same")).toBe("dimmed");
    const link = engineOf(withStep(3, { focus: ["same"] })).state(3).emphasis;
    expect(link.get("w2")).toBe("focused");
    expect(link.get("tip")).toBe("focused");
    expect(link.get("w1")).toBe("dimmed");
  });

  it("naming a hidden commit in focus is a validation error with the step where it appears", () => {
    expect(errorsOf(withStep(1, { focus: ["tip"] })).join("\n")).toContain('"tip" is not visible at this step');
    expect(errorsOf(withStep(1, { focus: ["tip"] })).join("\n")).toContain("It is visible at steps[2] to steps[3].");
  });
});

describe("branch-map: a step is a state (section 3.3)", () => {
  it("a jump to any step shows what the steps in order show", () => {
    for (const make of [local, open]) {
      const once = engineOf(make());
      const again = engineOf(make());
      for (let step = once.stepCount - 1; step >= -1; step--) {
        const frame = (engine: typeof once) => (step < 0 ? engine.frame(-1, 0, { motion: "full", actions: [], byId: new Map(), runEnd: 0, t0: 0, t1: 0, waiting: new Set(), packetSpan: null }, "full") : settledAt(engine, step));
        const render = (engine: typeof once) => JSON.stringify([...frame(engine).objects].map(([id, f]) => [id, f.visible, f.dim, f.status.to, f.label.to, f.badge.to, f.mark.to]).concat([...frame(engine).counters].map(([id, c]) => [id, c.to] as never)));
        expect(render(once)).toBe(render(again));
      }
    }
  });

  it("status, badge, label and sublabel of a branch, status and label of a commit, label of a chip, a bracket and a link", () => {
    const engine = engineOf(withStep(3, { set: { work: { status: "off", badge: "stale", label: "feat/renamed", sublabel: "old" }, w1: { status: "active", label: "renamed" }, unpushed: { label: "pushed" }, both: { label: "pair" }, same: { status: "error", label: "different" } } }));
    const objects = engine.state(3).objects;
    expect(objects.get("work")).toMatchObject({ status: "off", badge: "stale", label: "feat/renamed", sublabel: "old" });
    expect(objects.get("w1")).toMatchObject({ status: "active", label: "renamed" });
    expect(objects.get("unpushed")?.label).toBe("pushed");
    expect(objects.get("both")?.label).toBe("pair");
    expect(objects.get("same")).toMatchObject({ status: "error", label: "different" });
    expect(result(withStep(3, { set: { same: { status: "active" } } })).errors).toEqual([]);
  });
});
