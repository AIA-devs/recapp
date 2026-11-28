import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import type { Json } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, rig, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";

function buildScene(): Json {
  return {
    version: 1,
    id: "build",
    template: "pipeline",
    title: "A build",
    item: "Commit 4f2",
    lanes: [
      { id: "ci", label: "CI runner", note: "Runs on every push." },
      { id: "cloud", label: "Cloud" },
    ],
    stages: [
      { id: "lint", label: "Lint", lane: "ci" },
      { id: "test", label: "Test", sublabel: "unit and e2e", lane: "ci", data: { jobs: 4 } },
      { id: "deploy", label: "Deploy", lane: "cloud", note: "Ships to production." },
    ],
    steps: [
      { at: "lint", part: "Checks" },
      { at: "test", set: { test: { status: "error", badge: "2 failed" } }, mark: { test: "changed" }, focus: ["test"], callout: [{ at: "test", text: "Flaky" }] },
      { at: "end" },
    ],
  };
}

describe("pipeline: payload and text", () => {
  it("a stage: neighbours, lane, derived status, the item", () => {
    const { element, item } = described(buildScene(), "test", 0);
    expect(item).toMatchObject({ id: "test", type: "stage", label: "Test", sublabel: "unit and e2e", data: { jobs: 4 } });
    expect(item.state.status).toBe("idle");
    expect(item.relations).toEqual([
      { role: "after", id: "lint", label: "Lint" },
      { role: "before", id: "deploy", label: "Deploy" },
      { role: "inside", id: "ci", label: "CI runner" },
    ]);
    expect(element.text).toBe(
      [
        'The viewer selected 1 object in the picture "A build" (pipeline), at step 1 of 3, chapter "Checks".',
        '1. Stage "Test" (id test), "unit and e2e", in lane "CI runner".',
        "   Facts: jobs = 4.",
        "   It is stage 2 of 3.",
        "   After: Lint.",
        "   Before: Deploy.",
      ].join("\n"),
    );
    expect(described(buildScene(), "lint", 0).item.state.status).toBe("active");
    expect(described(buildScene(), "lint", 0).element.text).toContain('The item "Commit 4f2" is at this stage now.');
    expect(described(buildScene(), "lint", 2).item.state.status).toBe("ok");
  });

  it("a stage with a set status, badge, mark, focus and callout", () => {
    const { element, item } = described(buildScene(), "test", 1);
    expect(item.state).toEqual({ status: "error", badge: "2 failed", mark: "changed", emphasis: "focused", packets: [], callouts: ["Flaky"] });
    expect(element.text).toContain('Status: error. Badge: "2 failed". Marked as changed. In focus.');
    expect(described(buildScene(), "deploy", 1).item.state.emphasis).toBe("dimmed");
    expect(described(buildScene(), "deploy", 1).item.relations).toEqual([
      { role: "after", id: "test", label: "Test" },
      { role: "inside", id: "cloud", label: "Cloud" },
    ]);
  });

  it("a lane: the stages it contains", () => {
    const { element, item } = described(buildScene(), "ci", 1);
    expect(item).toMatchObject({ id: "ci", type: "lane", label: "CI runner", note: "Runs on every push." });
    expect(item.relations).toEqual([
      { role: "contains", id: "lint", label: "Lint" },
      { role: "contains", id: "test", label: "Test" },
    ]);
    expect(item.state.emphasis).toBe("focused");
    expect(element.text).toContain('1. Lane "CI runner" (id ci). In focus.');
    expect(element.text).toContain("   Contains: Lint, Test.");
  });

  it("Tab order: lanes, then stages; every stage and lane at every step", () => {
    for (let step = -1; step < 3; step++) expect(order(buildScene(), step)).toEqual(["ci", "cloud", "lint", "test", "deploy"]);
    expect(describeElement(visualOf(buildScene()), "lint->test", 1)).toBeNull();
  });
});

describe("pipeline: every object of the example is described at every step where it is drawn", () => {
  it("pipeline-recapp", () => {
    describesEveryObject("pipeline-recapp");
  });
});

describe("pipeline: the viewer", () => {
  agentChecks(buildScene, 1, "test", "ci");
  viewerChecks(buildScene, 1, "test", "ci", "lint->test");
});

describe("pipeline: selection on a step change", () => {
  it("pipeline: the selection survives, the derived status follows the step", () => {
    const r = rig(buildScene(), 0);
    r.viz.select(["lint"]);
    expect(r.viz.getSelection()?.items[0]?.state.status).toBe("active");
    void r.viz.setStep(1, { animate: false });
    expect(r.viz.getSelection()?.items[0]?.state.status).toBe("ok");
  });
});
