import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { kindOrder, type Action } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { checklistEngine, mailScene, withStep, withSteps } from "./checklist-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("checklist: the worked timing of section 14", () => {
  it("checklist-order-emails steps[1]: two work items and four links appear, one ask is ticked at T1", () =>
    expect(stepOf(example("checklist-order-emails"), 1)).toEqual({
      rows: [
        "appear:queue [queue] 0+800",
        "appear:worker [worker] 0+800",
        "appear:fast->queue [fast->queue] 0+800",
        "appear:email->queue [email->queue] 0+800",
        "appear:email->worker [email->worker] 0+800",
        "appear:retry->worker [retry->worker] 0+800",
        "focus [email,queue,worker] 0+800",
        "check:email [email] 800+300",
        "tally [] 800+300",
      ],
      minMs: 1100,
    }));

  it("checklist-order-emails steps[4]: done differently, with its outcome", () =>
    expect(stepOf(example("checklist-order-emails"), 4)).toEqual({
      rows: ["appear:iface [iface] 0+800", "appear:provider->iface [provider->iface] 0+800", "set:provider [provider] 0+800", "focus [provider,iface] 0+800", "title [] 0+300", "check:provider [provider] 800+300", "tally [] 800+300"],
      minMs: 1100,
    }));

  it("checklist-dark-mode steps[2]: a work item with a status appears, partly done", () =>
    expect(stepOf(example("checklist-dark-mode"), 2)).toEqual({
      rows: ["appear:chart-theme [chart-theme] 0+800", "appear:charts->chart-theme [charts->chart-theme] 0+800", "set:chart-theme [chart-theme] 0+800", "focus [charts,chart-theme] 0+800", "check:charts [charts] 800+300", "tally [] 800+300"],
      minMs: 1100,
    }));

  it("checklist-dark-mode steps[3]: a result with nothing appearing changes at T0", () =>
    expect(stepOf(example("checklist-dark-mode"), 3)).toEqual({
      rows: ["focus [emails] 0+800", "callout:0 [emails] 0+300", "title [] 0+300", "check:emails [emails] 0+300", "tally [] 0+300"],
      minMs: 800,
    }));

  it("the steps of the second review: two results in one step, in the order of check; a camera moves T0", () => {
    expect(stepOf(example("checklist-order-emails"), 5)).toEqual({
      rows: ["appear:unit [unit] 0+800", "appear:tests->unit [tests->unit] 0+800", "focus [tests,unit,unsubscribe] 0+800", "pulse:unsubscribe [unsubscribe] 0+300", "check:tests [tests] 800+300", "check:unsubscribe [unsubscribe] 800+300", "tally [] 800+300"],
      minMs: 1100,
    });
    expect(stepOf(example("checklist-dark-mode"), 5)).toEqual({
      rows: ["camera [flash,docs,storage] 0+800", "appear:flash [flash] 800+800", "appear:docs [docs] 800+800", "set:chart-theme [chart-theme] 800+800", "focus [flash,docs] 800+800"],
      minMs: 1600,
    });
  });
});

describe("checklist: the action kinds check and tally", () => {
  it("come between token and the table kinds, check before tally", () => {
    const engine = checklistEngine(mailScene());
    const kinds = engine.kinds;
    const reference = kindOrder();
    expect(kinds.get("check")).toBeGreaterThan(reference.get("token") ?? Infinity);
    expect(kinds.get("tally")).toBe((kinds.get("check") ?? 0) + 1);
    expect(kinds.get("insert")).toBeGreaterThan(kinds.get("tally") ?? Infinity);
  });

  it("check entries are listed in the order of the map, whatever the order of the scene", () => {
    expect(stepOf(withStep({ check: { tests: "partly", email: "done", retry: "done" } }, 1), 1).rows.filter((row) => row.startsWith("check"))).toEqual(["check:tests [tests] 0+300", "check:email [email] 0+300", "check:retry [retry] 0+300"]);
  });

  it("an entry that changes nothing is still an action; the tally has one only when its text changes", () => {
    const scene = withStep({ check: { email: "done" } }, 2);
    expect(stepOf(scene, 2).rows).toContain("check:email [email] 800+300");
    expect(stepOf(withSteps([{ check: { email: "done" } }, { check: { email: "done" } }]), 1)).toEqual({ rows: ["check:email [email] 0+300"], minMs: 300 });
  });

  it("a hidden ask that is shown changes the tally without any check", () => {
    const scene = mailScene();
    ((scene["asks"] as Json[])[3] as Json)["hidden"] = true;
    expect(stepOf(withSteps([{}, { show: ["tests"] }], scene), 1)).toEqual({ rows: ["appear:tests [tests] 0+800", "tally [] 800+300"], minMs: 1100 });
  });

  it("check on an ask that is not drawn is an action too, and null returns to the definition", () => {
    const scene = mailScene();
    ((scene["asks"] as Json[])[3] as Json)["hidden"] = true;
    expect(stepOf(withSteps([{ check: { tests: "partly" } }, { check: { tests: null } }], scene), 1)).toEqual({ rows: ["check:tests [tests] 0+300"], minMs: 300 });
  });

  it("with reduced motion they are 200 ms fades at their start", async () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), example("checklist-order-emails"), { step: -1, motion: "reduced" });
    host.frame();
    void viz.setStep(0);
    host.run(100);
    const done = viz.setStep(1);
    host.run(1200);
    expect(await done).toEqual({ completed: true });
    expect(viz.steps[1]?.minMs).toBe(1100);
    viz.destroy();
  });

  it("retime moves check and tally like any action", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), example("checklist-order-emails"), { step: -1 });
    viz.retime(1, { "check:email": 2000 });
    const actions = viz.steps[1]?.actions ?? [];
    expect(actions.find((a) => a.id === "check:email")?.start).toBe(2000);
    expect(actions.find((a) => a.id === "tally")?.start).toBe(800);
    expect(viz.steps[1]?.minMs).toBe(2300);
    viz.destroy();
  });
});
