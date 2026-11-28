import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCatalog, templateParts } from "../src/catalog.js";
import { VizValidationError } from "../src/core/issues.js";
import { GO_TO_WITHIN_MS, mountWithHost, validateVisual, visualPath, type Visual } from "../src/delivery.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { TEMPLATES } from "../src/templates/index.js";
import { clone, example, NOT_DRAWN, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

const ROOT = new URL("../", import.meta.url);

function visualOf(scene: Json): Visual {
  const { template, steps, version: _version, ...data } = clone(scene);
  return { template: template as string, data, steps: steps as unknown[] };
}

function emails(): Visual {
  return visualOf(example("flow-order-emails"));
}

function mounted(visual: Visual = emails(), fullLength = false) {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const m = mountWithHost(host, container, visual, { theme: "light", fullLength });
  host.frame();
  return { host, container, m };
}

function svg(container: HTMLElement): string {
  const element = container.querySelector("svg");
  if (!element) throw new Error("no svg");
  return picture(element);
}

function seekPicture(visual: Visual, step: number, ms: number): string {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const viz = createVizWithHost(host, container, { version: 1, ...(visual.data as object), template: visual.template, steps: visual.steps }, { theme: "light", step: -1 });
  host.frame();
  viz.seek(step, ms);
  return svg(container);
}

describe("validateVisual", () => {
  it("accepts the examples split into template, data and steps", () => {
    for (const name of ["flow-order-emails", "flow-two-databases"]) {
      const result = validateVisual(visualOf(example(name)));
      expect(result.ok, name).toBe(true);
      expect(result.warnings, name).toEqual([]);
    }
  });

  it("writes issue paths against the visual", () => {
    const visual = emails();
    const data = visual.data as Json;
    ((data["nodes"] as Json[])[2] as Json)["group"] = "nowhere";
    (visual.steps[4] as Json)["send"] = [{ path: ["api", "ghost"], tone: "request" }];
    const result = validateVisual(visual);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const paths = result.issues.map((issue) => issue.path);
    expect(paths).toContain("data.nodes[2].group");
    expect(paths).toContain("steps[4].send[0].path[1]");
  });

  it("maps every kind of scene path", () => {
    expect(visualPath("")).toBe("");
    expect(visualPath("title")).toBe("data.title");
    expect(visualPath("nodes[2].group")).toBe("data.nodes[2].group");
    expect(visualPath("steps[3].send[0].path[1]")).toBe("steps[3].send[0].path[1]");
    expect(visualPath("template")).toBe("template");
    expect(visualPath('["odd key"]')).toBe('data["odd key"]');
  });

  it("reports a template this build does not draw as an error on template, listing what it draws (the first the contract names that is not registered, and an unknown name; only the unknown name once every one is drawn)", () => {
    for (const template of [...(NOT_DRAWN === undefined ? [] : [NOT_DRAWN]), "flwo"]) {
      const result = validateVisual({ template, data: { title: "T" }, steps: [{}] });
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.issues[0]?.path).toBe("template");
      expect(result.issues[0]?.hint).toContain('This build draws: "flow"');
    }
  });

  it("checks the shape of the visual itself", () => {
    expect(validateVisual(null).ok).toBe(false);
    const missing = validateVisual({ template: "flow" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.issues.map((i) => i.path).sort()).toEqual(["data", "steps"]);
    const inside = validateVisual({ template: "flow", data: { title: "T", steps: [] }, steps: [{}] });
    expect(inside.ok).toBe(false);
    if (!inside.ok) expect(inside.issues[0]?.path).toBe("data.steps");
  });
});

describe("mount", () => {
  it("shows step -1, and throws VizValidationError on an invalid visual (a template this build does not draw: the first the contract names that is not registered, an unknown name once every one is drawn)", { timeout: 30000 }, () => {
    const { m } = mounted();
    expect(m.viz.step).toBe(-1);
    const host = new FakeHost();
    expect(() => mountWithHost(host, host.container(), { template: NOT_DRAWN ?? "flwo", data: { title: "T" }, steps: [{}] }, { theme: "dark" })).toThrow(VizValidationError);
  });

  it("goTo jumps without animation, and throws RangeError out of range", { timeout: 30000 }, () => {
    const visual = emails();
    const { m, container, host } = mounted(visual);
    m.goTo(3, { animate: false });
    host.frame();
    expect(m.viz.step).toBe(3);
    expect(svg(container)).toBe(seekPicture(visual, 3, m.viz.steps[3]?.minMs ?? 0));
    expect(() => m.goTo(visual.steps.length, { animate: false })).toThrow(RangeError);
    expect(() => m.goTo(-2, { animate: true })).toThrow(RangeError);
    m.goTo(-1, { animate: false });
    expect(m.viz.step).toBe(-1);
  });

  it("an animated goTo runs the step within 900 ms at rate max(r, minMs / 900), and the repeats after it at rate r", { timeout: 30000 }, () => {
    const visual = emails();
    const { m, host, container } = mounted(visual);
    m.goTo(0, { animate: false });
    host.frame();
    m.goTo(1, { animate: true });
    const minMs = m.viz.steps[1]?.minMs ?? 0;
    expect(minMs).toBeGreaterThan(GO_TO_WITHIN_MS);
    const fast = minMs / GO_TO_WITHIN_MS;
    host.run(16 * 21);
    expect(svg(container)).toBe(seekPicture(visual, 1, 16 * 20 * fast));
    host.run(16 * 60);
    const wall = 16 * 80;
    expect(svg(container)).toBe(seekPicture(visual, 1, minMs + (wall - GO_TO_WITHIN_MS)));
  });

  it("the rate set on viz wins when it is faster", { timeout: 30000 }, () => {
    const visual = emails();
    const { m, host, container } = mounted(visual);
    m.goTo(0, { animate: false });
    host.frame();
    m.viz.setRate(10);
    m.goTo(1, { animate: true });
    host.run(16 * 11);
    expect(svg(container)).toBe(seekPicture(visual, 1, 16 * 10 * 10));
  });

  it("with fullLength the step plays its whole schedule", { timeout: 30000 }, () => {
    const visual = emails();
    const { m, host, container } = mounted(visual, true);
    m.goTo(0, { animate: false });
    host.frame();
    m.goTo(1, { animate: true });
    host.run(16 * 21);
    expect(svg(container)).toBe(seekPicture(visual, 1, 16 * 20));
  });

  it("an animated goTo to a step that is not the next one first shows the step before it", { timeout: 30000 }, () => {
    const visual = emails();
    const { m, container, host } = mounted(visual);
    m.goTo(4, { animate: true });
    host.frame();
    expect(m.viz.step).toBe(4);
    expect(svg(container)).toBe(seekPicture(visual, 4, 0));
  });

  it("destroy leaves nothing behind, and onSelect is accepted", { timeout: 30000 }, () => {
    const host = new FakeHost();
    const container = host.container();
    const m = mountWithHost(host, container, emails(), { theme: "light", onSelect: () => undefined });
    host.frame();
    m.destroy();
    expect(container.children.length).toBe(0);
    expect(() => m.goTo(0, { animate: false })).toThrow();
  });
});

describe("the catalog", () => {
  const scenes = new Map([...TEMPLATES.values()].map((definition) => [definition.name, JSON.parse(readFileSync(new URL(`examples/${definition.example}`, ROOT), "utf8")) as unknown]));
  const built = buildCatalog(scenes);

  function checkEntry(entry: Json): void {
    expect(Object.keys(entry).sort()).toEqual(["dataSchema", "example", "name", "stepSchema", "summary"]);
    expect(typeof entry["name"]).toBe("string");
    expect(typeof entry["summary"]).toBe("string");
    const summary = entry["summary"] as string;
    expect(summary.split(/(?<=\.)\s/).length).toBeLessThanOrEqual(2);
    for (const key of ["dataSchema", "stepSchema"]) {
      const schema = entry[key] as Json;
      expect(schema["type"], key).toBe("object");
      expect(typeof schema["properties"], key).toBe("object");
    }
    const exampleEntry = entry["example"] as Json;
    expect(Object.keys(exampleEntry).sort()).toEqual(["data", "steps"]);
    expect(Array.isArray(exampleEntry["steps"])).toBe(true);
    const result = validateVisual({ template: entry["name"] as string, data: exampleEntry["data"], steps: exampleEntry["steps"] as unknown[] });
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  }

  it("has one entry per template the build draws, in the core's format, with an example that validates", () => {
    expect(built.index.version).toBe(1);
    expect(built.index.templates.map((t) => t.name)).toEqual([...TEMPLATES.keys()]);
    for (const entry of built.templates) checkEntry(entry as unknown as Json);
  });

  it("emits the schemas from the validator's own schemas", () => {
    const flow = TEMPLATES.get("flow");
    if (!flow) throw new Error("no flow");
    const parts = templateParts(flow.schema);
    const exampleScene = JSON.parse(readFileSync(new URL(`examples/${flow.example}`, ROOT), "utf8")) as Json;
    const { template: _t, steps, ...data } = exampleScene;
    expect(parts.data.safeParse(data).success).toBe(true);
    for (const step of steps as unknown[]) expect(parts.step.safeParse(step).success).toBe(true);
    expect(parts.step.safeParse({ send: [{ path: ["a"], tone: "loud" }] }).success).toBe(false);
    const stepSchema = built.templates[0]?.stepSchema as Json;
    expect(Object.keys(stepSchema["properties"] as Json)).toEqual(expect.arrayContaining(["say", "show", "send", "open", "camera"]));
  });

  it("the files written by the build are what the catalog builds, and stay small enough for a prompt", () => {
    const index = new URL("catalog.json", ROOT);
    const file = new URL("catalog/flow.json", ROOT);
    if (!existsSync(index) || !existsSync(file)) return;
    const onDisk = JSON.parse(readFileSync(index, "utf8")) as Json;
    expect(onDisk).toEqual(JSON.parse(JSON.stringify(built.index)));
    expect(Object.keys(onDisk).sort()).toEqual(["templates", "version"]);
    for (const entry of onDisk["templates"] as Json[]) expect(Object.keys(entry).sort()).toEqual(["name", "summary"]);
    const flow = JSON.parse(readFileSync(file, "utf8")) as Json;
    checkEntry(flow);
    expect(flow).toEqual(JSON.parse(JSON.stringify(built.templates[0])));
    expect(readFileSync(file, "utf8").length).toBeLessThan(16000);
  });
});

describe("the built module in Node without a DOM", () => {
  it("imports, and validateVisual, validateScene and listSteps run (a template it does not draw: the first the contract names that is not registered, an unknown name once every one is drawn)", () => {
    const dist = new URL("dist/visuals.js", ROOT);
    if (!existsSync(dist)) return;
    const script = `
      const lib = await import(${JSON.stringify(dist.href)});
      const scene = JSON.parse(process.argv[1]);
      const { template, steps, version, ...data } = scene;
      const visual = lib.validateVisual({ template, data, steps });
      const plain = lib.validateScene(scene);
      const listed = lib.listSteps(scene);
      const bad = lib.validateVisual({ template: process.argv[2], data: { title: "T" }, steps: [{}] });
      console.log(JSON.stringify({ visual: visual.ok, plain: plain.ok, steps: listed.length, bad: bad.ok, mount: typeof lib.mount }));
    `;
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", script, JSON.stringify(example("flow-order-emails")), NOT_DRAWN ?? "flwo"], { encoding: "utf8" });
    expect(JSON.parse(out.trim())).toEqual({ visual: true, plain: true, steps: 8, bad: false, mount: "function" });
  });
});
