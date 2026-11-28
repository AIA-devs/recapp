import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { describe, expect, it } from "vitest";
import { mountWithHost, validateVisual, type Visual } from "../src/delivery.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";

const ROOT = new URL("../", import.meta.url);
const DIST = fileURLToPath(new URL("dist/visuals.js", ROOT));

const KINDS = ["user", "client", "service", "function", "worker", "agent", "database", "cache", "storage", "queue", "file", "external", "generic"];
const WORDS = ["Orders", "API", "Postgres", "cache", "x", "Zürich ✓", "数据 服务", "POST /orders/{id}/items", "emoji 🚀 launch", "a label that is long enough to wrap twice over", "Supercalifragilisticexpialidocious", "  spaced  ", "e"];
const STATUSES = ["idle", "active", "busy", "ok", "error", "off"];

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

interface Level {
  nodes: Json[];
  edges: Json[];
  groups: Json[];
  direction?: string;
}

function randomVisual(seed: number): Visual {
  const r = rng(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
  const some = <T>(list: readonly T[], p: number): T[] => list.filter(() => r() < p);
  let counter = 0;
  const id = (prefix: string) => `${prefix}${String(counter++)}`;
  const levels: { owner: string | null; nodes: string[]; edges: { id: string; from: string; to: string }[] }[] = [];
  const all: string[] = [];
  const withInside: string[] = [];
  const level = (depth: number, owner: string | null): Level => {
    const count = 1 + Math.floor(r() * (depth === 0 ? 7 : 4));
    const groups: Json[] = r() < 0.4 ? Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ id: id("g"), label: pick(WORDS), ...(r() < 0.15 ? { hidden: true } : {}) })) : [];
    const record: (typeof levels)[number] = { owner, nodes: [], edges: [] };
    levels.push(record);
    const nodes: Json[] = Array.from({ length: count }, () => {
      const node: Json = { id: id("n"), kind: pick(KINDS), label: pick(WORDS) };
      if (r() < 0.3) node["sublabel"] = pick(WORDS);
      if (groups.length > 0 && r() < 0.5) node["group"] = pick(groups)["id"];
      if (r() < 0.15) node["hidden"] = true;
      if (r() < 0.1) node["change"] = pick(["added", "changed", "removed"]);
      if (r() < 0.1) node["note"] = "What it does.";
      if (r() < 0.1) node["data"] = { "rows per s": 12, ok: true };
      if (r() < 0.1) node["ref"] = [{ file: "src/a.ts", line: 3 }];
      record.nodes.push(node["id"] as string);
      all.push(node["id"] as string);
      if (depth < 2 && r() < (depth === 0 ? 0.35 : 0.3)) {
        withInside.push(node["id"] as string);
        node["inside"] = level(depth + 1, node["id"] as string);
      }
      return node;
    });
    const edges: Json[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < count * 1.4; i++) {
      const a = pick(nodes)["id"] as string;
      const b = pick(nodes)["id"] as string;
      if (a === b || seen.has(`${a}->${b}`)) continue;
      seen.add(`${a}->${b}`);
      const edge: Json = { from: a, to: b };
      if (r() < 0.1) edge["id"] = id("e");
      if (r() < 0.5) edge["label"] = pick(WORDS);
      if (r() < 0.4) edge["style"] = pick(["sync", "async", "data"]);
      if (r() < 0.12) edge["hidden"] = true;
      edges.push(edge);
      const edgeId = (edge["id"] as string | undefined) ?? `${a}->${b}`;
      record.edges.push({ id: edgeId, from: a, to: b });
      all.push(edgeId);
    }
    for (const group of groups) all.push(group["id"] as string);
    const out: Level = { nodes, edges, groups };
    if (r() < 0.3) out.direction = pick(["right", "down"]);
    return out;
  };
  const top = level(0, null);
  const walk = (): string[] => {
    const usable = levels.filter((l) => l.edges.length > 0);
    if (usable.length === 0) return [];
    const chosen = pick(usable);
    const start = pick(chosen.edges);
    const path = r() < 0.5 ? [start.from, start.to] : [start.to, start.from];
    for (let i = 0; i < 2 && r() < 0.5; i++) {
      const last = path[path.length - 1] ?? "";
      const next = chosen.edges.filter((e) => e.from === last || e.to === last).map((e) => (e.from === last ? e.to : e.from));
      if (next.length === 0) break;
      path.push(pick(next));
    }
    return path;
  };
  const patch = (): Json => {
    const out: Json = {};
    if (r() < 0.5) out["status"] = r() < 0.15 ? null : pick(STATUSES);
    if (r() < 0.3) out["badge"] = r() < 0.2 ? null : pick(["+1", "v2", "12 ms"]);
    if (r() < 0.3) out["label"] = pick(WORDS);
    if (r() < 0.2) out["sublabel"] = pick(WORDS);
    if (Object.keys(out).length === 0) out["status"] = "active";
    return out;
  };
  const steps: Json[] = Array.from({ length: 1 + Math.floor(r() * 8) }, (_, n) => {
    const step: Json = {};
    if (r() < 0.3) step["show"] = some(all, 0.15);
    if (r() < 0.25) step["hide"] = some(all, 0.1);
    if (r() < 0.35) step["set"] = Object.fromEntries(some(all, 0.1).map((target) => [target, patch()]));
    if (r() < 0.2) step["mark"] = Object.fromEntries(some(all, 0.1).map((target) => [target, pick(["added", "changed", "removed", "none"])]));
    if (r() < 0.3) step["focus"] = some(all, 0.15);
    if (r() < 0.2) step["pulse"] = some(all, 0.1);
    if (r() < 0.2) step["callout"] = [{ at: pick(all), text: pick(WORDS) }];
    if (r() < 0.2) step["camera"] = r() < 0.3 ? "all" : some(all, 0.2);
    if (r() < 0.3) step["title"] = pick(WORDS);
    if (withInside.length > 0 && r() < 0.35) step["open"] = r() < 0.25 ? null : pick(withInside);
    if (r() < 0.55) {
      step["send"] = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => {
        const packet: Json = { path: walk() };
        if (r() < 0.5) packet["label"] = pick(["order", "evict", "a much longer packet label", "ok"]);
        if (r() < 0.5) packet["tone"] = pick(["request", "response", "event", "data", "error"]);
        if (i > 0 && r() < 0.4) packet["with"] = "previous";
        return packet;
      });
    }
    if (r() < 0.2) step["say"] = `Step ${String(n)} says something.`;
    if (r() < 0.1) step["part"] = "A chapter";
    return step;
  });
  const data: Json = { title: `Random ${String(seed)}`, nodes: top.nodes, edges: top.edges, groups: top.groups };
  if (top.direction) data["direction"] = top.direction;
  return { template: "flow", data, steps };
}

function repair(visual: Visual): Visual | null {
  let current = clone(visual);
  for (let round = 0; round < 12; round++) {
    const result = validateVisual(current);
    if (result.ok) return current;
    const removals = new Map<number, Set<string>>();
    const packets = new Map<number, Set<number>>();
    for (const issue of result.issues) {
      const match = /^steps\[(\d+)\]\.(\w+)(?:\[(\d+)\])?/.exec(issue.path);
      if (!match) return null;
      const index = Number(match[1]);
      const field = match[2] ?? "";
      if (field === "send" && match[3] !== undefined) {
        const set = packets.get(index) ?? new Set<number>();
        set.add(Number(match[3]));
        packets.set(index, set);
      } else {
        const set = removals.get(index) ?? new Set<string>();
        set.add(field);
        removals.set(index, set);
      }
    }
    const steps = current.steps as Json[];
    for (const [index, set] of packets) {
      const step = steps[index];
      if (!step || !Array.isArray(step["send"])) continue;
      const kept = (step["send"] as Json[]).filter((_, i) => !set.has(i));
      if (kept[0]) delete kept[0]["with"];
      if (kept.length > 0) step["send"] = kept;
      else delete step["send"];
    }
    for (const [index, set] of removals) {
      const step = steps[index];
      if (!step) continue;
      steps[index] = Object.fromEntries(Object.entries(step).filter(([field]) => !set.has(field)));
    }
    current = clone(current);
  }
  return validateVisual(current).ok ? current : null;
}

function validVisuals(count: number, from: number): Visual[] {
  const out: Visual[] = [];
  for (let seed = from; out.length < count && seed < from + count * 6; seed++) {
    const visual = repair(randomVisual(seed));
    if (visual) out.push(visual);
  }
  return out;
}

const VISUALS = validVisuals(90, 7001);

interface AjvValidate {
  (data: unknown): boolean;
  errors?: unknown;
}

const Ajv = createRequire(import.meta.url)("ajv") as new (options: object) => { compile(schema: object): AjvValidate };

function strip(schema: Json): Json {
  const { $schema: _schema, ...rest } = clone(schema);
  return rest;
}

describe("review 3: random visuals that pass validateVisual (section 12)", () => {
  it("the generator gives enough valid visuals, with opens, packets and depth 2 among them", () => {
    expect(VISUALS.length).toBeGreaterThanOrEqual(80);
    const text = JSON.stringify(VISUALS);
    expect(text.includes('"open":"')).toBe(true);
    expect(text.includes('"send"')).toBe(true);
    const deep = VISUALS.filter((v) => JSON.stringify(v.data).match(/"inside":\{[^]*"inside":\{/));
    expect(deep.length).toBeGreaterThan(5);
  });

  it("pass the catalog schemas, data and every step", () => {
    const entry = JSON.parse(readFileSync(new URL("catalog/flow.json", ROOT), "utf8")) as { dataSchema: Json; stepSchema: Json };
    const ajv = new Ajv({ allErrors: true, unknownFormats: "ignore" });
    const data = ajv.compile(strip(entry.dataSchema));
    const step = ajv.compile(strip(entry.stepSchema));
    const refused: string[] = [];
    for (const visual of VISUALS) {
      if (!data(visual.data)) refused.push(`${String((visual.data as Json)["title"])} data ${JSON.stringify(data.errors)}`);
      visual.steps.forEach((s, i) => {
        if (!step(s)) refused.push(`${String((visual.data as Json)["title"])} steps[${String(i)}] ${JSON.stringify(step.errors)}`);
      });
    }
    expect(refused).toEqual([]);
  });

  it("never make mount throw, never fire error, never draw NaN, through steps, jumps, seeks, motion and resizes", { timeout: 240000 }, () => {
    const failures: string[] = [];
    const sizes: [number, number][] = [
      [1280, 720],
      [420, 300],
      [0, 0],
      [960, 540],
    ];
    VISUALS.forEach((visual, i) => {
      const r = rng(i + 1);
      const name = String((visual.data as Json)["title"]);
      const [w, h] = sizes[i % sizes.length] ?? [1280, 720];
      const host = new FakeHost(w, h);
      const container = host.container();
      const errors: string[] = [];
      try {
        const m = mountWithHost(host, container, visual, { theme: i % 2 === 0 ? "light" : "dark", fullLength: i % 3 === 0 });
        m.viz.on("error", (error) => errors.push(error.message));
        host.frame();
        if (w === 0) host.resize(640, 360);
        const n = visual.steps.length;
        for (let k = 0; k < n; k++) {
          m.goTo(k, { animate: true });
          host.run(250, 50);
        }
        for (let k = 0; k < 6; k++) {
          const target = Math.floor(r() * (n + 1)) - 1;
          m.goTo(target, { animate: r() < 0.5 });
          host.run(150, 50);
          if (r() < 0.4) m.viz.seek(target, r() * 7000);
          if (r() < 0.25) m.viz.setMotion(r() < 0.5 ? "reduced" : "full");
          if (k === 3) host.resize(r() < 0.5 ? 500 : 1400, r() < 0.5 ? 700 : 300);
          host.run(100, 50);
        }
        const svg = container.querySelector("svg")?.outerHTML ?? "";
        if (svg.includes("NaN") || svg.includes("Infinity")) failures.push(`${name}: NaN or Infinity in the picture`);
        m.destroy();
      } catch (error) {
        failures.push(`${name}: threw ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`);
      }
      for (const message of errors) failures.push(`${name}: error event ${message}`);
      host.window.close();
    });
    expect(failures).toEqual([]);
  });

  it("hostile but valid visuals never make mount throw, at any container shape", { timeout: 120000 }, () => {
    const cases: Record<string, Visual> = {
      "ids that are names of object members": { template: "flow", data: { title: "C", nodes: [{ id: "constructor", kind: "service", label: "C" }, { id: "prototype", kind: "database", label: "P" }, { id: "api", kind: "service", label: "A" }], edges: [{ from: "constructor", to: "prototype" }, { from: "api", to: "prototype" }] }, steps: [{ set: { api: { status: "busy" } }, focus: ["api"] }, { mark: { api: "changed" }, send: [{ path: ["api", "prototype", "constructor"] }] }, { pulse: ["constructor"], callout: [{ at: "prototype", text: "x" }] }, { set: { constructor: { badge: "b" } } }] },
      "an opened node whose inside is all hidden": { template: "flow", data: { title: "E", nodes: [{ id: "a", kind: "service", label: "A", inside: { nodes: [{ id: "i", kind: "function", label: "I", hidden: true }] } }, { id: "b", kind: "service", label: "B" }], edges: [{ from: "a", to: "b" }] }, steps: [{ open: "a" }, { show: ["i"] }, { hide: ["i"] }, { open: null }] },
      "a hidden group and an empty group": { template: "flow", data: { title: "G", nodes: [{ id: "a", kind: "service", label: "A", group: "g" }, { id: "b", kind: "service", label: "B", group: "g", hidden: true }, { id: "c", kind: "user", label: "C" }], groups: [{ id: "g", label: "G", hidden: true }, { id: "h", label: "Empty" }], edges: [{ from: "c", to: "a" }] }, steps: [{}, { show: ["g"] }, { show: ["b"], camera: ["g"] }, { hide: ["g"] }] },
      "blank and zero-width texts, a path that visits nodes twice": { template: "flow", data: { title: " ", nodes: [{ id: "a", kind: "external", label: " " }, { id: "b", kind: "queue", label: "\u200b\u200d" }], edges: [{ from: "a", to: "b", label: " " }, { from: "b", to: "a" }] }, steps: [{ send: [{ path: ["a", "b", "a", "b"], label: " " }] }, {}, {}, {}] },
      "markup in every text": { template: "flow", data: { title: "<b>bold</b>", nodes: [{ id: "a", kind: "service", label: '<img src=x onerror="window.pwned=1">', sublabel: "&amp; &lt;" }, { id: "b", kind: "database", label: "</text><script>x</script>" }], edges: [{ from: "a", to: "b", label: "<svg onload=x>" }] }, steps: [{ title: "<i>t</i>", callout: [{ at: "a", text: "<b>c</b>" }], send: [{ path: ["a", "b"], label: "<u>p</u>" }] }, {}, {}, {}] },
    };
    const failures: string[] = [];
    for (const [name, visual] of Object.entries(cases)) {
      if (!validateVisual(visual).ok) {
        failures.push(`${name}: refused by validateVisual`);
        continue;
      }
      for (const [w, h] of [[1280, 720], [1, 1], [5000, 100], [100, 5000]] as const) {
        const host = new FakeHost(w, h);
        const container = host.container();
        try {
          const m = mountWithHost(host, container, visual, { theme: "light" });
          m.viz.on("error", (error) => failures.push(`${name} ${String(w)}x${String(h)}: error event ${error.message}`));
          host.frame();
          for (let k = 0; k < visual.steps.length; k++) {
            m.goTo(k, { animate: true });
            host.run(1500, 50);
          }
          if (container.innerHTML.includes("NaN")) failures.push(`${name} ${String(w)}x${String(h)}: NaN`);
          if (container.querySelectorAll("img, script, b, i, u, svg svg").length > 0) failures.push(`${name}: markup became elements`);
          m.destroy();
        } catch (error) {
          failures.push(`${name} ${String(w)}x${String(h)}: threw ${String(error)}`);
        }
        host.window.close();
      }
    }
    expect(failures).toEqual([]);
  });

  it("never make mount throw in Chromium, with the real text measure", { timeout: 240000 }, async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    await page.route("http://visuals.test/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/visuals.js") await route.fulfill({ body: readFileSync(DIST, "utf8"), contentType: "text/javascript" });
      else await route.fulfill({ body: '<!doctype html><html><body><div id="visual" style="width: 960px; height: 540px"></div><script type="module">import * as m from "/visuals.js"; window.rv = m;</script></body></html>', contentType: "text/html" });
    });
    await page.goto("http://visuals.test/index.html");
    await page.waitForFunction(() => "rv" in window);
    const failures = await page.evaluate(async (visuals: Visual[]) => {
      const m = (window as unknown as { rv: unknown }).rv as { mount: (c: HTMLElement, v: Visual, o: object) => { goTo(n: number, o: { animate: boolean }): void; destroy(): void; viz: { on(e: string, h: (x: Error) => void): void } } };
      const out: string[] = [];
      const container = document.getElementById("visual") as HTMLElement;
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      for (const visual of visuals) {
        const name = String((visual.data as Record<string, unknown>)["title"]);
        try {
          const mounted = m.mount(container, visual, { theme: "dark" });
          mounted.viz.on("error", (error: Error) => out.push(`${name}: error event ${error.message}`));
          await wait(20);
          for (let k = 0; k < visual.steps.length; k++) {
            mounted.goTo(k, { animate: k % 2 === 0 });
            await wait(60);
          }
          mounted.goTo(-1, { animate: false });
          mounted.goTo(visual.steps.length - 1, { animate: true });
          await wait(60);
          if (container.innerHTML.includes("NaN")) out.push(`${name}: NaN in the picture`);
          mounted.destroy();
          if (container.children.length > 0) out.push(`${name}: destroy left elements`);
        } catch (error) {
          out.push(`${name}: threw ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`);
        }
      }
      return out;
    }, VISUALS.slice(0, 40));
    await browser.close();
    expect([...failures, ...consoleErrors]).toEqual([]);
  });
});
