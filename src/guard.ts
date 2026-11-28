import type { BrowserContext, Page, Request } from "playwright";

export interface Refusal {
  kind: "navigation" | "window" | "download" | "dialog";
  breaks: boolean;
  text: string;
}

export const GUARDED_CONTEXT = { acceptDownloads: false } as const;

export function insideProduct(value: string, productUrl: string, alsoKnownAs: string[] = []): string {
  const product = new URL(productUrl);
  const wanted = URL.canParse(value || "/", product) ? new URL(value || "/", product) : null;
  if (wanted && wanted.origin !== product.origin && alsoKnownAs.some((other) => URL.canParse(other) && new URL(other).origin === wanted.origin)) {
    return new URL(wanted.pathname + wanted.search + wanted.hash, product).toString();
  }
  if (!wanted || wanted.origin !== product.origin) {
    throw new Error(`Only addresses of the product at ${product.origin} can be opened, and "${value}" is not one of them`);
  }
  return wanted.toString();
}

export function leavesProduct(url: string, productUrl: string): boolean {
  if (!URL.canParse(url)) return true;
  const address = new URL(url);
  if (address.protocol !== "http:" && address.protocol !== "https:") return false;
  return address.origin !== new URL(productUrl).origin;
}

export function refusedNavigation(url: string, productUrl: string): Refusal {
  return { kind: "navigation", breaks: true, text: `The page tried to go to ${url}, which is outside the product at ${new URL(productUrl).origin}, so it stayed where it was.` };
}

export function refusedWindow(url: string): Refusal {
  const what = /^https?:/.test(url) ? url : "a new window";
  return { kind: "window", breaks: true, text: `The page tried to open ${what} in another window, which RECAPP does not show, so it was not opened.` };
}

export function refusedDownload(url: string): Refusal {
  return { kind: "download", breaks: false, text: `The page tried to download a file from ${url}. Downloads are not accepted.` };
}

export function answeredDialog(type: string, message: string): Refusal {
  const said = message.length > 300 ? `${message.slice(0, 300)}...` : message;
  const answer = type === "alert" ? "It was closed." : "It was answered with Cancel.";
  return { kind: "dialog", breaks: false, text: `The page showed ${type === "alert" ? "an alert" : `a ${type} dialog`} saying "${said}". ${answer}` };
}

function pageOf(request: Request): Page | null {
  try {
    return request.frame().page();
  } catch {
    return null;
  }
}

function isTopLevel(request: Request): boolean {
  try {
    return request.frame().parentFrame() === null;
  } catch {
    return true;
  }
}

export async function guardPage(context: BrowserContext, page: Page, productUrl: string, report: (refusal: Refusal) => void): Promise<void> {
  let windowRefusedAt = 0;

  await context.route("**/*", async (route) => {
    const request = route.request();
    if (!request.isNavigationRequest()) return route.continue();
    if (pageOf(request) !== page) {
      windowRefusedAt = Date.now();
      report(refusedWindow(request.url()));
      return route.abort("aborted");
    }
    if (isTopLevel(request) && leavesProduct(request.url(), productUrl)) {
      report(refusedNavigation(request.url(), productUrl));
      return route.abort("aborted");
    }
    return route.continue();
  });

  context.on("page", (other) => {
    if (other === page) return;
    const opened = Date.now();
    void other.close().catch(() => {});
    setTimeout(() => {
      if (windowRefusedAt < opened - 1000) report(refusedWindow(""));
    }, 300);
  });

  page.on("dialog", (dialog) => {
    report(answeredDialog(dialog.type(), dialog.message()));
    void dialog.dismiss().catch(() => {});
  });

  page.on("download", (download) => {
    report(refusedDownload(download.url()));
    void download.cancel().catch(() => {});
  });

  const session = await context.newCDPSession(page);
  let mainFrame = (await session.send("Page.getFrameTree")).frameTree.frame.id;
  session.on("Page.frameNavigated", (event) => {
    if (!event.frame.parentId) mainFrame = event.frame.id;
  });
  session.on("Fetch.requestPaused", (event) => {
    if (event.frameId === mainFrame && leavesProduct(event.request.url, productUrl)) {
      report(refusedNavigation(event.request.url, productUrl));
      void session.send("Fetch.failRequest", { requestId: event.requestId, errorReason: "Aborted" }).catch(() => {});
      return;
    }
    void session.send("Fetch.continueRequest", { requestId: event.requestId }).catch(() => {});
  });
  await session.send("Page.enable");
  await session.send("Fetch.enable", { patterns: [{ resourceType: "Document", requestStage: "Request" }] });
}
