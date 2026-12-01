import { describe, expect, it } from "vitest";
import type { Action } from "../src/core/timeline.js";
import { listSteps } from "../src/scenes.js";
import { example, type Json } from "./helpers.js";
import { bmScene, engineOf, timelineOf } from "./branch-map-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("branch-map: the worked timing of section 14", () => {
  const local = example("branch-map-local-fixes");
  const open = example("branch-map-open-branches");

  it("local-fixes steps[1]: a branch appears with its counters, no count action", () =>
    expect(stepOf(local, 1)).toEqual({ rows: ["appear:fixes [fixes] 0+800", "focus [fixes] 0+800"], minMs: 800 }));

  it("local-fixes steps[2]: main gains commits, the counter follows at T1", () =>
    expect(stepOf(local, 2)).toEqual({
      rows: ["appear:main-more [main-more] 0+800", "appear:reorg-fix [reorg-fix] 0+800", "focus [main-more,reorg-fix] 0+800", "count:fixes [fixes] 800+300"],
      minMs: 1100,
    }));

  it("open-branches steps[2]: a chip and a link appear, no counter changes", () =>
    expect(stepOf(open, 2)).toEqual({ rows: ["appear:superseded [superseded] 0+800", "appear:replaced [replaced] 0+800", "focus [hook-fix,reads-fix] 0+800"], minMs: 800 }));

  it("the commits, chips and brackets of a branch that appears have no actions of their own", () => {
    const step = stepOf(local, 1);
    expect(step.rows.filter((row) => /appear:(fx-|unpushed|the-fixes)/.test(row))).toEqual([]);
  });
});

describe("branch-map: the kind count", () => {
  const scene = (): Json => ({
    ...bmScene(),
    steps: [
      { say: "One.", show: ["work"] },
      { say: "Two.", show: ["more"], hide: ["w3"] },
      { say: "Three.", show: ["tip"], hide: ["w2"] },
    ],
  });

  it("a counters text that differs between two steps at which the branch is drawn is one action at T1 of 300 ms", () => {
    const withApp = { ...scene(), steps: [{ say: "One.", show: ["work"] }, { say: "Two.", show: ["more", "tip"] }] };
    expect(stepOf(withApp, 1).rows).toEqual(["appear:more [more] 0+800", "appear:tip [tip] 0+800", "count:work [work] 800+300"]);
    expect(stepOf(withApp, 1).minMs).toBe(1100);
  });

  it("without commits that appear it starts at T0, and a camera moves T0 to 800 for it too", () => {
    const hiding = { ...bmScene(), steps: [{ say: "One.", show: ["work", "more"] }, { say: "Two.", hide: ["w3"] }, { say: "Three.", hide: ["w2"], camera: ["work"] }] };
    expect(stepOf(hiding, 1)).toEqual({ rows: ["disappear:w3 [w3] 0+800", "count:work [work] 0+300"], minMs: 800 });
    expect(stepOf(hiding, 2).rows).toEqual(["camera [work] 0+800", "disappear:w2 [w2] 800+800", "count:work [work] 800+300"]);
  });

  it("the counters appear and disappear when a commit merges the branch, with a count action", () => {
    const merged = bmScene();
    ((((merged["branches"] as Json[])[0] as Json)["commits"] as Json[])).push({ id: "merged", sha: "e41b2c0", merge: "work", hidden: true });
    const stepped = { ...merged, steps: [{ say: "One.", show: ["work"] }, { say: "Two.", show: ["more", "tip", "merged"] }, { say: "Three.", hide: ["merged"] }] };
    expect(stepOf(stepped, 1).rows).toContain("count:work [work] 800+300");
    expect(stepOf(stepped, 2).rows).toContain("count:work [work] 0+300");
  });

  it("a branch that appears or disappears carries its counters, a count is not listed for it", () => {
    expect(stepOf(scene(), 0).rows).toEqual(["appear:work [work] 0+800"]);
    const gone = { ...bmScene(), steps: [{ say: "One.", show: ["work"] }, { say: "Two.", hide: ["work"] }] };
    expect(stepOf(gone, 1).rows).toEqual(["disappear:work [work] 0+800"]);
  });

  it("with reduced motion a count is a 200 ms fade at its start, and the run ends there", () => {
    const growing = { ...bmScene(), steps: [{ say: "One.", show: ["work"] }, { say: "Two.", show: ["more"] }] };
    const timeline = timelineOf(engineOf(growing), 1, "reduced");
    expect(rows(timeline.actions)).toEqual(["appear:more [more] 0+200", "count:work [work] 800+200"]);
    expect(timeline.runEnd).toBe(1000);
    const hiding = { ...bmScene(), steps: [{ say: "One.", show: ["work", "more"] }, { say: "Two.", hide: ["w3"] }] };
    expect(rows(timelineOf(engineOf(hiding), 1, "reduced").actions)).toEqual(["disappear:w3 [w3] 0+200", "count:work [work] 0+200"]);
  });

  it("count comes between token and the table kinds, after the common kinds", () => {
    const kinds = engineOf(bmScene()).kinds;
    expect((kinds.get("token") ?? -2) + 1).toBe(kinds.get("count"));
    expect(kinds.get("count")).toBeLessThan(kinds.get("insert") ?? 0);
  });

  it("nothing in a step means no actions and a minMs of 0", () => {
    expect(stepOf({ ...bmScene(), steps: [{ say: "One." }, { say: "Two." }] }, 1)).toEqual({ rows: [], minMs: 0 });
  });
});
