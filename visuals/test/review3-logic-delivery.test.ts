import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mountWithHost, validateVisual, type Visual } from "../src/delivery.js";
import { listSteps } from "../src/index.js";
import { clockOf, createVizWithHost } from "../src/runtime/viz.js";
import { TEMPLATES } from "../src/templates/index.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

const SLOW = { timeout: 60000 };
const ROOT = new URL("../", import.meta.url);
const DIST = fileURLToPath(new URL("dist/visuals.js", ROOT));

interface AjvValidate {
  (data: unknown): boolean;
  errors?: { dataPath?: string; message?: string }[] | null;
}

interface AjvInstance {
  compile(schema: object): AjvValidate;
  addSchema(schema: object, key: string): void;
  getSchema(key: string): AjvValidate | undefined;
}

const Ajv = createRequire(import.meta.url)("ajv") as new (options: object) => AjvInstance;

function catalogFile(): { name: string; summary: string; dataSchema: Json; stepSchema: Json; example: { data: Json; steps: Json[] } } {
  return JSON.parse(readFileSync(new URL("catalog/flow.json", ROOT), "utf8")) as ReturnType<typeof catalogFile>;
}

function draft7(schema: Json): Json {
  const { $schema: _schema, ...rest } = clone(schema);
  return rest;
}

function validators(): { data: AjvValidate; step: AjvValidate; steps: AjvValidate } {
  const entry = catalogFile();
  const ajv = new Ajv({ allErrors: true, unknownFormats: "ignore" });
  ajv.addSchema(draft7(entry.stepSchema), "step");
  const steps = ajv.getSchema("step#/$defs/steps");
  const step = ajv.getSchema("step");
  if (!steps || !step) throw new Error("the step schema has no $defs.steps");
  return { data: ajv.compile(draft7(entry.dataSchema)), step, steps };
}

function visualOf(scene: Json): Visual {
  const { template, steps, version: _version, ...data } = clone(scene);
  return { template: template as string, data, steps: steps as unknown[] };
}

function small(steps: Json[] = [{ send: [{ path: ["a", "b"] }] }, { focus: ["a"] }, {}, {}]): Visual {
  return {
    template: "flow",
    data: { title: "Small", nodes: [{ id: "a", kind: "service", label: "A" }, { id: "b", kind: "database", label: "B" }], edges: [{ from: "a", to: "b" }] },
    steps,
  };
}

function paths(result: ReturnType<typeof validateVisual>): string[] {
  return result.ok ? [] : result.issues.map((issue) => issue.path);
}

function mountedSmall(visual: Visual = small(), fullLength = false, size: [number, number] = [1280, 720]) {
  const host = new FakeHost(size[0], size[1]);
  const container = host.container();
  const m = mountWithHost(host, container, visual, { theme: "dark", fullLength });
  host.frame();
  return {
    host,
    container,
    m,
    close: () => {
      m.destroy();
      host.window.close();
    },
  };
}

describe("review 3: the built module in Node 22 without a DOM (section 12)", () => {
  it("imports from a folder with no package.json, and validateVisual, validateScene and listSteps run", SLOW, () => {
    const folder = mkdtempSync(join(tmpdir(), "rv-dist-"));
    const copy = join(folder, "visuals.js");
    copyFileSync(DIST, copy);
    const visual = visualOf(example("flow-order-emails"));
    const script = `
      const m = await import(${JSON.stringify(`file://${copy}`)});
      const visual = ${JSON.stringify(visual)};
      const scene = { version: 1, template: visual.template, ...visual.data, steps: visual.steps };
      const shape = m.validateVisual({ ...visual, extra: 1 });
      const deck = m.validateVisual({ ...visual, data: { ...visual.data, scenes: [] } });
      const steps = m.listSteps(scene);
      let thrown = null;
      try { m.listSteps({ ...scene, steps: [{ focus: ["nope"] }] }); } catch (error) { thrown = error.name; }
      console.log(JSON.stringify({
        dom: [typeof document, typeof window, typeof requestAnimationFrame],
        exports: Object.keys(m).sort(),
        visual: m.validateVisual(visual).ok,
        scene: m.validateScene(scene).ok,
        minMs: steps.map((s) => s.minMs),
        shape: shape.ok ? [] : shape.issues.map((i) => i.path),
        deck: deck.ok ? [] : deck.issues.map((i) => i.path),
        thrown,
      }));
    `;
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: folder, encoding: "utf8" });
    rmSync(folder, { recursive: true, force: true });
    const result = JSON.parse(out.trim().split("\n").pop() ?? "{}") as Json;
    expect(result["dom"]).toEqual(["undefined", "undefined", "undefined"]);
    expect(result["exports"]).toEqual(expect.arrayContaining(["createViz", "listSteps", "mount", "validateScene", "validateVisual", "VizValidationError"]));
    expect(result["visual"]).toBe(true);
    expect(result["scene"]).toBe(true);
    expect(result["minMs"]).toEqual(listSteps(example("flow-order-emails")).map((s) => s.minMs));
    expect(result["shape"]).toEqual(["extra"]);
    expect(result["deck"]).toEqual(["data.scenes"]);
    expect(result["thrown"]).toBe("VizValidationError");
  });
});

describe("review 3: validateVisual, the two rules of 0.21 (section 12)", () => {
  it("every field beside template, data and steps is an error on its own path, version and id included", () => {
    const visual = { ...small(), version: 1, id: "x", title: "T" };
    expect(paths(validateVisual(visual)).sort()).toEqual(["id", "title", "version"]);
  });

  it("version and id inside data are allowed", () => {
    const visual = small();
    (visual.data as Json)["version"] = 1;
    (visual.data as Json)["id"] = "small";
    expect(validateVisual(visual).ok).toBe(true);
  });

  it("a deck inside data is one issue on data.scenes, with nothing misleading beside it", () => {
    const visual = small();
    (visual.data as Json)["scenes"] = [{ id: "one", template: "flow", title: "One", nodes: [{ id: "a", kind: "service", label: "A" }], steps: [{}] }];
    expect(paths(validateVisual(visual))).toEqual(["data.scenes"]);
  });

  it("a visual whose data is a whole deck is refused without turning into one", () => {
    const visual = { template: "flow", data: { title: "Deck", scenes: [{ id: "one", template: "flow", title: "One", nodes: [{ id: "a", kind: "service", label: "A" }], steps: [{}] }] }, steps: [{}] };
    const result = validateVisual(visual);
    expect(result.ok).toBe(false);
    expect(paths(result)).toContain("data.scenes");
  });

  it("mount refuses the same visuals with VizValidationError and its issues", () => {
    const host = new FakeHost();
    const container = host.container();
    let caught: unknown = null;
    try {
      mountWithHost(host, container, { ...small(), extra: true } as Visual, { theme: "light" });
    } catch (error) {
      caught = error;
    }
    host.window.close();
    expect((caught as { name?: string } | null)?.name).toBe("VizValidationError");
    expect(((caught as { issues?: { path: string }[] }).issues ?? []).map((issue) => issue.path)).toEqual(["extra"]);
    expect(container.children.length).toBe(0);
  });
});

describe("review 3: mount, goTo and destroy as the core calls them (section 12)", () => {
  it("wrong step numbers throw RangeError and change nothing", SLOW, () => {
    const { m, close } = mountedSmall();
    m.goTo(1, { animate: false });
    for (const bad of [-2, 4, 1.5, Number.NaN, Infinity, "1" as unknown as number, null as unknown as number]) {
      expect(() => m.goTo(bad, { animate: false }), String(bad)).toThrow(RangeError);
      expect(m.viz.step).toBe(1);
    }
    m.goTo(-1, { animate: true });
    expect(m.viz.step).toBe(-1);
    close();
  });

  it("goTo throws after destroy, destroy may be called twice, and the container is left empty", SLOW, () => {
    const { m, container, host } = mountedSmall();
    m.goTo(0, { animate: true });
    host.run(100);
    m.destroy();
    m.destroy();
    expect(container.children.length).toBe(0);
    expect(host.scheduled).toBe(0);
    expect(() => m.goTo(1, { animate: false })).toThrow();
    host.window.close();
  });

  it("a second animated goTo cuts the first, and its own run still ends within 900 ms", SLOW, () => {
    const visual = small([{ send: [{ path: ["a", "b"] }, { path: ["b", "a"] }] }, { send: [{ path: ["a", "b"] }, { path: ["b", "a"] }, { path: ["a", "b"] }] }, {}, {}]);
    const { m, host, container, close } = mountedSmall(visual);
    m.goTo(0, { animate: true });
    host.run(300);
    m.goTo(1, { animate: true });
    host.run(928);
    const minMs = m.viz.steps[1]!.minMs;
    expect(minMs).toBe(3600);
    const live = picture(container.querySelector("svg")!);
    close();
    const reference = new FakeHost(1280, 720);
    const viz = createVizWithHost(reference, reference.container(), { version: 1, ...(visual.data as Json), template: "flow", steps: visual.steps }, { step: -1, theme: "dark" });
    reference.frame();
    viz.seek(1, minMs + 12);
    const expected = picture(reference.document.querySelector("svg")!);
    viz.destroy();
    reference.window.close();
    expect(live).toBe(expected);
  });

  it("with fullLength an animated goTo plays the whole schedule at rate 1, without it at max(1, minMs / 900)", SLOW, () => {
    const clocks = [true, false].map((fullLength) => {
      const { m, host, close } = mountedSmall(small(), fullLength);
      m.goTo(0, { animate: true });
      host.run(16 * 51);
      const t = clockOf(m.viz);
      const minMs = m.viz.steps[0]!.minMs;
      close();
      return { t: Math.round(t), minMs };
    });
    expect(clocks).toEqual([
      { t: 800, minMs: 1200 },
      { t: Math.round((800 * 1200) / 900), minMs: 1200 },
    ]);
  });

  it("a visual mounted into a container with no size is drawn at its step when the size comes", SLOW, () => {
    const host = new FakeHost(0, 0);
    const container = host.container();
    const m = mountWithHost(host, container, small(), { theme: "light" });
    m.goTo(1, { animate: true });
    host.run(100);
    host.resize(800, 450);
    host.run(100);
    const drawn = container.querySelectorAll(".rv-node").length;
    m.destroy();
    host.window.close();
    expect(drawn).toBeGreaterThan(0);
  });
});

describe("review 3: the catalog against the schemas the code validates with (section 12)", () => {
  it("the index names every drawn template with a summary, and the template file has the core's format", () => {
    const index = JSON.parse(readFileSync(new URL("catalog.json", ROOT), "utf8")) as Json;
    expect(index).toEqual({ version: 1, templates: [...TEMPLATES.values()].map((template) => ({ name: template.name, summary: template.summary })) });
    expect((index["templates"] as Json[])[0]).toEqual({ name: "flow", summary: catalogFile().summary });
    expect(Object.keys(catalogFile()).sort()).toEqual(["dataSchema", "example", "name", "stepSchema", "summary"]);
  });

  it("the example passes validateVisual without warnings and passes both schemas", () => {
    const entry = catalogFile();
    const visual = { template: "flow", data: entry.example.data, steps: entry.example.steps };
    const result = validateVisual(visual);
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
    const { data, step, steps } = validators();
    expect(data(entry.example.data)).toBe(true);
    for (const s of entry.example.steps) expect(step(s)).toBe(true);
    expect(steps(entry.example.steps)).toBe(true);
  });

  it("every example and fixture flow visual that passes validateVisual passes the schemas", () => {
    const { data, step } = validators();
    const names = ["flow-order-emails", "flow-two-databases"];
    for (const name of names) {
      const visual = visualOf(example(name));
      expect(validateVisual(visual).ok, name).toBe(true);
      expect(data(visual.data), `${name}: ${JSON.stringify(data.errors)}`).toBe(true);
      for (const s of visual.steps) expect(step(s), `${name}: ${JSON.stringify(step.errors)}`).toBe(true);
    }
  });

  it("the schemas refuse the hard limits the validator refuses on structure", () => {
    const { data, step, steps } = validators();
    const node = (i: number) => ({ id: `n${String(i)}`, kind: "service", label: `N${String(i)}` });
    const many = (n: number) => Array.from({ length: n }, (_, i) => node(i));
    const edgesOf = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${String(i)}`, from: "n0", to: "n1" }));
    const cases: [string, Json][] = [
      ["31 nodes", { title: "T", nodes: many(31) }],
      ["61 edges", { title: "T", nodes: many(2), edges: edgesOf(61) }],
      ["9 groups", { title: "T", nodes: many(1), groups: Array.from({ length: 9 }, (_, i) => ({ id: `g${String(i)}`, label: "G" })) }],
      ["13 data entries", { title: "T", nodes: [{ ...node(0), data: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`k${String(i)}`, i])) }] }],
      ["a 61-character label", { title: "T", nodes: [{ ...node(0), label: "x".repeat(61) }] }],
      ["9 refs", { title: "T", nodes: [{ ...node(0), ref: Array.from({ length: 9 }, () => ({ file: "a.ts" })) }] }],
    ];
    for (const [name, value] of cases) {
      expect(validateVisual({ template: "flow", data: value, steps: [{}] }).ok, name).toBe(false);
      expect(data(value), name).toBe(false);
    }
    const packets = Array.from({ length: 9 }, () => ({ path: ["n0", "n1"] }));
    expect(step({ send: packets })).toBe(false);
    expect(step({ callout: Array.from({ length: 7 }, () => ({ at: "n0", text: "t" })) })).toBe(false);
    expect(steps(Array.from({ length: 25 }, () => ({})))).toBe(false);
    expect(steps([])).toBe(false);
  });

  it("inside at depth 3 is refused by validateVisual and not by the schema, which leaves depth to the validator (3.9 hard limit 2, INTEGRATION)", () => {
    const { data } = validators();
    const level = (prefix: string, depth: number): Json => ({
      nodes: [{ id: `${prefix}0`, kind: "service", label: "N", ...(depth > 0 ? { inside: level(`${prefix}x`, depth - 1) } : {}) }],
    });
    const value = { title: "T", ...level("n", 3) };
    expect(validateVisual({ template: "flow", data: value, steps: [{}] }).ok).toBe(false);
    expect(data(value)).toBe(true);
  });
});
