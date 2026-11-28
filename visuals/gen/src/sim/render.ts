import { existsSync, statSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import type { Browser, BrowserType } from "playwright";
import type { Scene, Visual } from "../types.js";
import { errorMessage, visualsRoot, within as withinTime } from "../util.js";

export type Theme = "light" | "dark";

export interface StepAction {
  id: string;
  kind: string;
  targets: string[];
  start: number;
  duration: number;
}

export const MIN_LABEL_PX = 11;

export interface ShotSet {
  theme: Theme;
  mid?: string;
  end: string;
}

export interface Readability {
  theme: Theme;
  scale: number | null;
  minLabelPx: number | null;
  labelsFound: boolean;
  minTextPx: number | null;
  texts: number;
}

export interface StepRender {
  index: number;
  minMs: number;
  title: string | null;
  say: string | null;
  part: string | null;
  actions: StepAction[];
  shots: ShotSet[];
  readability?: Readability[];
}

export interface VisualRender {
  id: string;
  ok: boolean;
  error?: string;
  start: { theme: Theme; file: string }[];
  steps: StepRender[];
  consoleErrors: string[];
  pageErrors: string[];
  vizErrors: string[];
  mount: { ok: boolean; error?: string; note?: string } | null;
}

export interface RenderResult {
  status: "rendered" | "skipped" | "failed";
  reason?: string;
  library?: { path: string; bytes: number; modified: string };
  themes: Theme[];
  size: { width: number; height: number };
  visuals: VisualRender[];
  ms: number;
}

export interface RenderItem {
  id: string;
  scene: Scene;
  visual: Visual | null;
  mountNote?: string;
}

export interface RenderOptions {
  outDir: string;
  library?: string;
  themes?: Theme[];
  width?: number;
  height?: number;
  log?: (line: string) => void;
}

const ORIGIN = "http://recapp-sim.local";

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8"><title>recapp visuals simulator</title>
<style>html,body{margin:0;padding:0;background:#ffffff}body[data-theme="dark"]{background:#111111}#stage{position:relative;overflow:hidden}</style>
</head><body><div id="stage"></div><script type="module" src="/sim.js"></script></body></html>`;

export const PAGE_SCRIPT = `
const state = { viz: null, errors: [] };
const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))));
const describe = (error) => {
  if (error && Array.isArray(error.issues)) return String(error.message) + " " + JSON.stringify(error.issues).slice(0, 3000);
  return String((error && (error.stack || error.message)) || error);
};
let lib = null;
try {
  lib = await import("/visuals.js");
} catch (error) {
  window.__simLoadError = describe(error);
}
const stage = () => document.getElementById("stage");
window.__sim = {
  async setup(scene, theme, width, height) {
    const element = stage();
    element.style.width = width + "px";
    element.style.height = height + "px";
    element.innerHTML = "";
    document.body.dataset.theme = theme;
    state.errors = [];
    if (!lib || typeof lib.createViz !== "function") return { ok: false, error: "visuals.js does not export createViz" };
    try {
      state.viz = lib.createViz(element, scene, { theme, step: -1, interactive: false, motion: "full" });
    } catch (error) {
      return { ok: false, error: describe(error) };
    }
    if (typeof state.viz.on === "function") state.viz.on("error", (error) => state.errors.push(describe(error)));
    await state.viz.ready;
    await frames();
    const steps = state.viz.steps.map((step) => ({
      index: step.index,
      minMs: step.minMs,
      title: step.title ?? null,
      say: step.say ?? null,
      part: step.part ?? null,
      actions: (step.actions || []).map((action) => ({ id: action.id, kind: action.kind, targets: action.targets, start: action.start, duration: action.duration })),
    }));
    return { ok: true, steps };
  },
  async seek(step, ms) {
    try {
      state.viz.seek(step, ms);
    } catch (error) {
      return describe(error);
    }
    await frames();
    return null;
  },
  async teardown() {
    if (state.viz) state.viz.destroy();
    state.viz = null;
    await frames();
  },
  async mountCheck(visual, theme, count) {
    if (!lib || typeof lib.mount !== "function") return { ok: true, note: "not checked: this build of visuals.js does not export mount yet" };
    try {
      const mounted = lib.mount(stage(), visual, { theme, fullLength: true });
      for (let step = -1; step < count; step++) mounted.goTo(step, { animate: false });
      await frames();
      for (let step = count - 1; step >= -1; step--) mounted.goTo(step, { animate: false });
      await frames();
      mounted.destroy();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: describe(error) };
    }
  },
  errors() {
    return state.errors.slice();
  },
  measure() {
    const element = stage();
    const frame = element.getBoundingClientRect();
    const shown = (text) => {
      const box = text.getBoundingClientRect();
      if (!(text.textContent || "").trim() || box.width === 0 || box.bottom < frame.top || box.top > frame.bottom || box.right < frame.left || box.left > frame.right) return false;
      let opacity = 1;
      for (let node = text; node && node !== element; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity || 1);
      return opacity >= 0.2;
    };
    const size = (text) => parseFloat(getComputedStyle(text).fontSize) * (text.getScreenCTM() ? text.getScreenCTM().a : 1);
    const texts = [...element.querySelectorAll("text")].filter(shown);
    const labels = [...element.querySelectorAll("text.rv-label, .rv-label text")].filter(shown);
    const scales = texts.map((text) => (text.getScreenCTM() ? text.getScreenCTM().a : 1)).sort((a, b) => a - b);
    const sizes = texts.map(size).sort((a, b) => a - b);
    const labelSizes = labels.map(size).sort((a, b) => a - b);
    return {
      scale: scales.length ? scales[Math.floor(scales.length / 2)] : null,
      minLabelPx: labelSizes.length ? labelSizes[0] : sizes.length ? sizes[0] : null,
      labelsFound: labelSizes.length > 0,
      minTextPx: sizes.length ? sizes[0] : null,
      texts: texts.length,
    };
  },
};
window.__simReady = true;
`;

export function defaultLibrary(): string {
  return join(visualsRoot(), "dist", "visuals.js");
}

export const PAGE_TIMEOUT_MS = { setup: 60_000, seek: 15_000, measure: 15_000, mount: 60_000 };

export function within<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  return withinTime(work, ms, what, "; the page may be stuck in visuals.js");
}

function call(name: string, args: unknown[]): string {
  return `window.__sim.${name}(${args.map((arg) => JSON.stringify(arg)).join(", ")})`;
}

interface SetupAnswer {
  ok: boolean;
  error?: string;
  steps?: Omit<StepRender, "shots">[];
}

export async function renderVisuals(items: RenderItem[], options: RenderOptions): Promise<RenderResult> {
  const started = Date.now();
  const themes = options.themes ?? ["light"];
  const size = { width: options.width ?? 1280, height: options.height ?? 720 };
  const library = options.library ?? defaultLibrary();
  const base = { themes, size, visuals: [] as VisualRender[] };
  if (!existsSync(library)) {
    return { ...base, status: "skipped", reason: `${library} does not exist yet, so nothing was drawn. Build the library (npm run build in visuals/) and run the simulator again with --from render.`, ms: Date.now() - started };
  }
  const info = statSync(library);
  const libraryInfo = { path: library, bytes: info.size, modified: info.mtime.toISOString() };
  let chromium: BrowserType;
  try {
    chromium = (await import("playwright")).chromium;
  } catch (error) {
    return { ...base, status: "skipped", reason: `Playwright could not be loaded: ${errorMessage(error)}`, library: libraryInfo, ms: Date.now() - started };
  }
  let browser: Browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (error) {
    return { ...base, status: "skipped", reason: `Chromium could not start (run npm run browser in visuals/gen): ${errorMessage(error).split("\n")[0]}`, library: libraryInfo, ms: Date.now() - started };
  }
  const libraryCode = await readFile(library, "utf8");
  const visuals: VisualRender[] = [];
  try {
    for (const item of items) {
      const result: VisualRender = { id: item.id, ok: true, start: [], steps: [], consoleErrors: [], pageErrors: [], vizErrors: [], mount: null };
      for (const theme of themes) {
        const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
        page.on("console", (message) => {
          if (message.type() === "error") result.consoleErrors.push(`[${theme}] ${message.text()}`);
        });
        page.on("pageerror", (error) => result.pageErrors.push(`[${theme}] ${error.message}`));
        await page.route(`${ORIGIN}/**`, async (route) => {
          const path = new URL(route.request().url()).pathname;
          if (path === "/" || path === "/index.html") await route.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
          else if (path === "/sim.js") await route.fulfill({ contentType: "text/javascript; charset=utf-8", body: PAGE_SCRIPT });
          else if (path === "/visuals.js") await route.fulfill({ contentType: "text/javascript; charset=utf-8", body: libraryCode });
          else await route.fulfill({ status: 404, body: "" });
        });
        try {
          await page.goto(`${ORIGIN}/index.html`);
          await page.waitForFunction("window.__simReady === true", undefined, { timeout: 20_000 });
          const loadError = await page.evaluate("window.__simLoadError || null");
          if (loadError) throw new Error(`visuals.js failed to load: ${String(loadError)}`);
          const setup = (await within(page.evaluate(call("setup", [item.scene, theme, size.width, size.height])), PAGE_TIMEOUT_MS.setup, "createViz and viz.ready")) as SetupAnswer;
          if (!setup.ok || !setup.steps) throw new Error(setup.error ?? "createViz failed");
          const stage = page.locator("#stage");
          const shot = async (name: string): Promise<string> => {
            const file = join(options.outDir, "shots", item.id, theme, `${name}.png`);
            await mkdir(dirname(file), { recursive: true });
            await stage.screenshot({ path: file });
            return relative(options.outDir, file);
          };
          result.start.push({ theme, file: await shot("start") });
          for (const step of setup.steps) {
            let entry = result.steps.find((existing) => existing.index === step.index);
            if (!entry) {
              entry = { ...step, shots: [] };
              result.steps.push(entry);
            }
            const label = `step-${String(step.index).padStart(2, "0")}`;
            const set: ShotSet = { theme, end: "" };
            if (step.minMs > 0) {
              const failed = (await within(page.evaluate(call("seek", [step.index, step.minMs / 2])), PAGE_TIMEOUT_MS.seek, `seek(${step.index}, ${step.minMs / 2})`)) as string | null;
              if (failed) throw new Error(`seek(${step.index}, ${step.minMs / 2}) threw: ${failed}`);
              set.mid = await shot(`${label}-mid`);
            }
            const failed = (await within(page.evaluate(call("seek", [step.index, step.minMs])), PAGE_TIMEOUT_MS.seek, `seek(${step.index}, ${step.minMs})`)) as string | null;
            if (failed) throw new Error(`seek(${step.index}, ${step.minMs}) threw: ${failed}`);
            set.end = await shot(`${label}-end`);
            entry.shots.push(set);
            const measured = (await within(page.evaluate(call("measure", [])), PAGE_TIMEOUT_MS.measure, "measuring the labels")) as Omit<Readability, "theme">;
            const round = (value: number | null): number | null => (value === null ? null : Math.round(value * 100) / 100);
            (entry.readability ??= []).push({ theme, scale: round(measured.scale), minLabelPx: round(measured.minLabelPx), labelsFound: measured.labelsFound, minTextPx: round(measured.minTextPx), texts: measured.texts });
          }
          result.vizErrors.push(...((await within(page.evaluate(call("errors", [])), PAGE_TIMEOUT_MS.measure, "reading the library's errors")) as string[]).map((error) => `[${theme}] ${error}`));
          await within(page.evaluate(call("teardown", [])), PAGE_TIMEOUT_MS.measure, "viz.destroy");
          if (item.mountNote) result.mount = { ok: true, note: item.mountNote };
          else if (item.visual) {
            const mount = (await within(page.evaluate(call("mountCheck", [item.visual, theme, setup.steps.length])), PAGE_TIMEOUT_MS.mount, "mount and goTo over every step")) as { ok: boolean; error?: string; note?: string };
            if (!result.mount || !mount.ok) result.mount = mount;
          }
        } catch (error) {
          result.ok = false;
          result.error = `[${theme}] ${errorMessage(error)}`;
        } finally {
          await page.close();
        }
        options.log?.(`render ${item.id} (${theme}): ${result.ok ? `${result.steps.length} steps` : result.error}`);
      }
      if (result.consoleErrors.length > 0 || result.pageErrors.length > 0 || result.vizErrors.length > 0 || (result.mount && !result.mount.ok)) result.ok = false;
      visuals.push(result);
    }
  } finally {
    await browser.close();
  }
  return { ...base, visuals, status: "rendered", library: libraryInfo, ms: Date.now() - started };
}
