import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { serve } from "./serve.js";

const ROOT = resolve(import.meta.dirname, "..");
const file = process.argv[2];
const lib = process.argv[3] ?? "/dist-plain/visuals.js";
const out = process.argv[4];
if (!file) throw new Error("usage: tsx scripts/mount-profile.ts <visual.json> [lib url] [out.cpuprofile]");
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}#stage{width:1100px;height:620px}</style></head>
<body><div id="stage"></div><script type="module">import * as lib from "${lib}"; window.lib = lib; window.ready = true;</script></body></html>`;

interface Node { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }
interface Profile { nodes: Node[]; samples: number[]; timeDeltas: number[] }

const visual = JSON.parse(await readFile(file, "utf8")) as unknown;
const server = await serve(ROOT, { "/mount.html": PAGE });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript("window.__name = (fn) => fn;");
const cdp = await page.context().newCDPSession(page);
await page.goto(`${server.url}/mount.html`);
await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
const mountAll = (n: number) => page.evaluate(({ visual, n }) => {
  const w = window as unknown as { lib: Record<string, (...a: unknown[]) => unknown> };
  const host = document.getElementById("stage") as HTMLElement;
  for (let i = 0; i < n; i++) {
    const stage = document.createElement("div");
    stage.style.cssText = "width:1100px;height:620px";
    host.appendChild(stage);
    const m = (w.lib.mount as (...a: unknown[]) => unknown)(stage, JSON.parse(JSON.stringify(visual)), { theme: "light" }) as { destroy(): void };
    m.destroy();
    stage.remove();
  }
}, { visual, n });
await mountAll(3);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 250 });
await cdp.send("Profiler.start");
await mountAll(20);
const { profile } = (await cdp.send("Profiler.stop")) as unknown as { profile: Profile };
if (out) await writeFile(out, JSON.stringify(profile));
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map<number, number>();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const self = new Map<string, number>();
const incl = new Map<string, number>();
let total = 0;
profile.samples.forEach((id, i) => {
  const dt = (profile.timeDeltas[i] ?? 0) / 1000 / 20;
  const leaf = byId.get(id) as Node;
  const name = (n: Node) => `${n.callFrame.functionName || "(anon)"}:${String(n.callFrame.lineNumber)}`;
  if (["(idle)", "(program)", "(root)"].includes(leaf.callFrame.functionName)) return;
  total += dt;
  self.set(name(leaf), (self.get(name(leaf)) ?? 0) + dt);
  const seen = new Set<string>();
  let at: number | undefined = id;
  while (at !== undefined) {
    const node = byId.get(at) as Node;
    const k = name(node);
    if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) ?? 0) + dt); }
    at = parent.get(at);
  }
});
const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(2).padStart(7)}  ${k}`).join("\n");
console.log(`per mount busy ${total.toFixed(1)} ms\n-- inclusive --\n${top(incl, 45)}\n-- self --\n${top(self, 25)}`);
await browser.close();
await server.close();
