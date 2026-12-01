import { describe, expect, it } from "vitest";
import { example, type Json } from "./helpers.js";
import { engineOf, frameAt, rulerScene, settledAt, timelineOf, viewOf, withStep, withSteps } from "./ruler-fixtures.js";
import { xOf } from "../src/templates/ruler/places.js";
import { xOfRef } from "../src/templates/ruler/layout.js";

describe("ruler: the state at a step (section 5)", () => {
  it("the first rate is in effect at step -1, a step puts another in effect and it lasts", () => {
    const engine = engineOf(rulerScene());
    expect(engine.model.lasting(-1).rate).toBe("assumed");
    expect(engine.model.lasting(0).rate).toBe("assumed");
    expect([1, 2, 3].map((step) => engine.model.lasting(step).rate)).toEqual(["actual", "actual", "actual"]);
  });

  it("place moves on its own scale, a key left out keeps its value, null returns to the definition", () => {
    const scene = withSteps([
      { say: "One.", place: { replay: { from: 62600000 }, cursor: { at: 62600001 } } },
      { say: "Two.", place: { replay: { to: 62660000 } } },
      { say: "Three.", place: { replay: null } },
    ]);
    const engine = engineOf(scene);
    expect(engine.model.lasting(0).windows.get("replay")).toEqual({ from: 62600000, to: 62655732 });
    expect(engine.model.lasting(1).windows.get("replay")).toEqual({ from: 62600000, to: 62660000 });
    expect(engine.model.lasting(2).windows.get("replay")).toEqual({ from: 62612532, to: 62655732 });
    expect(engine.model.lasting(0).pins.get("cursor")).toBe(62600001);
    expect(engine.model.lasting(2).pins.get("cursor")).toBe(62600001);
    expect(engine.model.lasting(1).named).toEqual(["replay"]);
  });

  it("a jump to any step shows the same as the steps in order", () => {
    const engine = engineOf(example("ruler-log-buffer"));
    const settled = (step: number) => JSON.stringify([...settledAt(engine, step).samples.map((s) => [s.from, s.to, s.e, [...s.windows], [...s.pins], [...s.texts], s.ticks])]);
    const again = engineOf(example("ruler-log-buffer"));
    for (let step = 4; step >= 0; step--) expect(settled(step)).toBe(JSON.stringify([...settledAt(again, step).samples.map((s) => [s.from, s.to, s.e, [...s.windows], [...s.pins], [...s.texts], s.ticks])]));
  });

  it("a rate is drawn exactly while it is in effect, the scales always", () => {
    const engine = engineOf(rulerScene());
    expect([engine.state(-1).drawn.has("assumed"), engine.state(-1).drawn.has("actual")]).toEqual([true, false]);
    expect([engine.state(1).drawn.has("assumed"), engine.state(1).drawn.has("actual")]).toEqual([false, true]);
    for (let step = -1; step < 4; step++) expect(["time", "blocks"].every((id) => engine.state(step).drawn.has(id))).toBe(true);
  });

  it("a gap is drawn when both pins are", () => {
    const scene = withSteps([{ say: "One.", show: ["cursor"] }, { say: "Two.", show: ["start", "skipped"] }, { say: "Three.", hide: ["cursor"] }]);
    const engine = engineOf(scene);
    expect([0, 1, 2].map((step) => engine.state(step).drawn.has("skipped"))).toEqual([false, true, false]);
  });

  it("focusing a scale keeps its windows and pins bright, focusing a gap keeps its pins bright", () => {
    const scene = withSteps([{ say: "One.", show: ["cursor", "start", "skipped"], focus: ["blocks"] }, { say: "Two.", focus: ["skipped"] }, { say: "Three.", focus: ["replay"] }]);
    const engine = engineOf(scene);
    const emphasis = (step: number, id: string) => engine.state(step).emphasis.get(id);
    expect(["replay", "cursor", "start", "blocks"].map((id) => emphasis(0, id))).toEqual(["focused", "focused", "focused", "focused"]);
    expect(emphasis(0, "time")).toBe("dimmed");
    expect(["skipped", "cursor", "start"].map((id) => emphasis(1, id))).toEqual(["focused", "focused", "focused"]);
    expect(emphasis(1, "replay")).toBe("dimmed");
    expect(emphasis(2, "blocks")).toBe("focused");
    expect(emphasis(2, "time")).toBe("dimmed");
  });
});

describe("ruler: the frame during a rate and a place", () => {
  const engine = engineOf(example("ruler-replay-window"));
  const view = viewOf(engine);
  const p = { model: engine.model, layout: view.layout, measure: view.env.measure };

  it("at 600 ms of the rate the window's left end is at -13.2 h, and the projected measure is half way through its cross-fade", () => {
    const frame = frameAt(engine, 1, 600);
    const sample = frame.samples[0];
    if (!sample) throw new Error("no sample");
    expect(sample.e).toBeCloseTo(0.5, 5);
    expect(xOf(p, sample, "blocks", 62612532)).toBeCloseTo(xOfRef(view.layout, -13.2), 5);
    expect(sample.texts.get("w:replay:proj")?.map((entry) => [entry.text, Math.round(entry.opacity * 100) / 100])).toEqual([["24 h", 0.5], ["2.4 h", 0.5]]);
    expect(sample.texts.get("w:replay:own")).toEqual([{ text: "43,200 blocks", opacity: 1 }]);
  });

  it("derived ticks: those of the old rate fade out, those of the new fade in, all ride the moving mapping", () => {
    const sample = frameAt(engine, 1, 300).samples[0];
    if (!sample) throw new Error("no sample");
    const old = sample.ticks.filter((tick) => ["62620000", "62630000", "62640000", "62650000"].includes(tick.key));
    const added = sample.ticks.filter((tick) => ["62300000", "62400000"].includes(tick.key));
    expect(old).toHaveLength(4);
    expect(old.every((tick) => Math.abs(tick.opacity - 0.75) < 1e-9)).toBe(true);
    expect(added.every((tick) => Math.abs(tick.opacity - 0.25) < 1e-9)).toBe(true);
    expect(frameAt(engine, 1, 1200).samples[0]?.ticks.map((tick) => tick.key)).toEqual(["62300000", "62400000", "62500000", "62600000"]);
  });

  it("the label of a tick that leaves fades out over the first 300 ms of the rate, that of a tick that enters over the last 300 ms (S3)", () => {
    const label = (t: number, key: string) => frameAt(engine, 1, t).samples[0]?.ticks.find((tick) => tick.key === key)?.labels.map((entry) => Math.round(entry.opacity * 100) / 100);
    expect([150, 300, 600, 900].map((t) => label(t, "62620000"))).toEqual([[0.5], [0], [0], [0]]);
    expect([150, 900, 1050, 1200].map((t) => label(t, "62300000"))).toEqual([[0], [0], [0.5], [1]]);
  });

  it("the pill of the old rate fades out and that of the new one fades in over the first 300 ms", () => {
    const at = (t: number) => ["assumed", "actual"].map((id) => Math.round((frameAt(engine, 1, t).objects.get(id)?.visible ?? 0) * 100) / 100);
    expect(at(0)).toEqual([1, 0]);
    expect(at(150)).toEqual([0.5, 0.5]);
    expect(at(300)).toEqual([0, 1]);
    expect(at(1200)).toEqual([0, 1]);
  });

  it("a place and a rate in one step combine, and the texts cross-fade over both actions", () => {
    const both = engineOf(withStep(1, { rate: "actual", place: { replay: { from: 62600000 } } }));
    const frame = frameAt(both, 1, 400);
    const sample = frame.samples[0];
    if (!sample) throw new Error("no sample");
    const pos = sample.windows.get("replay");
    expect(pos?.from).toBeGreaterThan(62600000);
    expect(pos?.from).toBeLessThan(62612532);
    const weights = sample.texts.get("w:replay:own")?.map((entry) => entry.opacity);
    expect(weights?.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(weights?.map((w) => Math.round(w * 100) / 100)).toEqual([0.5, 0.5]);
    expect(sample.texts.get("w:replay:proj")?.map((entry) => Math.round(entry.opacity * 100) / 100)).toEqual([0.67, 0.33]);
  });

  it("with reduced motion a place and a rate that start apart cross-fade at their own starts, so the scale and the pill change together (S2)", () => {
    const both = engineOf(withStep(1, { rate: "actual", show: ["cursor"], place: { replay: { from: 62600000 } } }));
    const at = (t: number) => frameAt(both, 1, t, "reduced").samples.map((s) => [s.from, s.windows.get("replay")?.from, s.opacity]);
    expect(at(100)).toEqual([["assumed", 62612532, 0.5], ["assumed", 62600000, 0.5]]);
    expect(at(500)).toEqual([["assumed", 62600000, 1]]);
    expect(at(900)).toEqual([["assumed", 62600000, 0.5], ["actual", 62600000, 0.5]]);
    expect(at(1100)).toEqual([["actual", 62600000, 1]]);
    expect(frameAt(both, 1, 900, "reduced").objects.get("actual")?.visible).toBeCloseTo(0.5, 9);
  });

  it("reduced motion cross-fades two whole pictures over 200 ms and never shows a number between", () => {
    const frame = frameAt(engine, 1, 100, "reduced");
    expect(frame.samples).toHaveLength(2);
    expect(frame.samples.map((s) => s.opacity)).toEqual([0.5, 0.5]);
    expect(frame.samples.map((s) => s.texts.get("w:replay:proj")?.map((entry) => entry.text))).toEqual([["24 h"], ["2.4 h"]]);
    expect(frameAt(engine, 1, 250, "reduced").samples).toHaveLength(1);
    expect(frameAt(engine, 1, 0, "reduced").samples.map((s) => s.from)).toEqual(["assumed"]);
  });

  it("a leaving or settled frame has one sample at the end", () => {
    expect(engine.leaving(1, 0, "full").samples).toHaveLength(1);
    expect(engine.frame(-1, 0, timelineOf(engine, 0), "full").samples[0]?.from).toBe("assumed");
  });
});

describe("ruler: the camera follows what moves (section 7)", () => {
  const scene = (steps: Json[]): Json => withSteps(steps);

  it("a camera on a window of the lower scale follows it through a rate change, with no camera action of its own", () => {
    const engine = engineOf(scene([{ say: "One.", camera: ["replay"] }, { say: "Two.", rate: "actual" }]));
    expect(timelineOf(engine, 1).byId.has("camera")).toBe(false);
    const mid = frameAt(engine, 1, 600).common.camera;
    expect(mid.from).toEqual({ kind: "ids", ids: ["replay"] });
    expect(mid.to).toEqual({ kind: "ids", ids: ["replay"] });
    expect(mid.p).toBeCloseTo(0.5, 5);
    const view = viewOf(engine, [390, 700]);
    const before = view.bounds(mid.from, { step: 0, frame: null }).rect;
    const after = view.bounds(mid.to, { step: 1, frame: null }).rect;
    expect(after.x).toBeGreaterThan(before.x);
  });

  it("a step with a camera fits the new value with the places of step N-1, and the rate then carries it", () => {
    const engine = engineOf(scene([{ say: "One." }, { say: "Two.", camera: ["replay"], rate: "actual" }]));
    const view = viewOf(engine);
    const early = frameAt(engine, 1, 400);
    expect(early.hold).toBe(true);
    expect(view.bounds(early.common.camera.to, { step: 1, frame: early }).rect).toEqual(view.bounds({ kind: "ids", ids: ["replay"] }, { step: 0, frame: null }).rect);
    const late = frameAt(engine, 1, 1200);
    expect(late.hold).toBe(false);
    expect(late.common.camera.from).toEqual({ kind: "ids", ids: ["replay"] });
    expect(late.common.camera.p).toBeGreaterThan(0);
    expect(timelineOf(engine, 1).byId.get("rate")?.start).toBe(800);
  });
});
