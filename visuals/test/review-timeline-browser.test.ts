// Review V4 of the timeline template, round 1: the delivered bundle in Chromium, with real fonts, in the containers
// the core plays it in. B1 is a fault of the contract (the axis is never shorter than 60 label sizes), not of the
// code; the test states what the narrow container should give. See visuals/reviews/V4-timeline-round-1.md.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { example } from "./helpers.js";

const ROOT = new URL("../", import.meta.url);
const DIST = readFileSync(fileURLToPath(new URL("dist/visuals.js", ROOT)), "utf8");
const SLOW = { timeout: 120000 };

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

/** The smallest drawn size, in px on screen, of the lane and span labels at the end of a step, and how many were found. */
async function smallestLabel(page: Page, scene: unknown, step: number): Promise<{ least: number; count: number }> {
  return page.evaluate(
    async ({ scene, step }) => {
      const w = window as unknown as { lib: { createViz: (el: HTMLElement, input: unknown, o: object) => { ready: Promise<void>; seek(n: number, ms: number): void; steps: { minMs: number }[] } } };
      const viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, scene, { theme: "light", motion: "full", step: -1, interactive: false });
      await viz.ready;
      viz.seek(step, viz.steps[step]?.minMs ?? 0);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      let least = Infinity;
      let count = 0;
      for (const el of document.querySelectorAll<SVGTextElement>("#stage .rv-tl-lane-label, #stage .rv-tl-span-label")) {
        const r = el.getBoundingClientRect();
        if (!el.textContent || r.width === 0) continue;
        const m = el.getScreenCTM();
        least = Math.min(least, Number.parseFloat(getComputedStyle(el).fontSize) * (m ? Math.hypot(m.a, m.b) : 1));
        count++;
      }
      return { least, count };
    },
    { scene, step },
  );
}

describe("review V4 timeline: B1, the picture in the narrow containers the core uses (section 13, timeline section 7)", () => {
  it("at 390 by 700 the labels of timeline-parallel-requests are drawn at 9 px or more, as the sequence and pipeline examples are", SLOW, async () => {
    const page = await open(390, 700);
    const { least, count } = await smallestLabel(page, example("timeline-parallel-requests"), 0);
    await page.close();
    expect(count).toBeGreaterThan(0);
    expect(least).toBeGreaterThanOrEqual(9);
  });

  it("at 640 by 720 they are drawn at 11 px or more, as the flow, sequence and pipeline examples are", SLOW, async () => {
    const page = await open(640, 720);
    const { least, count } = await smallestLabel(page, example("timeline-parallel-requests"), 0);
    await page.close();
    expect(count).toBeGreaterThan(0);
    expect(least).toBeGreaterThanOrEqual(11);
  });
});
