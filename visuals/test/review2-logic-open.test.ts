import { describe, expect, it } from "vitest";
import { listSteps, programFrom } from "../src/core/program.js";
import { validateScene } from "../src/core/validate.js";
import type { Issue } from "../src/core/issues.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

function scene(steps: Json[], edges?: Json[]): Json {
  return {
    version: 1,
    template: "flow",
    title: "Open view",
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
          ],
          edges: [{ from: "h", to: "v" }],
        },
      },
      { id: "db", kind: "database", label: "DB" },
      { id: "x", kind: "service", label: "X" },
    ],
    edges: edges ?? [{ from: "web", to: "api" }, { from: "api", to: "db" }, { from: "web", to: "x" }],
    steps,
  };
}

function errors(input: unknown): Issue[] {
  const result = validateScene(input);
  return result.ok ? [] : result.issues;
}

function rows(input: unknown, step: number): string[] {
  const info = listSteps(input)[step];
  if (!info) throw new Error(`no step ${String(step)}`);
  return info.actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function frameOf(input: unknown, step: number, t: number): FlowFrame {
  const program = programFrom(input);
  const engine = program.scenes[0]!.engine as unknown as FlowEngine;
  return engine.frame(step, t, program.timeline(step), "full") as FlowFrame;
}

describe("review 2: references while a node is open (3.6, section 5)", () => {
  it("a packet may not pass nodes that are not drawn while a node is open", () => {
    const input = scene([{ open: "api", send: [{ path: ["web", "api", "db"] }] }, {}]);
    const paths = errors(input).map((issue) => issue.path);
    expect(paths).toContain("steps[0].send[0].path[0]");
    expect(paths).toContain("steps[0].send[0].path[2]");
  });

  it("a packet may not travel along a stub, whose other end is not drawn", () => {
    expect(errors(scene([{ open: "api", send: [{ path: ["web", "api"] }] }, {}])).length).toBeGreaterThan(0);
  });

  it("focus, pulse, callout and camera may not name what is outside the open node", () => {
    const paths = errors(scene([{ open: "api", focus: ["web"], pulse: ["db"], callout: [{ at: "x", text: "n" }], camera: ["web->x"] }, {}])).map((issue) => issue.path);
    expect(paths).toEqual(expect.arrayContaining(["steps[0].focus[0]", "steps[0].pulse[0]", "steps[0].callout[0].at", "steps[0].camera[0]"]));
  });

  it("they may name the open node, its inside and its stubs, and show, hide, set and mark may prepare what is outside", () => {
    expect(errors(scene([{ open: "api", focus: ["api", "h"], pulse: ["web->api"], callout: [{ at: "api->db", text: "n" }], camera: ["web->api", "v"], hide: ["x"], set: { db: { badge: "b" } }, mark: { web: "changed" } }, { show: ["x"] }]))).toEqual([]);
  });
});

describe("review 2: what the open action carries (3.8)", () => {
  it("an object hidden at the step a node opens has no disappear: the open action carries it", () => {
    const input = scene([{}, { open: "api", hide: ["x"] }]);
    expect(rows(input, 1)).toEqual(["camera [api] 0+800", "open [api] 0+800"]);
  });

  it("an object shown at the step a node closes has no appear, and its packet does not wait for one", () => {
    const input = scene([{ hide: ["x"] }, { open: "api" }, { open: null, show: ["x"], send: [{ path: ["web", "x"] }] }]);
    expect(rows(input, 2)).toEqual(["camera [] 0+800", "open [api] 0+800", "packet:0 [web,x] 800+1200"]);
  });

  it("the object hidden as the node opens fades out in the first half, with everything else that stops being drawn", () => {
    const input = scene([{}, { open: "api", hide: ["x"] }]);
    const f = frameOf(input, 1, 400);
    expect(f.objects.get("db")?.visible).toBe(0);
    expect(f.objects.get("x")?.visible).toBe(0);
    expect(f.objects.get("web->x")?.visible).toBe(0);
  });
});

describe("review 2: dimming of what leaves (3.8, What leaves; buckets 9.1 and tree 9.1 restate it)", () => {
  it("an object that disappears while the focus changes fades out with its dimming carried by the focus action", () => {
    const input = scene([{ focus: ["db"] }, { focus: ["web"], hide: ["db"] }]);
    const f = frameOf(input, 1, 400);
    expect(f.objects.get("db")?.visible).toBeCloseTo(0.5, 6);
    expect(f.objects.get("db")?.dim).toBeCloseTo(0.5, 6);
  });
});

describe("review 2: the camera while a node is open (3.4, 3.7, section 5)", () => {
  it("showing an edge of the open node moves the camera only with an action, never at t = 0", () => {
    const input = scene([{ open: "api" }, { show: ["web->api", "api->db"] }, {}], [
      { from: "web", to: "api", hidden: true, label: "POST /orders with a long label" },
      { from: "api", to: "db", hidden: true, label: "INSERT order rows" },
    ]);
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, input, { step: -1 });
    host.frame();
    const world = () => container.querySelector(".rv-world")?.getAttribute("transform");
    viz.seek(0, 5000);
    const before = world();
    viz.seek(1, 0);
    const start = world();
    const hasCamera = viz.steps[1]!.actions.some((a) => a.kind === "camera");
    viz.destroy();
    host.window.close();
    expect(hasCamera || start === before).toBe(true);
  });
});

describe("review 2: the hand tables of V0 round 4 under 0.19", () => {
  it("flow-order-emails steps[3] and [4], every row", () => {
    const input = example("flow-order-emails");
    expect(rows(input, 3)).toEqual([
      "camera [api] 0+800",
      "open [api] 0+800",
      "focus [] 800+800",
      "packet:0 [handler,validate] 800+1200",
      "packet:1 [handler,save] 2000+1200",
      "packet:2 [handler,publish] 3200+1200",
      "pulse:publish [publish] 4400+300",
    ]);
    expect(rows(input, 4)).toEqual([
      "camera [] 0+800",
      "open [api] 0+800",
      "set:api [api] 800+800",
      "focus [api,queue,web] 800+800",
      "callout:0 [api] 800+300",
      "packet:0 [api,queue] 800+1200",
      "set:queue [queue] 2000+300",
      "packet:1 [api,web] 2000+1200",
    ]);
  });

  it("seek(3, 7100): only the frame of api, its inside and its three stubs are drawn; db and its badge are not", () => {
    const f = frameOf(example("flow-order-emails"), 3, 7100);
    const drawn = [...f.objects.values()].filter((o) => o.visible > 0).map((o) => o.id).sort();
    expect(drawn).toEqual(["api", "api->db", "api->queue", "handler", "handler->publish", "handler->save", "handler->validate", "publish", "save", "validate", "web->api"].sort());
    expect(f.forms.get("web->api")?.stubs.get("api")).toBe(1);
    expect(f.objects.get("db")?.badge.to).toBe("+1 row");
  });

  it("steps[4]: what the close brings back fades in during the second half at its brightness of step 4", () => {
    const input = example("flow-order-emails");
    expect(frameOf(input, 4, 300).objects.get("db")?.visible).toBe(0);
    const f = frameOf(input, 4, 600);
    expect(f.objects.get("db")?.visible).toBeCloseTo(0.5, 6);
    expect(f.objects.get("db")?.dim).toBe(1);
    expect(f.objects.get("queue")?.dim).toBe(0);
    expect(frameOf(input, 4, 300).objects.get("handler")?.visible).toBeCloseTo(0.25, 6);
  });
});
