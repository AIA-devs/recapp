import type { BrowserContext, Page } from "playwright";
import { signInProvider } from "./signin.js";

export interface Refusal {
  kind: "navigation" | "frame" | "window" | "download" | "dialog";
  breaks: boolean;
  text: string;
  signIn?: string;
}

export const GUARDED_LAUNCH = { args: ["--block-new-web-contents"] };
export const GUARDED_CONTEXT = { acceptDownloads: false, serviceWorkers: "block" } as const;

const LOOPBACK = /^(localhost|.*\.localhost|127(\.\d{1,3}){3}|\[::1\])$/;
const PRIVATE_V4 = /^(0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;
const PRIVATE_V6 = /^\[(f[cd]|fe[89ab])/i;
const WINDOW_BINDING = "__recappRefusedWindow";

export function isLoopback(hostname: string): boolean {
  return LOOPBACK.test(hostname.toLowerCase());
}

export function isLocal(hostname: string): boolean {
  const name = hostname.toLowerCase();
  if (name.startsWith("[")) return isLoopback(name) || PRIVATE_V6.test(name);
  return isLoopback(name) || PRIVATE_V4.test(name) || name.endsWith(".local") || !name.includes(".");
}

function portOf(address: URL): string {
  return address.port || (address.protocol === "https:" ? "443" : "80");
}

export function sameProduct(address: URL, product: URL): boolean {
  if (address.protocol !== product.protocol || portOf(address) !== portOf(product)) return false;
  return address.hostname === product.hostname || (isLoopback(address.hostname) && isLoopback(product.hostname));
}

export function insideProduct(value: string, productUrl: string, alsoKnownAs: string[] = []): string {
  const product = new URL(productUrl);
  const wanted = URL.canParse(value || "/", product) ? new URL(value || "/", product) : null;
  const web = wanted !== null && (wanted.protocol === "http:" || wanted.protocol === "https:");
  if (web && sameProduct(wanted, product)) return wanted.toString();
  if (web && alsoKnownAs.some((other) => URL.canParse(other) && sameProduct(wanted, new URL(other)))) {
    return new URL(wanted.pathname + wanted.search + wanted.hash, product).toString();
  }
  throw new Error(`Only addresses of the product at ${product.origin} can be opened, and "${value}" is not one of them`);
}

export function mayLoad(url: string, productUrl: string, topLevel: boolean): boolean {
  if (url === "about:blank" || url === "about:srcdoc") return true;
  if (!URL.canParse(url)) return false;
  const product = new URL(productUrl);
  const address = new URL(url);
  if (address.protocol === "blob:") return URL.canParse(address.pathname) && sameProduct(new URL(address.pathname), product);
  if (address.protocol !== "http:" && address.protocol !== "https:") return false;
  if (sameProduct(address, product)) return true;
  return !topLevel && !isLocal(address.hostname);
}

function shown(url: string): string {
  return url.length > 300 ? `${url.slice(0, 300)}...` : url;
}

export function refusedNavigation(url: string, productUrl: string): Refusal {
  const provider = signInProvider(url);
  if (provider !== null) {
    return {
      kind: "navigation",
      breaks: true,
      signIn: provider,
      text: `The page tried to go to ${provider} to sign in, which only the person can do: they sign in from the recap page, and the product is signed in here after that. It stayed where it was.`,
    };
  }
  return { kind: "navigation", breaks: true, text: `The page tried to go to ${shown(url)}, which is outside the product at ${new URL(productUrl).origin}, so it stayed where it was.` };
}

export function refusedFrame(url: string, productUrl: string): Refusal {
  return { kind: "frame", breaks: false, text: `A frame inside the page tried to load ${shown(url)}, which is on this machine or its network but outside the product at ${new URL(productUrl).origin}, so it was left empty.` };
}

export function refusedWindow(url: string): Refusal {
  const what = /^https?:/.test(url) ? shown(url) : "a new window";
  return { kind: "window", breaks: true, text: `The page tried to open ${what} in another window, which RECAPP does not show, so it was not opened.` };
}

export function refusedDownload(url: string): Refusal {
  return { kind: "download", breaks: false, text: `The page tried to download a file from ${shown(url)}. Downloads are not accepted.` };
}

export function answeredDialog(type: string, message: string): Refusal {
  const said = message.length > 300 ? `${message.slice(0, 300)}...` : message;
  const answer = type === "alert" ? "It was closed." : "It was answered with Cancel.";
  return { kind: "dialog", breaks: false, text: `The page showed ${type === "alert" ? "an alert" : `a ${type} dialog`} saying "${said}". ${answer}` };
}

function reportWindows(binding: string): void {
  const tell = (url: unknown): void => {
    const report = (window as unknown as Record<string, ((url: string) => void) | undefined>)[binding];
    if (typeof report === "function") report(typeof url === "string" ? url : "");
  };
  const absolute = (url: unknown): string => {
    try {
      return url === undefined || url === null || url === "" ? "" : new URL(String(url), location.href).href;
    } catch {
      return "";
    }
  };
  const elsewhere = (target: string | null | undefined): boolean => {
    const name = (target ?? "").toLowerCase();
    if (name === "" || name === "_self" || name === "_top" || name === "_parent") return false;
    return name === "_blank" || !Array.from(document.querySelectorAll("iframe, frame")).some((frame) => frame.getAttribute("name") === target);
  };
  const open = window.open;
  window.open = function (this: Window, url?: string | URL, target?: string, features?: string): Window | null {
    if (target !== undefined && !elsewhere(target)) return open.call(this, url, target, features);
    tell(absolute(url));
    return null;
  };
  const clicked = (event: MouseEvent): void => {
    if (event.defaultPrevented) return;
    const link = event.target instanceof Element ? event.target.closest("a[href], area[href]") : null;
    if (!link) return;
    const aside = event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey;
    if (aside || elsewhere(link.getAttribute("target"))) tell(absolute(link.getAttribute("href")));
  };
  window.addEventListener("click", clicked);
  window.addEventListener("auxclick", clicked);
  window.addEventListener("submit", (event) => {
    if (event.defaultPrevented || !(event.target instanceof HTMLFormElement)) return;
    const target = event.submitter?.getAttribute("formtarget") ?? event.target.getAttribute("target");
    if (elsewhere(target)) tell(absolute(event.submitter?.getAttribute("formaction") ?? event.target.getAttribute("action") ?? location.href));
  });
}

export async function guardPage(context: BrowserContext, page: Page, productUrl: string, report: (refusal: Refusal) => void, opensOwn: () => boolean = () => false): Promise<void> {
  await context.exposeBinding(WINDOW_BINDING, (_source, url: unknown) => report(refusedWindow(typeof url === "string" ? url : "")));
  await context.addInitScript(reportWindows, WINDOW_BINDING);

  context.on("page", (other) => {
    if (other === page) return;
    const refuse = () => {
      report(refusedWindow(other.url()));
      void other.close().catch(() => {});
    };
    if (!opensOwn()) return refuse();
    void other.opener().then(
      (opener) => {
        if (opener) refuse();
      },
      () => {},
    );
  });

  await guardTab(context, page, productUrl, report);
}

export async function guardTab(context: BrowserContext, page: Page, productUrl: string, report: (refusal: Refusal) => void): Promise<void> {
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
    const topLevel = event.frameId === mainFrame;
    if (mayLoad(event.request.url, productUrl, topLevel)) {
      void session.send("Fetch.continueRequest", { requestId: event.requestId }).catch(() => {});
      return;
    }
    report(topLevel ? refusedNavigation(event.request.url, productUrl) : refusedFrame(event.request.url, productUrl));
    void session.send("Fetch.failRequest", { requestId: event.requestId, errorReason: "Aborted" }).catch(() => {});
  });
  await session.send("Page.enable");
  await session.send("Fetch.enable", { patterns: [{ resourceType: "Document", requestStage: "Request" }] });
}
