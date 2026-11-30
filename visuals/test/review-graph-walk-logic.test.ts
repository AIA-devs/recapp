// Review V9 of the graph-walk template, round 1: the walk's hops against the contract.
// See visuals/reviews/V9-graph-walk-round-1.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listSteps } from "../src/index.js";
import { engineOf, withSteps } from "./graph-walk-fixtures.js";
import type { Json } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);

function fixture(path: string): Json {
  return JSON.parse(readFileSync(new URL(path, ROOT), "utf8")) as Json;
}

describe("review V9 graph-walk, B3: no hop runs along an edge that is hidden (section 6: \"write and fail may name nodes and edges that are hidden, to prepare them; no hop runs for them\")", () => {
  it("fail-hidden-edge steps[1]: failing the hidden s->b while s is current sends no failure hop", () => {
    const input = fixture("test/fixtures/review-graph-walk/fail-hidden-edge.json");
    expect(engineOf(input).state(1).moment.hops.map((hop) => hop.id)).toEqual(["hop:s->a"]);
  });

  it("fail-hidden-edge steps[1]: the failure of s->b comes in as a fail action, not as a hop", () => {
    const ids = (listSteps(fixture("test/fixtures/review-graph-walk/fail-hidden-edge.json") as never)[1]?.actions ?? []).map((action) => action.id);
    expect(ids).not.toContain("hop:s->b");
    expect(ids).toContain("fail:s->b");
  });

  it("a step that hides an edge and fails it sends no hop along it", () => {
    const input = withSteps([{ enqueue: ["s"] }, { visit: "s", hide: ["s->a"], fail: { "s->a": "down" } }, { say: "x" }, { say: "y" }]);
    expect(engineOf(input).state(1).moment.hops).toEqual([]);
  });

  it("a step that hides the far end of an edge and fails the edge sends no hop along it", () => {
    const input = withSteps([{ enqueue: ["s"] }, { visit: "s", hide: ["a"], fail: { "s->a": "down" } }, { say: "x" }, { say: "y" }]);
    expect(engineOf(input).state(1).moment.hops).toEqual([]);
  });
});
