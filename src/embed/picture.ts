import type { Browser } from "playwright";
import { GUARDED_CONTEXT, mayLoad } from "../guard.js";
import { COLOR_SCHEME } from "../presentation.js";
import type { SerializedPage } from "./protocol.js";

const LOAD_LIMIT_MS = 15_000;
const WILDCARDS = new Set(["", "0.0.0.0", "::", "[::]"]);

export function localEmbedOrigin(port: number, listenHost = "127.0.0.1"): string {
  const host = WILDCARDS.has(listenHost) ? "127.0.0.1" : listenHost.includes(":") && !listenHost.startsWith("[") ? `[${listenHost}]` : listenHost;
  return `http://${host}:${port}`;
}

export function rebased(html: string, address: string): string {
  const base = `<base href="${address.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">`;
  if (/<base\s[^>]*>/i.test(html)) return html.replace(/<base\s[^>]*>/i, base);
  const head = /<head(\s[^>]*)?>/i.exec(html);
  return head ? html.slice(0, head.index + head[0].length) + base + html.slice(head.index + head[0].length) : base + html;
}

export async function renderPage(browser: Browser, serialized: SerializedPage, embedOrigin: string): Promise<Buffer> {
  const address = new URL(serialized.url || "/", embedOrigin);
  if (address.origin !== new URL(embedOrigin).origin) throw new Error("The page to draw is not a page of the product");
  const viewport = { width: Math.max(1, Math.round(serialized.viewport.width)), height: Math.max(1, Math.round(serialized.viewport.height)) };
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, javaScriptEnabled: false, colorScheme: COLOR_SCHEME, ...GUARDED_CONTEXT });
  try {
    const page = await context.newPage();
    const body = rebased(serialized.html, address.href);
    let served = false;
    await context.route("**/*", (route) => {
      const request = route.request();
      if (!served && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        served = true;
        return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body });
      }
      if (request.isNavigationRequest()) return route.abort();
      return mayLoad(request.url(), embedOrigin, false) ? route.continue() : route.abort();
    });
    await page.goto(address.href, { waitUntil: "load", timeout: LOAD_LIMIT_MS });
    await page
      .evaluate(
        async (scroll) => {
          await document.fonts.ready;
          for (const el of document.querySelectorAll("[data-recapp-scroll]")) {
            const [left, top] = (el.getAttribute("data-recapp-scroll") ?? "").split(",").map(Number);
            el.scrollTo({ left: left ?? 0, top: top ?? 0, behavior: "instant" });
          }
          window.scrollTo({ left: scroll.x, top: scroll.y, behavior: "instant" });
          const focused = document.querySelector("[data-recapp-focused]");
          if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
        },
        serialized.scroll,
      )
      .catch(() => {});
    return await page.screenshot({ type: "png", scale: "css", caret: "hide", animations: "disabled" });
  } finally {
    await context.close();
  }
}
