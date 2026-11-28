import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { serve } from "./serve.js";

const ROOT = resolve(import.meta.dirname, "..");
const dir = process.argv[2];
const lib = process.argv[3] ?? "/dist/visuals.js";
const rate = Number(process.argv[4] ?? "1");
if (!dir) throw new Error("usage: tsx scripts/mount-ahead.ts <dir of visual json> [lib url] [cpu rate]");
const PAGE = `<!doctype html><html><body style="margin:0"><div id="stage"></div><script type="module">import * as lib from "${lib}"; window.lib = lib; window.ready = true;</script></body></html>`;

const server = await serve(ROOT, { "/ahead.html": PAGE });
const browser = await chromium.launch();
for (const file of (await readdir(dir)).filter((f) => f.endsWith(".json")).sort()) {
  const visual = JSON.parse(await readFile(join(dir, file), "utf8")) as unknown;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript("window.__name = (fn) => fn;");
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`${server.url}/ahead.html`);
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
  if (rate !== 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  const rows: { validate: number; ahead: number; revealScript: number; revealToSecondFrame: number }[] = [];
  for (let i = 0; i < 5; i++) {
    rows.push(await page.evaluate(async (visual) => {
      const w = window as unknown as { lib: Record<string, (...a: unknown[]) => unknown> };
      const frame = () => new Promise<number>((done) => requestAnimationFrame(() => done(performance.now())));
      const stage = document.createElement("div");
      stage.style.cssText = "width:1100px;height:620px;visibility:hidden";
      (document.getElementById("stage") as HTMLElement).replaceChildren(stage);
      const t0 = performance.now();
      (w.lib.validateVisual as (...a: unknown[]) => unknown)(visual);
      const validated = performance.now();
      const mounted = (w.lib.mount as (...a: unknown[]) => unknown)(stage, visual, { theme: "light" }) as { goTo(n: number, o: object): void; destroy(): void };
      const ahead = performance.now() - validated;
      await frame();
      await frame();
      await new Promise((r) => setTimeout(r, 100));
      const t1 = performance.now();
      stage.style.visibility = "visible";
      mounted.goTo(0, { animate: true });
      const script = performance.now() - t1;
      await frame();
      const first = (await frame()) - t1;
      mounted.destroy();
      return { validate: validated - t0, ahead, revealScript: script, revealToSecondFrame: first };
    }, visual));
  }
  const med = (k: keyof (typeof rows)[number]): string => ([...rows.map((r) => r[k])].sort((a, b) => a - b)[2] ?? 0).toFixed(1);
  console.log(`x${String(rate)} ${file.padEnd(18)} validate ${med("validate")}  mount ahead ${med("ahead")}  reveal script ${med("revealScript")}  reveal to 2nd frame ${med("revealToSecondFrame")}`);
  await page.close();
}
await browser.close();
await server.close();
