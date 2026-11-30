import { describe, expect, it } from "vitest";
import { schedule } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { ChecklistEngine } from "../src/templates/checklist/engine.js";
import type { ChecklistFrame } from "../src/templates/checklist/frame.js";
import { example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
import { checklistEngine, mailScene, truncated, withStep, withSteps } from "./checklist-fixtures.js";

function tallies(engine: ChecklistEngine): string[] {
  return engine.states.map((state) => state.moment.tally.text);
}

function results(engine: ChecklistEngine, step: number): Record<string, string | null> {
  return Object.fromEntries(engine.state(step).lasting.results);
}

function frameAt(engine: ChecklistEngine, step: number, t: number, motion: "full" | "reduced" = "full"): ChecklistFrame {
  const timeline = schedule(engine.seeds(step), { motion, kinds: engine.kinds });
  return engine.frame(step, t, timeline, motion);
}

describe("checklist: results and the tally at every step", () => {
  it("checklist-order-emails, as section 14 and the reviews count them", () => {
    const engine = checklistEngine(example("checklist-order-emails"));
    expect(tallies(engine)).toEqual([
      "6 asked · 6 to check",
      "6 asked · 6 to check",
      "6 asked · 1 done · 5 to check",
      "6 asked · 2 done · 4 to check",
      "6 asked · 3 done · 3 to check",
      "6 asked · 3 done · 1 changed · 2 to check",
      "6 asked · 3 done · 1 partly · 1 changed · 1 not done",
      "6 asked · 3 done · 1 partly · 1 changed · 1 not done",
    ]);
    expect(results(engine, 5)).toEqual({ email: "done", fast: "done", retry: "done", provider: "changed", tests: "partly", unsubscribe: "not-done" });
  });

  it("checklist-dark-mode: results from the definitions count before the first step", () => {
    const engine = checklistEngine(example("checklist-dark-mode"));
    expect(tallies(engine)).toEqual([
      "6 asked · 2 done · 4 to check",
      "6 asked · 2 done · 4 to check",
      "6 asked · 4 done · 2 to check",
      "6 asked · 4 done · 1 partly · 1 to check",
      "6 asked · 4 done · 1 partly · 1 dropped",
      "6 asked · 4 done · 1 partly · 1 dropped",
      "6 asked · 4 done · 1 partly · 1 dropped",
    ]);
    expect(engine.state(-1).moment.tally.parts).toEqual([
      { key: "done", count: 2 },
      { key: "none", count: 4 },
    ]);
  });

  it("the tally lists results in the order done, partly, changed, dropped, not done, to check", () => {
    const scene = mailScene();
    (scene["asks"] as Json[]).push({ id: "drop", label: "Drop me", outcome: "Agreed" }, { id: "miss", label: "Missed" }, { id: "other", label: "Other", outcome: "Another way" });
    const engine = checklistEngine(withStep({ check: { miss: "not-done", drop: "dropped", other: "changed", tests: "partly", email: "done" } }, 1, scene));
    expect(engine.state(1).moment.tally.text).toBe("7 asked · 1 done · 1 partly · 1 changed · 1 dropped · 1 not done · 2 to check");
  });

  it("null returns an ask to the result of its definition", () => {
    const scene = mailScene();
    (scene["asks"] as Json[])[2] = { id: "fast", label: "Keep checkout fast", result: "done" };
    const engine = checklistEngine(withSteps([{ check: { fast: "not-done", email: "done" } }, { check: { fast: null, email: null } }, {}], scene));
    expect(results(engine, -1)["fast"]).toBe("done");
    expect(results(engine, 0)).toMatchObject({ fast: "not-done", email: "done" });
    expect(results(engine, 1)).toMatchObject({ fast: "done", email: null });
    expect(results(engine, 2)).toMatchObject({ fast: "done", email: null });
  });

  it("the tally counts only the asks drawn at the step, and check may judge a hidden ask", () => {
    const engine = checklistEngine(withSteps([{ hide: ["fast"], check: { fast: "done", email: "done" } }, { show: ["fast"] }, {}]));
    expect(tallies(engine).slice(1)).toEqual(["3 asked · 1 done · 2 to check", "4 asked · 2 done · 2 to check", "4 asked · 2 done · 2 to check"]);
  });
});

describe("checklist: visibility, links and focus", () => {
  const engine = checklistEngine(mailScene());

  it("a link is drawn exactly when its ask and its work item are", () => {
    expect(engine.state(1).drawn.has("email->worker")).toBe(true);
    expect(engine.state(1).drawn.has("retry->backoff")).toBe(false);
    expect(engine.state(2).drawn.has("retry->backoff")).toBe(true);
    const hidden = checklistEngine(withStep({ hide: ["email"] }, 2));
    expect(hidden.state(2).drawn.has("email->worker")).toBe(false);
    expect(hidden.state(2).drawn.has("fast->worker")).toBe(true);
  });

  it("a link becoming visible with its work item has its own appear, after the named object", () => {
    expect(engine.seeds(2).filter((seed) => seed.kind === "appear").map((seed) => seed.id)).toEqual(["appear:backoff", "appear:retry->backoff"]);
    const hiding = checklistEngine(withStep({ hide: ["worker"] }, 2));
    expect(hiding.seeds(2).filter((seed) => seed.kind === "disappear").map((seed) => seed.id)).toEqual(["disappear:worker", "disappear:email->worker", "disappear:fast->worker"]);
  });

  it("focusing an ask and the work that answers it keeps the link between them bright, and dims the rest", () => {
    const emphasis = engine.state(1).emphasis;
    expect(emphasis.get("email->worker")).toBe("focused");
    expect(emphasis.get("fast->worker")).toBe("dimmed");
    expect(emphasis.get("fast")).toBe("dimmed");
  });

  it("focusing a link brightens its two ends", () => {
    const focused = checklistEngine(withStep({ focus: ["fast->worker"] }, 1));
    const emphasis = focused.state(1).emphasis;
    expect([emphasis.get("fast"), emphasis.get("worker"), emphasis.get("fast->worker"), emphasis.get("email")]).toEqual(["focused", "focused", "focused", "dimmed"]);
  });
});

describe("checklist: the frame at t (section 8.2)", () => {
  const engine = checklistEngine(mailScene());

  it("the result glyph cross-fades from T1 for 300 ms, after the work that appears", () => {
    expect(frameAt(engine, 2, 0).results.get("retry")).toEqual({ from: null, to: "done", p: 0, outcome: 0 });
    expect(frameAt(engine, 2, 950).results.get("retry")).toEqual({ from: null, to: "done", p: 0.5, outcome: 0.5 });
    expect(frameAt(engine, 2, 1100).results.get("retry")).toEqual({ from: null, to: "done", p: 1, outcome: 1 });
    expect(frameAt(engine, 2, 950).results.get("email")).toEqual({ from: "done", to: "done", p: 1, outcome: 0 });
  });

  it("without anything appearing the result changes at T0, and an ask without an outcome fades in no outcome", () => {
    const frame = frameAt(engine, 1, 150);
    expect(frame.results.get("email")).toEqual({ from: null, to: "done", p: 0.5, outcome: 0 });
    expect(frameAt(engine, 3, 150).results.get("tests")).toEqual({ from: null, to: "partly", p: 0.5, outcome: 0.5 });
  });

  it("the outcome fades out when the ask loses its result, and stays between two results", () => {
    const back = checklistEngine(withSteps([{ check: { tests: "partly" } }, { check: { tests: null } }, { check: { tests: "changed" } }, { check: { tests: "partly" } }]));
    expect(frameAt(back, 1, 75).results.get("tests")?.outcome).toBeCloseTo(0.75);
    expect(frameAt(back, 2, 150).results.get("tests")?.outcome).toBeCloseTo(0.5);
    expect(frameAt(back, 3, 150).results.get("tests")).toEqual({ from: "changed", to: "partly", p: 0.5, outcome: 1 });
  });

  it("the tally cross-fades with its own action, and holds when its text does not change", () => {
    const frame = frameAt(engine, 2, 875);
    expect(frame.tally.from.text).toBe("4 asked · 1 done · 3 to check");
    expect(frame.tally.to.text).toBe("4 asked · 2 done · 2 to check");
    expect(frame.tally.p).toBeCloseTo(0.25);
    const still = frameAt(engine, 5, 100).tally;
    expect([still.from.text, still.to.text, still.p]).toEqual(["4 asked · 3 done · 1 partly", "4 asked · 3 done · 1 partly", 1]);
  });

  it("a header appears within the appear of the first item under it", () => {
    expect(frameAt(engine, 0, 0).headers).toEqual({ ask: 1, work: 1, risk: 0 });
    expect(frameAt(engine, 5, 200).headers.risk).toBeCloseTo(0.25);
    expect(frameAt(engine, 5, 800).headers.risk).toBe(1);
    const hiding = checklistEngine(withSteps([{ show: ["backoff", "cleanup"] }, { hide: ["worker", "backoff", "cleanup"] }]));
    expect(frameAt(hiding, 1, 400).headers.work).toBeCloseTo(0.5);
    expect(frameAt(hiding, 1, 800).headers.work).toBe(0);
  });

  it("with reduced motion check and tally are 200 ms fades at their start", () => {
    const steps = engine.seeds(2);
    const timeline = schedule(steps, { motion: "reduced", kinds: engine.kinds });
    expect(timeline.actions.filter((a) => a.kind === "check" || a.kind === "tally").map((a) => [a.id, a.start, a.duration])).toEqual([
      ["check:retry", 800, 200],
      ["tally", 800, 200],
    ]);
    expect(frameAt(engine, 2, 900, "reduced").results.get("retry")?.p).toBeCloseTo(0.5);
  });

  it("leaving a step keeps its results and tally settled", () => {
    const leaving = engine.leaving(3, 100, "full");
    expect(leaving.results.get("tests")).toEqual({ from: "partly", to: "partly", p: 1, outcome: 1 });
    expect(leaving.tally.p).toBe(1);
  });
});

describe("checklist: a step is a state, so a jump to any step is instant (SPEC 3.3)", () => {
  const scenes: [string, Json][] = [
    ["checklist-order-emails", example("checklist-order-emails")],
    ["checklist-dark-mode", example("checklist-dark-mode")],
    ["mail", mailScene()],
  ];

  it.each(scenes)("%s: the state of step N does not depend on the steps after it", (_name, input) => {
    const full = checklistEngine(input);
    for (let n = 0; n < full.stepCount; n++) {
      const short = checklistEngine(truncated(input, n + 1));
      const a = short.state(n);
      const b = full.state(n);
      expect([...a.lasting.results], `step ${String(n)}`).toEqual([...b.lasting.results]);
      expect(a.moment.tally, `step ${String(n)}`).toEqual(b.moment.tally);
      expect([...a.drawn].sort()).toEqual([...b.drawn].sort());
      expect([...a.emphasis]).toEqual([...b.emphasis]);
    }
  });

  it.each(scenes)("%s: the picture after a jump is the picture after playing every step", { timeout: 60000 }, (_name, input) => {
    const host = new FakeHost(1280, 720);
    const playedBox = host.container();
    const jumpedBox = host.container();
    const played = createVizWithHost(host, playedBox, input, { step: -1, motion: "full" });
    const jumped = createVizWithHost(host, jumpedBox, input, { step: -1, motion: "full" });
    host.frame();
    const count = played.steps.length;
    const order = [...Array(count).keys()].reverse();
    for (let n = 0; n < count; n++) {
      void played.next();
      host.run((played.steps[n]?.minMs ?? 0) + 400);
      const other = order[n] ?? 0;
      void jumped.setStep(other, { animate: false });
      host.frame();
      void jumped.setStep(n, { animate: false });
      host.frame();
      const content = (box: HTMLElement) =>
        picture(box.querySelector(".rv-content") as Element)
          .split("\n")
          .filter((line) => !line.includes("class=rv-ring") && !line.includes("rv-halo-line") && !line.includes("rv-dot-ink"))
          .join("\n");
      expect(content(jumpedBox), `step ${String(n)}`).toBe(content(playedBox));
    }
    played.destroy();
    jumped.destroy();
  });

  it("seeking into a step draws the same frame whichever step was shown before", () => {
    const input = example("checklist-order-emails");
    const host = new FakeHost(1280, 720);
    const a = host.container();
    const b = host.container();
    const first = createVizWithHost(host, a, input, { step: 0, motion: "full" });
    const second = createVizWithHost(host, b, input, { step: 6, motion: "full" });
    host.frame();
    first.seek(5, 950);
    second.seek(5, 950);
    host.frame();
    expect(picture(a.querySelector(".rv-content") as Element)).toBe(picture(b.querySelector(".rv-content") as Element));
    first.destroy();
    second.destroy();
  });
});
