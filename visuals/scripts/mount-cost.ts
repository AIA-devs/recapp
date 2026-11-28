import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type CDPSession, type Page } from "playwright";
import { serve } from "./serve.js";

const ROOT = resolve(import.meta.dirname, "..");
const dir = process.argv[2];
const libs = (process.argv[3] ?? "/dist/visuals.js").split(",");
const runs = Number(process.argv[4] ?? "7");
const out = process.argv[5];
if (!dir) throw new Error("usage: tsx scripts/mount-cost.ts <dir of visual json> [lib url] [runs] [out.json]");

const page = (lib: string): string => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#777}#stage{width:1100px;height:620px}</style></head>
<body><div id="stage"></div><script type="module">import * as lib from "${lib}"; window.lib = lib; window.ready = true;</script></body></html>`;

interface Node { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[]; hitCount?: number }
interface Profile { nodes: Node[]; samples: number[]; timeDeltas: number[]; startTime: number; endTime: number }

const BUCKETS: [string, RegExp][] = [
  ["validate", /^(validateVisual|validateScene|validateSceneWith|validateOne|safeParse|_parse|parse|reportZodIssues|check\w*)$/],
  ["measure", /^(getComputedTextLength|measureText|width)$/],
  ["layout", /^(layout\w*|layered\w*|place\w*|route\w*|order\w*|rank\w*|wrap|widest|fit\w*|crossings?\w*)$/i],
  ["frame", /^(tick|drawNow|render)$/],
  ["build", /^(createView|constructor|make|setAttr|appendChild|createElementNS|setAttribute|build\w*|draw\w*)$/],
];

function buckets(profile: Profile): Record<string, number> {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map<number, number>();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const total: Record<string, number> = {};
  const cache = new Map<number, string>();
  const classify = (id: number): string => {
    const known = cache.get(id);
    if (known) return known;
    let at: number | undefined = id;
    let result = "other";
    const names: string[] = [];
    while (at !== undefined) {
      const node = byId.get(at);
      if (!node) break;
      names.push(node.callFrame.functionName);
      at = parent.get(at);
    }
    if (names[0] === "(garbage collector)") result = "gc";
    else if (names[0] === "(program)" || names[0] === "(idle)" || names[0] === "(root)") result = "idle";
    else {
      for (const [bucket, re] of BUCKETS) {
        if (bucket === "measure" && re.test(names[0] ?? "") && (names[0] === "getComputedTextLength" || names[0] === "measureText")) { result = bucket; break; }
      }
      if (result === "other") {
        for (const name of names) {
          const hit = BUCKETS.find(([b, re]) => b !== "measure" && re.test(name));
          if (hit) { result = hit[0]; break; }
        }
      }
    }
    cache.set(id, result);
    return result;
  };
  profile.samples.forEach((id, i) => {
    const b = classify(id);
    total[b] = (total[b] ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000;
  });
  return total;
}

async function measure(cdp: CDPSession, page: Page, visual: unknown, profile: boolean) {
  if (profile) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
    await cdp.send("Profiler.start");
  }
  const timing = await page.evaluate(async (visual) => {
    const w = window as unknown as { lib: Record<string, (...a: unknown[]) => unknown> };
    const host = document.getElementById("stage") as HTMLElement;
    host.innerHTML = "";
    const stage = document.createElement("div");
    stage.style.cssText = "width:1100px;height:620px";
    host.appendChild(stage);
    let textMs = 0;
    let textCalls = 0;
    const proto = SVGTextContentElement.prototype;
    const original = proto.getComputedTextLength;
    proto.getComputedTextLength = function (this: SVGTextContentElement) {
      const s = performance.now();
      const v = original.call(this);
      textMs += performance.now() - s;
      textCalls++;
      return v;
    };
    const tasks: number[] = [];
    const observer = new PerformanceObserver((list) => { for (const e of list.getEntries()) tasks.push(e.duration); });
    observer.observe({ type: "longtask", buffered: false });
    const copy = () => JSON.parse(JSON.stringify(visual)) as unknown;
    const v1 = copy();
    const s0 = performance.now();
    (w.lib.validateVisual as (...a: unknown[]) => unknown)(v1);
    const validateMs = performance.now() - s0;
    const v2 = copy();
    const s1 = performance.now();
    const mounted = (w.lib.mount as (...a: unknown[]) => unknown)(stage, v2, { theme: "light" }) as { goTo(n: number, o: object): void; destroy(): void; viz: { steps: unknown[] } };
    const mountMs = performance.now() - s1;
    const textInMount = textMs;
    const textCallsInMount = textCalls;
    const s2 = performance.now();
    mounted.goTo(0, { animate: true });
    const goToMs = performance.now() - s2;
    const frameStart = performance.now();
    let firstFrameMs = 0;
    await new Promise<void>((done) => requestAnimationFrame(() => { const a = performance.now(); requestAnimationFrame(() => { firstFrameMs = performance.now() - a; done(); }); }));
    const frameTotal = performance.now() - frameStart;
    await new Promise((r) => setTimeout(r, 200));
    observer.disconnect();
    proto.getComputedTextLength = original;
    const steps = mounted.viz.steps.length;
    const nodes = stage.querySelectorAll("*").length;
    mounted.destroy();
    stage.innerHTML = "";
    const s3 = performance.now();
    const again = (w.lib.mount as (...a: unknown[]) => unknown)(stage, v2, { theme: "light" }) as { destroy(): void };
    const remountMs = performance.now() - s3;
    again.destroy();
    return { validateMs, mountMs, remountMs, textInMount, textCallsInMount, goToMs, firstFrameMs, frameTotal, longTasks: tasks, steps, nodes };
  }, visual);
  let breakdown: Record<string, number> | null = null;
  if (profile) {
    const { profile: p } = (await cdp.send("Profiler.stop")) as unknown as { profile: Profile };
    breakdown = buckets(p);
    await cdp.send("Profiler.disable");
  }
  return { ...timing, breakdown };
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

async function main(): Promise<void> {
  const files = (await readdir(dir as string)).filter((f) => f.endsWith(".json")).sort();
  const server = await serve(ROOT, Object.fromEntries(libs.map((lib, i) => [`/mount${String(i)}.html`, page(lib)])));
  const browser = await chromium.launch();
  const report: Record<string, unknown> = {};
  for (const rate of [1, 4]) {
    for (const file of files) for (const [index, lib] of libs.entries()) {
      const visual = JSON.parse(await readFile(join(dir as string, file), "utf8")) as unknown;
      const tab = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await tab.addInitScript("window.__name = (fn) => fn;");
      const cdp = await tab.context().newCDPSession(tab);
      await tab.goto(`${server.url}/mount${String(index)}.html`);
      await tab.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
      if (rate !== 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      for (let i = 0; i < 2; i++) await measure(cdp, tab, visual, false);
      const samples = [];
      for (let i = 0; i < runs; i++) samples.push(await measure(cdp, tab, visual, false));
      const prof = await measure(cdp, tab, visual, true);
      await cdp.send("Performance.enable");
      const counts: Record<string, number>[] = [];
      for (let i = 0; i < runs; i++) {
        const metric = async () => Object.fromEntries(((await cdp.send("Performance.getMetrics")) as { metrics: { name: string; value: number }[] }).metrics.map((m) => [m.name, m.value]));
        await tab.evaluate(() => { const host = document.getElementById("stage") as HTMLElement; host.innerHTML = ""; });
        const a = await metric();
        await tab.evaluate((visual) => {
          const w = window as unknown as { lib: Record<string, (...a: unknown[]) => unknown>; kept?: unknown };
          const stage = document.createElement("div");
          stage.style.cssText = "width:1100px;height:620px";
          (document.getElementById("stage") as HTMLElement).appendChild(stage);
          w.kept = (w.lib.mount as (...a: unknown[]) => unknown)(stage, JSON.parse(JSON.stringify(visual)), { theme: "light" });
        }, visual);
        const b = await metric();
        counts.push({ layouts: (b["LayoutCount"] ?? 0) - (a["LayoutCount"] ?? 0), styles: (b["RecalcStyleCount"] ?? 0) - (a["RecalcStyleCount"] ?? 0), cpu: ((b["ThreadTime"] ?? 0) - (a["ThreadTime"] ?? 0)) * 1000 });
        await tab.evaluate(() => (window as unknown as { kept: { destroy(): void } }).kept.destroy());
      }
      await tab.close();
      const row = {
        validate: median(samples.map((s) => s.validateMs)),
        mount: median(samples.map((s) => s.mountMs)),
        text: median(samples.map((s) => s.textInMount)),
        textCalls: (samples[0] ?? { textCallsInMount: 0, nodes: 0 }).textCallsInMount,
        remount: median(samples.map((s) => s.remountMs)),
        goTo: median(samples.map((s) => s.goToMs)),
        firstFrame: median(samples.map((s) => s.firstFrameMs)),
        longestTask: median(samples.map((s) => Math.max(0, ...s.longTasks))),
        nodes: (samples[0] ?? { textCallsInMount: 0, nodes: 0 }).nodes,
        layouts: median(counts.map((c) => c["layouts"] ?? 0)),
        styles: median(counts.map((c) => c["styles"] ?? 0)),
        cpu: median(counts.map((c) => c["cpu"] ?? 0)),
        profile: Object.fromEntries(Object.entries(prof.breakdown ?? {}).filter(([k]) => k !== "idle").map(([k, v]) => [k, Math.round(v * 10) / 10])),
      };
      report[`${lib} ${file} x${String(rate)}`] = row;
      const f = (n: number) => n.toFixed(1).padStart(6);
      console.log(`${`x${String(rate)} ${file} ${lib.split("/").slice(-2, -1).join("")}`.padEnd(32)} validate${f(row.validate)} mount${f(row.mount)} remount${f(row.remount)} text${f(row.text)} (${String(row.textCalls)} calls) goTo${f(row.goTo)} frame${f(row.firstFrame)} longest${f(row.longestTask)} layouts ${String(row.layouts)} styles ${String(row.styles)} cpu${f(row.cpu)} | ${JSON.stringify(row.profile)}`);
    }
  }
  if (out) await writeFile(out, JSON.stringify(report, null, 2));
  await browser.close();
  await server.close();
}

await main();
