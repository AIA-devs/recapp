import { describe, expect, it } from "vitest";
import { validateScene } from "../src/core/validate.js";
import type { Issue } from "../src/core/issues.js";
import { baseScene, clone, withStep, type Json } from "./helpers.js";

function errors(input: unknown): Issue[] {
  const result = validateScene(input);
  return result.ok ? [] : result.issues;
}

function warnings(input: unknown): Issue[] {
  return validateScene(input).warnings;
}

function errorAt(input: unknown, path: string): Issue | undefined {
  return errors(input).find((issue) => issue.path === path);
}

function warningAt(input: unknown, path: string): Issue | undefined {
  return warnings(input).find((issue) => issue.path === path);
}

function nodes(scene: Json): Json[] {
  return scene["nodes"] as Json[];
}

function chainScene(count: number): Json {
  const list = Array.from({ length: count }, (_, i) => ({ id: `n${String(i)}`, kind: "service", label: `N${String(i)}` }));
  return { version: 1, template: "flow", title: "Chain", nodes: list, edges: [], steps: [{}, {}, {}, {}] };
}

function edgeScene(edgeCount: number): Json {
  const list = Array.from({ length: 12 }, (_, i) => ({ id: `n${String(i)}`, kind: "service", label: `N${String(i)}` }));
  const edges: Json[] = [];
  for (let a = 0; a < 12 && edges.length < edgeCount; a++) {
    for (let b = 0; b < 12 && edges.length < edgeCount; b++) {
      if (a !== b) edges.push({ from: `n${String(a)}`, to: `n${String(b)}` });
    }
  }
  return { version: 1, template: "flow", title: "Edges", nodes: list, edges, steps: [{}, {}, {}, {}] };
}

describe("review: every hard limit at its edge", () => {
  const text = (n: number) => "x".repeat(n);
  const cases: [string, (n: number) => Json, string, number][] = [
    ["label", (n) => { const s = baseScene(); nodes(s)[0]!["label"] = text(n); return s; }, "nodes[0].label", 60],
    ["sublabel", (n) => { const s = baseScene(); nodes(s)[0]!["sublabel"] = text(n); return s; }, "nodes[0].sublabel", 60],
    ["badge", (n) => withStep({ set: { api: { badge: text(n) } } }), "steps[1].set.api.badge", 24],
    ["step title", (n) => withStep({ title: text(n) }), "steps[1].title", 100],
    ["part", (n) => withStep({ part: text(n) }), "steps[1].part", 60],
    ["callout text", (n) => withStep({ callout: [{ at: "api", text: text(n) }] }), "steps[1].callout[0].text", 160],
    ["packet label", (n) => withStep({ send: [{ path: ["web", "api"], label: text(n) }] }), "steps[1].send[0].label", 32],
    ["say", (n) => withStep({ say: text(n) }), "steps[1].say", 600],
    ["scene title", (n) => ({ ...baseScene(), title: text(n) }), "title", 120],
    ["summary", (n) => ({ ...baseScene(), summary: text(n) }), "summary", 400],
    ["note", (n) => { const s = baseScene(); nodes(s)[0]!["note"] = text(n); return s; }, "nodes[0].note", 400],
    ["data value as text", (n) => { const s = baseScene(); nodes(s)[0]!["data"] = { k: text(n) }; return s; }, "nodes[0].data.k", 60],
  ];
  for (const [name, make, path, hard] of cases) {
    it(`${name}: ${String(hard)} passes, ${String(hard + 1)} is an error at ${path}`, () => {
      expect(errors(make(hard))).toEqual([]);
      expect(errorAt(make(hard + 1), path)).toBeDefined();
    });
  }

  it("steps: 24 pass, 25 fail", () => {
    const at = (n: number) => ({ ...baseScene(), steps: Array.from({ length: n }, () => ({})) });
    expect(errors(at(24))).toEqual([]);
    expect(errorAt(at(25), "steps")).toBeDefined();
    expect(warningAt(at(10), "steps")).toBeUndefined();
    expect(warningAt(at(11), "steps")).toBeDefined();
    expect(warningAt(at(4), "steps")).toBeUndefined();
    expect(warningAt(at(3), "steps")).toBeDefined();
  });

  it("scenes in a deck: 20 pass, 21 fail, 9 warn", () => {
    const deck = (n: number) => ({ version: 1, title: "Deck", scenes: Array.from({ length: n }, (_, i) => ({ ...baseScene(), id: `s${String(i)}`, steps: [{}, {}] })) });
    expect(errors(deck(20))).toEqual([]);
    expect(errorAt(deck(21), "scenes")).toBeDefined();
    expect(warningAt(deck(8), "scenes")).toBeUndefined();
    expect(warningAt(deck(9), "scenes")).toBeDefined();
  });

  it("nodes on one level: 30 pass, 31 fail, 13 warn", () => {
    expect(errors(chainScene(30))).toEqual([]);
    expect(errorAt(chainScene(31), "nodes")).toBeDefined();
    expect(warningAt(chainScene(12), "nodes")).toBeUndefined();
    expect(warningAt(chainScene(13), "nodes")).toBeDefined();
  });

  it("edges on one level: 60 pass, 61 fail, 17 warn", () => {
    expect(errors(edgeScene(60))).toEqual([]);
    expect(errorAt(edgeScene(61), "edges")).toBeDefined();
    expect(warningAt(edgeScene(16), "edges")).toBeUndefined();
    expect(warningAt(edgeScene(17), "edges")).toBeDefined();
  });

  it("nodes in the scene, all levels: 80 pass, 81 fail", () => {
    const at = (total: number) => {
      const scene = chainScene(20);
      let left = total - 20;
      let k = 0;
      for (const node of nodes(scene)) {
        if (left <= 0) break;
        const inner = Math.min(left, 30);
        node["inside"] = { nodes: Array.from({ length: inner }, (_, i) => ({ id: `i${String(k)}-${String(i)}`, kind: "function", label: "x" })) };
        left -= inner;
        k++;
      }
      return scene;
    };
    expect(errors(at(80))).toEqual([]);
    expect(errorAt(at(81), "nodes")).toBeDefined();
  });

  it("groups on one level: 8 pass, 9 fail, 5 warn", () => {
    const at = (n: number) => {
      const scene = chainScene(9);
      scene["groups"] = Array.from({ length: n }, (_, i) => ({ id: `g${String(i)}`, label: "G" }));
      nodes(scene).forEach((node, i) => {
        if (i < n) node["group"] = `g${String(i)}`;
      });
      return scene;
    };
    expect(errors(at(8))).toEqual([]);
    expect(errorAt(at(9), "groups")).toBeDefined();
    expect(warningAt(at(4), "groups")).toBeUndefined();
    expect(warningAt(at(5), "groups")).toBeDefined();
  });

  it("depth of inside: 2 passes with a warning, 3 fails", () => {
    const leaf = { id: "leaf", kind: "function", label: "leaf" };
    const two = clone(baseScene());
    nodes(two)[1]!["inside"] = { nodes: [{ id: "mid", kind: "service", label: "mid", inside: { nodes: [leaf] } }] };
    expect(errors(two)).toEqual([]);
    expect(warningAt(two, "nodes[1].inside.nodes[0].inside")).toBeDefined();
    const three = clone(baseScene());
    nodes(three)[1]!["inside"] = { nodes: [{ id: "mid", kind: "service", label: "mid", inside: { nodes: [{ id: "low", kind: "service", label: "low", inside: { nodes: [leaf] } }] } }] };
    expect(errorAt(three, "nodes[1].inside.nodes[0].inside.nodes[0].inside")).toBeDefined();
  });

  it("packets and callouts in a step: 8 and 6 pass, 9 and 7 fail", () => {
    const packets = (n: number) => withStep({ send: Array.from({ length: n }, () => ({ path: ["web", "api"] })) });
    const callouts = (n: number) => withStep({ callout: Array.from({ length: n }, () => ({ at: "api", text: "x" })) });
    expect(errors(packets(8))).toEqual([]);
    expect(errorAt(packets(9), "steps[1].send")).toBeDefined();
    expect(errors(callouts(6))).toEqual([]);
    expect(errorAt(callouts(7), "steps[1].callout")).toBeDefined();
  });

  it("data and ref entries: 12 and 8 pass, 13 and 9 fail, and a data key of 40 passes, 41 fails", () => {
    const data = (n: number) => { const s = baseScene(); nodes(s)[0]!["data"] = Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${String(i)}`, i])); return s; };
    const ref = (n: number) => { const s = baseScene(); nodes(s)[0]!["ref"] = Array.from({ length: n }, () => ({ file: "a.ts" })); return s; };
    const key = (n: number) => { const s = baseScene(); nodes(s)[0]!["data"] = { [text(n)]: 1 }; return s; };
    expect(errors(data(12))).toEqual([]);
    expect(errorAt(data(13), "nodes[0].data")).toBeDefined();
    expect(errors(ref(8))).toEqual([]);
    expect(errorAt(ref(9), "nodes[0].ref")).toBeDefined();
    expect(errors(key(40))).toEqual([]);
    expect(errors(key(41)).length).toBeGreaterThan(0);
  });
});

describe("review: hints a model can repair from", () => {
  it("naming an edge by its derived id when it has an explicit id points to the explicit id", () => {
    const scene = baseScene();
    (scene["edges"] as Json[])[1]!["id"] = "write";
    const issue = errorAt(withStep({ set: { "api->db": { status: "active" } } }, 1, scene), 'steps[1].set["api->db"]');
    expect(issue?.hint ?? "").toContain('"write"');
  });

  it("naming an edge against its direction points to the edge that exists", () => {
    const issue = errorAt(withStep({ focus: ["api->web"] }), "steps[1].focus[0]");
    expect(issue?.hint ?? "").toContain('"web->api"');
  });

  it("a key of set or mark that is empty is not told about the 40 characters of data keys", () => {
    const issue = errors(withStep({ set: { "": { status: "active" } } }))[0];
    expect(issue?.hint ?? "").not.toContain("40 characters");
  });

  it("an inner node that is not hidden is not told to be shown", () => {
    const issue = errorAt(withStep({ focus: ["handler"] }), "steps[1].focus[0]");
    expect(issue).toBeDefined();
    expect(issue?.hint ?? "").not.toMatch(/"show"/);
  });

  it("an empty focus list is reported, since it dims every object", () => {
    const input = withStep({ focus: [] });
    const reported = errors(input).some((issue) => issue.path.startsWith("steps[1].focus")) || warnings(input).some((issue) => issue.path.startsWith("steps[1].focus"));
    expect(reported).toBe(true);
  });
});

describe("review: references, against the rules of 3.4 to 3.6", () => {
  it("rejects open on a hidden node, on a node without inside, and on a hidden node's inner node", () => {
    const hidden = baseScene();
    nodes(hidden)[1]!["hidden"] = true;
    expect(errorAt(withStep({ open: "api" }, 1, hidden), "steps[1].open")?.message).toMatch(/not visible/);
    expect(errorAt(withStep({ open: "db" }), "steps[1].open")?.message).toMatch(/no "inside"/);
    const deep = clone(baseScene());
    nodes(deep)[1]!["hidden"] = true;
    ((nodes(deep)[1]!["inside"] as Json)["nodes"] as Json[])[0]!["inside"] = { nodes: [{ id: "leaf", kind: "function", label: "leaf" }] };
    expect(errorAt(withStep({ open: "handler" }, 1, deep), "steps[1].open")?.message).toMatch(/not visible/);
  });

  it("accepts open on an inner node with inside, which opens its outer node too", () => {
    const deep = clone(baseScene());
    ((nodes(deep)[1]!["inside"] as Json)["nodes"] as Json[])[0]!["inside"] = { nodes: [{ id: "leaf", kind: "function", label: "leaf" }] };
    expect(errors(withStep({ open: "handler", focus: ["leaf"] }, 1, deep))).toEqual([]);
  });

  it("rejects a packet through a hidden edge, across levels, and into a closed node", () => {
    expect(errorAt(withStep({ show: ["spare"], send: [{ path: ["api", "spare"] }] }), "steps[1].send[0].path[1]")).toBeDefined();
    expect(errorAt(withStep({ open: "api", send: [{ path: ["api", "handler"] }] }), "steps[1].send[0].path[1]")).toBeDefined();
    expect(errorAt(withStep({ send: [{ path: ["handler", "check"] }] }), "steps[1].send[0].path[0]")).toBeDefined();
  });

  it("accepts a packet that goes against the arrow and one that visits a node twice", () => {
    expect(errors(withStep({ send: [{ path: ["db", "api", "web", "api"] }] }))).toEqual([]);
  });

  it("rejects with on the first packet and accepts it on the second", () => {
    expect(errorAt(withStep({ send: [{ path: ["web", "api"], with: "previous" }] }), "steps[1].send[0].with")).toBeDefined();
    expect(errors(withStep({ send: [{ path: ["web", "api"] }, { path: ["api", "db"], with: "previous" }] }))).toEqual([]);
  });

  it("lets a parallel edge carry the packet when the other edge of the pair is hidden", () => {
    const scene = baseScene();
    (scene["edges"] as Json[])[1]!["id"] = "write";
    (scene["edges"] as Json[])[1]!["hidden"] = true;
    (scene["edges"] as Json[]).push({ id: "read", from: "db", to: "api" });
    expect(errors(withStep({ send: [{ path: ["api", "db"] }] }, 1, scene))).toEqual([]);
  });

  it("rejects ids that collide across levels of inside, edges included", () => {
    const scene = clone(baseScene());
    ((nodes(scene)[1]!["inside"] as Json)["nodes"] as Json[])[0]!["id"] = "web";
    expect(errorAt(scene, "nodes[1].inside.nodes[0].id")?.message).toMatch(/already used/);
    const edge = clone(baseScene());
    ((nodes(edge)[1]!["inside"] as Json)["edges"] as Json[])[0]!["id"] = "db";
    expect(errors(edge).some((issue) => /already used/.test(issue.message))).toBe(true);
  });

  it("rejects showing a node of a hidden outer node, and showing an inner node of a closed node is allowed", () => {
    const scene = clone(baseScene());
    nodes(scene)[1]!["hidden"] = true;
    ((nodes(scene)[1]!["inside"] as Json)["nodes"] as Json[])[0]!["hidden"] = true;
    expect(errorAt(withStep({ show: ["handler"] }, 1, scene), "steps[1].show[0]")?.message).toMatch(/hidden/);
    const open = clone(baseScene());
    ((nodes(open)[1]!["inside"] as Json)["nodes"] as Json[])[0]!["hidden"] = true;
    expect(errors(withStep({ show: ["handler"] }, 1, open))).toEqual([]);
  });

  it("every unknown field is an error at its own path, at every level", () => {
    const scene = clone(baseScene());
    const inside = nodes(scene)[1]!["inside"] as Json;
    inside["nodez"] = [];
    (inside["nodes"] as Json[])[0]!["colour"] = "red";
    (inside["edges"] as Json[])[0]!["weight"] = 1;
    (scene["groups"] as Json[])[0]!["color"] = "red";
    nodes(scene)[0]!["ref"] = [{ file: "a.ts", lines: 2 }];
    scene["colour"] = 1;
    const steps = scene["steps"] as Json[];
    steps[1] = { zoom: 2, set: { api: { colour: "red" } }, callout: [{ at: "api", text: "x", side: "left" }], send: [{ path: ["web", "api"], speed: 2 }] };
    const paths = errors(scene).map((issue) => issue.path).sort();
    expect(paths).toEqual(
      [
        "colour",
        "groups[0].color",
        "nodes[0].ref[0].lines",
        "nodes[1].inside.edges[0].weight",
        "nodes[1].inside.nodes[0].colour",
        "nodes[1].inside.nodez",
        "steps[1].callout[0].side",
        "steps[1].send[0].speed",
        "steps[1].set.api.colour",
        "steps[1].zoom",
      ].sort(),
    );
  });

  it("a deck with duplicate scene ids, a scene that is not an object, and a nested deck", () => {
    const scene = (id: string) => ({ ...baseScene(), id, steps: [{}, {}] });
    expect(errorAt({ version: 1, title: "D", scenes: [scene("a"), scene("a")] }, "scenes[1].id")).toBeDefined();
    expect(errorAt({ version: 1, title: "D", scenes: [scene("a"), 3] }, "scenes[1]")).toBeDefined();
    expect(errors({ version: 1, title: "D", scenes: [{ version: 1, title: "E", id: "x", scenes: [scene("b")] }] }).length).toBeGreaterThan(0);
  });
});
