import { beforeAll, describe, expect, it } from "vitest";
import { checkEntry } from "../src/data/check";
import { CASES } from "../src/data/generated";
import { BUILT_TEMPLATES, DEFAULT_SCENE, findScene, sceneById, SCENES, scenesOf } from "../src/data/scenes";
import type { VisualsLibrary } from "../src/product/library";
import { OWN_SCENES } from "../src/data/own";
import { nodeLibrary } from "./library";

let library: VisualsLibrary;

beforeAll(async () => {
  library = await nodeLibrary();
});

describe("the list of scenes", () => {
  it("gives every scene its own address", () => {
    const ids = SCENES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)+$/);
  });

  it("has the examples and stress scenes of all four built templates", () => {
    for (const template of BUILT_TEMPLATES) {
      const own = scenesOf("templates").filter((entry) => entry.bucket === template);
      expect(own.some((entry) => entry.group === "Examples")).toBe(true);
      expect(own.length).toBeGreaterThan(5);
    }
    expect(sceneById(DEFAULT_SCENE)).not.toBeNull();
  });

  it("finds a scene by its address, its number or a part of the name", () => {
    expect(findScene("flow/order-emails")?.id).toBe("flow/order-emails");
    expect(findScene("order-emails")?.id).toBe("flow/order-emails");
    expect(findScene("nothing-like-this")).toBeNull();
  });

  it("mounts every scene of a built template the way the product does", () => {
    const refused: string[] = [];
    for (const entry of scenesOf("templates")) {
      if (!BUILT_TEMPLATES.includes(entry.bucket)) continue;
      if (checkEntry(library, entry).embed !== "mount") refused.push(entry.id);
    }
    expect(refused).toEqual(["pipeline/review/stage-named-start"]);
  }, 120_000);

  it("plays a deck and a template that is not built through createViz, and says why", () => {
    const deck = sceneById("deck/catalog-cache");
    expect(deck && checkEntry(library, deck).embed).toBe("createViz");
    const chart = sceneById("chart/api-latency");
    expect(chart && checkEntry(library, chart)).toMatchObject({ embed: "createViz" });
    const composition = sceneById("composition/mailer-retry");
    expect(composition && checkEntry(library, composition).embed).toBe("none");
  });
});

describe("the visuals a model wrote", () => {
  it("has every case with what the person asked and a plan for each visual", () => {
    expect(CASES.length).toBe(8);
    const visuals = scenesOf("generated");
    expect(visuals.length).toBe(17);
    for (const entry of visuals) {
      const found = CASES.find((item) => item.id === entry.caseId);
      expect(found?.asked.length).toBeGreaterThan(10);
      expect(found?.plans.some((plan) => entry.id.endsWith(`/${plan.id}`))).toBe(true);
      expect(checkEntry(library, entry).embed).toBe("mount");
    }
  }, 120_000);
});

describe("the scene made in the playground for clicks", () => {
  it("is listed first among the flow scenes and validates without warnings", () => {
    const flow = scenesOf("templates").filter((entry) => entry.bucket === "flow");
    expect(flow[0]?.id).toBe("flow/playground/clickable-nodes");
    expect(findScene("clickable")?.id).toBe("flow/playground/clickable-nodes");
    const result = library.validateScene(OWN_SCENES[0]?.scene);
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("gives an inside to every changed node with parts worth showing, and to no other node", () => {
    const nodes = (OWN_SCENES[0]?.scene["nodes"] ?? []) as { id: string; change?: string; inside?: unknown; kind: string }[];
    const enterable = nodes.filter((node) => node.inside !== undefined).map((node) => node.id);
    expect(enterable).toEqual(["api", "mailer"]);
    for (const node of nodes) if (node.inside !== undefined) expect(node.change).toBeDefined();
    const changedPlain = nodes.filter((node) => node.change !== undefined && node.inside === undefined).map((node) => node.id);
    expect(changedPlain).toEqual(["queue", "provider"]);
    expect(nodes.find((node) => node.id === "provider")?.kind).toBe("external");
  });
});
