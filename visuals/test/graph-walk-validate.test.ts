import { describe, expect, it } from "vitest";
import { clone, example, type Json } from "./helpers.js";
import { errorsOf, result, walkScene, warningsOf, withStep, withSteps } from "./graph-walk-fixtures.js";

const EXAMPLES = ["graph-walk-token-prices", "graph-walk-settings-race", "graph-walk-package-resolution"];

function edit(change: (scene: Json) => void): Json {
  const scene = walkScene();
  change(scene);
  return scene;
}

function steps(scene: Json): Json[] {
  return scene["steps"] as Json[];
}

describe("graph-walk: the examples and the defaults", () => {
  for (const name of EXAMPLES) {
    it(`${name} validates, within the size budget`, () => {
      const out = result(example(name));
      expect(out.errors).toEqual([]);
      expect(out.warnings.filter((issue) => /label sizes/.test(issue.message))).toEqual([]);
    });
  }

  it("fills defaults: edge ids, the queue, direction, taint label, count", () => {
    const scene = result(walkScene()).scene;
    expect(scene?.direction).toBe("right");
    expect(scene?.directed).toBe(false);
    expect(scene?.taintLabel).toBe("uncertain");
    expect(scene?.queue).toEqual({ id: "queue", label: "Queue", order: "fifo", visited: "Visited" });
    expect(scene?.edges.map((edge) => [edge.id, edge.count])).toEqual([["s->a", 1], ["s->b", 1500], ["a->c", 1], ["bc", 1], ["c->d", 1]]);
  });

  it("accepts illustrative and refuses unknown fields", () => {
    expect(errorsOf({ ...walkScene(), illustrative: true })).toEqual([]);
    expect(errorsOf({ ...walkScene(), colour: "red" }).join("\n")).toMatch(/colour/);
  });

  it("the example of the catalog is the package resolution", async () => {
    const { graphWalk } = await import("../src/templates/graph-walk/index.js");
    expect(graphWalk.example).toBe("graph-walk-package-resolution.json");
  });
});

describe("graph-walk: errors of the structure (section 13)", () => {
  it("an edge to a node that does not exist, with a suggestion", () => {
    const errors = errorsOf(edit((scene) => ((scene["edges"] as Json[])[0] as Json)["to"] = "aa"));
    expect(errors).toEqual(['edges[0].to: No node with id "aa". Did you mean "a"? Nodes: s, a, b, c, d.']);
  });

  it("an edge from a node to itself", () => {
    const errors = errorsOf(edit((scene) => (scene["edges"] as Json[]).push({ from: "c", to: "c" })));
    expect(errors[0]).toContain('Edge "c->c" joins "c" to itself.');
    expect(errors[0]).toContain("A walk link joins two nodes.");
  });

  it("two edges that join one pair, in either direction", () => {
    const errors = errorsOf(edit((scene) => (scene["edges"] as Json[]).push({ from: "a", to: "s", id: "back" })));
    expect(errors[0]).toContain('"s->a" and "back" both join "a" and "s".');
    expect(errors[0]).toContain('Bundle them into one edge with "count": 2');
  });

  it("a count that is not a whole number from 1", () => {
    for (const count of [0, 1.5, 1_000_000_000]) {
      const errors = errorsOf(edit((scene) => ((scene["edges"] as Json[])[1] as Json)["count"] = count));
      expect(errors[0]).toContain('"count" of "s->b" must be a whole number of at least 1.');
    }
  });

  it("an inside without a template, or of a template a graph-walk does not hold", () => {
    expect(errorsOf(edit((scene) => ((scene["edges"] as Json[])[0] as Json)["inside"] = {}))[0]).toContain('The inside of "s->a" has no "template".');
    const flow = errorsOf(edit((scene) => ((scene["edges"] as Json[])[0] as Json)["inside"] = { template: "flow" }));
    expect(flow[0]).toContain('A graph-walk edge cannot hold a "flow".');
    expect(errorsOf(edit((scene) => ((scene["nodes"] as Json[])[1] as Json)["inside"] = { template: "table", parts: [] }))[0]).toContain('An inside of "table" has no field "parts".');
  });

  it("the queue id taken by a node", () => {
    const errors = errorsOf(edit((scene) => ((scene["nodes"] as Json[])[1] as Json)["id"] = "queue"));
    expect(errors.some((e) => e.includes('"queue" is a node and the id of the queue panel.'))).toBe(true);
  });

  it("ghosts: not hidden, of an unknown object, two for one object, change and ref", () => {
    const hidden = errorsOf(edit((scene) => delete ((scene["ghosts"] as Json[])[0] as Json)["hidden"]));
    expect(hidden[0]).toContain('Add "hidden": true');
    expect(errorsOf(edit((scene) => ((scene["ghosts"] as Json[])[0] as Json)["of"] = "zz"))[0]).toContain('No object with id "zz".');
    const twice = errorsOf(edit((scene) => (scene["ghosts"] as Json[]).push({ id: "g2", of: "bc", label: "again", hidden: true })));
    expect(twice[0]).toContain('Ghosts "g1" and "g2" both stand beside "bc".');
    expect(errorsOf(edit((scene) => ((scene["ghosts"] as Json[])[0] as Json)["change"] = "added"))[0]).toContain('A ghost has no "change".');
    expect(errorsOf(edit((scene) => ((scene["ghosts"] as Json[])[0] as Json)["ref"] = []))[0]).toContain('A ghost has no "ref".');
  });

  it("a ghost with mark, show and hide of the queue, set keys the object does not take", () => {
    expect(errorsOf(withStep(5, { mark: { g1: "changed" } }))[0]).toContain("cannot be marked");
    expect(errorsOf(withStep(5, { show: ["queue"] }))[0]).toContain("The queue cannot be hidden.");
    expect(errorsOf(withStep(5, { set: { g1: { badge: "x" } } }))[0]).toContain("A ghost has no \"badge\" to set.");
  });

  it("limits: more than 30 nodes is an error, more than 16 a warning", () => {
    const many = edit((scene) => {
      scene["nodes"] = Array.from({ length: 31 }, (_, i) => ({ id: `n${String(i)}`, label: `N${String(i)}`, seed: i === 0 }));
      scene["edges"] = [];
      scene["ghosts"] = [];
      scene["steps"] = [{ enqueue: ["n0"] }];
    });
    expect(errorsOf(many).join("\n")).toMatch(/nodes/);
    const some = clone(many);
    some["nodes"] = (some["nodes"] as Json[]).slice(0, 17);
    expect(warningsOf(some).join("\n")).toMatch(/17 nodes; up to 16 reads best/);
  });
});

describe("graph-walk: errors of the walk fields (section 13)", () => {
  it("restart that is not true", () => {
    expect(errorsOf(withStep(1, { restart: false }))[0]).toContain('"restart" is true or left out.');
  });

  it("visit: an empty list, a node twice, an edge, an unknown node, a hidden node", () => {
    expect(errorsOf(withStep(1, { visit: [] }))[0]).toContain('"visit" at step 2 is empty.');
    expect(errorsOf(withStep(1, { visit: ["s", "s"] }))[0]).toContain('"visit" names "s" twice');
    expect(errorsOf(withStep(1, { visit: "bc" }))[0]).toContain('"visit" names "bc", an edge.');
    expect(errorsOf(withStep(1, { visit: "zz" }))[0]).toContain('No node with id "zz".');
    const hidden = walkScene();
    (hidden["nodes"] as Json[])[1] = { id: "a", label: "A", hidden: true };
    steps(hidden)[5] = { show: ["a"] };
    expect(errorsOf(hidden).join("\n")).toContain('Step 2 queues "a", which is hidden at step 2.');
    expect(errorsOf(hidden).join("\n")).toContain("It is shown from step 6 on.");
  });

  it("enqueue: a node already queued, current, or named twice", () => {
    expect(errorsOf(withStep(2, { enqueue: ["b"] }))[0]).toContain('"b" is already in the queue at step 3, position 1.');
    expect(errorsOf(withStep(1, { enqueue: ["s"] }))[0]).toContain('"s" is current at step 2.');
    expect(errorsOf(withStep(1, { enqueue: ["a", "a"] }))[0]).toContain('"enqueue" names "a" twice');
  });

  it("a step that hides a node that is in the walk", () => {
    expect(errorsOf(withStep(2, { hide: ["b"] }))[0]).toContain('Step 3 hides "b", which is in the queue.');
    expect(errorsOf(withStep(1, { hide: ["s"] })).join("\n")).toContain('Step 2 hides "s", which is current.');
  });

  it("write: a value that is too long, via an edge that does not reach the node", () => {
    expect(errorsOf(withStep(1, { write: { a: "x".repeat(25) } }))[0]).toContain('The value of "a" is 25 characters long.');
    expect(errorsOf(withStep(1, { write: { a: { value: "$1", via: "c->d" } } }))[0]).toContain('"c->d" does not reach "a".');
    expect(errorsOf(withStep(1, { write: { a: { value: "$1", via: "zz" } } }))[0]).toContain('No edge with id "zz".');
  });

  it("fail: a node, a text that is empty or too long", () => {
    expect(errorsOf(withStep(2, { fail: { a: "no" } }))[0]).toContain('"fail" names "a", a node.');
    expect(errorsOf(withStep(2, { fail: { bc: "" } }))[0]).toContain('The failure of "bc" is empty.');
    expect(errorsOf(withStep(2, { fail: { bc: "x".repeat(41) } }))[0]).toContain('The failure of "bc" is 41 characters long.');
  });

  it("taint: no seed visible, an object without spread, a node that is not one", () => {
    const noSeed = walkScene();
    (noSeed["nodes"] as Json[])[0] = { id: "s", label: "S", hidden: true };
    steps(noSeed)[0] = { show: ["s"], enqueue: ["s"] };
    steps(noSeed)[3] = { hide: ["s"], taint: "spread" };
    const out = errorsOf(noSeed);
    expect(out.join("\n")).toContain("Step 4 hides \"s\"");
    expect(errorsOf(withStep(3, { taint: { add: ["a"] } }))[0]).toContain('The object form of "taint" needs "spread": true and "add" or "except".');
    expect(errorsOf(withStep(3, { taint: ["bc"] }))[0]).toContain('"taint" names "bc", an edge.');
  });

  it("set: statuses that an object does not take", () => {
    expect(errorsOf(withStep(1, { set: { a: { status: "active" } } }))[0]).toContain('The current node and the hops show where the walk is. Use "visit".');
    expect(errorsOf(withStep(1, { set: { bc: { status: "error" } } }))[0]).toContain('Use "fail"');
    expect(errorsOf(withStep(1, { set: { bc: { status: "off" } } }))).toEqual([]);
  });

  it("race: edges that are the same, do not both reach the node, a write of the node, a current node", () => {
    const race = (extra: Json = {}): Json => withStep(4, { visit: ["a", "b"], race: { to: "c", winner: { via: "a->c", value: "1" }, loser: { via: "bc", value: "2" } }, ...extra }, withStep(2, { fail: {} }));
    expect(errorsOf(race())).toEqual([]);
    expect(errorsOf(withStep(4, { race: { to: "c", winner: { via: "bc" }, loser: { via: "bc" } } }))[0]).toContain("both travel along");
    expect(errorsOf(withStep(4, { race: { to: "c", winner: { via: "a->c" }, loser: { via: "s->a" } } }))[0]).toContain('"a->c" and "s->a" do not both reach "c"');
    expect(errorsOf(race({ write: { c: "9" } }))[0]).toContain('Step 5 writes "c" and races to it.');
  });

  it("open: an object without an inside", () => {
    expect(errorsOf(withStep(1, { open: "a" }))[0]).toContain('"a" has no inside to open.');
  });

  it("a step field of a template that no inside holds", () => {
    expect(errorsOf(withStep(1, { apply: [] }))[0]).toContain('No template of this scene has the step field "apply".');
  });

  it("two hops along one edge in one step", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], write: { a: { value: "$1", via: "s->b" } } }]);
    expect(errorsOf(scene)[0]).toContain('"s->b" does not reach "a".');
    const two = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["b"], write: { c: { value: "$1", via: "bc" } } }, { visit: "b", enqueue: ["c"], fail: { bc: "no" }, write: { c: { value: "1", via: "bc" } } }]);
    expect(errorsOf(two).join("\n")).toMatch(/does not reach "c"|sends two hops along "bc"/);
  });
});

describe("graph-walk: warnings (section 13)", () => {
  it("no seed, and a node no seed reaches", () => {
    const none = edit((scene) => ((scene["nodes"] as Json[])[0] as Json)["seed"] = false);
    expect(warningsOf(none).join("\n")).toContain('No node is a seed, so the walk has no start, and "s" is placed first.');
    const lone = edit((scene) => (scene["nodes"] as Json[]).push({ id: "w", label: "W" }));
    expect(warningsOf(lone).join("\n")).toContain('"w" cannot be reached from a seed, so it is drawn after the last layer.');
  });

  it("a visit of a node that is not next, never queued, or already visited", () => {
    expect(warningsOf(withStep(4, { visit: "c" }, withStep(2, { fail: {} }))).join("\n")).toContain('Step 5 visits "c", but "b" is next in the queue.');
    expect(warningsOf(withStep(4, { visit: "d" })).join("\n")).toContain('Step 5 visits "d", which was never queued.');
    expect(warningsOf(withStep(4, { visit: "s" })).join("\n")).toContain('Step 5 visits "s", which was visited before.');
  });

  it("a queue of a node that no edge leads to from the current node", () => {
    expect(warningsOf(withStep(1, { enqueue: ["a", "d"] })).join("\n")).toContain('Step 2 queues "d", but no edge leads to it from "s", so no hop is drawn.');
    const directed = walkScene();
    directed["directed"] = true;
    (directed["edges"] as Json[])[0] = { from: "a", to: "s", label: "x" };
    expect(warningsOf(directed).join("\n")).toContain('"a->s" points the other way.');
  });

  it("a failure with a hop and a spread of the taint in the same step", () => {
    expect(warningsOf(withStep(2, { fail: { "a->c": "no" }, taint: "spread" })).join("\n")).toContain('Step 3 fails "a->c" and spreads the taint in the same step');
  });

  it("a clear of the failure while the taint found by the rule stays, and a spread that changes nothing", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a", "b"] }, { fail: { "s->b": "no", "s->a": "no" } }, { taint: "spread" }, { fail: { "s->b": null } }, { taint: "spread" }]);
    const text = warningsOf(scene).join("\n");
    expect(text).toContain('Step 5 clears the failure of "s->b", but the nodes it tainted stay tainted.');
  });

  it("a hop at a step where an object is open, and a step that opens and changes the walk", () => {
    const scene = walkScene();
    (scene["edges"] as Json[])[0] = { from: "s", to: "a", label: "x", inside: { template: "table", tables: [{ id: "t", label: "T", columns: [{ id: "c", label: "c" }], rows: [] }] } };
    scene["steps"] = [{ enqueue: ["s"] }, { open: "s->a" }, { visit: "s", enqueue: ["a"] }, { open: null }];
    const text = warningsOf(scene).join("\n");
    expect(text).toContain('Step 3 queues or writes nodes while "s->a" is open, so the hop is not drawn.');
  });

  it("more steps than recommended for an algorithm, and a long value", () => {
    const long = withSteps(Array.from({ length: 22 }, (_, i) => (i === 0 ? { enqueue: ["s"] } : { say: `Step ${String(i)}.` })));
    expect(warningsOf(long).join("\n")).toContain("The scene has 22 steps; more than 20 are hard to follow.");
    expect(warningsOf(withStep(1, { write: { a: "$1,234,567,890" } })).join("\n")).toContain('The value of "a" has 14 characters; more than 10 widen its column.');
  });

  it("a ghost that is shown and never hidden", () => {
    expect(warningsOf(withStep(6, { hide: [] })).join("\n")).toContain('The ghost "g1" is shown and never hidden again.');
  });
});
