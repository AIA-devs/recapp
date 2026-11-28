// Review V4 of the sequence template, round 1: the delivered bundle in a real browser, with real fonts.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import type { Json } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);
const DIST = readFileSync(fileURLToPath(new URL("dist/visuals.js", ROOT)), "utf8");
const SLOW = { timeout: 120000 };

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-sequence/${name}.json`, ROOT), "utf8")) as Json;
}

interface Text {
  text: string;
  cls: string;
  size: number;
  box: { x: number; y: number; width: number; height: number };
}

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(width: number, height: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/visuals.js") return route.fulfill({ body: DIST, contentType: "text/javascript" });
    if (url.pathname === "/index.html")
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}#stage{width:${String(width)}px;height:${String(height)}px}</style></head><body><div id="stage"></div><script type="module">import * as lib from "/visuals.js"; window.lib = lib; window.ready = true;</script></body></html>`,
      });
    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://visuals.test/index.html");
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
  return page;
}

/** Draws the end of a step and returns every text that can be seen, with its size on screen. */
async function textsAt(page: Page, scene: unknown, step: number): Promise<Text[]> {
  return page.evaluate(
    async ({ scene, step }) => {
      const w = window as unknown as { lib: { createViz: (el: HTMLElement, input: unknown, o: object) => { ready: Promise<void>; seek(n: number, ms: number): void; steps: { minMs: number }[] } } };
      const viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, scene, { theme: "light", motion: "full", step: -1, interactive: false });
      await viz.ready;
      viz.seek(step, viz.steps[step]?.minMs ?? 0);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const out: Text[] = [];
      for (const el of document.querySelectorAll<SVGTextElement>("#stage text")) {
        let opacity = 1;
        for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity || "1");
        const r = el.getBoundingClientRect();
        if (opacity < 0.05 || !el.textContent || r.width === 0) continue;
        const m = el.getScreenCTM();
        out.push({ text: el.textContent, cls: el.getAttribute("class") ?? "", size: Number.parseFloat(getComputedStyle(el).fontSize) * (m ? Math.hypot(m.a, m.b) : 1), box: { x: r.x, y: r.y, width: r.width, height: r.height } });
      }
      return out;
    },
    { scene, step },
  );
}

describe("review V4: readable at a glance, with the fonts of the browser (3.9, section 13)", () => {
  it("a scene at the recommended limits that passes the size budget without any warning draws every label at 11 px or more at 1280 by 720", SLOW, async () => {
    const scene = fixture("budget-wide-letters");
    const checked = validateScene(scene);
    expect(checked.ok && checked.warnings).toEqual([]);
    const page = await open(1280, 720);
    const texts = await textsAt(page, scene, 1);
    await page.close();
    const labels = texts.filter((t) => /\brv-(edge-)?label\b/.test(t.cls));
    expect(labels.length).toBeGreaterThan(0);
    expect(Math.min(...labels.map((t) => t.size))).toBeGreaterThanOrEqual(11);
  });
});

describe("review V4: text is never covered, with the fonts of the browser (section 13)", () => {
  it("every kind of participant with a badge, a status and a mark: no badge text overlaps another text", SLOW, async () => {
    const page = await open(1280, 720);
    const texts = await textsAt(page, fixture("facts"), 0);
    await page.close();
    const clashes: string[] = [];
    for (const a of texts.filter((t) => t.cls.includes("rv-badge-text"))) {
      for (const b of texts) {
        if (b === a) continue;
        const dx = Math.min(a.box.x + a.box.width, b.box.x + b.box.width) - Math.max(a.box.x, b.box.x);
        const dy = Math.min(a.box.y + a.box.height, b.box.y + b.box.height) - Math.max(a.box.y, b.box.y);
        if (dx > 1 && dy > 1) clashes.push(`${a.text} ~ ${b.text}`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
