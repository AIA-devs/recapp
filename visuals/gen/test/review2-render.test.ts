import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { toVisual } from "../src/forms.js";
import { PAGE_TIMEOUT_MS, renderVisuals } from "../src/sim/render.js";
import type { Scene } from "../src/types.js";
import { packageRoot } from "../src/util.js";
import { OBJECTS, STEPS, tempDir } from "./helpers.js";

const stub = join(packageRoot(), "test", "fixtures", "stub-visuals.js");

async function chromiumWorks(): Promise<boolean> {
  try {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true });
    await browser.close();
    return true;
  } catch {
    return false;
  }
}

const browser = await chromiumWorks();
const saved = { ...PAGE_TIMEOUT_MS };

afterEach(() => {
  Object.assign(PAGE_TIMEOUT_MS, saved);
});

function scene(title: string): Scene {
  return { version: 1, id: title.toLowerCase(), template: "flow", ...OBJECTS, title, steps: STEPS.steps };
}

async function spinningLibrary(): Promise<string> {
  const code = await readFile(stub, "utf8");
  const spinning = code
    .replace("seek(n, ms) {", 'seek(n, ms) {\n      if (String(scene.title).includes("SPIN") && n === 1) { for (;;) {} }')
    .replace("const result = validateScene(scene);", 'const result = validateScene(scene);\n  if (String(scene.title).includes("FREEZE")) { for (;;) {} }');
  const file = join(await tempDir("visuals-gen-review2-lib-"), "spinning-visuals.js");
  await writeFile(file, spinning);
  return file;
}

describe.skipIf(!browser)("review 2: a page call that never returns", () => {
  it("gives up on a seek that never returns, and still draws the next visual", async () => {
    Object.assign(PAGE_TIMEOUT_MS, { setup: 3_000, seek: 3_000, measure: 3_000, mount: 3_000 });
    const library = await spinningLibrary();
    const items = [scene("SPIN"), scene("Calm")].map((item) => ({ id: item.id as string, scene: item, visual: toVisual(item) }));
    const started = Date.now();
    const result = await renderVisuals(items, { outDir: await tempDir(), library, themes: ["light"] });
    const seconds = (Date.now() - started) / 1000;
    expect(result.visuals[0]?.ok).toBe(false);
    expect(result.visuals[0]?.error).toMatch(/did not finish within/);
    expect(result.visuals[1]?.ok).toBe(true);
    expect(result.visuals[1]?.steps).toHaveLength(STEPS.steps.length);
    expect(seconds).toBeLessThan(40);
  }, 120_000);

  it("gives up on a createViz that never returns", async () => {
    Object.assign(PAGE_TIMEOUT_MS, { setup: 3_000, seek: 3_000, measure: 3_000, mount: 3_000 });
    const library = await spinningLibrary();
    const items = [scene("FREEZE")].map((item) => ({ id: item.id as string, scene: item, visual: toVisual(item) }));
    const started = Date.now();
    const result = await renderVisuals(items, { outDir: await tempDir(), library, themes: ["light", "dark"] });
    const seconds = (Date.now() - started) / 1000;
    expect(result.visuals[0]?.ok).toBe(false);
    expect(result.visuals[0]?.error).toMatch(/did not finish within/);
    expect(seconds).toBeLessThan(40);
  }, 120_000);
});
