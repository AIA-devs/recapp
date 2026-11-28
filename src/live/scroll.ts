import type { Locator } from "playwright";
import { pageScroll, SCROLL_PACE, scrollMoves } from "../embed/driver/scroll.js";

export async function glide(locator: Locator): Promise<void> {
  const page = await locator.evaluateHandle(pageScroll);
  try {
    const moves = scrollMoves(await page.evaluate((scroll) => scroll.view()), SCROLL_PACE, true);
    for (const move of moves) await page.evaluate((scroll, one) => scroll.move(one), move);
  } finally {
    await page.dispose().catch(() => {});
  }
}
