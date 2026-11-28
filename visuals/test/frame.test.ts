import { describe, expect, it } from "vitest";
import { motionCurve } from "../src/core/curve.js";
import { schedule } from "../src/core/timeline.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import { flowEngine } from "./flow-fixtures.js";
import { baseScene, example, withStep } from "./helpers.js";

function frameAt(engine: FlowEngine, step: number, t: number, motion: "full" | "reduced" = "full"): FlowFrame {
  return engine.frame(step, t, schedule(engine.seeds(step), { motion }), motion);
}

function obj(frame: FlowFrame, id: string) {
  const entry = frame.objects.get(id);
  if (!entry) throw new Error(`no object ${id}`);
  return entry;
}

describe("the motion curve", () => {
  it("is cubic-bezier(0.42, 0, 0.58, 1)", () => {
    expect(motionCurve(0)).toBe(0);
    expect(motionCurve(1)).toBe(1);
    expect(motionCurve(0.5)).toBeCloseTo(0.5, 6);
    expect(motionCurve(0.25)).toBeCloseTo(0.1291, 3);
    expect(motionCurve(0.75)).toBeCloseTo(0.8709, 3);
    for (let x = 0; x < 1; x += 0.05) expect(motionCurve(x + 0.05)).toBeGreaterThanOrEqual(motionCurve(x));
  });
});

describe("frame facts of review round 4", () => {
  const emails = flowEngine(example("flow-order-emails"));
  const databases = flowEngine(example("flow-two-databases"));

  it("flow-order-emails at step 3, 9500 ms", () => {
    const frame = frameAt(emails, 3, 9500);
    expect(frame.packets.map((p) => p.key)).toEqual(["packet:0"]);
    expect(frame.packets[0]?.fraction).toBeCloseTo(motionCurve(0.45), 9);
    expect(frame.open.get("api")).toBe(1);
    for (const id of ["handler", "validate", "save", "publish", "handler->validate", "handler->save", "handler->publish"]) expect(obj(frame, id).visible).toBe(1);
    for (const entry of frame.objects.values()) expect(entry.dim).toBe(0);
    expect(obj(frame, "db").badge.to).toBe("+1 row");
    expect(obj(frame, "api").status.to).toBe("active");
    expect(frame.common.camera).toMatchObject({ to: { kind: "open", id: "api" }, p: 1 });
    expect(obj(frame, "publish").pulses).toEqual([{ phase: 0.25, opacity: 1, still: false }]);
    expect(frame.busyPhase).toBeCloseTo(1100 / 1200, 9);
  });

  it("no packet is drawn between the run and the first repeat, or between repeats", () => {
    expect(frameAt(emails, 3, 7100).packets).toEqual([]);
    expect(frameAt(emails, 3, 8599).packets).toEqual([]);
    expect(frameAt(emails, 3, 8600).packets.map((p) => p.key)).toEqual(["packet:0"]);
    expect(frameAt(emails, 3, 14600).packets).toEqual([]);
    expect(frameAt(emails, 3, 16099).packets).toEqual([]);
    expect(frameAt(emails, 3, 16100).packets.map((p) => [p.key, p.fraction])).toEqual([["packet:0", 0]]);
    expect(frameAt(emails, 3, 12600 + 7500).packets.map((p) => p.key)).toEqual(["packet:2"]);
  });

  it("a packet starts with the light of its first node rising and leaves the light of its last node for 300 ms after it arrives", () => {
    const action = frameAt(databases, 2, 900);
    expect(action.packets[0]?.lead).toBeCloseTo(100 / 300, 9);
    expect(action.packets[0]?.tail).toBe(1);
    expect(frameAt(databases, 2, 1100).packets[0]?.lead).toBe(1);
    expect(frameAt(databases, 2, 2799).landings).toEqual([]);
    const landed = frameAt(databases, 2, 2900);
    expect(landed.packets).toEqual([]);
    expect(landed.landings.map((p) => [p.key, p.fraction, p.opacity])).toEqual([["packet:0", 1, 0]]);
    expect(landed.landings[0]?.tail).toBeCloseTo(2 / 3, 9);
    expect(frameAt(databases, 2, 3100).landings).toEqual([]);
    expect(frameAt(databases, 2, 2900, "reduced").landings).toEqual([]);
  });

  it("the light after an arrival follows the packet into its repeats", () => {
    const repeat = frameAt(emails, 3, 8600 + 2000 + 150);
    expect(repeat.packets.map((p) => p.key)).not.toContain("packet:0");
    expect(repeat.landings.map((p) => p.key)).toEqual(["packet:0"]);
    expect(repeat.landings[0]?.tail).toBeCloseTo(0.5, 9);
  });

  it("flow-two-databases at step 2, 900 ms", () => {
    const frame = frameAt(databases, 2, 900);
    expect(frame.common.titles).toEqual([]);
    expect(obj(frame, "replica").visible).toBe(1);
    expect(obj(frame, "primary->replica").visible).toBe(1);
    expect(frame.packets).toHaveLength(1);
    expect(frame.packets[0]?.fraction).toBeCloseTo(motionCurve(100 / 2000), 9);
    expect(obj(frame, "primary").status).toEqual({ from: "busy", to: "idle", p: 1 });
    expect(obj(frame, "primary").badge).toEqual({ from: "slow", to: null, p: 1 });
    expect(obj(frame, "replica").pulses).toEqual([]);
    for (const entry of frame.objects.values()) expect(entry.dim).toBe(0);
  });

  it("flow-order-emails at step 5, 100 ms", () => {
    const frame = frameAt(emails, 5, 100);
    expect(frame.packets).toEqual([]);
    expect(frame.common.callouts).toHaveLength(1);
    expect(frame.common.callouts[0]?.text).toBe("Checkout does not wait for the email");
    expect(frame.common.callouts[0]?.opacity).toBeCloseTo(2 / 3, 9);
    for (const id of ["api", "queue", "web", "web->api", "api->queue", "backend"]) expect(obj(frame, id).dim).toBe(0);
    for (const id of ["customer", "db", "mailer", "provider", "api->db", "queue->mailer"]) expect(obj(frame, id).dim).toBe(1);
    expect(obj(frame, "queue").badge).toEqual({ from: "1 waiting", to: null, p: 0 });
    expect(obj(frame, "api").status).toEqual({ from: "ok", to: "idle", p: 0 });
    expect(obj(frame, "mailer").status).toEqual({ from: "idle", to: "busy", p: 0 });
    expect(frame.common.camera.from).toEqual({ kind: "all" });
    expect(frame.common.camera.to).toEqual({ kind: "ids", ids: ["queue", "mailer", "provider"] });
    expect(frame.common.camera.p).toBeCloseTo(motionCurve(0.125), 9);
    expect(frame.common.titles).toEqual([]);
  });
});

describe("the picture at t", () => {
  const databases = flowEngine(example("flow-two-databases"));
  const emails = flowEngine(example("flow-order-emails"));

  it("starts from the state of the step before", () => {
    const frame = frameAt(databases, 2, 0);
    expect(obj(frame, "replica").visible).toBe(0);
    expect(obj(frame, "primary").status).toEqual({ from: "busy", to: "idle", p: 0 });
    expect(obj(frame, "api").dim).toBe(1);
    expect(frame.common.titles.map((t) => [t.text, t.opacity])).toEqual([["Reports slow down checkout", 1]]);
  });

  it("fades linearly", () => {
    expect(obj(frameAt(databases, 2, 400), "replica").visible).toBeCloseTo(0.5, 9);
    expect(obj(frameAt(databases, 2, 200), "api").dim).toBeCloseTo(0.75, 9);
    expect(frameAt(databases, 2, 150).common.titles[0]?.opacity).toBeCloseTo(0.5, 9);
    expect(frameAt(databases, 2, 300).common.titles).toEqual([]);
  });

  it("a waiting change waits for its packet", () => {
    expect(obj(frameAt(emails, 2, 1999), "db").badge.p).toBe(0);
    expect(obj(frameAt(emails, 2, 2150), "db").badge.p).toBeCloseTo(0.5, 9);
    expect(obj(frameAt(emails, 2, 2300), "db").badge.p).toBe(1);
  });

  it("a packet moves along its whole path with one curve and vanishes when it arrives", () => {
    const at = (t: number) => frameAt(emails, 1, t).packets[0]?.fraction;
    expect(at(0)).toBe(0);
    expect(at(2000)).toBeCloseTo(0.5, 9);
    expect(at(1000)).toBeCloseTo(motionCurve(0.25), 9);
    expect(frameAt(emails, 1, 4000).packets).toEqual([]);
  });

  it("previous packets vanish at 0", () => {
    expect(frameAt(emails, 2, 0).packets.map((p) => p.hops[0]?.from)).toEqual(["api"]);
  });

  it("the open frame turns in the first half and inner objects fade in the second", () => {
    const quarter = frameAt(emails, 3, 200);
    expect(quarter.open.get("api")).toBeCloseTo(motionCurve(0.5), 9);
    expect(obj(quarter, "handler").visible).toBe(0);
    const half = frameAt(emails, 3, 400);
    expect(half.open.get("api")).toBe(1);
    expect(obj(half, "handler").visible).toBe(0);
    expect(obj(frameAt(emails, 3, 600), "handler").visible).toBeCloseTo(0.5, 9);
    expect(obj(frameAt(emails, 3, 800), "handler").visible).toBe(1);
  });

  it("closing fades inner objects first and turns the frame back second", () => {
    expect(obj(frameAt(emails, 4, 200), "handler").visible).toBeCloseTo(0.5, 9);
    expect(frameAt(emails, 4, 200).open.get("api")).toBe(1);
    expect(obj(frameAt(emails, 4, 400), "handler").visible).toBe(0);
    expect(frameAt(emails, 4, 600).open.get("api")).toBeCloseTo(1 - motionCurve(0.5), 9);
    expect(frameAt(emails, 4, 800).open.get("api")).toBe(0);
  });

  it("pulse rings start with their action, fade in over 300 ms and loop every 1200 ms", () => {
    expect(obj(frameAt(emails, 3, 6799), "publish").pulses).toEqual([]);
    expect(obj(frameAt(emails, 3, 6950), "publish").pulses[0]?.opacity).toBeCloseTo(0.5, 9);
    expect(obj(frameAt(emails, 3, 6800 + 1200 + 600), "publish").pulses[0]).toEqual({ phase: 0.5, opacity: 1, still: false });
  });

  it("pulse rings of the step before fade out over 300 ms", () => {
    expect(obj(frameAt(databases, 3, 0), "replica").pulses[0]?.opacity).toBe(1);
    expect(obj(frameAt(databases, 3, 150), "replica").pulses[0]?.opacity).toBeCloseTo(0.5, 9);
    expect(obj(frameAt(databases, 3, 300), "replica").pulses).toEqual([]);
  });

  it("callouts appear with their action", () => {
    const step4 = (t: number) => frameAt(databases, 4, t).common.callouts;
    expect(step4(0).map((c) => c.opacity)).toEqual([0]);
    expect(step4(150)[0]?.opacity).toBeCloseTo(0.5, 9);
    expect(step4(300)[0]?.opacity).toBe(1);
  });

  it("step -1 is still", () => {
    const frame = databases.frame(-1, 5000, schedule([]), "full");
    expect(frame.packets).toEqual([]);
    expect(obj(frame, "replica").visible).toBe(0);
    expect(frame.common.titles).toEqual([]);
  });

  it("is a pure function of step and t", () => {
    const a = JSON.stringify([...frameAt(emails, 6, 1234).objects.entries()]);
    frameAt(emails, 2, 99);
    frameAt(emails, 7, 4000);
    const b = JSON.stringify([...frameAt(emails, 6, 1234).objects.entries()]);
    expect(a).toBe(b);
  });

  it("an appearing edge's packet waits for T1", () => {
    const engine = flowEngine(withStep({ show: ["spare", "api->spare"], send: [{ path: ["api", "spare"] }] }, 1, baseScene()));
    expect(frameAt(engine, 1, 799).packets).toEqual([]);
    expect(frameAt(engine, 1, 800).packets).toHaveLength(1);
  });
});

describe("reduced motion", () => {
  const emails = flowEngine(example("flow-order-emails"));

  it("packets are drawn still at the end of the path from their fade on, and never repeat", () => {
    const frame = frameAt(emails, 1, 100, "reduced");
    expect(frame.packets).toEqual([expect.objectContaining({ still: true, fraction: 1, opacity: 0.5 })]);
    expect(frame.highlight.get("web->api")).toBe(0.5);
    const late = frameAt(emails, 1, 60000, "reduced");
    expect(late.packets).toHaveLength(1);
    expect(late.packets[0]?.opacity).toBe(1);
  });

  it("waiting changes start at T0", () => {
    expect(obj(frameAt(emails, 1, 100, "reduced"), "api").status.p).toBeCloseTo(0.5, 9);
  });

  it("loops stand still", () => {
    const frame = frameAt(emails, 3, 5000, "reduced");
    expect(frame.busyPhase).toBe(0);
    expect(obj(frame, "publish").pulses[0]).toMatchObject({ still: true });
  });

  it("the camera changes with a cross-fade, not a move", () => {
    const frame = frameAt(emails, 5, 100, "reduced");
    expect(frame.common.camera.p).toBe(1);
    expect(frame.common.camera.to).toEqual({ kind: "ids", ids: ["queue", "mailer", "provider"] });
    expect(frame.common.camera.fade).toBeCloseTo(0.5, 5);
    expect(frameAt(emails, 5, 200, "reduced").common.camera.fade).toBe(1);
    expect(frameAt(emails, 5, 50, "reduced").common.camera.from).toEqual({ kind: "all" });
    expect(frameAt(emails, 5, 50, "reduced").common.camera.fade).toBeCloseTo(0.25, 5);
  });
});
