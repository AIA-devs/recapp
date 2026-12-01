import { describe, expect, it } from "vitest";
import { example, type Json } from "./helpers.js";
import { engineOf, result, walkScene, withSteps } from "./graph-walk-fixtures.js";

function walkAt(input: unknown, step: number) {
  return engineOf(input).state(step).lasting.walk;
}

describe("graph-walk: the walk state W(N) (section 5.1)", () => {
  it("W(-1): nothing current, queued or visited; the values of the nodes", () => {
    const walk = walkAt(example("graph-walk-token-prices"), -1);
    expect([walk.current, walk.queue, walk.visited]).toEqual([[], [], []]);
    expect([...walk.values]).toEqual([["wbnb", "$612"], ["usdt", "$1.00"]]);
    expect(walk.failures.size).toBe(0);
    expect(walk.taint.size).toBe(0);
  });

  it("a visit takes a node out of the queue and into the visited list; an enqueue appends; a write sets", () => {
    const walk = walkAt(example("graph-walk-token-prices"), 1);
    expect(walk.current).toEqual(["wbnb"]);
    expect(walk.queue).toEqual(["usdt", "cake"]);
    expect(walk.visited).toEqual(["wbnb"]);
    expect(walk.values.get("cake")).toBe("$2.41");
    expect(walk.failures.get("wbnb-x")).toBe("ring too short");
  });

  it("visit null leaves no current node and keeps the visited list", () => {
    const walk = walkAt(example("graph-walk-token-prices"), 8);
    expect(walk.current).toEqual([]);
    expect(walk.queue).toEqual([]);
    expect(walk.visited).toEqual(["wbnb", "usdt", "cake", "btcb", "z", "w"]);
  });

  it("lifo puts each node first, so the last one named is next", () => {
    const scene = walkScene();
    scene["queue"] = { order: "lifo" };
    scene["steps"] = [{ enqueue: ["s"] }, { visit: "s", enqueue: ["a", "b"] }];
    expect(walkAt(scene, 1).queue).toEqual(["b", "a"]);
  });

  it("a level at a time: several nodes taken together", () => {
    const walk = walkAt(example("graph-walk-settings-race"), 2);
    expect(walk.current).toEqual(["growth", "security"]);
    expect(walk.visited).toEqual(["org", "growth", "security"]);
    expect(walk.queue).toEqual(["checkout"]);
    expect(walk.values.get("checkout")).toBe("8 h");
  });

  it("restart puts the walk back to step -1 before the step's other fields", () => {
    const engine = engineOf(example("graph-walk-settings-race"));
    const walk = engine.state(3).lasting.walk;
    expect(walk.current).toEqual(["org"]);
    expect(walk.queue).toEqual(["growth", "security"]);
    expect(walk.values.get("checkout")).toBeUndefined();
    expect(walk.values.get("org")).toBe("1 h");
  });

  it("a null write returns the node to its own value, or to none", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], write: { a: "$2", s: "$9" } }, { write: { a: null, s: null } }]);
    const engine = engineOf(scene);
    expect(engine.state(1).lasting.walk.values.get("s")).toBe("$9");
    expect(engine.state(2).lasting.walk.values.get("s")).toBe("$1");
    expect(engine.state(2).lasting.walk.values.has("a")).toBe(false);
  });

  it("numbers are shown in their shortest form", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], write: { a: 1.5 } }, { write: { a: 2.0 } }]);
    expect(engineOf(scene).state(1).lasting.walk.values.get("a")).toBe("1.5");
    expect(engineOf(scene).state(2).lasting.walk.values.get("a")).toBe("2");
  });
});

describe("graph-walk: the taint (section 5.3)", () => {
  it("the rule: the nodes that a seed reaches only through failed edges, found by the rule", () => {
    const walk = walkAt(example("graph-walk-token-prices"), 2);
    expect([...walk.taint]).toEqual([["x", "rule"], ["y", "rule"]]);
  });

  it("is computed at the step that writes it and kept until a later taint", () => {
    const engine = engineOf(example("graph-walk-token-prices"));
    expect(engine.state(1).lasting.walk.taint.size).toBe(0);
    expect(engine.state(8).lasting.walk.taint.size).toBe(2);
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a", "b"], fail: { "s->a": "no" } }, { taint: "spread" }, { fail: { "s->b": "no" } }, { taint: "spread" }, { fail: { "s->a": null, "s->b": null }, taint: null }]);
    const states = engineOf(scene);
    expect([...states.state(2).lasting.walk.taint.keys()]).toEqual([]);
    expect([...states.state(4).lasting.walk.taint.keys()]).toEqual(["a", "b", "c", "d"]);
    expect(states.state(5).lasting.walk.taint.size).toBe(0);
  });

  it("a node with a path that needs no failed edge is not tainted; a seed never is", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { fail: { "s->a": "no" } }, { taint: "spread" }]);
    expect([...walkAt(scene, 2).taint.keys()]).toEqual([]);
  });

  it("a list is the author's, the object form is the rule with an override", () => {
    const list = withSteps([{ enqueue: ["s"] }, { taint: ["d"] }]);
    expect([...walkAt(list, 1).taint]).toEqual([["d", "author"]]);
    const cut = withSteps([{ enqueue: ["s"] }, { fail: { "s->a": "no", "s->b": "no" } }, { taint: { spread: true, add: ["s"], except: ["a"] } }]);
    expect([...walkAt(cut, 2).taint]).toEqual([["b", "rule"], ["c", "rule"], ["d", "rule"], ["s", "author"]]);
  });

  it("in a directed walk the rule follows the direction of the edges", () => {
    const scene = walkScene();
    scene["directed"] = true;
    scene["steps"] = [{ enqueue: ["s"] }, { fail: { "a->c": "no", bc: "no" } }, { taint: "spread" }];
    expect([...walkAt(scene, 2).taint.keys()]).toEqual(["c", "d"]);
  });

  it("the waves of a spread: the ends of failed edges first, then what joins them", () => {
    const moment = engineOf(example("graph-walk-token-prices")).state(2).moment;
    expect(moment.waves).toEqual([["x"], ["y"]]);
    expect(moment.ended).toEqual([]);
  });
});

describe("graph-walk: hops (section 5.2)", () => {
  const hopsAt = (input: unknown, step: number) => engineOf(input).state(step).moment.hops.map((hop) => [hop.id, hop.from, hop.to, hop.carries.join("+"), hop.value, hop.failure]);

  it("a queued node: a hop from the current node carrying its tab and its value; a failure hop to the middle of the edge", () => {
    expect(hopsAt(example("graph-walk-token-prices"), 1)).toEqual([
      ["hop:wbnb-cake", "wbnb", "cake", "tab+value", "$2.41", null],
      ["hop:wbnb-x", "wbnb", null, "failure", null, "ring too short"],
    ]);
  });

  it("a node queued with no edge from the current node has no hop", () => {
    expect(hopsAt(example("graph-walk-token-prices"), 0)).toEqual([]);
    expect(hopsAt(example("graph-walk-token-prices"), 4)).toEqual([]);
  });

  it("a race: the winner carries the tab of the queued node and its value; the loser only its value", () => {
    expect(hopsAt(example("graph-walk-settings-race"), 2)).toEqual([
      ["hop:growth->checkout", "growth", "checkout", "tab+value", "8 h", null],
      ["hop:security->checkout", "security", "checkout", "value", "15 min", null],
    ]);
  });

  it("a value written via an edge, joined with the hop that queues the same node along it", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a", "b"], write: { a: { value: "$7", via: "s->a" }, c: { value: "$5", via: "bc" } } }]);
    expect(hopsAt(scene, 1)).toEqual([["hop:s->a", "s", "a", "tab+value", "$7", null], ["hop:s->b", "s", "b", "tab", null, null], ["hop:bc", "b", "c", "value", "$5", null]]);
  });

  it("a hop is not drawn along a failed edge, and a failure that had a failure before has no hop", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], fail: { "s->a": "no" } }, { fail: { "s->a": "again" } }]);
    expect(hopsAt(scene, 1)).toEqual([["hop:s->a", "s", null, "failure", null, "no"]]);
    expect(hopsAt(scene, 2)).toEqual([]);
  });

  it("in a directed walk a hop follows only the direction of the edge", () => {
    const scene = walkScene();
    scene["directed"] = true;
    scene["steps"] = [{ enqueue: ["a"] }, { visit: "a", enqueue: ["s", "c"] }];
    expect(hopsAt(scene, 1)).toEqual([["hop:a->c", "a", "c", "tab", null, null]]);
  });

  it("two hops along one edge are a conflict", () => {
    const scene = withSteps([{ enqueue: ["s"] }, { visit: "s", enqueue: ["a"], write: { a: { value: "1", via: "s->a" } }, fail: { "s->a": "no" } }]);
    const out = result(scene);
    expect(out.errors.map((issue) => issue.message).join("\n")).toContain('"s->a" does not reach "a"');
    const clash = withSteps([{ enqueue: ["s"] }, { visit: ["s", "a"], enqueue: ["c"], write: { c: { value: "1", via: "a->c" } }, fail: { "a->c": "no" } }]);
    expect(result(clash).errors.map((issue) => issue.message).join("\n")).toMatch(/does not reach "c"|two hops/);
  });
});

describe("graph-walk: what is visible and drawn while an object is open (section 5.6)", () => {
  const engine = engineOf(example("graph-walk-token-prices"));
  const ids = (set: ReadonlySet<string>) => [...set].sort();

  it("only the open object and its inside are drawn; the queue, the ghosts and the end nodes are not", () => {
    const state = engine.state(9);
    expect(state.lasting.open).toBe("wbnb-x");
    const figures = ["side-wbnb", "side-x"].flatMap((part) => ["amount", "price", "value"].map((field) => `${part}.${field}`));
    expect(ids(state.drawn)).toEqual(["floor-x", "rule-x", "side-wbnb", "side-x", "stored-x", "total-x", "v-wbnb", "v-x", "write-x", "wbnb-x", "pool-x", ...figures].sort());
    expect(state.drawn.has("wbnb")).toBe(false);
    expect(state.drawn.has("queue")).toBe(false);
    expect(state.visible.has("wbnb")).toBe(true);
  });

  it("the objects of an inside are drawn only while their holder is open", () => {
    expect(engine.state(8).drawn.has("side-x")).toBe(false);
    expect(engine.state(9).drawn.has("side-x")).toBe(true);
    expect(engine.state(12).drawn.has("side-x")).toBe(false);
    expect(engine.state(12).drawn.has("queue")).toBe(true);
  });

  it("the camera of a step that changes open and sets none is the open object", () => {
    expect(engine.state(9).region).toEqual({ kind: "open", id: "wbnb-x" });
    expect(engine.state(12).region).toEqual({ kind: "all" });
  });

  it("a ghost is drawn when it is shown and its object is drawn", () => {
    expect(engine.state(12).drawn.has("ghost-pool-x")).toBe(false);
    expect(engine.state(13).drawn.has("ghost-pool-x")).toBe(true);
    expect(engine.state(14).drawn.has("ghost-pool-x")).toBe(false);
  });

  it("a scene with no visit and no enqueue draws no queue panel", () => {
    const scene: Json = { ...walkScene(), steps: [{ say: "Only the graph." }] };
    expect(engineOf(scene).state(0).drawn.has("queue")).toBe(false);
  });
});
