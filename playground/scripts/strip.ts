import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";

const BASE = process.env.PLAYGROUND_URL ?? "http://127.0.0.1:5190";
const OUT = process.env.PLAYGROUND_SHOTS ?? fileURLToPath(new URL("../shots", import.meta.url));

interface Options {
  name: string;
  hash: string;
  before: string[];
  act: string[];
  every: number;
  count: number;
}

function parse(args: string[]): Options {
  const [name = "strip", hash = "", before = "", act = "", every = "80", count = "8"] = args;
  const list = (value: string) => (value === "" ? [] : value.split(","));
  return { name, hash, before: list(before), act: list(act), every: Number(every), count: Number(count) };
}

async function centreOf(page: Page, id: string): Promise<{ x: number; y: number }> {
  const box = await page.evaluate((wanted) => {
    for (const element of document.querySelectorAll(`.rv-root [data-id="${wanted}"]`)) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && element.closest('[visibility="hidden"]') === null) return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    }
    return null;
  }, id);
  if (!box) throw new Error(`${id} is not drawn`);
  return box;
}

async function perform(page: Page, step: string): Promise<void> {
  if (step.startsWith("node:")) {
    const at = await centreOf(page, step.slice(5));
    await page.mouse.click(at.x, at.y);
  } else if (step === "back") {
    const at = await page.evaluate(() => {
      const rect = document.querySelector(".rv-back circle")?.getBoundingClientRect();
      return rect ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : null;
    });
    if (!at) throw new Error("no back control");
    await page.mouse.click(at.x, at.y);
  } else if (step.startsWith("pick:")) await page.selectOption('[data-testid="agent-pick"]', step.slice(5));
  else if (step.startsWith("click:")) await page.click(step.slice(6), { force: true });
  else if (step.startsWith("wait:")) await page.clock.runFor(Number(step.slice(5)));
  else await page.keyboard.press(step);
}

async function main(): Promise<void> {
  const options = parse(process.argv.slice(2));
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.clock.install();
  await page.goto(`${BASE}/${options.hash}`, { waitUntil: "networkidle" });
  for (let i = 0; i < 40 && (await page.locator('[data-testid="visual"][data-state="drawn"]').count()) === 0; i += 1) await page.clock.runFor(100);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await page.clock.runFor(1500);
  for (const step of options.before) {
    await perform(page, step);
    await page.clock.runFor(100);
  }
  await page.clock.runFor(1000);
  const clip = await page.locator(".visual-canvas").first().boundingBox();
  if (!clip) throw new Error("no canvas");
  for (const step of options.act) await perform(page, step);
  const files: string[] = [];
  for (let i = 0; i < options.count; i += 1) {
    if (i > 0) await page.clock.runFor(options.every);
    else await page.clock.runFor(16);
    const file = `${options.name}-${String(i).padStart(2, "0")}.png`;
    await page.screenshot({ path: `${OUT}/${file}`, clip });
    files.push(file);
  }
  const cells = files.map((file, i) => `<figure><img src="${file}"><figcaption>${String(i === 0 ? 16 : 16 + i * options.every)} ms</figcaption></figure>`).join("");
  writeFileSync(`${OUT}/${options.name}.html`, `<!doctype html><meta charset="utf-8"><style>body{margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;background:#888;font:12px sans-serif}figure{margin:0}img{width:100%;display:block}figcaption{color:#fff;padding:2px}</style>${cells}`);
  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: 1600, height: 400 });
  await sheet.goto(`file://${OUT}/${options.name}.html`);
  await sheet.screenshot({ path: `${OUT}/${options.name}.png`, fullPage: true });
  console.log(`${OUT}/${options.name}.png`);
  await browser.close();
  for (const problem of problems) console.log(`PROBLEM ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
