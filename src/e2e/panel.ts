import type { BrowserContext, Page } from "playwright";

const STORAGE_KEY = "recapp.voice";
const PANEL = '[data-testid="side-panel"]';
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

export async function openPanel(page: Page, tab?: string): Promise<void> {
  await page.locator(TOGGLE).first().waitFor({ state: "attached", timeout: 15_000 });
  if (!(await panelOpen(page))) await page.locator(TOGGLE).first().click();
  await page.locator(PANEL).waitFor({ state: "visible", timeout: 5000 });
  if (tab) await page.locator(`[data-testid="tab-${tab}"]`).click();
}

export async function closePanel(page: Page): Promise<void> {
  if (!(await panelOpen(page))) return;
  await page.locator(CLOSE).click();
  await page.locator(PANEL).waitFor({ state: "hidden", timeout: 5000 });
}
