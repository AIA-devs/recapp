import { describe, expect, it } from "vitest";
import { listSteps, programFrom, type StepInfo } from "../src/core/program.js";
import { motionCurve } from "../src/core/curve.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { Action } from "../src/core/timeline.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import { example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function table(steps: readonly StepInfo[], index: number): { rows: string[]; minMs: number } {
  const step = steps[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

function reviewDeck(): Json {
  return {
    version: 1,
    title: "Review deck",
    scenes: [
      {
        id: "main",
        template: "flow",
        title: "Main",
        nodes: [
          { id: "web", kind: "client", label: "Web" },
          {
            id: "api",
            kind: "service",
            label: "API",
            inside: {
              nodes: [
                { id: "h", kind: "function", label: "handler" },
                { id: "v", kind: "function", label: "validate" },
                { id: "s", kind: "function", label: "save", hidden: true },
              ],
              edges: [{ from: "h", to: "v" }, { from: "h", to: "s" }],
            },
          },
          { id: "db", kind: "database", label: "DB" },
          { id: "q", kind: "queue", label: "Queue" },
          { id: "w", kind: "worker", label: "Worker" },
          { id: "x", kind: "cache", label: "Cache", hidden: true },
        ],
        edges: [
          { from: "web", to: "api" },
          { from: "api", to: "db" },
          { from: "api", to: "q" },
          { from: "q", to: "w" },
          { from: "w", to: "db" },
          { from: "x", to: "db" },
        ],
        steps: [
          { say: "Nothing happens yet." },
          {
            send: [{ path: ["web", "api", "db"] }, { path: ["w", "q", "api"], with: "previous" }, { path: ["w", "db"] }],
            set: { db: { badge: "+1" }, api: { status: "active" } },
            pulse: ["db"],
          },
          { hide: ["q"], show: ["x"], focus: ["db"], callout: [{ at: "db", text: "Writes land here" }], title: "Cache added" },
          { open: "api", camera: ["h", "v"], show: ["s"], send: [{ path: ["h", "v", "h"] }], set: { h: { status: "busy" } } },
          { focus: ["v"], callout: [{ at: "v", text: "Checked here" }], title: "Inside the API" },
          { open: null, send: [{ path: ["web", "api"] }], set: { web: { status: "ok" } }, mark: { api: "changed" } },
          { say: "Nothing new." },
        ],
      },
      {
        id: "second",
        template: "flow",
        title: "Second",
        nodes: [
          { id: "a", kind: "service", label: "A" },
          { id: "b", kind: "database", label: "B", hidden: true },
        ],
        edges: [{ from: "a", to: "b" }],
        steps: [{ show: ["b"], send: [{ path: ["a", "b"] }], set: { b: { badge: "new" } } }, {}],
      },
    ],
  };
}

describe("review: schedules computed by hand from 3.8", () => {
  const steps = listSteps(reviewDeck());

  it("a step with nothing new has no actions", () => {
    expect(table(steps, 0)).toEqual({ rows: [], minMs: 0 });
    expect(table(steps, 6)).toEqual({ rows: [], minMs: 0 });
  });

  it("two packets end at one node, with a group of two, and a waiting change follows the earliest arrival, not a pass", () => {
    expect(table(steps, 1)).toEqual({
      rows: [
        "packet:0 [web,api,db] 0+2400",
        "packet:1 [w,q,api] 0+2400",
        "set:db [db] 2400+300",
        "set:api [api] 2400+300",
        "pulse:db [db] 2400+300",
        "packet:2 [w,db] 2400+1200",
      ],
      minMs: 3600,
    });
  });

  it("open and camera together, a hidden inner node shown as its node opens, and a path that visits a node twice", () => {
    expect(table(steps, 3)).toEqual({
      rows: ["camera [h,v] 0+800", "open [api] 0+800", "focus [] 800+800", "packet:0 [h,v] 800+2400", "set:h [h] 3200+300"],
      minMs: 3500,
    });
  });

  it("while a node is open, focus, callout and title name only what is drawn, and the dimming of what is not drawn counts", () => {
    expect(table(steps, 4)).toEqual({ rows: ["focus [v] 0+800", "callout:0 [v] 0+300", "title [] 0+300"], minMs: 800 });
  });

  it("appear and disappear by name and through ends, with focus, a callout and a title", () => {
    expect(table(steps, 2)).toEqual({
      rows: [
        "appear:x [x] 0+800",
        "appear:x->db [x->db] 0+800",
        "disappear:q [q] 0+800",
        "disappear:api->q [api->q] 0+800",
        "disappear:q->w [q->w] 0+800",
        "focus [db] 0+800",
        "callout:0 [db] 0+300",
        "title [] 0+300",
      ],
      minMs: 800,
    });
  });

  it("closing resets the camera to all, focus ends, a mark waits for its packet", () => {
    expect(table(steps, 5)).toEqual({
      rows: ["camera [] 0+800", "open [api] 0+800", "set:web [web] 800+800", "focus [] 800+800", "packet:0 [web,api] 800+1200", "mark:api [api] 2000+300"],
      minMs: 2300,
    });
  });

  it("the first step of the second scene starts from its step -1 after the scene action", () => {
    expect(table(steps, 7)).toEqual({
      rows: ["scene [] 0+800", "appear:b [b] 800+800", "appear:a->b [a->b] 800+800", "packet:0 [a,b] 1600+1200", "set:b [b] 2800+300"],
      minMs: 3100,
    });
    expect(table(steps, 8)).toEqual({ rows: [], minMs: 0 });
  });

  it("with reduced motion every action is a 200 ms fade at its start, and waiting changes start at T0", () => {
    const program = programFrom(reviewDeck());
    expect(rows(program.timeline(1, undefined, "reduced").actions)).toEqual([
      "set:db [db] 0+200",
      "set:api [api] 0+200",
      "pulse:db [db] 0+200",
      "packet:0 [web,api,db] 0+200",
      "packet:1 [w,q,api] 0+200",
      "packet:2 [w,db] 2400+200",
    ]);
    expect(program.timeline(1, undefined, "reduced").runEnd).toBe(2600);
    expect(rows(program.timeline(7, undefined, "reduced").actions)).toEqual(["scene [] 0+200", "appear:b [b] 800+200", "appear:a->b [a->b] 800+200", "set:b [b] 800+200", "packet:0 [a,b] 1600+200"]);
  });

  it("retime: the next group keeps its default start, a waiting change follows the earliest arrival after the move", () => {
    const program = programFrom(reviewDeck());
    const moved = program.stepInfo(1, new Map([["packet:0", 1000]]));
    expect(rows(moved.actions)).toEqual([
      "packet:1 [w,q,api] 0+2400",
      "packet:0 [web,api,db] 1000+2400",
      "set:api [api] 2400+300",
      "packet:2 [w,db] 2400+1200",
      "set:db [db] 3400+300",
      "pulse:db [db] 3400+300",
    ]);
    expect(moved.minMs).toBe(3700);
    const own = program.stepInfo(1, new Map([["set:db", 100]]));
    expect(rows(own.actions)).toContain("set:db [db] 100+300");
    expect(own.minMs).toBe(3600);
    const lead = program.stepInfo(3, new Map([["camera", 2000]]));
    expect(rows(lead.actions)).toEqual(["open [api] 0+800", "focus [] 800+800", "packet:0 [h,v] 800+2400", "camera [h,v] 2000+800", "set:h [h] 3200+300"]);
  });
});

describe("review: the frame at moments of these steps", () => {
  const program = programFrom(reviewDeck());
  const engine = program.scenes[0]!.engine as unknown as FlowEngine;
  const frame = (step: number, t: number, motion: "full" | "reduced" = "full") => engine.frame(step, t, program.timeline(step, undefined, motion), motion) as FlowFrame;

  it("a packet with two edges eases once over its whole path, and a waiting change has not started before its arrival", () => {
    const f = frame(1, 1800);
    expect(f.packets.find((p) => p.key === "packet:0")?.fraction).toBeCloseTo(motionCurve(0.75), 6);
    expect(f.objects.get("db")?.badge).toMatchObject({ from: null, to: "+1", p: 0 });
    expect(f.objects.get("api")?.status).toMatchObject({ from: "idle", to: "active", p: 0 });
    const g = frame(1, 2550);
    expect(g.objects.get("db")?.badge.p).toBeCloseTo(0.5, 6);
  });

  it("repeats: no packet between the run and the first repeat, then each at S_k plus its offset", () => {
    const r = 3600;
    const span = 3600;
    expect(frame(1, r + 1400).packets).toEqual([]);
    const s1 = r + 1500;
    const atS1 = frame(1, s1 + 600);
    expect(atS1.packets.map((p) => p.key).sort()).toEqual(["packet:0", "packet:1"]);
    expect(atS1.packets.find((p) => p.key === "packet:0")?.fraction).toBeCloseTo(motionCurve(0.25), 6);
    const s2 = s1 + span + 1500;
    expect(frame(1, s2 - 10).packets).toEqual([]);
    expect(frame(1, s2 + 2400 + 600).packets.map((p) => p.key)).toEqual(["packet:2"]);
  });

  it("what leaves: the callout and title of the step before fade over 300 ms and its dimming lasts until the focus action", () => {
    const f = frame(5, 100);
    expect(f.common.callouts.map((c) => [c.text, Number(c.opacity.toFixed(4))])).toEqual([["Checked here", 0.6667]]);
    expect(f.common.titles.map((c) => [c.text, Number(c.opacity.toFixed(4))])).toEqual([["Inside the API", 0.6667]]);
    expect(f.objects.get("web->api")?.dim).toBe(1);
    expect(frame(5, 1200).objects.get("web->api")?.dim).toBeCloseTo(0.5, 6);
    expect(frame(5, 400).common.callouts).toEqual([]);
  });

  it("pulse rings loop on the clock from the start of their action, busy dots from 0 of the step", () => {
    const f = frame(1, 2400 + 1200 * 3 + 300);
    expect(f.objects.get("db")?.pulses[0]?.phase).toBeCloseTo(0.25, 6);
    const busy = frame(3, 5000);
    expect(busy.busyPhase).toBeCloseTo((5000 % 1200) / 1200, 6);
    expect(frame(3, 5000, "reduced").busyPhase).toBe(0);
  });

  it("with reduced motion a packet is drawn still at the end of its path from its fade on and never repeats", () => {
    const f = frame(1, 2500, "reduced");
    expect(f.packets.map((p) => [p.key, p.still, p.fraction])).toEqual([
      ["packet:0", true, 1],
      ["packet:1", true, 1],
      ["packet:2", true, 1],
    ]);
    expect(frame(1, 60000, "reduced").packets.length).toBe(3);
  });
});

describe("review: the frame facts of review round 4, section 2", () => {
  const steps = listSteps(example("flow-order-emails"));

  it("flow-order-emails steps[3] and [4], flow-two-databases steps[2] and the deck flat step 5 match the hand tables", () => {
    expect(table(steps, 3).minMs).toBe(4700);
    expect(table(steps, 4).minMs).toBe(3200);
    expect(table(listSteps(example("flow-two-databases")), 2)).toEqual({
      rows: ["appear:replica [replica] 0+800", "appear:primary->replica [primary->replica] 0+800", "set:primary [primary] 0+800", "focus [] 0+800", "packet:0 [primary,replica] 800+1200", "pulse:replica [replica] 2000+300"],
      minMs: 2300,
    });
    expect(table(listSteps(example("deck-catalog-cache")), 5)).toEqual({
      rows: ["set:catalog->db [catalog->db] 0+800", "focus [] 0+800", "callout:0 [admin->cache] 0+300", "packet:0 [admin,db] 0+1200", "packet:1 [admin,cache] 0+1200", "set:cache [cache] 1200+300", "set:db [db] 1200+300"],
      minMs: 1500,
    });
    expect(table(listSteps(example("deck-catalog-cache")), 3)).toEqual({ rows: ["scene [] 0+800", "packet:0 [shop,catalog,cache] 800+2400", "set:cache [cache] 3200+300"], minMs: 3500 });
  });

  it("seek(3, 7100) on flow-order-emails", () => {
    const program = programFrom(example("flow-order-emails"));
    const engine = program.scenes[0]!.engine as unknown as FlowEngine;
    const f = engine.frame(3, 7100, program.timeline(3), "full") as FlowFrame;
    expect(f.packets.map((p) => p.key)).toEqual(["packet:0"]);
    expect(f.packets[0]?.fraction).toBeCloseTo(motionCurve(0.75), 6);
    expect(f.objects.get("publish")?.pulses.map((p) => Number(p.phase.toFixed(4)))).toEqual([0.25]);
    expect([...f.objects.values()].every((o) => o.dim === 0)).toBe(true);
    expect(f.open.get("api")).toBe(1);
    expect(f.common.camera).toMatchObject({ to: { kind: "open", id: "api" }, p: 1 });
    expect(f.objects.get("db")?.badge.to).toBe("+1 row");
    expect(f.objects.get("api")?.status.to).toBe("active");
  });

  it("seek(2, 900) on flow-two-databases", () => {
    const program = programFrom(example("flow-two-databases"));
    const engine = program.scenes[0]!.engine as unknown as FlowEngine;
    const f = engine.frame(2, 900, program.timeline(2), "full") as FlowFrame;
    expect(f.common.titles).toEqual([]);
    expect(f.packets.map((p) => [p.key, Number(p.fraction.toFixed(6))])).toEqual([["packet:0", Number(motionCurve(100 / 1200).toFixed(6))]]);
    expect(f.objects.get("replica")?.visible).toBe(1);
    expect(f.objects.get("primary->replica")?.visible).toBe(1);
    expect(f.objects.get("primary")?.status).toMatchObject({ to: "idle", p: 1 });
    expect(f.objects.get("primary")?.badge).toMatchObject({ to: null, p: 1 });
    expect(f.objects.get("replica")?.pulses).toEqual([]);
    expect([...f.objects.values()].every((o) => o.dim === 0)).toBe(true);
  });

  it("seek(5, 100) on flow-order-emails", () => {
    const program = programFrom(example("flow-order-emails"));
    const engine = program.scenes[0]!.engine as unknown as FlowEngine;
    const f = engine.frame(5, 100, program.timeline(5), "full") as FlowFrame;
    expect(f.packets).toEqual([]);
    expect(f.common.callouts.map((c) => Number(c.opacity.toFixed(4)))).toEqual([0.6667]);
    expect(f.common.titles).toEqual([]);
    const bright = [...f.objects.values()].filter((o) => o.dim === 0 && o.visible === 1).map((o) => o.id).sort();
    expect(bright).toEqual(["api", "api->queue", "backend", "queue", "web", "web->api"].sort());
    expect(f.objects.get("queue")?.badge).toMatchObject({ from: "1 waiting", p: 0 });
    expect(f.objects.get("api")?.status).toMatchObject({ from: "ok", p: 0 });
    expect(f.objects.get("mailer")?.status).toMatchObject({ from: "idle", p: 0 });
    expect(f.common.camera.p).toBeCloseTo(motionCurve(0.125), 6);
  });
});

describe("review: a callout is placed by the picture of its step, not by the moment it was first drawn", () => {
  const scene: Json = {
    version: 1,
    template: "flow",
    title: "Callout",
    direction: "down",
    nodes: [
      { id: "top", kind: "service", label: "Top service with a long label", hidden: true },
      { id: "mid", kind: "service", label: "Middle" },
      { id: "low", kind: "database", label: "Low" },
    ],
    edges: [
      { from: "top", to: "mid", hidden: true },
      { from: "mid", to: "low" },
    ],
    steps: [{}, { show: ["top", "top->mid"], callout: [{ at: "mid", text: "This callout is placed once and kept for the step" }] }, {}, {}],
  };

  function note(route: (viz: ReturnType<typeof createVizWithHost>, host: FakeHost) => void): string {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: 0 });
    host.frame();
    route(viz, host);
    viz.seek(1, 2000);
    const out = picture(container.querySelector("svg")!);
    viz.destroy();
    host.window.close();
    return out;
  }

  it("a direct seek, a seek through 0 ms and an animated step draw the same callout at 2000 ms", { timeout: 30000 }, () => {
    const direct = note(() => undefined);
    const throughZero = note((viz) => viz.seek(1, 0));
    const played = note((viz, host) => {
      void viz.setStep(1);
      host.run(2016);
    });
    expect(throughZero).toBe(direct);
    expect(played).toBe(direct);
  });
});
