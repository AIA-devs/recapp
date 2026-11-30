import { describe, expect, it } from "vitest";
import type { Action } from "../src/core/timeline.js";
import { listSteps } from "../src/scenes.js";
import { example, type Json } from "./helpers.js";
import { engineOf, rulerScene, timelineOf, withStep, withSteps } from "./ruler-fixtures.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function stepOf(input: Json, index: number): { rows: string[]; minMs: number } {
  const step = listSteps(input)[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("ruler: the worked timing of section 14", () => {
  const replay = example("ruler-replay-window");
  const log = example("ruler-log-buffer");

  it("replay-window steps[1]: the rate changes, the window shrinks", () =>
    expect(stepOf(replay, 1)).toEqual({ rows: ["focus [] 0+800", "pulse:replay [replay] 0+300", "rate [actual] 0+1200"], minMs: 1200 }));

  it("replay-window steps[2]: pins and a gap appear under a camera", () =>
    expect(stepOf(replay, 2)).toEqual({
      rows: ["camera [cursor,start,skipped] 0+800", "appear:cursor [cursor] 800+800", "appear:start [start] 800+800", "appear:skipped [skipped] 800+800", "set:skipped [skipped] 800+800"],
      minMs: 1600,
    }));

  it("log-buffer steps[3]: a window and a pin are moved, a gap is hidden", () =>
    expect(stepOf(log, 3)).toEqual({
      rows: ["disappear:lost [lost] 0+800", "mark:buffer [buffer] 0+800", "focus [buffer,first-error] 0+800", "place:buffer [buffer] 0+800", "place:oldest [oldest] 0+800"],
      minMs: 800,
    }));

  it("log-buffer steps[4]: back to the usual rate", () =>
    expect(stepOf(log, 4)).toEqual({ rows: ["focus [buffer] 0+800", "rate [normal] 0+1200"], minMs: 1200 }));
});

describe("ruler: the kinds and where they start", () => {
  it("a rate starts as a mover, at T1: after what appears", () => {
    const scene = withStep(1, { rate: "actual", show: ["replay-extra"] }, { ...rulerScene(), windows: [...((rulerScene()["windows"] as Json[]) ?? []), { id: "replay-extra", label: "extra", scale: "time", from: -5, to: -1, hidden: true }] });
    const step = stepOf(scene, 1);
    expect(step.rows).toContain("appear:replay-extra [replay-extra] 0+800");
    expect(step.rows).toContain("rate [actual] 800+1200");
    expect(step.minMs).toBe(2000);
  });

  it("place entries start at T0 in the order of the map, a no-op one is still an action", () => {
    const scene = withStep(3, { place: { start: { at: 62612532 }, cursor: { at: 62600000 } } });
    expect(stepOf(scene, 3).rows.filter((row) => row.startsWith("place"))).toEqual(["place:start [start] 0+800", "place:cursor [cursor] 0+800"]);
  });

  it("a camera moves T0 to 800 for the place and the rate too", () => {
    const scene = withStep(3, { place: { start: { at: 62600000 } }, camera: ["start"] });
    const step = stepOf(scene, 3);
    expect(step.rows).toEqual(["camera [start] 0+800", "place:start [start] 800+800"]);
  });

  it("nothing in a step means no actions and a minMs of 0", () => {
    expect(stepOf(withSteps([{ say: "One." }, { say: "Two." }]), 1)).toEqual({ rows: [], minMs: 0 });
  });

  it("reduced motion: rate and place are 200 ms fades at their start", () => {
    const engine = engineOf(withStep(1, { rate: "actual", place: { replay: { from: 62600000 } } }));
    const timeline = timelineOf(engine, 1, "reduced");
    expect(rows(timeline.actions)).toEqual(["rate [actual] 0+200", "place:replay [replay] 0+200"]);
    expect(timeline.runEnd).toBe(200);
  });

  it("the pill of the rate carried in and out is not an appear or disappear", () => {
    const step = stepOf(rulerScene(), 1);
    expect(step.rows.some((row) => row.includes("appear:actual") || row.includes("appear:assumed"))).toBe(false);
  });
});
