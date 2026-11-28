import { mkdir, readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { chromium } from "playwright";
import { harness, serve } from "./serve.js";

const ROOT = resolve(import.meta.dirname, "..");

function cut16(scene: Record<string, unknown>): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(scene)) as Record<string, unknown>;
  const cut = (o: Record<string, unknown>) => {
    if (typeof o["label"] === "string") o["label"] = o["label"].slice(0, 16);
  };
  const walk = (level: Record<string, unknown>) => {
    for (const n of (level["nodes"] as Record<string, unknown>[] | undefined) ?? []) {
      cut(n);
      if (n["inside"]) walk(n["inside"] as Record<string, unknown>);
    }
    for (const e of (level["edges"] as Record<string, unknown>[] | undefined) ?? []) cut(e);
    for (const g of (level["groups"] as Record<string, unknown>[] | undefined) ?? []) cut(g);
  };
  walk(copy);
  return copy;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf("--out");
  const out = outIndex >= 0 ? (args[outIndex + 1] as string) : join(ROOT, "shots", "preview");
  const size = (args.find((a) => a.startsWith("--size="))?.slice(7) ?? "1280x720").split("x").map(Number) as [number, number];
  const step = Number(args.find((a) => a.startsWith("--step="))?.slice(7) ?? "-1");
  const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
  // --step=N shows the end of step N instead of step −1.
  await mkdir(out, { recursive: true });
  const server = await serve(ROOT, { "/harness.html": harness(size[0], size[1]) });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  await page.goto(`${server.url}/harness.html`);
  await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
  for (const spec of files) {
    const [file, flag] = spec.split("#");
    let input = JSON.parse(await readFile(resolve(file as string), "utf8")) as Record<string, unknown>;
    if (flag === "16") input = cut16(input);
    const name = `${basename(file as string, ".json")}${flag ? `-${flag}` : ""}${step >= 0 ? `-step${String(step)}` : ""}`;
    await page.evaluate(
      ({ input, step }) => {
        const w = window as unknown as { viz?: { destroy(): void }; lib: { createViz: (el: HTMLElement, input: unknown, o: object) => { destroy(): void; seek(n: number, ms: number): void; steps: { minMs: number }[] } } };
        w.viz?.destroy();
        const viz = w.lib.createViz(document.getElementById("stage") as HTMLElement, input, { theme: "light", motion: "full", step: -1 });
        w.viz = viz;
        viz.seek(step, step >= 0 ? (viz.steps[step]?.minMs ?? 0) : 0);
      },
      { input, step },
    );
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.screenshot({ path: join(out, `${name}.png`) });
    console.log(join(out, `${name}.png`));
  }
  await browser.close();
  await server.close();
}

await main();
