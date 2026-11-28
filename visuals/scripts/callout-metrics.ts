import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { harness, serve } from "./serve.js";

// How many callouts cover a node, an edge label or an object their step focuses on, at the end of every
// step, in Chromium with the real text measure. Usage:
//   npx tsx scripts/callout-metrics.ts [--dist <folder holding dist/visuals.js>] [--sizes 390x700,390x300,1280x720] [--list]
// Scenes: every flow scene of examples/ and both fixture folders.

const ROOT = resolve(import.meta.dirname, "..");

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Found {
  scene: string;
  step: number;
  text: string;
  node: string[];
  label: number;
  focus: string[];
}

function scenes(): [string, Record<string, unknown>][] {
  const out: [string, Record<string, unknown>][] = [];
  for (const folder of ["examples", "test/fixtures/model-written", "test/fixtures/review-picture"]) {
    for (const file of readdirSync(join(ROOT, folder)).filter((f) => f.endsWith(".json")).sort()) {
      out.push([`${folder}/${file}`, JSON.parse(readFileSync(join(ROOT, folder, file), "utf8")) as Record<string, unknown>]);
    }
  }
  return out;
}

// The focus list of every flat step, decks included.
function focusOf(scene: Record<string, unknown>): string[][] {
  const list = Array.isArray(scene["scenes"]) ? (scene["scenes"] as Record<string, unknown>[]) : [scene];
  return list.flatMap((s) => ((s["steps"] as Record<string, unknown>[] | undefined) ?? []).map((step) => (step["focus"] as string[] | undefined) ?? []));
}

async function main(): Promise<void> {
  const dist = resolve(arg("--dist") ?? ROOT);
  const sizes = (arg("--sizes") ?? "390x700,390x300,1280x720").split(",").map((s) => s.split("x").map(Number) as [number, number]);
  const list = process.argv.includes("--list");
  const browser = await chromium.launch();
  for (const [width, height] of sizes) {
    const server = await serve(dist, { "/harness.html": harness(width, height) });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.addInitScript("window.__name = (fn) => fn;");
    await page.goto(`${server.url}/harness.html`);
    await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
    let callouts = 0;
    const found: Found[] = [];
    for (const [name, input] of scenes()) {
      if (Array.isArray(input["scenes"]) ? !(input["scenes"] as Record<string, unknown>[]).some((s) => s["template"] === "flow") : input["template"] !== "flow") continue;
      const focus = focusOf(input);
      const steps = await page.evaluate((input) => {
        const w = window as unknown as { viz?: { destroy(): void }; lib: { createViz: (el: HTMLElement, input: unknown, o: object) => { destroy(): void; steps: { minMs: number; actions: { kind: string }[] }[] } } };
        w.viz?.destroy();
        const viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, input, { theme: "light", motion: "full", step: -1 });
        w.viz = viz;
        return viz.steps.map((s) => ({ minMs: s.minMs, callouts: s.actions.filter((a) => a.kind === "callout").length }));
      }, input);
      for (let n = 0; n < steps.length; n++) {
        const step = steps[n] as { minMs: number; callouts: number };
        if (step.callouts === 0) continue;
        const seen = await page.evaluate(
          ({ n, ms, focus }) => {
            const viz = (window as unknown as { viz: { seek(n: number, ms: number): void } }).viz;
            viz.seek(n, ms);
            const shown = (el: Element): boolean => {
              for (let e: Element | null = el; e && !e.classList.contains("rv-root"); e = e.parentElement) {
                if (e.getAttribute("visibility") === "hidden") return false;
                const o = e.getAttribute("opacity");
                if (o !== null && Number(o) < 0.05) return false;
              }
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            };
            const rect = (el: Element): Rect => {
              const r = el.getBoundingClientRect();
              return { x: r.x, y: r.y, width: r.width, height: r.height };
            };
            const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
            // A node is its body and its texts; an open node, whose body is a frame with its inside, is its
            // title bar only. (The node's group also holds paths kept for opening, so its own box is too big.)
            const union = (list: Rect[]): Rect | null => {
              if (list.length === 0) return null;
              const x0 = Math.min(...list.map((r) => r.x));
              const y0 = Math.min(...list.map((r) => r.y));
              return { x: x0, y: y0, width: Math.max(...list.map((r) => r.x + r.width)) - x0, height: Math.max(...list.map((r) => r.y + r.height)) - y0 };
            };
            const nodes = [...document.querySelectorAll(".rv-node")].filter(shown).flatMap((el) => {
              const id = el.getAttribute("data-id") ?? "";
              const open = el.querySelector(":scope > .rv-open-body");
              if (open && shown(open)) {
                const r = rect(open);
                return [{ id, rect: { ...r, height: Math.min(r.height, 34) } }];
              }
              const parts = [el.querySelector(":scope > .rv-body"), ...el.querySelectorAll(":scope > g > text")].filter((e): e is Element => e !== null && shown(e)).map(rect);
              const r = union(parts);
              return r ? [{ id, rect: r }] : [];
            });
            const labels = [...document.querySelectorAll(".rv-edge-label")].filter((el) => shown(el) && (el.textContent ?? "").trim() !== "").map(rect);
            return [...document.querySelectorAll(".rv-note")].filter(shown).map((note) => {
              const box = rect(note.querySelector(".rv-note-box") as Element);
              const node = nodes.filter((x) => overlap(box, x.rect) > 4).map((x) => `${x.id}:${String(Math.round(overlap(box, x.rect)))}`);
              return { text: note.textContent ?? "", node, label: labels.filter((l) => overlap(box, l) > 4).length, focus: node.filter((id) => focus.includes(id.split(":")[0] ?? "")) };
            });
          },
          { n, ms: step.minMs, focus: focus[n] ?? [] },
        );
        callouts += seen.length;
        for (const s of seen) if (s.node.length > 0 || s.label > 0) found.push({ scene: name, step: n, ...s });
      }
    }
    const nodes = found.filter((f) => f.node.length > 0).length;
    const labels = found.filter((f) => f.label > 0).length;
    const focused = found.filter((f) => f.focus.length > 0).length;
    console.log(`${String(width)}×${String(height)}: ${String(callouts)} callouts; covering a node ${String(nodes)}, an edge label ${String(labels)}, an object its step focuses on ${String(focused)}.`);
    if (list) for (const f of found) console.log(`  ${f.scene} step ${String(f.step)} "${f.text.slice(0, 40)}": nodes [${f.node.join(", ")}], labels ${String(f.label)}${f.focus.length > 0 ? `, focus [${f.focus.join(", ")}]` : ""}`);
    await page.close();
    await server.close();
  }
  await browser.close();
}

await main();
