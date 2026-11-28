import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toVisual } from "../src/forms.js";
import { runPipeline } from "../src/pipeline.js";
import { PAGE_TIMEOUT_MS, renderVisuals, within } from "../src/sim/render.js";
import { mountNote, renderRun, writeReport } from "../src/sim/simulate.js";
import type { Scene } from "../src/types.js";
import { packageRoot, readJson } from "../src/util.js";
import { standInValidator } from "../src/validator.js";
import { OBJECTS, STEPS, ScriptedModel, OUTLINE_VISUAL, CHECK_FULL, sampleContext, sampleRepo, tempDir } from "./helpers.js";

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

function scene(title: string): Scene {
  return { version: 1, id: "main", template: "flow", ...OBJECTS, title, steps: STEPS.steps };
}

describe("render without a library build", () => {
  it("gives up on work that does not finish in time", async () => {
    await expect(within(new Promise(() => {}), 50, "a page call")).rejects.toThrow("a page call did not finish within 0 s");
    await expect(within(Promise.resolve(3), 50, "a page call")).resolves.toBe(3);
  });

  it("degrades to a report without pictures and says why", async () => {
    const outDir = await tempDir();
    const result = await renderVisuals([{ id: "main", scene: scene("A"), visual: null }], { outDir, library: join(outDir, "missing.js") });
    expect(result.status).toBe("skipped");
    expect(result.reason).toContain("missing.js does not exist yet");
    expect(result.visuals).toEqual([]);
  });
});

describe.skipIf(!browser)("render in headless Chromium", () => {
  it("takes the start picture, the middle and the end of every step, and runs mount over all steps", async () => {
    const outDir = await tempDir();
    const item = scene("Orders");
    const result = await renderVisuals([{ id: "main", scene: item, visual: toVisual(item) }], { outDir, library: stub, themes: ["light", "dark"] });
    expect(result.status).toBe("rendered");
    const visual = result.visuals[0];
    expect(visual?.ok).toBe(true);
    expect(visual?.mount).toEqual({ ok: true });
    expect(visual?.start.map((start) => start.file)).toEqual(["shots/main/light/start.png", "shots/main/dark/start.png"]);
    expect(visual?.steps.map((step) => step.minMs)).toEqual([800, 1200, 1200, 800]);
    expect(visual?.steps[1]?.shots).toEqual([
      { theme: "light", mid: "shots/main/light/step-01-mid.png", end: "shots/main/light/step-01-end.png" },
      { theme: "dark", mid: "shots/main/dark/step-01-mid.png", end: "shots/main/dark/step-01-end.png" },
    ]);
    for (const file of [visual?.steps[3]?.shots[0]?.end, visual?.steps[3]?.shots[0]?.mid, visual?.start[1]?.file]) expect(existsSync(join(outDir, file ?? "none"))).toBe(true);
  });

  it("fails a page that never becomes ready with a clear error instead of hanging", async () => {
    const previous = PAGE_TIMEOUT_MS.setup;
    PAGE_TIMEOUT_MS.setup = 1500;
    try {
      const result = await renderVisuals([{ id: "stuck", scene: scene("HANG"), visual: null }], { outDir: await tempDir(), library: stub });
      expect(result.visuals[0]?.ok).toBe(false);
      expect(result.visuals[0]?.error).toContain("createViz and viz.ready did not finish within 2 s");
    } finally {
      PAGE_TIMEOUT_MS.setup = previous;
    }
  });

  it("does not run mount for a visual whose template the build does not draw, and says why", async () => {
    const item = scene("Orders");
    const note = mountNote({ coreReady: false, coreIssues: [{ path: "template", message: 'The template "table" is not drawn by this build of the library.' }] });
    expect(note).toContain('not checked: The template "table" is not drawn');
    expect(mountNote({ coreReady: false, coreIssues: [{ path: "data.nodes[0].kind", message: "unknown kind" }] })).toBeNull();
    expect(mountNote({ coreReady: true, coreIssues: [] })).toBeNull();
    const result = await renderVisuals([{ id: "main", scene: item, visual: toVisual(item), mountNote: note ?? "" }], { outDir: await tempDir(), library: stub });
    expect(result.visuals[0]?.ok).toBe(true);
    expect(result.visuals[0]?.mount).toEqual({ ok: true, note });
  });

  it("notes a build without mount instead of failing it", async () => {
    const outDir = await tempDir();
    const library = join(outDir, "no-mount.js");
    await writeFile(library, (await readFile(stub, "utf8")).replace("export function mount", "function mount"));
    const item = scene("Orders");
    const result = await renderVisuals([{ id: "main", scene: item, visual: toVisual(item) }], { outDir, library });
    expect(result.visuals[0]?.ok).toBe(true);
    expect(result.visuals[0]?.mount).toEqual({ ok: true, note: "not checked: this build of visuals.js does not export mount yet" });
  });

  it("records console errors, thrown errors and a failing createViz", async () => {
    const outDir = await tempDir();
    const loud = scene("CONSOLE");
    const thrower = scene("THROW");
    const broken = { ...scene("broken"), steps: "none" } as unknown as Scene;
    const result = await renderVisuals(
      [
        { id: "loud", scene: loud, visual: null },
        { id: "thrower", scene: thrower, visual: null },
        { id: "broken", scene: broken, visual: null },
      ],
      { outDir, library: stub },
    );
    const [first, second, third] = result.visuals;
    expect(first?.ok).toBe(false);
    expect(first?.consoleErrors.join()).toContain("stub console error on purpose");
    expect(second?.ok).toBe(false);
    expect(second?.pageErrors.join()).toContain("stub failure on purpose");
    expect(third?.ok).toBe(false);
    expect(third?.error).toContain("Invalid scene");
  });

  it("gives a non-zero exit code when a visual is invalid or the page throws, and zero when all is well", async () => {
    const make = async (title: string, validator = standInValidator) => {
      const runDir = await tempDir();
      const model = new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" }, "objects/main": { ...OBJECTS, title }, "steps/main": STEPS, "check/main": CHECK_FULL });
      await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator });
      await renderRun(runDir, { library: stub, validator: "stand-in" });
      return writeReport(runDir, null, { validator: "stand-in" });
    };
    const good = await make("Orders");
    expect(good.exitCode).toBe(0);
    expect(good.problems).toEqual([]);
    expect(existsSync(good.reportHtml ?? "")).toBe(true);
    expect(existsSync(good.reportMarkdown ?? "")).toBe(true);
    const html = await import("node:fs/promises").then((fs) => fs.readFile(good.reportHtml ?? "", "utf8"));
    expect(html).toContain("data:image/png;base64,");
    const throws = await make("THROW");
    expect(throws.exitCode).toBe(1);
    expect(throws.problems.join()).toContain("threw on the page");
    const runDir = await tempDir();
    const model = new ScriptedModel({ outline: { visuals: [OUTLINE_VISUAL], skipped: "" }, "objects/main": { ...OBJECTS, nodes: [{ id: "api", kind: "disk", label: "API" }] }, "steps/main": { steps: [{ say: "x" }] }, "repair/main/1": { fixed: {}, changes: [] }, "repair/main/2": { fixed: {}, changes: [] }, "repair/main/3": { fixed: {}, changes: [] } });
    await runPipeline({ runDir, model, context: sampleContext(await sampleRepo()), validator: standInValidator });
    const invalid = await writeReport(runDir, null, { validator: "stand-in" });
    expect(invalid.exitCode).toBe(1);
    expect(invalid.problems.join()).toMatch(/Visual main (is invalid after 3 repair rounds|was not produced)/);
    const result = await readJson<{ ok: boolean }>(join(runDir, "result.json"));
    expect(result.ok).toBe(false);
  });
});
