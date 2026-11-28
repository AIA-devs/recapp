import type { BrowserContext } from "playwright";

const STORAGE_KEY = "recapp.voice";

export async function textPanels(opening: Promise<BrowserContext>): Promise<BrowserContext> {
  const context = await opening;
  await context.addInitScript((key) => {
    try {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, JSON.stringify({ handsFree: true, muted: true, panel: "text" }));
    } catch {
      return;
    }
  }, STORAGE_KEY);
  return context;
}
