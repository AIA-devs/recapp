import { describe, expect, it } from "vitest";
import type { TreeEngine } from "../src/templates/tree/engine.js";
import { rowOf } from "../src/templates/tree/state.js";
import { example, type Json } from "./helpers.js";
import { callTreeScene, filesScene, frameAt, node, onlyStep, treeEngine } from "./tree-fixtures.js";

function expandedAt(engine: TreeEngine, step: number): Record<string, boolean> {
  return Object.fromEntries(engine.state(step).lasting.expanded);
}

function rowsAt(engine: TreeEngine, step: number): Record<string, number> {
  return Object.fromEntries(engine.state(step).lasting.rows);
}

function drawn(engine: TreeEngine, step: number): string[] {
  return engine.model.ids.filter((id) => engine.state(step).drawn.has(id));
}

describe("tree: the expanded state of section 5", () => {
  it("E(n, -1) is false for a collapsed node and true otherwise; a node without children has none", () => {
    const engine = treeEngine(filesScene());
    expect(expandedAt(engine, -1)).toEqual({ src: true, a: true, b: false, docs: true });
  });

  it("expand and collapse are lasting, and a jump to any step gives the same state", () => {
    const engine = treeEngine(filesScene());
    expect(expandedAt(engine, 1)).toEqual({ src: true, a: true, b: true, docs: true });
    expect(expandedAt(engine, 2)).toEqual({ src: true, a: false, b: true, docs: true });
    expect(expandedAt(engine, 3)).toEqual(expandedAt(engine, 2));
    expect(expandedAt(engine, 4)).toEqual({ src: true, a: true, b: true, docs: true });
    expect(engine.state(4).lasting.expanded).toEqual(treeEngine(filesScene()).state(4).lasting.expanded);
  });

  it("a node named in expand and in collapse of different steps follows the later step", () => {
    const engine = treeEngine(onlyStep({ collapse: ["a"] }, [{ expand: ["a"] }]));
    expect([1, 2, 3].map((step) => expandedAt(engine, step)["a"])).toEqual([false, true, true]);
  });
});

describe("tree: visibility of section 6", () => {
  it("a root is drawn when it is not hidden; any other node when it, its parent and the way to it are", () => {
    const engine = treeEngine(filesScene());
    expect(drawn(engine, -1)).toEqual(["src", "a", "a1", "a2", "b", "rest"]);
    expect(drawn(engine, 1)).toEqual(["src", "a", "a1", "a2", "b", "b1", "rest"]);
    expect(drawn(engine, 2)).toEqual(["src", "a", "b", "b1", "rest"]);
    expect(drawn(engine, 3)).toEqual(["src", "a", "b", "b1", "rest", "docs", "d1"]);
    expect(drawn(engine, 4)).toEqual(["src", "a", "a1", "a2", "b", "b1", "rest"]);
  });

  it("hiding or collapsing a node never changes the hidden value of its descendants", () => {
    const engine = treeEngine(onlyStep({ hide: ["a"] }, [{ show: ["a"] }]));
    for (let step = -1; step < engine.stepCount; step++) {
      for (const id of ["a1", "a2"]) expect(engine.state(step).objects.get(id)?.hidden).toBe(false);
    }
    expect(drawn(engine, 1)).toEqual(["src", "b", "rest"]);
    expect(drawn(engine, 2)).toEqual(["src", "a", "a1", "a2", "b", "rest"]);
  });

  it("a node that was shown while its ancestor is only collapsed is drawn when the ancestor opens", () => {
    const scene = onlyStep({ show: ["b1"] }, [{ expand: ["b"] }]);
    node(scene, 0, 1, 0)["hidden"] = true;
    const engine = treeEngine(scene);
    expect(drawn(engine, 1)).not.toContain("b1");
    expect(drawn(engine, 2)).toContain("b1");
  });

  it("a node whose children are all hidden keeps its expanded state, and its place in the list", () => {
    const scene = callTreeScene();
    node(scene, 0, 0, 0)["hidden"] = true;
    (scene["steps"] as Json[])[1] = { expand: ["left"] };
    const engine = treeEngine(scene);
    expect(expandedAt(engine, 1)["left"]).toBe(true);
    expect(drawn(engine, 1)).not.toContain("leaf");
    expect(frameAt(engine, 1, 800).twists.get("left")).toBe(1);
  });
});

describe("tree: the rows of the list look (section 8.1)", () => {
  it("R(n, N) counts the nodes before n that are not folded, hidden ones included", () => {
    const engine = treeEngine(filesScene());
    expect(rowsAt(engine, -1)).toEqual({ src: 0, a: 1, a1: 2, a2: 3, b: 4, rest: 5, docs: 6, d1: 7 });
    expect(rowsAt(engine, 1)).toEqual({ src: 0, a: 1, a1: 2, a2: 3, b: 4, b1: 5, rest: 6, docs: 7, d1: 8 });
    expect(rowsAt(engine, 2)).toEqual({ src: 0, a: 1, b: 2, b1: 3, rest: 4, docs: 5, d1: 6 });
    expect(engine.state(-1).lasting.rowCount).toBe(8);
    expect(engine.state(1).lasting.rowCount).toBe(9);
    expect(engine.state(2).lasting.rowCount).toBe(7);
  });

  it("a folded node takes the row of its outermost collapsed ancestor", () => {
    const engine = treeEngine(filesScene());
    expect(rowOf(engine.state(2).lasting, "a1")).toBe(1);
    expect(rowOf(engine.state(-1).lasting, "b1")).toBe(4);
    expect(Object.fromEntries(engine.state(2).lasting.under)).toEqual({ a1: "a", a2: "a" });
  });

  it("a folded node under two collapsed ancestors is under the outer one", () => {
    const scene = filesScene();
    node(scene, 0, 0)["collapsed"] = true;
    node(scene, 0, 0)["children"] = [{ id: "x", label: "x", collapsed: true, children: [{ id: "x1", label: "x1" }] }];
    const engine = treeEngine(onlyStep({ expand: ["a"] }, [], scene));
    expect(engine.state(-1).lasting.under.get("x1")).toBe("a");
    expect(engine.state(1).lasting.under.get("x1")).toBe("x");
  });

  it("the examples: refund-files has 10 rows at step -1 and 12 at its widest", () => {
    const engine = treeEngine(example("tree-refund-files"));
    expect(engine.state(-1).lasting.rowCount).toBe(10);
    expect(Math.max(...engine.states.map((state) => state.lasting.rowCount))).toBe(12);
  });

  it("emphasis: a node with a bright descendant is bright, its other descendants are not", () => {
    const engine = treeEngine(onlyStep({ focus: ["a1"] }));
    const emphasis = engine.state(1).emphasis;
    expect(["src", "a", "a1"].map((id) => emphasis.get(id))).toEqual(["focused", "focused", "focused"]);
    expect(["a2", "b", "rest"].map((id) => emphasis.get(id))).toEqual(["dimmed", "dimmed", "dimmed"]);
    const root = treeEngine(onlyStep({ focus: ["a"] })).state(1).emphasis;
    expect(["src", "a", "a1", "a2", "b"].map((id) => root.get(id))).toEqual(["focused", "focused", "focused", "focused", "dimmed"]);
  });

  it("an ancestor marked removed draws every node under it removed; added and changed stay where they are", () => {
    const scene: Json = onlyStep({ mark: { a: "removed" } });
    const engine = treeEngine(scene);
    const frame = frameAt(engine, 1, 800);
    expect(frame.via.get("a")).toBe(0);
    expect(frame.via.get("a1")).toBe(1);
    expect(frame.via.get("a2")).toBe(1);
    expect(frame.via.get("b")).toBe(0);
    expect(frame.via.get("src")).toBe(0);
    expect(frameAt(engine, 1, 400).via.get("a1")).toBeCloseTo(0.5, 6);
  });
});
