import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toVisual } from "../src/forms.js";
import { standInValidateScene, standInValidateVisual } from "../src/stand-in.js";
import type { Scene, ValidationResult } from "../src/types.js";
import { visualsRoot } from "../src/util.js";

async function example(name: string): Promise<Scene> {
  return JSON.parse(await readFile(join(visualsRoot(), "examples", `${name}.json`), "utf8")) as Scene;
}

function issues(result: ValidationResult) {
  return result.ok ? [] : result.issues;
}

const flow = (): Scene => ({
  version: 1,
  template: "flow",
  title: "Two nodes",
  nodes: [
    { id: "api", kind: "service", label: "API" },
    { id: "db", kind: "database", label: "DB" },
  ],
  edges: [{ from: "api", to: "db", label: "SELECT" }],
  steps: [{ say: "The API asks.", send: [{ path: ["api", "db"] }] }],
});

describe("structural stand-in", () => {
  it.each(["flow-order-emails", "flow-two-databases", "sequence-login", "pipeline-recapp", "table-order-status"])("accepts the example %s", async (name) => {
    const scene = await example(name);
    expect(issues(standInValidateScene(scene))).toEqual([]);
    expect(issues(standInValidateVisual(toVisual(scene)))).toEqual([]);
  });

  it("rejects an unknown field and suggests the right one", () => {
    const scene = flow();
    (scene.nodes as Record<string, unknown>[])[0] = { id: "api", kind: "service", lable: "API" };
    const found = issues(standInValidateScene(scene));
    expect(found).toContainEqual(expect.objectContaining({ path: "nodes[0].lable", hint: expect.stringContaining('Did you mean "label"?') }));
    expect(found).toContainEqual(expect.objectContaining({ path: "nodes[0].label", message: 'A node needs "label".' }));
  });

  it("names an unknown id in a step and suggests the closest one", () => {
    const scene = flow();
    scene.steps = [{ focus: ["dbb"] }];
    expect(issues(standInValidateScene(scene))).toEqual([{ path: "steps[0].focus[0]", message: 'No object with id "dbb".', hint: 'Did you mean "db"?' }]);
  });

  it("accepts derived edge ids and asks for explicit ids on parallel edges", () => {
    const scene = flow();
    scene.steps = [{ set: { "api->db": { status: "active" } }, mark: { "api->db": "added" } }];
    expect(issues(standInValidateScene(scene))).toEqual([]);
    (scene.edges as unknown[]).push({ from: "api", to: "db", label: "INSERT" });
    expect(issues(standInValidateScene(scene))).toContainEqual(expect.objectContaining({ path: "edges[1]", hint: 'Give each of them an explicit "id".' }));
  });

  it("checks packets, patches and marks", () => {
    const scene = flow();
    scene.steps = [{ send: [{ path: ["api"], tone: "loud", with: "previous" }], set: { api: { status: "running", color: "red" } }, mark: { db: "new" } }];
    const paths = issues(standInValidateScene(scene)).map((issue) => issue.path);
    expect(paths).toEqual(expect.arrayContaining(["steps[0].send[0].path", "steps[0].send[0].tone", "steps[0].send[0].with", "steps[0].set.api.status", "steps[0].set.api.color", "steps[0].mark.db"]));
  });

  it("knows the derived ids of table parts, including added columns and inserted rows", async () => {
    const scene = await example("table-order-status");
    scene.steps = [...scene.steps, { focus: ["orders#r1.status", "history#h1", "orders.status"] }];
    expect(issues(standInValidateScene(scene))).toEqual([]);
    scene.steps = [{ focus: ["orders.r1.status"] }];
    expect(issues(standInValidateScene(scene))[0]?.path).toBe("steps[0].focus[0]");
  });

  it("checks the cursor of a sequence against its messages", async () => {
    const scene = await example("sequence-login");
    scene.steps = [{ at: "refresh-token" }];
    expect(issues(standInValidateScene(scene))).toEqual([{ path: "steps[0].at", message: 'No message with id "refresh-token".', hint: expect.any(String) }]);
  });

  it("rejects an unknown template and a deck", () => {
    expect(issues(standInValidateScene({ ...flow(), template: "pie" }))[0]?.path).toBe("template");
    expect(issues(standInValidateScene({ version: 1, title: "Deck", scenes: [] }))[0]?.path).toBe("scenes");
  });

  it("writes issue paths against the visual form", () => {
    const visual = toVisual(flow());
    (visual.data.nodes as Record<string, unknown>[])[1] = { id: "db", kind: "disk", label: "DB" };
    expect(issues(standInValidateVisual(visual))).toEqual([{ path: "data.nodes[1].kind", message: '"disk" is not allowed here.', hint: expect.stringContaining("database") }]);
    expect(issues(standInValidateVisual({ ...visual, id: "x" }))[0]).toMatchObject({ path: "id", message: 'Unknown field "id" in a visual.' });
  });

  it("warns about a step count outside the recommended range", () => {
    const result = standInValidateScene(flow());
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([expect.objectContaining({ path: "steps", message: "1 steps; 4 to 10 is recommended." })]);
  });
});
