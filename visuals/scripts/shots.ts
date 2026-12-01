import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright";
import { harness, serve } from "./serve.js";
import { TEMPLATES } from "../src/templates/index.js";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, "shots");
const WIDTH = 1280;
const HEIGHT = 720;
// Phone-width containers (the picture review's S3 and the core's player at 390 px): the examples and the
// model-written fixtures at the end of every step, light theme, as <name>/<W>x<H>-<step>-light-end.png.
const NARROW: [number, number][] = [
  [390, 700],
  [390, 300],
];
const NARROW_SOURCES = ["", "model-", "stress-tree-"];
const MOMENTS: [string, number | null][] = [
  ["25", 0.25],
  ["50", 0.5],
  ["75", 0.75],
  ["end", null],
];

interface Target {
  name: string;
  input: unknown;
  steps: number[];
}

const SOURCES: [string, string][] = [
  ["examples", ""],
  ["test/fixtures/model-written", "model-"],
  ["test/fixtures/review-picture", "stress-"],
  ["test/fixtures/sequence", "stress-sequence-"],
  ["test/fixtures/pipeline", "stress-pipeline-"],
  ["test/fixtures/table", "stress-"],
  ["test/fixtures/states", "stress-states-"],
  ["test/fixtures/graph-walk", "stress-graph-walk-"],
  ["test/fixtures/anatomy", "stress-anatomy-"],
  ["test/fixtures/formula", "stress-formula-"],
  ["test/fixtures/tree", "stress-tree-"],
  ["test/fixtures/range", "stress-range-"],
  ["test/fixtures/threshold-rails", "stress-threshold-rails-"],
  ["test/fixtures/ruler", "stress-ruler-"],
  ["test/fixtures/branch-map", "stress-branch-map-"],
];

async function targets(only: string | undefined): Promise<Target[]> {
  const files: [string, string, string][] = [];
  for (const [dir, prefix] of SOURCES) {
    for (const file of (await readdir(join(ROOT, dir))).filter((f) => f.endsWith(".json")).sort()) files.push([dir, file, `${prefix}${file.replace(/\.json$/, "")}`]);
  }
  for (const run of (await readdir(join(ROOT, "gen", "runs")).catch(() => [] as string[])).sort()) {
    const base = join("gen", "runs", run);
    const dirs = await readdir(join(ROOT, base)).catch(() => [] as string[]);
    const picks = [...(dirs.includes("latest") ? ["latest"] : []), ...dirs.filter((d) => d.startsWith("review2-copy"))];
    for (const pick of picks) {
      const visuals = join(base, pick, "visuals");
      for (const visual of (await readdir(join(ROOT, visuals)).catch(() => [] as string[])).sort()) {
        const file = join(visuals, visual, "final.scene.json");
        const text = await readFile(join(ROOT, file), "utf8").catch(() => null);
        if (text === null || (JSON.parse(text) as { template?: string }).template !== "flow") continue;
        files.push([join(visuals, visual), "final.scene.json", `gen-${run}-${visual}`]);
      }
    }
  }
  const out: Target[] = [];
  for (const [dir, file, name] of files) {
    if (only && !name.includes(only)) continue;
    const input = JSON.parse(await readFile(join(ROOT, dir, file), "utf8")) as Record<string, unknown>;
    const scenes = Array.isArray(input["scenes"]) ? (input["scenes"] as Record<string, unknown>[]) : [input];
    const flat: number[] = [];
    let index = 0;
    for (const scene of scenes) {
      const count = Array.isArray(scene["steps"]) ? (scene["steps"] as unknown[]).length : 0;
      if (TEMPLATES.has(String(scene["template"]))) for (let i = 0; i < count; i++) flat.push(index + i);
      index += count;
    }
    const allDrawn = scenes.every((scene) => TEMPLATES.has(String(scene["template"])));
    if (allDrawn) out.push({ name, input, steps: [-1, ...flat] });
    else if (flat.length > 0) out.push({ name, input, steps: flat });
  }
  return out;
}

async function shoot(page: Page, target: Target, theme: "light" | "dark", narrow: [number, number] | null = null): Promise<number> {
  await page.evaluate(
    ({ input, theme }) => {
      const w = window as unknown as { viz?: { destroy(): void }; lib: { createViz: (el: HTMLElement, input: unknown, o: object) => unknown } };
      w.viz?.destroy();
      w.viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, input, { theme, motion: "full", step: -1 }) as { destroy(): void };
    },
    { input: target.input, theme },
  );
  let count = 0;
  for (const step of target.steps) {
    const minMs = await page.evaluate((n) => {
      const viz = (window as unknown as { viz: { steps: { minMs: number }[] } }).viz;
      return n >= 0 ? (viz.steps[n]?.minMs ?? 0) : 0;
    }, step);
    for (const [moment, fraction] of MOMENTS) {
      if (step < 0 && fraction !== null) continue;
      if (narrow && fraction !== null) continue;
      await page.evaluate(
        ({ n, ms }) => {
          (window as unknown as { viz: { seek(n: number, ms: number): void } }).viz.seek(n, ms);
        },
        { n: step, ms: fraction === null ? minMs : Math.round(minMs * fraction) },
      );
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const label = step < 0 ? "start" : String(step);
      const prefix = narrow ? `${String(narrow[0])}x${String(narrow[1])}-` : "";
      await page.screenshot({ path: join(OUT, target.name, `${prefix}${label}-${theme}-${moment}.png`) });
      count++;
    }
  }
  return count;
}

async function main(): Promise<void> {
  const only = process.argv[2];
  if (!only) await rm(OUT, { recursive: true, force: true });
  const pages: Record<string, string> = { "/harness.html": harness(WIDTH, HEIGHT) };
  for (const [w, h] of NARROW) pages[`/harness-${String(w)}x${String(h)}.html`] = harness(w, h);
  const server = await serve(ROOT, pages);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(`${server.url}/harness.html`);
  await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
  let total = 0;
  const list = await targets(only);
  for (const target of list) {
    await mkdir(join(OUT, target.name), { recursive: true });
    for (const theme of ["light", "dark"] as const) total += await shoot(page, target, theme);
    console.log(`${target.name}: done`);
  }
  const narrowTargets = list.filter((t) => NARROW_SOURCES.some((p) => (p === "" ? !/^(model|stress|gen)-/.test(t.name) : t.name.startsWith(p))));
  for (const size of NARROW) {
    const narrowPage = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
    narrowPage.on("pageerror", (error) => errors.push(error.message));
    narrowPage.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await narrowPage.goto(`${server.url}/harness-${String(size[0])}x${String(size[1])}.html`);
    await narrowPage.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
    for (const target of narrowTargets) total += await shoot(narrowPage, target, "light", size);
    await narrowPage.close();
    console.log(`${String(size[0])}x${String(size[1])}: ${String(narrowTargets.length)} scenes done`);
  }
  await browser.close();
  await server.close();
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  }
  console.log(`${String(total)} screenshots in ${OUT}`);
}

await main();
