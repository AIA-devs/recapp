import type { BrowserContext, Page } from "playwright";

const STORAGE_KEY = "recapp.voice";
const PANEL = '[data-testid="side-panel"]';
const RAIL = '[data-testid="rail"]';
const TOGGLE = '[data-testid="panel-toggle"]';
const CLOSE = '[data-testid="panel-close"]';

export async function microphoneOff(opening: Promise<BrowserContext>): Promise<BrowserContext> {
  const context = await opening;
  await context.addInitScript((key) => {
    try {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, JSON.stringify({ handsFree: true, muted: true }));
    } catch {
      return;
    }
  }, STORAGE_KEY);
  return context;
}

export async function panelOpen(page: Page): Promise<boolean> {
  return page.locator(PANEL).isVisible();
}

export async function hasRail(page: Page): Promise<boolean> {
  return page.locator(RAIL).isVisible();
}

export async function openPanel(page: Page, tab = "brief"): Promise<void> {
  await page.locator(`${TOGGLE}, ${RAIL}`).first().waitFor({ state: "visible", timeout: 15_000 });
  if (!(await panelOpen(page))) {
    if (await hasRail(page)) await page.locator(`[data-testid="open-${tab}"]`).click();
    else await page.locator(TOGGLE).first().click();
  }
  await page.locator(PANEL).waitFor({ state: "visible", timeout: 5000 });
  const wanted = page.locator(`[data-testid="tab-${tab}"]`);
  if ((await wanted.getAttribute("aria-selected")) !== "true") await wanted.click();
}

export async function closePanel(page: Page): Promise<void> {
  if (!(await panelOpen(page))) return;
  await page.locator(CLOSE).click();
  await page.locator(PANEL).waitFor({ state: "hidden", timeout: 5000 });
}
