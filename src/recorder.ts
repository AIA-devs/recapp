import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { GUARDED_CONTEXT, guardPage, insideProduct, type Refusal } from "./guard.js";
import { beforeFileFor, VIEWPORT, type Beat, type Box, type Shot, type Snapshot } from "./presentation.js";

const TARGET_TIMEOUT_MS = 4000;
const ACTION_TIMEOUT_MS = 6000;
const NAVIGATION_TIMEOUT_MS = 20_000;
const NETWORK_QUIET_MS = 2500;
const SETTLE_MS = 250;
const ARIA_LIMIT = 6000;

type Role = Parameters<Page["getByRole"]>[0];

export class StepError extends Error {
  constructor(
    message: string,
    readonly url: string,
    readonly aria: string,
  ) {
    super(message);
  }
}

function firstLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split("\n")[0] ?? message;
}

function locate(page: Page, beat: Beat): Locator {
  if (beat.query === "") throw new Error(`The step "${beat.text}" does not say what to act on`);
  switch (beat.find) {
    case "role":
      return page.getByRole(beat.role as Role, { name: beat.query });
    case "label":
      return page.getByLabel(beat.query);
    case "text":
      return page.getByText(beat.query);
    case "placeholder":
      return page.getByPlaceholder(beat.query);
    case "css":
      return page.locator(beat.query);
    default:
      throw new Error(`The step "${beat.text}" does not say how to find its target`);
  }
}

async function target(page: Page, beat: Beat): Promise<Locator> {
  const locator = locate(page, beat).first();
  await locator.waitFor({ state: "visible", timeout: TARGET_TIMEOUT_MS });
  await locator.scrollIntoViewIfNeeded({ timeout: ACTION_TIMEOUT_MS });
  return locator;
}

async function perform(page: Page, beat: Beat, baseUrl: string, onTarget?: () => Promise<void>): Promise<Box | null> {
  const options = { timeout: ACTION_TIMEOUT_MS };
  if (beat.action === "goto") {
    await page.goto(insideProduct(beat.value, baseUrl), { waitUntil: "load", timeout: NAVIGATION_TIMEOUT_MS });
    return null;
  }
  if (beat.action === "press") {
    await page.keyboard.press(beat.value);
    return null;
  }
  const locator = await target(page, beat);
  await onTarget?.();
  const box = await locator.boundingBox();
  if (beat.action === "click") await locator.click(options);
  else if (beat.action === "fill") await locator.fill(beat.value, options);
  else if (beat.action === "select") await locator.selectOption(beat.value, options);
  else if (beat.action === "hover") await locator.hover(options);
  else throw new Error(`The step "${beat.text}" has no action`);
  return box;
}

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("load", { timeout: NAVIGATION_TIMEOUT_MS }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: NETWORK_QUIET_MS }).catch(() => {});
  await page.waitForTimeout(SETTLE_MS);
}

export function ariaOf(page: Page): Promise<string> {
  return page
    .locator("body")
    .ariaSnapshot({ timeout: 3000 })
    .catch(() => "");
}

export function ariaFileOf(snapshotFile: string): string {
  return snapshotFile.replace(/\.png$/, ".aria.yml");
}

export async function runBeat(page: Page, beat: Beat, baseUrl: string, onTarget?: () => Promise<void>): Promise<Box | null> {
  try {
    const box = await perform(page, beat, baseUrl, onTarget);
    await settle(page);
    return box;
  } catch (error) {
    throw new StepError(firstLine(error), page.url(), (await ariaOf(page)).slice(0, ARIA_LIMIT));
  }
}

const openRecorders = new Set<Recorder>();

export async function closeAllRecorders(): Promise<void> {
  await Promise.all([...openRecorders].map((recorder) => recorder.close()));
}

export class Recorder {
  private count = 0;
  private status: number | null = null;
  private readonly refusals: Refusal[] = [];

  private constructor(
    private readonly browser: Browser,
    private readonly page: Page,
    private readonly dir: string,
  ) {
    page.on("response", (response) => {
      if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) this.status = response.status();
    });
  }

  static async open(dir: string, productUrl: string): Promise<Recorder> {
    await mkdir(dir, { recursive: true });
    const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
    try {
      const context = await browser.newContext({ viewport: { ...VIEWPORT }, deviceScaleFactor: 2, ...GUARDED_CONTEXT });
      const page = await context.newPage();
      const recorder = new Recorder(browser, page, dir);
      await guardPage(context, page, productUrl, (refusal) => recorder.refusals.push(refusal));
      openRecorders.add(recorder);
      return recorder;
    } catch (error) {
      await browser.close().catch(() => {});
      throw error;
    }
  }

  async close(): Promise<void> {
    openRecorders.delete(this);
    await this.browser.close().catch(() => {});
  }

  async run(pointIndex: number, beatIndex: number, beat: Beat, baseUrl: string): Promise<Snapshot> {
    const file = `${String(this.count).padStart(4, "0")}.png`;
    const beforeFile = beforeFileFor(file);
    const taken: { before: Shot | null } = { before: null };
    this.refusals.length = 0;
    try {
      const box = await runBeat(this.page, beat, baseUrl, async () => {
        await this.page.screenshot({ path: join(this.dir, beforeFile), type: "png" });
        taken.before = { file: beforeFile, url: this.page.url() };
      });
      const refused = this.refusals.find((refusal) => refusal.breaks);
      if (refused) throw new StepError(refused.text, this.page.url(), (await ariaOf(this.page)).slice(0, ARIA_LIMIT));
      await this.page.screenshot({ path: join(this.dir, file), type: "png" });
      const aria = await ariaOf(this.page);
      if (aria !== "") await writeFile(join(this.dir, ariaFileOf(file)), aria).catch(() => {});
      const id = this.count++;
      return { id, pointIndex, beatIndex, file, url: this.page.url(), status: this.status, box, before: taken.before };
    } catch (error) {
      await Promise.all([beforeFile, file, ariaFileOf(file)].map((name) => rm(join(this.dir, name), { force: true })));
      const refused = this.refusals.find((refusal) => refusal.breaks);
      throw refused && error instanceof StepError ? new StepError(refused.text, error.url, error.aria) : error;
    }
  }
}
