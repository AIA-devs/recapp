import { describe, expect, it } from "vitest";
import { listSteps, programFrom } from "../src/scenes.js";
import { validateScene } from "../src/index.js";
import type { Issue } from "../src/core/issues.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import { type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const SLOW = { timeout: 60000 };

function deep(steps: Json[], extra: { edges?: Json[]; innerEdges?: Json[] } = {}): Json {
  return {
    version: 1,
    template: "flow",
    title: "Two levels down",
    nodes: [
      { id: "web", kind: "client", label: "Web" },
      {
        id: "api",
        kind: "service",
        label: "API",
        inside: {
          nodes: [
            {
              id: "h",
              kind: "function",
              label: "handler",
              inside: {
                nodes: [
                  { id: "p", kind: "function", label: "parse" },
                  { id: "q", kind: "function", label: "query" },
                ],
                edges: [{ from: "p", to: "q" }],
              },
            },
            { id: "v", kind: "function", label: "validate" },
            { id: "w", kind: "function", label: "write", hidden: true },
          ],
          edges: extra.innerEdges ?? [{ from: "h", to: "v" }, { from: "h", to: "w" }],
        },
      },
      { id: "db", kind: "database", label: "DB" },
      { id: "x", kind: "cache", label: "X", hidden: true },
    ],
    edges: extra.edges ?? [{ from: "web", to: "api" }, { from: "api", to: "db" }, { from: "web", to: "x" }],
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

function engineOf(input: unknown): FlowEngine {
  return programFrom(input).scenes[0]!.engine as unknown as FlowEngine;
}

function frameOf(input: unknown, step: number, t: number): FlowFrame {
  const program = programFrom(input);
  const engine = program.scenes[0]!.engine as unknown as FlowEngine;
  return engine.frame(step, t, program.timeline(step), "full") as FlowFrame;
}

describe("review 3: what is drawn at depth 2 (section 5, 3.5)", () => {
  const input = deep([{}, { open: "h" }, { open: "api" }, { open: null }]);

  it("only the innermost open node, its inside and its own edges as stubs", () => {
    const engine = engineOf(input);
    const drawn = (n: number) => [...engine.state(n).drawn].sort();
    expect(drawn(1)).toEqual(["h", "h->v", "p", "p->q", "q"]);
    expect(drawn(2)).toEqual(["api", "api->db", "h", "h->v", "v", "web->api"]);
    expect(drawn(3)).toEqual(["api", "api->db", "db", "web", "web->api"]);
    expect(engine.state(1).visible.has("v")).toBe(true);
    expect(engine.state(1).visible.has("db")).toBe(true);
  });

  it("the region follows the innermost open node and the camera returns to all on each change", () => {
    const engine = engineOf(input);
    expect([0, 1, 2, 3].map((n) => engine.state(n).region)).toEqual([{ kind: "all" }, { kind: "open", id: "h" }, { kind: "open", id: "api" }, { kind: "all" }]);
  });
});

describe("review 3: references at depth 2 (3.6, section 5)", () => {
  it("a packet may not pass a node of the level above, nor ride the stub to it", () => {
    expect(errors(deep([{ open: "h", send: [{ path: ["h", "v"] }] }, {}])).map((issue) => issue.path)).toContain("steps[0].send[0].path[1]");
    expect(errors(deep([{ open: "h", send: [{ path: ["web", "api"] }] }, {}])).map((issue) => issue.path)).toEqual(expect.arrayContaining(["steps[0].send[0].path[0]", "steps[0].send[0].path[1]"]));
  });

  it("a packet inside the innermost open node is accepted, also against the arrow", () => {
    expect(errors(deep([{ open: "h", send: [{ path: ["q", "p", "q"] }] }, {}]))).toEqual([]);
  });

  it("focus, pulse, callout and camera may name the open node, its inside and its stubs, not the level above", () => {
    expect(errors(deep([{ open: "h", focus: ["h", "p"], pulse: ["h->v"], callout: [{ at: "h->v", text: "n" }], camera: ["q"] }, {}]))).toEqual([]);
    const paths = errors(deep([{ open: "h", focus: ["v"], pulse: ["api"], callout: [{ at: "web", text: "n" }], camera: ["api->db"] }, {}])).map((issue) => issue.path);
    expect(paths).toEqual(expect.arrayContaining(["steps[0].focus[0]", "steps[0].pulse[0]", "steps[0].callout[0].at", "steps[0].camera[0]"]));
  });

  it("the hint says what is drawn while the inner node is open", () => {
    const issue = errors(deep([{ open: "h", focus: ["v"] }, {}])).find((i) => i.path === "steps[0].focus[0]");
    expect(issue?.message).toMatch(/while "h" is open/);
  });
});

describe("review 3: what the open action carries at depth 2 (3.8, round 2 S1)", () => {
  it("an edge of the opening node whose other end is hidden at that step has no disappear, and its stub is never drawn", () => {
    const input = deep([{}, { open: "api", hide: ["db"] }, { open: null, show: ["db"] }, {}]);
    expect(rows(input, 1)).toEqual(["camera [api] 0+800", "open [api] 0+800"]);
    expect(rows(input, 2)).toEqual(["camera [] 0+800", "open [api] 0+800"]);
    const stub = [0, 200, 400, 600, 800, 1200].map((t) => {
      const f = frameOf(input, 1, t);
      return Number(((f.objects.get("api->db")?.visible ?? 0) * (f.forms.get("api->db")?.stubs.get("api") ?? 0)).toFixed(6));
    });
    expect(stub).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("a node of the level above hidden as the inner node opens has no disappear, nor has its edge", () => {
    const input = deep([{ open: "api" }, { open: "h", hide: ["v"] }, { open: "api", show: ["v"] }, { open: null }]);
    expect(rows(input, 1)).toEqual(["camera [h] 0+800", "open [h] 0+800"]);
    expect(rows(input, 2)).toEqual(["camera [api] 0+800", "open [h] 0+800"]);
  });

  it("an inner node shown at the level that stays open has its own appear, with its edge", () => {
    const input = deep([{ open: "api" }, { show: ["w"] }, { open: null }, {}]);
    expect(rows(input, 1)).toEqual(["appear:w [w] 0+800", "appear:h->w [h->w] 0+800"]);
  });

  it("switching the open node between two siblings carries what each shows", () => {
    const input = {
      version: 1,
      template: "flow",
      title: "Siblings",
      nodes: [
        { id: "a", kind: "service", label: "A", inside: { nodes: [{ id: "a1", kind: "function", label: "a1" }, { id: "a2", kind: "function", label: "a2", hidden: true }], edges: [{ from: "a1", to: "a2" }] } },
        { id: "b", kind: "service", label: "B", inside: { nodes: [{ id: "b1", kind: "function", label: "b1" }, { id: "b2", kind: "function", label: "b2", hidden: true }], edges: [{ from: "b1", to: "b2" }] } },
      ],
      edges: [{ from: "a", to: "b" }],
      steps: [{ open: "a" }, { open: "b", show: ["b2"], hide: ["a1"], send: [{ path: ["b1", "b2"] }] }, { open: null }, {}],
    };
    expect(errors(input)).toEqual([]);
    expect(rows(input, 1)).toEqual(["camera [b] 0+800", "open [a,b] 0+800", "packet:0 [b1,b2] 800+1200"]);
  });

  it("an edge that disappears because its end is hidden fades with the dimming the focus action carries (round 2 S5)", () => {
    const input = deep([{ show: ["x"], focus: ["x", "db"] }, { focus: ["db"], hide: ["x"] }, {}, {}], { edges: [{ from: "web", to: "api" }, { from: "api", to: "db" }, { from: "web", to: "x" }, { from: "x", to: "db" }] });
    expect(rows(input, 1)).toEqual(["disappear:x [x] 0+800", "disappear:web->x [web->x] 0+800", "disappear:x->db [x->db] 0+800", "focus [db] 0+800"]);
    const f = frameOf(input, 1, 400);
    expect(f.objects.get("x->db")?.visible).toBeCloseTo(0.5, 6);
    expect(f.objects.get("x->db")?.dim).toBeCloseTo(0.5, 6);
    expect(f.objects.get("x")?.dim).toBeCloseTo(0.5, 6);
  });
});

describe("review 3: the camera while a node at depth 2 is open (round 2 S2)", () => {
  it("showing a hidden stub of the open node changes neither the region nor the picture's transform", SLOW, () => {
    const input = deep([{ open: "h" }, { show: ["w"] }, {}, {}]);
    expect(rows(input, 1)).toEqual(["appear:h->w [h->w] 0+800"]);
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, input, { step: -1 });
    host.frame();
    const world = () => container.querySelector(".rv-world")?.getAttribute("transform");
    viz.seek(0, 5000);
    const before = world();
    viz.seek(1, 0);
    const start = world();
    viz.seek(1, 5000);
    const end = world();
    viz.destroy();
    host.window.close();
    expect([start, end]).toEqual([before, before]);
  });
});
