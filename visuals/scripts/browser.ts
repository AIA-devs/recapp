import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright";
import { harness, serve } from "./serve.js";
import { shopScene } from "../test/selection-fixtures.js";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, "shots", "browser");
const WIDTH = 1280;
const HEIGHT = 720;

const MOUNT_ONLY = `<!doctype html>
<html><head><meta charset="utf-8"><title>mount only</title>
<style>html,body{margin:0}#visual{width:960px;height:540px}</style></head>
<body><div id="visual"></div>
<script type="module">
import { mount } from "/dist/visuals.js";
const scene = await (await fetch("/examples/flow-order-emails.json")).json();
const { template, steps, version, ...data } = scene;
const container = document.getElementById("visual");
const pictures = [];
const mounted = mount(container, { template, data, steps }, { theme: "dark" });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
await wait(100);
pictures.push(container.innerHTML.length);
for (let n = 0; n < steps.length; n++) {
  mounted.goTo(n, { animate: true });
  await wait(950);
  pictures.push(container.querySelector("svg").innerHTML);
}
mounted.goTo(1, { animate: false });
await wait(50);
pictures.push(container.querySelector("svg").innerHTML);
mounted.destroy();
let threw = false;
try { mounted.goTo(0, { animate: false }); } catch { threw = true; }
window.result = { steps: steps.length, distinct: new Set(pictures.slice(1)).size, empty: container.children.length === 0, threw };
</script></body></html>`;

const SEEK = `<!doctype html>
<html><head><meta charset="utf-8"><title>seek</title>
<style>html,body{margin:0}#own,#lib{width:${String(WIDTH)}px;height:${String(HEIGHT)}px}</style></head>
<body><div id="lib"></div><div id="own"></div>
<script type="module">
const queue = [];
let clock = 0;
const realFrame = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = (callback) => { queue.push(callback); return queue.length; };
window.cancelAnimationFrame = () => {};
const lib = await import("/dist/visuals.js");
const input = await (await fetch("/examples/flow-order-emails.json")).json();
const numbers = (text) => (text.match(/-?[\\d.]+/g) ?? []).map(Number);
const normal = (el) => {
  const svg = el.querySelector("svg").cloneNode(true);
  const world = svg.querySelector(".rv-world");
  let [x, y, k] = numbers(world.getAttribute("transform") ?? "");
  k = k ?? 1;
  const back = svg.querySelector(".rv-back");
  let [bx, by] = numbers(back?.getAttribute("transform") ?? "0 0");
  const layer = numbers(el.querySelector("svg").style.transform ?? "");
  if (layer.length >= 3) {
    const [dx, dy, r] = layer;
    x = dx + r * x;
    y = dy + r * y;
    k = r * k;
  }
  back?.removeAttribute("transform");
  world.removeAttribute("transform");
  svg.querySelector(".rv-hud")?.removeAttribute("transform");
  for (const pattern of svg.querySelectorAll("pattern")) pattern.removeAttribute("patternTransform");
  return { html: svg.innerHTML.replace(/rv\\d+s/g, "rv#s"), camera: [x, y, k, bx ?? 0, by ?? 0] };
};
const same = (a, b) => a.html === b.html && a.camera.every((v, i) => Math.abs(v - b.camera[i]) < 0.05);
const played = lib.createViz(document.getElementById("lib"), input, { theme: "light", motion: "full", step: -1 });
const pump = (dt) => { clock += dt; const due = queue.splice(0); for (const callback of due) callback(clock); };
pump(16);
const own = lib.createViz(document.getElementById("own"), input, { theme: "light", motion: "full", step: -1 });
pump(16);
window.compare = (n, dt, count) => {
  played.setStep(n);
  let differ = 0;
  let first = null;
  for (let k = 0; k < count; k++) {
    pump(dt);
    const library = normal(document.getElementById("lib"));
    own.seek(n, k * dt);
    const seeking = normal(document.getElementById("own"));
    if (!same(library, seeking)) {
      differ++;
      if (first === null) {
        let i = 0;
        while (i < library.html.length && library.html[i] === seeking.html[i]) i++;
        first = JSON.stringify({ t: k * dt, a: library.camera, b: seeking.camera, at: library.html.slice(Math.max(0, i - 160), i + 120), bt: seeking.html.slice(Math.max(0, i - 160), i + 120) });
      }
    }
  }
  return { compared: count, differ, first };
};
window.ownClock = (n, ms) => new Promise((done) => {
  const start = performance.now();
  const frame = () => {
    const t = performance.now() - start;
    own.seek(n, t);
    if (t < ms) realFrame(frame); else done(own.paused);
  };
  realFrame(frame);
});
window.ready = true;
</script></body></html>`;

let failures = 0;
let passes = 0;

function check(name: string, ok: boolean, detail = ""): void {
  if (ok) passes++;
  else {
    failures++;
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  }
}

type Box = { x: number; y: number };

async function centre(page: Page, selector: string): Promise<Box> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function start(page: Page, input: unknown, step: number, theme: "light" | "dark" = "light"): Promise<void> {
  await page.evaluate(
    ({ input, step, theme }) => {
      const w = window as unknown as { viz?: { destroy(): void; on(e: string, h: (p: unknown) => void): void }; lib: { createViz: (el: HTMLElement, input: unknown, o: object) => unknown }; events: string[] };
      w.viz?.destroy();
      w.events = [];
      const viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, input, { theme, motion: "full", step }) as { destroy(): void; on(e: string, h: (p: unknown) => void): void };
      viz.on("interact", (p) => w.events.push((p as { kind: string }).kind));
      w.viz = viz;
    },
    { input, step, theme },
  );
  await page.waitForTimeout(150);
}

async function selection(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const viz = (window as unknown as { viz: { getSelection(): { items: { id: string }[] } | null } }).viz;
    return viz.getSelection()?.items.map((item) => item.id) ?? [];
  });
}

async function events(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { events: string[] }).events.splice(0));
}

async function openPath(page: Page): Promise<string[] | null> {
  return page.evaluate(() => (window as unknown as { viz: { getSelection(): { openPath: string[] } | null } }).viz.getSelection()?.openPath ?? null);
}

async function transform(page: Page): Promise<string> {
  return page.evaluate(() => document.querySelector("#stage .rv-world")?.getAttribute("transform") ?? "");
}

async function interaction(page: Page): Promise<void> {
  const scene = shopScene();
  await start(page, scene, 1);
  const empty = { x: 30, y: HEIGHT - 30 };
  await page.mouse.click((await centre(page, '[data-id="db"]')).x, (await centre(page, '[data-id="db"]')).y);
  check("click selects a node", JSON.stringify(await selection(page)) === '["db"]', JSON.stringify(await selection(page)));
  check("click fires interact select", JSON.stringify(await events(page)) === '["select"]');
  const label = await centre(page, '.rv-edge[data-id="web->api"] .rv-edge-label');
  await page.keyboard.down("Shift");
  await page.mouse.click(label.x, label.y);
  await page.keyboard.up("Shift");
  check("shift-click on an edge label adds the edge", JSON.stringify(await selection(page)) === '["db","web->api"]', JSON.stringify(await selection(page)));
  await page.mouse.click(empty.x, empty.y);
  check("click on empty space clears", (await selection(page)).length === 0);
  await events(page);

  const before = await transform(page);
  await page.mouse.move(empty.x, empty.y);
  await page.mouse.down();
  await page.mouse.move(empty.x + 60, empty.y - 30, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(50);
  check("drag pans", (await transform(page)) !== before);
  check("drag fires interact pan once", JSON.stringify(await events(page)) === '["pan"]');

  const db = await centre(page, '[data-id="db"]');
  await page.mouse.move(db.x, db.y);
  const zoomBefore = await transform(page);
  await page.mouse.wheel(0, 240);
  await page.waitForTimeout(80);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(80);
  check("wheel zooms", (await transform(page)) !== zoomBefore);
  check("wheel fires interact zoom once per gesture", JSON.stringify(await events(page)) === '["zoom"]');
  const stillDb = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-id]")?.getAttribute("data-id") ?? null, db);
  check("zoom keeps the point under the pointer", stillDb === "db", String(stillDb));

  await page.evaluate(() => (window as unknown as { viz: { setStep(n: number): Promise<unknown> } }).viz.setStep(1));
  await page.waitForTimeout(500);
  check("setStep(viz.step) returns to the step's camera", (await transform(page)) === before, `${await transform(page)} vs ${before}`);

  await page.mouse.click(empty.x, empty.y);
  await page.waitForTimeout(450);
  await events(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  check("Tab and Enter select from the keyboard", JSON.stringify(await selection(page)) === '["web"]', JSON.stringify(await selection(page)));
  await page.keyboard.press("Escape");
  check("Escape clears", (await selection(page)).length === 0);
  check("keyboard gestures fire interact select", JSON.stringify(await events(page)) === '["select","select"]', JSON.stringify(await events(page)));

  const api = await centre(page, '[data-id="api"]');
  await page.mouse.click(api.x, api.y);
  await page.waitForTimeout(600);
  check("a click enters a node with an inside", JSON.stringify(await openPath(page)) === '["api"]', JSON.stringify(await openPath(page)));
  check("entering fires interact open once", JSON.stringify(await events(page)) === '["open"]', JSON.stringify(await events(page)));
  const handler = await centre(page, '[data-id="handler"]');
  await page.mouse.click(handler.x, handler.y);
  check("an inner object of a node opened by the viewer can be selected", JSON.stringify(await selection(page)) === '["handler"]', JSON.stringify(await selection(page)));
  await page.waitForTimeout(450);
  await mkdir(OUT, { recursive: true });
  await page.screenshot({ path: join(OUT, "opened-by-viewer.png") });
  const back = await centre(page, ".rv-back circle");
  await page.mouse.click(back.x, back.y);
  await page.waitForTimeout(600);
  const handlerDrawn = () =>
    page.evaluate(() => {
      const el = document.querySelector('#stage [data-id="handler"]');
      return el ? getComputedStyle(el).visibility !== "hidden" && el.closest('[visibility="hidden"]') === null : false;
    });
  check("the back control closes the node", !(await handlerDrawn()));
  check("the back control fires interact open", JSON.stringify(await events(page)) === '["select","open"]', "");
  await page.mouse.dblclick(api.x, api.y);
  await page.waitForTimeout(600);
  check("a double-click on a node with an inside enters it, one gesture", JSON.stringify(await events(page)) === '["open"]', "");
  check("the second click of that double-click selects nothing inside", JSON.stringify(await selection(page)) === '["api"]', JSON.stringify(await selection(page)));
  await page.mouse.dblclick(empty.x + 1200, 40);
  await page.waitForTimeout(600);
  check("double-click on empty space goes back", !(await handlerDrawn()) && (await selection(page)).length === 0, JSON.stringify(await selection(page)));
  check("its first click clears at once, the second goes back", JSON.stringify(await events(page)) === '["select","open"]', "");

  await page.evaluate(() => (window as unknown as { viz: { setStep(n: number): Promise<unknown> } }).viz.setStep(2));
  await page.waitForTimeout(1200);
  await page.keyboard.down("Shift");
  await page.mouse.move(4, 4);
  await page.mouse.down();
  await page.mouse.move(WIDTH - 4, HEIGHT - 4, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  const rect = await selection(page);
  check("a rectangle selects the inner objects of an open node", rect.includes("handler") && rect.includes("validate") && rect.includes("handler->validate"), JSON.stringify(rect));
}

async function signs(page: Page): Promise<void> {
  const combos = shopScene();
  const steps = combos["steps"] as Record<string, unknown>[];
  steps[1] = { ...steps[1], focus: ["web"], set: { db: { status: "error", badge: "+1 row" }, "api->db": { status: "error" } }, mark: { db: "changed", "api->db": "changed" } };
  for (const theme of ["light", "dark"] as const) {
    await start(page, combos, 1, theme);
    await page.evaluate(() => {
      const viz = (window as unknown as { viz: { select(ids: string[]): unknown; point(ids: string[], o: object): unknown } }).viz;
      viz.select(["db", "api->db", "backend"]);
      viz.point(["api"], { text: "The agent points here" });
    });
    const web = await centre(page, '[data-id="web"]');
    await page.mouse.move(web.x, web.y);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(OUT, `signs-${theme}.png`) });
    await page.evaluate(() => {
      const viz = (window as unknown as { viz: { point(ids: string[], o: object): unknown; select(ids: string[]): unknown } }).viz;
      viz.select(["web"]);
      viz.point(["web->api"], { text: "This request" });
    });
    await page.waitForTimeout(100);
    await page.screenshot({ path: join(OUT, `signs-lines-${theme}.png`) });
  }
}

async function mountOnly(base: string, browser: Awaited<ReturnType<typeof chromium.launch>>): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(`${base}/mount-only.html`);
  await page.waitForFunction(() => (window as unknown as { result?: unknown }).result !== undefined, null, { timeout: 30000 });
  const result = await page.evaluate(() => (window as unknown as { result: { steps: number; distinct: number; empty: boolean; threw: boolean } }).result);
  check("a page with only mount, goTo and destroy plays every step", result.distinct >= result.steps, JSON.stringify(result));
  check("destroy empties the container and goTo throws after it", result.empty && result.threw, JSON.stringify(result));
  check("the mount-only page has no errors", errors.length === 0, errors.join("; "));
  await page.close();
}

async function seekFrames(base: string, browser: Awaited<ReturnType<typeof chromium.launch>>): Promise<void> {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT * 2 } });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(`${base}/seek.html`);
  try {
    await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true, null, { timeout: 20000, polling: 100 });
  } catch {
    check("the seek page starts", false, errors.join("; "));
    await page.close();
    return;
  }
  const steps = JSON.parse(await readFile(join(ROOT, "examples", "flow-order-emails.json"), "utf8")) as { steps: unknown[] };
  let compared = 0;
  let differ = 0;
  const firsts: string[] = [];
  for (let n = 0; n < steps.steps.length; n++) {
    const result = await page.evaluate((n) => (window as unknown as { compare(n: number, dt: number, count: number): { compared: number; differ: number; first: number | null } }).compare(n, 70, 90), n);
    compared += result.compared;
    differ += result.differ;
    if (result.first !== null) firsts.push(`step ${String(n)} at ${String(result.first)} ms`);
  }
  check("seek from the page's own clock draws the same frames as the library's playback", differ === 0, `${String(differ)} of ${String(compared)} frames differ, first: ${firsts.join(", ")}`);
  const paused = await page.evaluate(() => (window as unknown as { ownClock(n: number, ms: number): Promise<boolean> }).ownClock(3, 1500));
  check("a page driving only through seek keeps the library's clock stopped", paused);
  check("the seek page has no errors", errors.length === 0, errors.join("; "));
  await page.close();
}

async function main(): Promise<void> {
  const server = await serve(ROOT, { "/harness.html": harness(WIDTH, HEIGHT), "/mount-only.html": MOUNT_ONLY, "/seek.html": SEEK });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(`${server.url}/harness.html`);
    await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
    await interaction(page);
    await signs(page);
    check("the interaction page has no errors", errors.length === 0, errors.join("; "));
    await page.close();
    await mountOnly(server.url, browser);
    await seekFrames(server.url, browser);
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(`${String(passes)} passed, ${String(failures)} failed; screenshots in ${OUT}`);
  if (failures > 0) process.exitCode = 1;
}

await main();
