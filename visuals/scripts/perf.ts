import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { generateScene } from "./generate.js";
import { harness, serve } from "./serve.js";

const ROOT = resolve(import.meta.dirname, "..");
const WIDTH = 1280;
const HEIGHT = 720;
const PLAY_MS = 12000;

function stats(values: number[]): { p50: number; p95: number; max: number; mean: number } {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  return { p50: at(0.5), p95: at(0.95), max: sorted[sorted.length - 1] ?? 0, mean: values.reduce((a, b) => a + b, 0) / Math.max(1, values.length) };
}

interface Target {
  name: string;
  scene: unknown;
}

async function targets(): Promise<Target[]> {
  const out: Target[] = [{ name: "generated 30 nodes, 60 edges, 8 groups", scene: generateScene({ nodes: 30, edges: 60, groups: 8, seed: 4242, direction: "right", steps: 10 }) }];
  for (const file of ["test/fixtures/review-picture/dense-30x60-right.json", "test/fixtures/review-picture/dense-30x60-down.json", "test/fixtures/review-picture/inner-8-depth2-right.json", "examples/flow-order-emails.json"]) {
    out.push({ name: file, scene: JSON.parse(await readFile(join(ROOT, file), "utf8")) as unknown });
  }
  return out;
}

async function main(): Promise<void> {
  const server = await serve(ROOT, { "/harness.html": harness(WIDTH, HEIGHT) });
  const browser = await chromium.launch();
  let failed = false;
  const only = process.argv[2];
  for (const target of (await targets()).filter((t) => !only || t.name.includes(only))) {
  const scene = target.scene;
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.addInitScript("window.__name = (fn) => fn;");
  await page.goto(`${server.url}/harness.html`);
  await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
  const result = await page.evaluate(
    async ({ scene, playMs }) => {
      type A = { kind: string; start: number; duration: number };
      type V = { setStep(n: number, o?: object): Promise<unknown>; seek(n: number, ms: number): void; steps: { minMs: number; actions: A[] }[]; ready: Promise<void>; resume(): void };
      const lib = (window as unknown as { lib: { createViz: (el: HTMLElement, input: unknown, o: object) => V } }).lib;
      const stage = document.getElementById("stage") as HTMLElement;
      const callbackCost: number[] = [];
      const native = window.requestAnimationFrame.bind(window);
      let measuring = false;
      window.requestAnimationFrame = (callback: FrameRequestCallback) =>
        native((time) => {
          const start = performance.now();
          callback(time);
          if (measuring) callbackCost.push(performance.now() - start);
        });
      const created = performance.now();
      const viz = lib.createViz(stage, scene, { theme: "light", motion: "full", step: 0 });
      const createMs = performance.now() - created;
      await viz.ready;
      const frameCost: number[] = [];
      for (let step = 0; step < viz.steps.length; step++) {
        const run = (viz.steps[step]?.minMs ?? 0) + 3000;
        for (let t = 0; t <= run; t += 1000 / 60) {
          const start = performance.now();
          viz.seek(step, t);
          frameCost.push(performance.now() - start);
        }
      }
      const intervals: number[] = [];
      const moving: boolean[] = [];
      const fading: boolean[] = [];
      let last = 0;
      let stop = false;
      let stepStart = 0;
      let current = 0;
      const sample = (now: number) => {
        if (last) {
          intervals.push(now - last);
          const t = now - stepStart;
          const running = (kinds: string[]) => (viz.steps[current]?.actions ?? []).some((a) => kinds.includes(a.kind) && t >= a.start && t <= a.start + a.duration);
          moving.push(running(["camera", "open"]));
          fading.push(running(["focus"]));
        }
        last = now;
        if (!stop) native(sample);
      };
      void viz.setStep(0, { animate: false });
      measuring = true;
      native(sample);
      const began = performance.now();
      let step = 0;
      while (performance.now() - began < playMs) {
        step = (step + 1) % viz.steps.length;
        current = step;
        stepStart = performance.now();
        await viz.setStep(step, { animate: true });
      }
      stop = true;
      measuring = false;
      return { createMs, frameCost, callbackCost, intervals, moving, fading, steps: viz.steps.length };
    },
    { scene: scene as Record<string, unknown>, playMs: PLAY_MS },
  );
  await page.close();
  const cost = stats(result.frameCost);
  const live = stats(result.callbackCost);
  const gaps = stats(result.intervals);
  const total = result.intervals.reduce((a, b) => a + b, 0);
  const fps = result.intervals.length / (total / 1000);
  const dropped = result.intervals.filter((v) => v > 25).length;
  const share = (flags: boolean[]) => {
    const list = result.intervals.filter((_, i) => flags[i]);
    const over = list.filter((v) => v > 25).length;
    return { count: list.length, over, fps: list.length / (list.reduce((a, b) => a + b, 0) / 1000 || 1) };
  };
  const camera = share(result.moving);
  const focus = share(result.fading);
  console.log(`${target.name}: ${String(result.steps)} steps, ${String(WIDTH)}x${String(HEIGHT)}.`);
  console.log(`  Creation (validation, layout, DOM): ${result.createMs.toFixed(1)} ms.`);
  console.log(`  Frame cost (frame function and DOM update), ${String(result.frameCost.length)} frames: mean ${cost.mean.toFixed(2)} ms, p95 ${cost.p95.toFixed(2)} ms, max ${cost.max.toFixed(2)} ms.`);
  console.log(`  Library frame callbacks during playback: mean ${live.mean.toFixed(2)} ms, p95 ${live.p95.toFixed(2)} ms, max ${live.max.toFixed(2)} ms.`);
  console.log(`  Playback ${String(PLAY_MS / 1000)} s: ${fps.toFixed(1)} fps, interval p95 ${gaps.p95.toFixed(1)} ms, max ${gaps.max.toFixed(1)} ms, ${String(dropped)} of ${String(result.intervals.length)} frames over 25 ms.`);
  for (const [what, m] of [["camera moves and opening", camera], ["focus fades", focus]] as const) {
    console.log(`  During ${what}: ${m.fps.toFixed(1)} fps, ${String(m.over)} of ${String(m.count)} frames over 25 ms (${(m.count > 0 ? (100 * m.over) / m.count : 0).toFixed(1)} %).`);
  }
  if (fps < 58 || live.p95 > 8) failed = true;
  }
  await browser.close();
  await server.close();
  if (failed) {
    console.error("Below the 60 fps target on at least one scene.");
    process.exitCode = 1;
  }
}

await main();
