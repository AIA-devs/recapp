import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { TEMPLATES } from "../src/templates/index.js";
import { formatPath } from "../src/core/issues.js";
import { baseScene, clone, example, exampleNames, expectClean, expectError, expectValid, expectWarning, NOT_DRAWN, notDrawnScene, withStep, type Json } from "./helpers.js";

const long = (n: number) => "x".repeat(n);

function nodes(scene: Json): Json[] {
  return scene["nodes"] as Json[];
}
function edges(scene: Json): Json[] {
  return scene["edges"] as Json[];
}

const V0_FIXTURES = ["deck-catalog-cache", "flow-order-emails", "flow-two-databases", "pipeline-recapp", "sequence-login", "table-order-status"];

describe("examples", () => {
  it("the contract fixtures are all present", () => {
    expect(exampleNames()).toEqual(expect.arrayContaining(V0_FIXTURES));
  });

  it.each(V0_FIXTURES)("%s is valid", (name) => {
    const result = validateScene(example(name));
    expect(result.ok).toBe(true);
  });

  it("every flow example is valid without warnings", () => {
    const flows = exampleNames().filter((name) => example(name)["template"] === "flow");
    expect(flows.length).toBeGreaterThanOrEqual(2);
    for (const name of flows) expectClean(example(name));
  });

  it("a template that the plan names but this build does not draw passes with one warning", () => {
    for (const name of exampleNames()) {
      const input = example(name);
      const template = input["template"];
      if (typeof template !== "string" || TEMPLATES.has(template)) continue;
      const result = validateScene(input);
      if (!result.ok) continue;
      expect(result.warnings.filter((w) => w.path === "template")).toHaveLength(1);
    }
  });

  it("the base fixture is clean", () => {
    expectClean(baseScene());
  });
});

describe("paths", () => {
  it("formats paths like a model reads them", () => {
    expect(formatPath(["steps", 3, "send", 0, "path", 1])).toBe("steps[3].send[0].path[1]");
    expect(formatPath(["steps", 1, "set", "catalog->db", "status"])).toBe('steps[1].set["catalog->db"].status');
    expect(formatPath([])).toBe("");
  });
});

describe("input shape", () => {
  it("rejects a non-object", () => {
    expectError("flow", "", /JSON object/);
    expectError(null, "", /JSON object/);
    expectError([], "", /JSON object/);
  });

  it("requires template", () => {
    const scene = baseScene();
    delete scene["template"];
    expectError(scene, "template", /Missing required field "template"/);
  });

  it("rejects a template that is not text", () => {
    expectError({ ...baseScene(), template: 3 }, "template", /must be text/);
  });

  it("rejects an unknown template with a suggestion", () => {
    const issue = expectError({ ...baseScene(), template: "flw" }, "template", /Unknown template "flw"/);
    expect(issue.hint).toMatch(/Did you mean "flow"/);
  });

  it.skipIf(NOT_DRAWN === undefined)("accepts a spec template not drawn yet, with a warning (the first the contract names that this build does not register; skipped once every one is drawn)", () => {
    const result = expectValid(notDrawnScene());
    expect(result.warnings[0]?.path).toBe("template");
    expect(result.warnings[0]?.message).toMatch(/not drawn by this build/);
  });

  it.skipIf(NOT_DRAWN === undefined)("still checks the common fields of a template not drawn yet (the first the contract names that this build does not register; skipped once every one is drawn)", () => {
    const scene = notDrawnScene();
    delete scene["title"];
    expectError(scene, "title", /Missing required field "title"/);
  });

  it("requires version outside a deck", () => {
    const scene = baseScene();
    delete scene["version"];
    expectError(scene, "version", /Missing required field "version"/);
  });

  it("rejects a wrong version", () => {
    expectError({ ...baseScene(), version: 2 }, "version", /not allowed/);
  });
});

describe("unknown fields", () => {
  it.each([
    ["scene", (s: Json) => (s["colour"] = "red"), "colour"],
    ["node", (s: Json) => ((nodes(s)[0] as Json)["x"] = 10), "nodes[0].x"],
    ["edge", (s: Json) => ((edges(s)[0] as Json)["color"] = "red"), "edges[0].color"],
    ["group", (s: Json) => (((s["groups"] as Json[])[0] as Json)["parent"] = "x"), "groups[0].parent"],
    ["step", (s: Json) => (((s["steps"] as Json[])[0] as Json)["zoom"] = 2), "steps[0].zoom"],
    ["inside", (s: Json) => (((nodes(s)[1] as Json)["inside"] as Json)["layout"] = "x"), "nodes[1].inside.layout"],
    ["inner node", (s: Json) => ((((nodes(s)[1] as Json)["inside"] as Json)["nodes"] as Json[])[0]!["size"] = 1), "nodes[1].inside.nodes[0].size"],
    ["ref", (s: Json) => ((nodes(s)[0] as Json)["ref"] = [{ file: "a.ts", column: 2 }]), "nodes[0].ref[0].column"],
  ])("rejects an unknown field on a %s", (_what, mutate, path) => {
    const scene = baseScene();
    mutate(scene);
    expectError(scene, path, /Unknown field/);
  });

  it("suggests the field that was meant", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["lable"] = "Web";
    const issue = expectError(scene, "nodes[0].lable", /Unknown field "lable"/);
    expect(issue.hint).toMatch(/Did you mean "label"/);
  });

  it("rejects unknown fields on a packet and a callout", () => {
    expectError(withStep({ send: [{ path: ["web", "api"], colour: "x" }] }), "steps[1].send[0].colour", /Unknown field/);
    expectError(withStep({ callout: [{ at: "web", text: "Hi", side: "left" }] }), "steps[1].callout[0].side", /Unknown field/);
  });

  it("rejects an unknown patch key", () => {
    expectError(withStep({ set: { web: { colour: "red" } } }), 'steps[1].set.web.colour', /Unknown field/);
  });
});

describe("ids", () => {
  it("rejects an id that does not match the pattern, with a fix", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["id"] = "Web Shop";
    const issue = expectError(scene, "nodes[0].id", /not a valid id/);
    expect(issue.hint).toMatch(/"web-shop"/);
  });

  it("accepts ids with digits and hyphens", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["id"] = "web-2";
    (edges(scene)[0] as Json)["from"] = "web-2";
    expectValid(scene);
  });

  it("rejects a duplicate id at the top level", () => {
    const scene = baseScene();
    (nodes(scene)[2] as Json)["id"] = "web";
    expectError(scene, "nodes[2].id", /already used/);
  });

  it("rejects a duplicate id between levels", () => {
    const scene = baseScene();
    (((nodes(scene)[1] as Json)["inside"] as Json)["nodes"] as Json[])[0]!["id"] = "db";
    expectError(scene, "nodes[2].id", /already used at nodes\[1\]\.inside\.nodes\[0\]/);
  });

  it("rejects a group id that equals a node id", () => {
    const scene = baseScene();
    ((scene["groups"] as Json[])[0] as Json)["id"] = "web";
    expectError(scene, "groups[0].id", /already used/);
  });
});

describe("required fields and values", () => {
  it.each([
    ["node kind", (s: Json) => delete (nodes(s)[0] as Json)["kind"], "nodes[0].kind"],
    ["node label", (s: Json) => delete (nodes(s)[0] as Json)["label"], "nodes[0].label"],
    ["edge from", (s: Json) => delete (edges(s)[0] as Json)["from"], "edges[0].from"],
    ["group label", (s: Json) => delete ((s["groups"] as Json[])[0] as Json)["label"], "groups[0].label"],
    ["nodes", (s: Json) => delete s["nodes"], "nodes"],
    ["steps", (s: Json) => delete s["steps"], "steps"],
    ["title", (s: Json) => delete s["title"], "title"],
  ])("requires %s", (_what, mutate, path) => {
    const scene = baseScene();
    mutate(scene);
    expectError(scene, path, /Missing required field/);
  });

  it("accepts an edge without a label", () => {
    expectValid(baseScene());
  });

  it.each([
    ["kind", (s: Json) => ((nodes(s)[0] as Json)["kind"] = "servce"), "nodes[0].kind", /Did you mean "service"/],
    ["style", (s: Json) => ((edges(s)[0] as Json)["style"] = "dashed"), "edges[0].style", /Use one of/],
    ["direction", (s: Json) => (s["direction"] = "left"), "direction", /Use one of/],
    ["change", (s: Json) => ((nodes(s)[0] as Json)["change"] = "new"), "nodes[0].change", /Use one of/],
  ])("rejects a bad %s", (_what, mutate, path, hint) => {
    const scene = baseScene();
    mutate(scene);
    const issue = expectError(scene, path, /not allowed/);
    expect(issue.hint).toMatch(hint);
  });

  it("accepts every node kind", () => {
    const scene = baseScene();
    const kinds = ["user", "client", "service", "function", "worker", "agent", "database", "cache", "storage", "queue", "file", "external", "generic"];
    scene["nodes"] = [...nodes(scene), ...kinds.map((kind) => ({ id: `k-${kind}`, kind, label: kind }))];
    expectValid(scene);
  });

  it("rejects a wrong type", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["label"] = 5;
    expectError(scene, "nodes[0].label", /Expected text, got the number 5/);
  });

  it("rejects an empty label", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["label"] = "";
    expectError(scene, "nodes[0].label", /must not be empty/);
  });

  it("rejects a bad ref line", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["ref"] = [{ file: "a.ts", line: 0 }];
    expectError(scene, "nodes[0].ref[0].line", /at least 1/);
    (nodes(scene)[0] as Json)["ref"] = [{ file: "a.ts", line: 1.5 }];
    expectError(scene, "nodes[0].ref[0].line", /whole number/);
    (nodes(scene)[0] as Json)["ref"] = [{ file: "a.ts", line: 3, symbol: "main" }];
    expectValid(scene);
  });

  it("rejects a bad data value", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["data"] = { engine: { name: "pg" } };
    expectError(scene, "nodes[0].data.engine", /not allowed/);
    (nodes(scene)[0] as Json)["data"] = { engine: "pg", port: 5432, replica: false };
    expectValid(scene);
  });

  it("rejects a camera that is neither all nor a list", () => {
    expectError(withStep({ camera: "web" }), "steps[1].camera", /not allowed/);
    expectError(withStep({ camera: [] }), "steps[1].camera", /at least 1/);
  });
});

describe("text limits", () => {
  it.each([
    ["label", (s: Json, n: number) => ((nodes(s)[0] as Json)["label"] = long(n)), "nodes[0].label", 28, 60],
    ["sublabel", (s: Json, n: number) => ((nodes(s)[0] as Json)["sublabel"] = long(n)), "nodes[0].sublabel", 32, 60],
    ["note", (s: Json, n: number) => ((nodes(s)[0] as Json)["note"] = long(n)), "nodes[0].note", 200, 400],
    ["scene title", (s: Json, n: number) => (s["title"] = long(n)), "title", 60, 120],
    ["summary", (s: Json, n: number) => (s["summary"] = long(n)), "summary", 200, 400],
    ["say", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["say"] = long(n)), "steps[0].say", 320, 600],
    ["part", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["part"] = long(n)), "steps[0].part", 32, 60],
    ["step title", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["title"] = long(n)), "steps[0].title", 60, 100],
    ["badge", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["set"] = { web: { badge: long(n) } }), "steps[0].set.web.badge", 12, 24],
    ["patched label", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["set"] = { web: { label: long(n) } }), "steps[0].set.web.label", 28, 60],
    ["callout text", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["callout"] = [{ at: "web", text: long(n) }]), "steps[0].callout[0].text", 90, 160],
    ["packet label", (s: Json, n: number) => (((s["steps"] as Json[])[0] as Json)["send"] = [{ path: ["web", "api"], label: long(n) }]), "steps[0].send[0].label", 18, 32],
    ["data value", (s: Json, n: number) => ((nodes(s)[0] as Json)["data"] = { k: long(n) }), "nodes[0].data.k", 24, 60],
  ])("%s: fine at the recommended length, warned above it, rejected above the hard limit", (_what, mutate, path, recommended, hard) => {
    const ok = baseScene();
    mutate(ok, recommended);
    expectClean(ok);
    const warned = baseScene();
    mutate(warned, recommended + 1);
    expectWarning(warned, path, /reads best/);
    expectWarning((() => { const s = baseScene(); mutate(s, hard); return s; })(), path);
    const bad = baseScene();
    mutate(bad, hard + 1);
    expectError(bad, path, /limit is/);
  });

  it("checks a number in data by its length as text", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["data"] = { big: -1.2345678901234567e-200 };
    expectClean(scene);
    (nodes(scene)[0] as Json)["data"] = { big: long(25) };
    expectWarning(scene, "nodes[0].data.big", /25 characters/);
  });

  it("limits data keys to 40 characters", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["data"] = { [long(41)]: 1 };
    expectError(scene, `nodes[0].data.${long(41)}`, /key/);
  });
});

describe("count limits", () => {
  it("limits steps to 1..24 and recommends 4..10", () => {
    const scene = baseScene();
    scene["steps"] = [];
    expectError(scene, "steps", /at least 1/);
    scene["steps"] = Array.from({ length: 25 }, () => ({}));
    expectError(scene, "steps", /limit is 24/);
    scene["steps"] = Array.from({ length: 3 }, () => ({}));
    expectWarning(scene, "steps", /4 to 10/);
    scene["steps"] = Array.from({ length: 11 }, () => ({}));
    expectWarning(scene, "steps", /4 to 10/);
    scene["steps"] = Array.from({ length: 10 }, () => ({}));
    expectClean(scene);
  });

  it("limits callouts and packets per step", () => {
    const callouts = (n: number) => Array.from({ length: n }, () => ({ at: "web", text: "Hi" }));
    expectClean(withStep({ callout: callouts(3) }));
    expectWarning(withStep({ callout: callouts(4) }), "steps[1].callout", /reads best/);
    expectError(withStep({ callout: callouts(7) }), "steps[1].callout", /limit is 6/);
    const packets = (n: number) => Array.from({ length: n }, () => ({ path: ["web", "api"] }));
    expectClean(withStep({ send: packets(4) }));
    expectWarning(withStep({ send: packets(5) }), "steps[1].send", /reads best/);
    expectError(withStep({ send: packets(9) }), "steps[1].send", /limit is 8/);
  });

  it("limits ref and data entries", () => {
    const scene = baseScene();
    (nodes(scene)[0] as Json)["ref"] = Array.from({ length: 4 }, () => ({ file: "a.ts" }));
    expectWarning(scene, "nodes[0].ref");
    (nodes(scene)[0] as Json)["ref"] = Array.from({ length: 9 }, () => ({ file: "a.ts" }));
    expectError(scene, "nodes[0].ref", /limit is 8/);
    delete (nodes(scene)[0] as Json)["ref"];
    (nodes(scene)[0] as Json)["data"] = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`k${String(i)}`, i]));
    expectWarning(scene, "nodes[0].data");
    (nodes(scene)[0] as Json)["data"] = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`k${String(i)}`, i]));
    expectError(scene, "nodes[0].data", /limit is 12/);
  });

  function sceneWithNodes(count: number, edgeCount = 0, groupCount = 0): Json {
    const nodeList = Array.from({ length: count }, (_, i) => ({ id: `n${String(i)}`, kind: "service", label: `N${String(i)}` }));
    const edgeList = Array.from({ length: edgeCount }, (_, i) => ({ id: `e${String(i)}`, from: `n${String(i % count)}`, to: `n${String((i + 1 + Math.floor(i / count)) % count)}` }));
    const groupList = Array.from({ length: groupCount }, (_, i) => ({ id: `g${String(i)}`, label: `G${String(i)}` }));
    return { version: 1, template: "flow", title: "Many", nodes: nodeList, edges: edgeList, groups: groupList, steps: [{}, {}, {}, {}] };
  }

  it("limits nodes per level", () => {
    expectClean(sceneWithNodes(12));
    expectWarning(sceneWithNodes(13), "nodes", /reads best/);
    expectValid(sceneWithNodes(30));
    expectError(sceneWithNodes(31), "nodes", /limit is 30/);
  });

  it("limits edges per level", () => {
    expectClean(sceneWithNodes(12, 16));
    expectWarning(sceneWithNodes(12, 17), "edges", /reads best/);
    expectValid(sceneWithNodes(30, 60));
    expectError(sceneWithNodes(30, 61), "edges", /limit is 60/);
  });

  it("limits groups per level", () => {
    expectClean(sceneWithNodes(4, 0, 4));
    expectWarning(sceneWithNodes(4, 0, 5), "groups", /reads best/);
    expectError(sceneWithNodes(4, 0, 9), "groups", /limit is 8/);
  });

  it("limits nodes over all levels", () => {
    const scene = sceneWithNodes(10);
    nodes(scene).forEach((node, i) => {
      if (i < 3) node["inside"] = { nodes: Array.from({ length: 10 }, (_, j) => ({ id: `i${String(i)}-${String(j)}`, kind: "function", label: "f" })) };
    });
    expectWarning(scene, "nodes", /all levels/);
    const big = sceneWithNodes(30);
    nodes(big).forEach((node, i) => {
      if (i < 3) node["inside"] = { nodes: Array.from({ length: 17 }, (_, j) => ({ id: `i${String(i)}-${String(j)}`, kind: "function", label: "f" })) };
    });
    expectError(big, "nodes", /all levels together; the limit is 80/);
  });

  it("limits the depth of inside to 2 and recommends 1", () => {
    const scene = baseScene();
    const inner = (((nodes(scene)[1] as Json)["inside"] as Json)["nodes"] as Json[])[0] as Json;
    inner["inside"] = { nodes: [{ id: "deep", kind: "function", label: "deep" }] };
    expectWarning(scene, "nodes[1].inside.nodes[0].inside", /level 2/);
    ((inner["inside"] as Json)["nodes"] as Json[])[0]!["inside"] = { nodes: [{ id: "deeper", kind: "function", label: "deeper" }] };
    expectError(scene, "nodes[1].inside.nodes[0].inside.nodes[0].inside", /at most 2 levels/);
  });

  it("requires at least one inner node", () => {
    const scene = baseScene();
    ((nodes(scene)[1] as Json)["inside"] as Json)["nodes"] = [];
    expectError(scene, "nodes[1].inside.nodes", /at least 1/);
  });
});

describe("edges and groups", () => {
  it("rejects an edge to an unknown node, with a suggestion", () => {
    const scene = baseScene();
    (edges(scene)[1] as Json)["to"] = "dbb";
    const issue = expectError(scene, "edges[1].to", /No node with id "dbb"/);
    expect(issue.hint).toBe('Did you mean "db"?');
  });

  it("rejects an edge to a group", () => {
    const scene = baseScene();
    (edges(scene)[1] as Json)["to"] = "backend";
    expectError(scene, "edges[1].to", /is a group, not a node/);
  });

  it("rejects an edge between levels", () => {
    const scene = baseScene();
    (edges(scene)[1] as Json)["to"] = "handler";
    expectError(scene, "edges[1].to", /inside "api", but this edge is at the top level/);
  });

  it("rejects an edge from a node to itself", () => {
    const scene = baseScene();
    edges(scene).push({ from: "db", to: "db" });
    expectError(scene, "edges[3].to", /to itself/);
  });

  it("accepts edges in both directions between two nodes", () => {
    const scene = baseScene();
    edges(scene).push({ from: "db", to: "api", label: "rows" });
    const result = expectValid(scene);
    const ids = ((result.value as unknown as Json)["edges"] as Json[]).map((e) => e["id"]);
    expect(ids).toContain("db->api");
    expect(ids).toContain("api->db");
  });

  it("requires explicit ids on parallel edges", () => {
    const scene = baseScene();
    edges(scene).push({ from: "api", to: "db", label: "second" });
    expectError(scene, "edges[1].id", /Several edges go from "api" to "db"/);
    expectError(scene, "edges[3].id", /Several edges go from "api" to "db"/);
    (edges(scene)[1] as Json)["id"] = "write";
    (edges(scene)[3] as Json)["id"] = "read";
    expectValid(scene);
  });

  it("rejects a parallel edge whose derived id would clash with an explicit id elsewhere", () => {
    const scene = baseScene();
    edges(scene).push({ id: "web", from: "db", to: "api" });
    expectError(scene, "edges[3].id", /already used/);
  });

  it("rejects a node in an unknown group", () => {
    const scene = baseScene();
    (nodes(scene)[2] as Json)["group"] = "backnd";
    const issue = expectError(scene, "nodes[2].group", /No group with id "backnd"/);
    expect(issue.hint).toBe('Did you mean "backend"?');
  });

  it("rejects a node in a group of another level", () => {
    const scene = baseScene();
    const inner = (nodes(scene)[1] as Json)["inside"] as Json;
    (inner["nodes"] as Json[])[0]!["group"] = "backend";
    expectError(scene, "nodes[1].inside.nodes[0].group", /at the top level, but this node is inside "api"/);
    inner["groups"] = [{ id: "inner-group", label: "Inner" }];
    (inner["nodes"] as Json[])[0]!["group"] = "inner-group";
    expectValid(scene);
  });
});

describe("show and hide", () => {
  it("rejects an unknown id", () => {
    const issue = expectError(withStep({ show: ["spar"] }), "steps[1].show[0]", /No object with id "spar"/);
    expect(issue.hint).toBe('Did you mean "spare"?');
    expectError(withStep({ hide: ["nope"] }), "steps[1].hide[0]", /No object/);
  });

  it("rejects the same id in show and hide", () => {
    expectError(withStep({ show: ["spare"], hide: ["spare"] }), "steps[1].hide[0]", /both shown and hidden/);
  });

  it("warns when showing an object that is not hidden", () => {
    expectWarning(withStep({ show: ["web"] }), "steps[1].show[0]", /not hidden/);
    expectClean(withStep({ show: ["spare"] }));
  });

  it("rejects showing an edge whose end is hidden", () => {
    expectError(withStep({ show: ["api->spare"] }), "steps[1].show[0]", /its end "spare" is hidden/);
    expectClean(withStep({ show: ["spare", "api->spare"] }));
  });

  it("rejects showing a node of a hidden group", () => {
    const scene = baseScene();
    ((scene["groups"] as Json[])[0] as Json)["hidden"] = true;
    (nodes(scene)[2] as Json)["hidden"] = true;
    expectError(withStep({ show: ["db"] }, 1, scene), "steps[1].show[0]", /its group "backend" is hidden/);
    expectValid(withStep({ show: ["backend", "db"] }, 1, scene));
  });

  it("allows showing an inner object of a closed node to prepare it", () => {
    const scene = baseScene();
    ((((nodes(scene)[1] as Json)["inside"] as Json)["nodes"] as Json[])[1] as Json)["hidden"] = true;
    expectClean(withStep({ show: ["check"] }, 1, scene));
  });

  it("allows hiding an object that is not visible", () => {
    expectClean(withStep({ hide: ["handler"] }));
  });
});

describe("set and mark", () => {
  it("rejects an unknown id", () => {
    expectError(withStep({ set: { dbb: { status: "ok" } } }), "steps[1].set.dbb", /No object/);
    expectError(withStep({ mark: { dbb: "added" } }), "steps[1].mark.dbb", /No object/);
  });

  it("accepts every patch key on a node, with null", () => {
    expectClean(withStep({ set: { db: { status: "busy", badge: "slow", label: "Postgres", sublabel: "primary" } } }));
    expectClean(withStep({ set: { db: { status: null, badge: null, label: null, sublabel: null } } }));
  });

  it("accepts every status on a node", () => {
    for (const status of ["idle", "active", "busy", "ok", "error", "off"]) expectValid(withStep({ set: { db: { status } } }));
  });

  it("rejects a status outside the list", () => {
    expectError(withStep({ set: { db: { status: "broken" } } }), "steps[1].set.db.status", /not allowed/);
  });

  it("limits an edge to status and label", () => {
    expectClean(withStep({ set: { "api->db": { status: "active", label: "INSERT" } } }));
    const badge = expectError(withStep({ set: { "api->db": { badge: "x" } } }), 'steps[1].set["api->db"].badge', /An edge has no "badge"/);
    expect(badge.hint).toMatch(/status \(idle, active, error, off\), label/);
    expectError(withStep({ set: { "api->db": { sublabel: "x" } } }), 'steps[1].set["api->db"].sublabel', /no "sublabel"/);
    expectError(withStep({ set: { "api->db": { status: "busy" } } }), 'steps[1].set["api->db"].status', /cannot have the status "busy"/);
    expectError(withStep({ set: { "api->db": { status: "ok" } } }), 'steps[1].set["api->db"].status', /cannot have the status "ok"/);
    expectValid(withStep({ set: { "api->db": { status: "off" } } }));
    expectValid(withStep({ set: { "api->db": { status: "error" } } }));
    expectValid(withStep({ set: { "api->db": { status: "idle" } } }));
  });

  it("limits a group to badge and label", () => {
    expectClean(withStep({ set: { backend: { badge: "2 services", label: "Server" } } }));
    expectError(withStep({ set: { backend: { status: "ok" } } }), "steps[1].set.backend.status", /A group has no "status"/);
    expectError(withStep({ set: { backend: { sublabel: "x" } } }), "steps[1].set.backend.sublabel", /no "sublabel"/);
  });

  it("accepts every mark value on every object type", () => {
    for (const value of ["added", "changed", "removed", "none"]) {
      expectClean(withStep({ mark: { db: value, "api->db": value, backend: value, handler: value } }));
    }
    expectError(withStep({ mark: { db: "new" } }), "steps[1].mark.db", /not allowed/);
  });
});

describe("references that must be visible", () => {
  it.each([
    ["focus", { focus: ["spare"] }, "steps[1].focus[0]"],
    ["pulse", { pulse: ["spare"] }, "steps[1].pulse[0]"],
    ["camera", { camera: ["spare"] }, "steps[1].camera[0]"],
    ["callout", { callout: [{ at: "spare", text: "Hi" }] }, "steps[1].callout[0].at"],
  ])("%s may not name a hidden object, and the hint names the step where it is visible", (_field, step, path) => {
    const scene = clone(baseScene());
    (scene["steps"] as Json[])[2] = { show: ["spare"] };
    const issue = expectError(withStep(step, 1, scene), path, /not visible at this step.*it is hidden/);
    expect(issue.hint).toBe("It is visible at steps[2] to steps[3].");
  });

  it("accepts visible objects in focus, pulse, camera and callout", () => {
    expectClean(withStep({ focus: ["web", "api->db", "backend"], pulse: ["db"], camera: ["web", "db"], callout: [{ at: "web->api", text: "Hi" }, { at: "backend", text: "Group" }] }));
  });

  it("rejects an inner object of a closed node", () => {
    const issue = expectError(withStep({ focus: ["handler"] }), "steps[1].focus[0]", /inside "api", which is not open/);
    expect(issue.hint).toMatch(/not visible at any step.*open "api"/i);
    expectClean(withStep({ open: "api", focus: ["handler"] }));
  });

  it("counts the step's own show as applied", () => {
    expectClean(withStep({ show: ["spare"], focus: ["spare"], pulse: ["spare"] }));
  });

  it("counts the step's own hide as applied", () => {
    expectError(withStep({ hide: ["db"], focus: ["db"] }), "steps[1].focus[0]", /it is hidden/);
  });

  it("treats an edge with a hidden end as not visible", () => {
    expectError(withStep({ hide: ["db"], focus: ["api->db"] }), "steps[1].focus[0]", /its end "db" is not visible/);
  });

  it("treats a node of a hidden group as not visible", () => {
    expectError(withStep({ hide: ["backend"], pulse: ["db"] }), "steps[1].pulse[0]", /its group "backend" is hidden/);
  });

  it("rejects an unknown id with a suggestion", () => {
    const issue = expectError(withStep({ focus: ["wbe"] }), "steps[1].focus[0]", /No object with id "wbe"/);
    expect(issue.hint).toBe('Did you mean "web"?');
  });
});

describe("open", () => {
  it("accepts a node with inside, and null", () => {
    expectClean(withStep({ open: "api" }));
    expectClean(withStep({ open: null }));
  });

  it("rejects an unknown node", () => {
    const issue = expectError(withStep({ open: "ap" }), "steps[1].open", /No object with id "ap"/);
    expect(issue.hint).toBe('Did you mean "api"?');
  });

  it("rejects a node without inside", () => {
    const issue = expectError(withStep({ open: "db" }), "steps[1].open", /has no "inside"/);
    expect(issue.hint).toMatch(/"api"/);
  });

  it("rejects a node that is not visible", () => {
    const scene = baseScene();
    (nodes(scene)[1] as Json)["hidden"] = true;
    edges(scene).splice(0, 2);
    expectError(withStep({ open: "api" }, 1, scene), "steps[1].open", /not visible at this step/);
  });

  it("opens every node around an inner node", () => {
    const scene = baseScene();
    const handler = (((nodes(scene)[1] as Json)["inside"] as Json)["nodes"] as Json[])[0] as Json;
    handler["inside"] = { nodes: [{ id: "deep", kind: "function", label: "deep" }] };
    expectValid(withStep({ open: "handler", focus: ["deep"] }, 1, scene));
    expectError(withStep({ open: "handler", focus: ["check"] }, 1, scene), "steps[1].focus[0]", /only its inside and its own edges are drawn/);
  });
});

describe("send", () => {
  it("accepts a path along edges and one against an arrow", () => {
    expectClean(withStep({ send: [{ path: ["web", "api", "db"], label: "order" }, { path: ["db", "api", "web"], tone: "response", with: "previous" }] }));
  });

  it("rejects an unknown node with a suggestion", () => {
    const issue = expectError(withStep({ send: [{ path: ["web", "api", "dbb"] }] }), "steps[1].send[0].path[2]", /No node with id "dbb"/);
    expect(issue.hint).toBe('Did you mean "db"?');
  });

  it("rejects a path through a group or an edge", () => {
    expectError(withStep({ send: [{ path: ["web", "backend"] }] }), "steps[1].send[0].path[1]", /is a group, not a node/);
  });

  it("rejects a path across levels", () => {
    expectError(withStep({ open: "api", send: [{ path: ["api", "handler"] }] }), "steps[1].send[0].path[1]", /inside "api", but the packet starts at the top level/);
  });

  it("rejects visiting a node twice in a row", () => {
    expectError(withStep({ send: [{ path: ["web", "web", "api"] }] }), "steps[1].send[0].path[1]", /twice in a row/);
    expectValid(withStep({ send: [{ path: ["web", "api", "web"] }] }));
  });

  it("rejects a pair with no edge", () => {
    expectError(withStep({ send: [{ path: ["web", "db"] }] }), "steps[1].send[0].path[1]", /No edge joins "web" and "db"/);
  });

  it("rejects a pair whose edge is hidden", () => {
    const issue = expectError(withStep({ show: ["spare"], send: [{ path: ["api", "spare"] }] }), "steps[1].send[0].path[1]", /edge between "api" and "spare" is not visible/);
    expect(issue.hint).toMatch(/Show "api->spare"/);
    expectClean(withStep({ show: ["spare", "api->spare"], send: [{ path: ["api", "spare"] }] }));
  });

  it("rejects a hidden node on the path", () => {
    expectError(withStep({ send: [{ path: ["api", "spare"] }] }), "steps[1].send[0].path[1]", /not visible at this step/);
  });

  it("rejects with on the first packet", () => {
    expectError(withStep({ send: [{ path: ["web", "api"], with: "previous" }] }), "steps[1].send[0].with", /first packet/);
    expectError(withStep({ send: [{ path: ["web", "api"], with: "next" }] }), "steps[1].send[0].with", /not allowed/);
  });

  it("rejects a path with one node and an unknown tone", () => {
    expectError(withStep({ send: [{ path: ["web"] }] }), "steps[1].send[0].path", /at least 2/);
    expectError(withStep({ send: [{ path: ["web", "api"], tone: "reply" }] }), "steps[1].send[0].tone", /not allowed/);
  });

  it("accepts a packet inside an open node and every tone", () => {
    for (const tone of ["request", "response", "event", "data", "error"]) {
      expectValid(withStep({ open: "api", send: [{ path: ["handler", "check"], tone }] }));
    }
  });
});

describe("normalised value", () => {
  it("fills defaults and edge ids", () => {
    const result = expectValid(example("flow-two-databases"));
    const value = result.value as unknown as Json;
    expect(value["direction"]).toBe("down");
    const edgeList = value["edges"] as Json[];
    expect(edgeList.map((e) => e["id"])).toEqual(["api->primary", "reports-old", "primary->replica", "reports->replica"]);
    expect(edgeList.every((e) => e["style"] !== undefined)).toBe(true);
    const packet = (((value["steps"] as Json[])[0] as Json)["send"] as Json[])[0] as Json;
    expect(packet["tone"]).toBe("request");
  });

  it("fills the direction and the arrays of an inner flow", () => {
    const result = expectValid(baseScene());
    const inside = ((result.value as unknown as Json)["nodes"] as Json[])[1]!["inside"] as Json;
    expect(inside["direction"]).toBe("right");
    expect(inside["groups"]).toEqual([]);
    expect((inside["edges"] as Json[])[0]!["id"]).toBe("handler->check");
  });

  it("does not change the input", () => {
    const input = example("flow-order-emails");
    const copy = clone(input);
    validateScene(input);
    expect(input).toEqual(copy);
  });
});

describe("deck", () => {
  it("numbers paths by scene", () => {
    const deck = example("deck-catalog-cache");
    (((deck["scenes"] as Json[])[1] as Json)["steps"] as Json[])[0]!["send"] = [{ path: ["shop", "cache"] }];
    expectError(deck, "scenes[1].steps[0].send[0].path[1]", /No edge joins/);
  });

  it("requires version and title on the deck", () => {
    const deck = example("deck-catalog-cache");
    delete deck["version"];
    expectError(deck, "version", /Missing required field "version"/);
    const untitled = example("deck-catalog-cache");
    delete untitled["title"];
    expectError(untitled, "title", /Missing required field "title"/);
  });

  it("rejects unknown fields on the deck", () => {
    expectError({ ...example("deck-catalog-cache"), template: "flow" }, "template", /Unknown field/);
  });

  it("requires a scene id inside a deck and keeps ids unique", () => {
    const deck = example("deck-catalog-cache");
    delete ((deck["scenes"] as Json[])[1] as Json)["id"];
    expectError(deck, "scenes[1].id", /needs an "id"/);
    const twice = example("deck-catalog-cache");
    ((twice["scenes"] as Json[])[1] as Json)["id"] = "rollout";
    expectError(twice, "scenes[1].id", /already used by scenes\[0\]/);
  });

  it("lets scenes inside a deck leave out version, and fills it", () => {
    const result = expectValid(example("deck-catalog-cache"));
    const scenes = (result.value as unknown as Json)["scenes"] as Json[];
    expect(scenes.every((scene) => scene["version"] === 1)).toBe(true);
  });

  it("limits scenes to 1..20 and recommends 8", () => {
    const flowScene = (example("deck-catalog-cache")["scenes"] as Json[])[1] as Json;
    const deckOf = (n: number) => ({ version: 1, title: "Deck", scenes: Array.from({ length: n }, (_, i) => ({ ...clone(flowScene), id: `s${String(i)}` })) });
    expectError(deckOf(0), "scenes", /at least 1/);
    expect(validateScene(deckOf(8)).warnings.filter((w) => w.path === "scenes")).toEqual([]);
    expectWarning(deckOf(9), "scenes", /reads best/);
    expectError(deckOf(21), "scenes", /limit is 20/);
  });

  it("recommends 2..10 steps inside a deck", () => {
    const deck = example("deck-catalog-cache");
    ((deck["scenes"] as Json[])[1] as Json)["steps"] = [{}];
    expectWarning(deck, "scenes[1].steps", /2 to 10 read best inside a deck/);
  });

  it("reports an unknown template inside a deck without failing on its content", () => {
    const deck = example("deck-catalog-cache");
    ((deck["scenes"] as Json[])[0] as Json)["template"] = "pipelin";
    const result = validateScene(deck);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.path).toBe("scenes[0].template");
      expect(result.issues[0]?.hint).toMatch(/"pipeline"/);
    }
  });
});
