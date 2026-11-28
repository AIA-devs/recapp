import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";

const BASE = process.env.PLAYGROUND_URL ?? "http://127.0.0.1:5190";
const OUT = process.env.PLAYGROUND_SHOTS ?? fileURLToPath(new URL("../shots", import.meta.url));

interface Shot {
  name: string;
  hash: string;
  width?: number;
  height?: number;
  wait?: number;
  keys?: string[];
}

function parse(args: string[]): Shot[] {
  const shots: Shot[] = [];
  for (const arg of args) {
    const [name = "", hash = "", size = "", wait = "", keys = ""] = arg.split("|");
    const [width, height] = size.split("x").map(Number);
    shots.push({ name, hash, ...(width && height ? { width, height } : {}), ...(wait ? { wait: Number(wait) } : {}), ...(keys ? { keys: keys.split(",") } : {}) });
  }
  return shots;
}

async function settle(page: Page, ms: number): Promise<void> {
  await page.waitForTimeout(ms);
}

async function main(): Promise<void> {
  const shots = parse(process.argv.slice(2));
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const problems: string[] = [];
  for (const shot of shots) {
    const context = await browser.newContext({ viewport: { width: shot.width ?? 1440, height: shot.height ?? 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`${shot.name}: console: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`${shot.name}: page error: ${error.message}`));
    await page.goto(`${BASE}/${shot.hash}`, { waitUntil: "networkidle" });
    await settle(page, 600);
    for (const key of shot.keys ?? []) {
      if (key.startsWith("click:")) await page.click(key.slice(6), { force: true });
      else if (key.startsWith("pick:")) {
        const at = key.lastIndexOf("=");
        await page.selectOption(key.slice(5, at), key.slice(at + 1));
      } else if (key.startsWith("hover:")) await page.hover(key.slice(6), { force: true });
      else if (key.startsWith("wait:")) await settle(page, Number(key.slice(5)));
      else if (key.startsWith("mouse:")) {
        const [x = 0, y = 0] = key.slice(6).split(";").map(Number);
        await page.mouse.click(x, y);
      } else await page.keyboard.press(key);
      await settle(page, 150);
    }
    await settle(page, shot.wait ?? 400);
    await page.screenshot({ path: `${OUT}/${shot.name}.png` });
    const state = await page.evaluate(() => {
      const player = document.querySelector('[data-testid="player"]');
      const visual = document.querySelector('[data-testid="visual"]');
      return {
        step: player?.getAttribute("data-step") ?? null,
        visual: visual?.getAttribute("data-state") ?? null,
        ref: document.querySelector('[data-testid="ref"]')?.textContent ?? null,
        clock: document.querySelector('[data-testid="clock"]')?.textContent ?? null,
        hash: window.location.hash,
      };
    });
    console.log(shot.name, JSON.stringify(state));
    await context.close();
  }
  await browser.close();
  for (const problem of problems) console.log(`PROBLEM ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
