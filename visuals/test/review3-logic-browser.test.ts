import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { validateVisual } from "../src/delivery.js";

const ROOT = new URL("../", import.meta.url);
const DIST = readFileSync(fileURLToPath(new URL("dist/visuals.js", ROOT)), "utf8");
const GUIDE = readFileSync(fileURLToPath(new URL("INTEGRATION.md", ROOT)), "utf8");
const SLOW = { timeout: 120000 };

function htmlBlock(): string {
  const match = /```html\n([\s\S]*?)```/.exec(GUIDE);
  if (!match?.[1]) throw new Error("INTEGRATION.md has no html block");
  return match[1];
}

function exampleVisual(): unknown {
  const block = htmlBlock();
  const match = /const visual = (\{[\s\S]*?\n {2}\});/.exec(block);
  if (!match?.[1]) throw new Error("no visual in the html block");
  return new Function(`return ${match[1]};`)() as unknown;
}

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(body: string): Promise<{ page: Page; requests: string[]; problems: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const requests: string[] = [];
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    requests.push(url.href);
    if (url.host !== "visuals.test") return route.abort();
    if (url.pathname === "/visuals/dist/visuals.js") return route.fulfill({ body: DIST, contentType: "text/javascript" });
    if (url.pathname === "/index.html") return route.fulfill({ body: `<!doctype html><html><head><meta charset="utf-8"></head><body>${body}</body></html>`, contentType: "text/html" });
    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://visuals.test/index.html");
  return { page, requests, problems };
}

async function shown(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((sel) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll(sel)) {
      let product = 1;
      let hidden = false;
      for (let node: Element | null = el; node; node = node.parentElement) {
        if (node.getAttribute("visibility") === "hidden") hidden = true;
        const opacity = node.getAttribute("opacity");
        if (opacity !== null) product *= Number(opacity);
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") hidden = true;
      }
      if (!hidden && product > 0.01) out.push(`${(el.textContent ?? "").trim()}@${product.toFixed(2)}`);
    }
    return out;
  }, selector);
}

describe("review 3: the example of INTEGRATION.md, run as written in Chromium (section 12)", () => {
  it("its visual passes validateVisual without warnings", () => {
    const result = validateVisual(exampleVisual());
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("mounts at step -1, plays a show beat within 900 ms with repeats at rate 1, seeks, goes back, and leaves nothing on destroy", SLOW, async () => {
    const { page, requests, problems } = await open(htmlBlock());
    await page.waitForFunction(() => typeof (window as unknown as { onShowBeat?: unknown }).onShowBeat === "function");
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.querySelectorAll('.rv-root[data-theme="dark"]').length)).toBe(1);
    const labels = (await page.evaluate(() => document.getElementById("visual")?.textContent ?? "")).replace(/\s+/g, " ");
    expect(labels).toContain("Web shop");
    expect(labels).toContain("Orders API");
    expect(await shown(page, ".rv-packet")).toEqual([]);

    await page.evaluate(() => (window as unknown as { onShowBeat: (n: number) => void }).onShowBeat(0));
    await page.waitForTimeout(450);
    expect((await shown(page, ".rv-packet")).length).toBe(1);
    await page.waitForTimeout(600);
    expect(await shown(page, ".rv-packet")).toEqual([]);
    await page.waitForTimeout(1800);
    expect((await shown(page, ".rv-packet")).length).toBe(1);

    await page.evaluate(() => (window as unknown as { onShowBeat: (n: number) => void }).onShowBeat(1));
    await page.waitForTimeout(1000);
    expect((await page.evaluate(() => document.getElementById("visual")?.textContent ?? "")).includes("+1 row")).toBe(true);

    await page.evaluate(() => (window as unknown as { onSeek: (n: number) => void }).onSeek(3));
    await page.waitForTimeout(200);
    const dimmed = await page.evaluate(() => [...document.querySelectorAll("[opacity]")].filter((el) => el.getAttribute("opacity") === "0.35").map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()));
    expect(dimmed.some((text) => text.includes("Postgres"))).toBe(true);

    await page.evaluate(() => (window as unknown as { onShowBeat: (n: number) => void }).onShowBeat(2));
    await page.waitForTimeout(1000);
    const after = await page.evaluate(() => [...document.querySelectorAll("[opacity]")].filter((el) => el.getAttribute("opacity") === "0.35").map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()));
    expect(after.some((text) => text.includes("Orders API"))).toBe(true);

    await page.evaluate(() => (window as unknown as { onClose: () => void }).onClose());
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.getElementById("visual")?.children.length)).toBe(0);
    expect(await page.evaluate(() => document.querySelectorAll("style").length)).toBe(0);
    expect(requests.filter((url) => !url.startsWith("http://visuals.test/"))).toEqual([]);
    expect(requests.map((url) => new URL(url).pathname).sort()).toEqual(["/index.html", "/visuals/dist/visuals.js"]);
    expect(problems).toEqual([]);
    await page.close();
  });

  it("markup in the visual's text is drawn as text, never as elements", SLOW, async () => {
    const { page, problems } = await open('<div id="visual" style="width: 960px; height: 540px"></div><script type="module">import * as m from "/visuals/dist/visuals.js"; window.rv = m;</script>');
    await page.waitForFunction(() => "rv" in window);
    const result = await page.evaluate(async () => {
      const rv = (window as unknown as { rv: { mount: (c: HTMLElement, v: unknown, o: object) => { goTo(n: number, o: { animate: boolean }): void; destroy(): void } } }).rv;
      const visual = {
        template: "flow",
        data: { title: "<b>T</b>", nodes: [{ id: "a", kind: "service", label: '<img src="x" onerror="window.hit=1">' }, { id: "b", kind: "database", label: "</text><script>window.hit=2</script>" }], edges: [{ from: "a", to: "b", label: "<svg onload=window.hit=3>" }] },
        steps: [{ title: "<i>t</i>", callout: [{ at: "a", text: "<b>c</b>" }], send: [{ path: ["a", "b"], label: "<u>p</u>" }] }, {}, {}, {}],
      };
      const mounted = rv.mount(document.getElementById("visual") as HTMLElement, visual, { theme: "light" });
      mounted.goTo(0, { animate: true });
      await new Promise((resolve) => setTimeout(resolve, 700));
      const injected = document.querySelectorAll("#visual img, #visual script, #visual b, #visual i, #visual u, #visual svg svg").length;
      mounted.destroy();
      return { injected, hit: (window as unknown as { hit?: number }).hit ?? null };
    });
    expect(result).toEqual({ injected: 0, hit: null });
    expect(problems).toEqual([]);
    await page.close();
  });
});

describe("review 3: what leaves, in a real browser, the way the core mounts and seeks (3.8, section 12)", () => {
  it("after goTo(n, { animate: false }) to a step with no actions, the title and callout of the step before are gone", SLOW, async () => {
    const { page, problems } = await open('<div id="visual" style="width: 960px; height: 540px"></div><script type="module">import * as m from "/visuals/dist/visuals.js"; window.rv = m;</script>');
    await page.waitForFunction(() => "rv" in window);
    await page.evaluate(() => {
      const rv = (window as unknown as { rv: { mount: (c: HTMLElement, v: unknown, o: object) => unknown } }).rv;
      const visual = {
        template: "flow",
        data: { title: "Leave", nodes: [{ id: "a", kind: "service", label: "Service A" }, { id: "b", kind: "database", label: "Store B" }], edges: [{ from: "a", to: "b" }] },
        steps: [{ title: "The title of step one", callout: [{ at: "a", text: "A callout of step one" }] }, { say: "Nothing new is drawn." }, {}, {}],
      };
      (window as unknown as { mounted: unknown }).mounted = rv.mount(document.getElementById("visual") as HTMLElement, visual, { theme: "light", fullLength: true });
    });
    const goTo = (n: number) => page.evaluate((step) => (window as unknown as { mounted: { goTo(n: number, o: { animate: boolean }): void } }).mounted.goTo(step, { animate: false }), n);
    await goTo(0);
    await page.waitForTimeout(600);
    expect((await shown(page, ".rv-title-text")).length).toBe(1);
    await goTo(1);
    await page.waitForTimeout(1500);
    const titles = await shown(page, ".rv-title-text");
    const notes = await shown(page, ".rv-note-text");
    await page.close();
    expect(problems).toEqual([]);
    expect({ titles, notes }).toEqual({ titles: [], notes: [] });
  });
});

describe("review 3: the size budget against the real text measure (3.9, section 13)", () => {
  it("every flow scene that passes the budget is drawn with its smallest label at 11 px or more at all, in 1280 by 720", SLOW, async () => {
    const inputs: { name: string; input: unknown }[] = [];
    for (const folder of ["examples", "test/fixtures/model-written", "test/fixtures/review-picture"]) {
      for (const file of readdirSync(new URL(folder, ROOT)).filter((f) => f.endsWith(".json")).sort()) {
        const input = JSON.parse(readFileSync(new URL(`${folder}/${file}`, ROOT), "utf8")) as { template?: string };
        if (input.template !== "flow") continue;
        const result = validateScene(input);
        if (result.ok && !result.warnings.some((w) => w.message.includes("label sizes"))) inputs.push({ name: `${folder}/${file}`, input });
      }
    }
    expect(inputs.length).toBeGreaterThan(10);
    const { page, problems } = await open('<div id="visual" style="width: 1280px; height: 720px"></div><script type="module">import * as m from "/visuals/dist/visuals.js"; window.rv = m;</script>');
    await page.waitForFunction(() => "rv" in window);
    const drawn = await page.evaluate(async (list) => {
      const rv = (window as unknown as { rv: { createViz: (c: HTMLElement, s: unknown, o: object) => { destroy(): void } } }).rv;
      const container = document.getElementById("visual") as HTMLElement;
      const out: { name: string; px: number }[] = [];
      for (const { name, input } of list) {
        const viz = rv.createViz(container, input, { step: -1, theme: "light" });
        await new Promise((resolve) => setTimeout(resolve, 50));
        const transform = container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
        const match = /scale\(([-\d.e]+)/.exec(transform);
        out.push({ name, px: Math.round(Math.min(match ? Number(match[1]) : 1, 1.35) * 13 * 1000) / 1000 });
        viz.destroy();
      }
      return out;
    }, inputs);
    await page.close();
    expect(problems).toEqual([]);
    expect(drawn.filter((d) => d.px < 11)).toEqual([]);
  });
});
