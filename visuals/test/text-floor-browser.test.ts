import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { TEMPLATES } from "../src/templates/index.js";

const ROOT = new URL("../", import.meta.url);
const DIST = readFileSync(fileURLToPath(new URL("dist/visuals.js", ROOT)), "utf8");
const SLOW = { timeout: 600000 };
const LABEL_FLOOR = 11;
const SMALL_FLOOR = 10;
const LABEL_SIZE = 13;
const SMALL_SIZE = 12;
const NOT_YET_BOUNDED = ["test/fixtures/graph-walk/wide-layer.json"];
const EPSILON = 1e-6;

interface Source {
  name: string;
  scene: Record<string, unknown>;
}

function drawn(scene: Record<string, unknown>): boolean {
  const scenes = Array.isArray(scene["scenes"]) ? (scene["scenes"] as Record<string, unknown>[]) : [scene];
  return scenes.every((s) => TEMPLATES.has(String(s["template"])));
}

function sources(): Source[] {
  const dirs = ["examples", ...readdirSync(new URL("test/fixtures/", ROOT)).filter((d) => TEMPLATES.has(d)).map((d) => `test/fixtures/${d}`)];
  const out: Source[] = [];
  for (const dir of dirs) {
    for (const file of readdirSync(new URL(`${dir}/`, ROOT)).filter((f) => f.endsWith(".json")).sort()) {
      const scene = JSON.parse(readFileSync(new URL(`${dir}/${file}`, ROOT), "utf8")) as Record<string, unknown>;
      if (!drawn(scene)) continue;
      const checked = validateScene(scene);
      if (!checked.ok || checked.warnings.some((w) => w.path === "" && /label sizes/.test(w.message))) continue;
      out.push({ name: `${dir}/${file}`, scene });
    }
  }
  return out;
}

const SOURCES = sources().filter((s) => !NOT_YET_BOUNDED.includes(s.name));

interface Small {
  step: number;
  text: string;
  size: number;
  nominal: number;
}

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

async function open(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/visuals.js") return route.fulfill({ body: DIST, contentType: "text/javascript" });
    if (url.pathname === "/index.html")
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}#stage{width:1280px;height:720px}</style></head><body><div id="stage"></div><script type="module">import * as lib from "/visuals.js"; window.lib = lib; window.ready = true;</script></body></html>`,
      });
    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://visuals.test/index.html");
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
  return page;
}

async function smallest(page: Page, scene: unknown): Promise<{ steps: number; labels: Small | null; small: Small | null }> {
  return page.evaluate(
    async ({ scene, labelSize, smallSize }) => {
      const w = window as unknown as { lib: { createViz: (el: HTMLElement, input: unknown, o: object) => { ready: Promise<void>; seek(n: number, ms: number): void; destroy(): void; steps: { minMs: number }[] } } };
      const viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, scene, { theme: "light", motion: "full", step: -1, interactive: false });
      await viz.ready;
      let labels: Small | null = null;
      let small: Small | null = null;
      for (let step = 0; step < viz.steps.length; step++) {
        viz.seek(step, viz.steps[step]?.minMs ?? 0);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        for (const el of document.querySelectorAll<SVGTextElement>("#stage text")) {
          let opacity = 1;
          for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity || "1");
          const box = el.getBoundingClientRect();
          if (opacity < 0.05 || !el.textContent?.trim() || box.width === 0) continue;
          const matrix = el.getScreenCTM();
          const nominal = Number.parseFloat(getComputedStyle(el).fontSize);
          const size = nominal * (matrix ? Math.hypot(matrix.a, matrix.b) : 1);
          const entry = { step, text: el.textContent, size, nominal };
          if (nominal >= labelSize) {
            if (labels === null || size < labels.size) labels = entry;
          } else if (nominal >= smallSize && (small === null || size < small.size)) small = entry;
        }
      }
      const steps = viz.steps.length;
      viz.destroy();
      return { steps, labels, small };
    },
    { scene, labelSize: LABEL_SIZE, smallSize: SMALL_SIZE },
  );
}

describe("text sizes in Chromium: a scene that passes the size budget of 3.9 is drawn at the size section 13 promises", () => {
  it("the catalog examples and the fixtures of every template are found", () => {
    expect(SOURCES.length).toBeGreaterThan(30);
  });

  it.each(SOURCES.map((s) => [s.name, s.scene] as const))("%s: labels at 11 px or more, sublabels and badges at 10 px or more at 1280 by 720", SLOW, async (_name, scene) => {
    const page = await open();
    const found = await smallest(page, scene);
    await page.close();
    expect(found.steps).toBeGreaterThan(0);
    expect(found.labels?.size ?? LABEL_FLOOR, `"${found.labels?.text ?? ""}" at step ${String(found.labels?.step)}`).toBeGreaterThanOrEqual(LABEL_FLOOR - EPSILON);
    expect(found.small?.size ?? SMALL_FLOOR, `"${found.small?.text ?? ""}" at step ${String(found.small?.step)}`).toBeGreaterThanOrEqual(SMALL_FLOOR - EPSILON);
  });
});
