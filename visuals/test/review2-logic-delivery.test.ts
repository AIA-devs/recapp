import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mountWithHost, validateVisual, type Visual } from "../src/delivery.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

const ROOT = new URL("../", import.meta.url);

interface Schema {
  properties?: Record<string, Schema>;
  items?: Schema;
  maxItems?: number;
  minItems?: number;
  maxProperties?: number;
  $defs?: Record<string, Schema>;
}

const catalog = JSON.parse(readFileSync(new URL("catalog/flow.json", ROOT), "utf8")) as { dataSchema: Schema; stepSchema: Schema };

function visualOf(scene: Json): Visual {
  const { template, steps, version: _version, ...data } = clone(scene);
  return { template: template as string, data, steps: steps as unknown[] };
}

function small(): Visual {
  return {
    template: "flow",
    data: { title: "T", nodes: [{ id: "a", kind: "service", label: "A" }, { id: "b", kind: "database", label: "B" }], edges: [{ from: "a", to: "b" }] },
    steps: [{ send: [{ path: ["a", "b"] }] }, {}, {}, {}],
  };
}

describe("review 2: the catalog schemas hold the structural limits the validator enforces (section 12)", () => {
  it("nodes, edges and groups of a level have the hard counts of 3.9", () => {
    const props = catalog.dataSchema.properties ?? {};
    expect([props["nodes"]?.maxItems, props["edges"]?.maxItems, props["groups"]?.maxItems]).toEqual([30, 60, 8]);
  });

  it("data has at most 12 entries", () => {
    const node = Object.values(catalog.dataSchema.$defs ?? {})[0];
    expect(node?.properties?.["data"]?.maxProperties).toBe(12);
  });

  it("the number of steps, 1 to 24, is stated somewhere the core can check", () => {
    const text = JSON.stringify(catalog);
    expect(text.includes('"maxItems":24')).toBe(true);
  });
});

describe("review 2: validateVisual on the shape of the visual", () => {
  it("reports a field beside template, data and steps", () => {
    const visual = { ...small(), summary: "One sentence that belongs in data." };
    const result = validateVisual(visual);
    expect(result.ok ? result.warnings : result.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: "summary" })]));
  });

  it("a data with scenes is reported on data.scenes, not by turning the visual into a deck", () => {
    const visual = small();
    (visual.data as Json)["scenes"] = [];
    const result = validateVisual(visual);
    expect(result.ok).toBe(false);
    const paths = result.ok ? [] : result.issues.map((issue) => issue.path);
    expect(paths).toContain("data.scenes");
    expect(paths).not.toContain("data.nodes");
    expect(paths).not.toContain("template");
  });

  it("maps the paths of issues from every part of the scene", () => {
    const structural = visualOf(example("flow-order-emails"));
    (structural.data as Json)["title"] = "";
    (structural.data as Json)["version"] = 2;
    (structural.steps[2] as Json)["zoom"] = 2;
    const first = validateVisual(structural);
    expect(first.ok ? [] : first.issues.map((issue) => issue.path).sort()).toEqual(["data.title", "data.version", "steps[2].zoom"].sort());
    const refs = visualOf(example("flow-order-emails"));
    const nodes = (refs.data as Json)["nodes"] as Json[];
    nodes[2]!["group"] = "backnd";
    ((nodes[2]!["inside"] as Json)["nodes"] as Json[])[0]!["group"] = "nope";
    (refs.steps[1] as Json)["set"] = { "api->dbb": { status: "active" } };
    const second = validateVisual(refs);
    expect(second.ok ? [] : second.issues.map((issue) => issue.path).sort()).toEqual(["data.nodes[2].group", "data.nodes[2].inside.nodes[0].group", 'steps[1].set["api->dbb"]'].sort());
  });
});

describe("review 2: mount and goTo", () => {
  function mounted(fullLength = false) {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const m = mountWithHost(host, container, visualOf(example("flow-order-emails")), { theme: "light", fullLength });
    host.frame();
    return { host, container, m };
  }

  function seekPicture(step: number, ms: number, times?: Record<string, number>): string {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const scene = example("flow-order-emails");
    const viz = createVizWithHost(host, container, scene, { theme: "light", step: -1 });
    host.frame();
    if (times) viz.retime(step, times);
    viz.seek(step, ms);
    const out = picture(container.querySelector("svg")!);
    viz.destroy();
    host.window.close();
    return out;
  }

  it("an animated goTo backwards plays the step from the state before it and ends within 900 ms", { timeout: 30000 }, () => {
    const { host, container, m } = mounted();
    m.goTo(6, { animate: false });
    host.run(32);
    m.goTo(3, { animate: true });
    host.run(16 * 61);
    m.viz.pause();
    const minMs = m.viz.steps[3]!.minMs;
    expect(picture(container.querySelector("svg")!)).toBe(seekPicture(3, minMs + (16 * 61 - 16 - 900)));
  });

  it("a retimed step still ends within 900 ms, at the rate of its retimed minMs", { timeout: 30000 }, () => {
    const { host, container, m } = mounted();
    m.viz.retime(3, { "packet:2": 6000 });
    expect(m.viz.steps[3]!.minMs).toBe(8300);
    m.goTo(2, { animate: false });
    host.run(32);
    m.goTo(3, { animate: true });
    host.run(16 * 60);
    m.viz.pause();
    expect(picture(container.querySelector("svg")!)).toBe(seekPicture(3, 8300 + (16 * 60 - 16 - 900), { "packet:2": 6000 }));
  });

  it("a seek made before the container has a size is drawn when the size comes", { timeout: 30000 }, () => {
    const host = new FakeHost(0, 0);
    const container = host.container();
    const viz = createVizWithHost(host, container, example("flow-order-emails"), { step: -1 });
    viz.seek(3, 1000);
    host.resize(1280, 720);
    host.run(48);
    const out = picture(container.querySelector("svg")!);
    viz.destroy();
    host.window.close();
    expect(out).toBe(seekPicture(3, 1000));
  });

  it("the picture at (N, t) after a resize to another shape and back is the picture of a fresh instance at that size", { timeout: 30000 }, () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, example("flow-order-emails"), { step: -1 });
    host.frame();
    viz.seek(5, 1200);
    host.resize(600, 900);
    host.frame();
    host.resize(1280, 720);
    host.frame();
    const out = picture(container.querySelector("svg")!);
    viz.destroy();
    host.window.close();
    expect(out).toBe(seekPicture(5, 1200));
  });
});
