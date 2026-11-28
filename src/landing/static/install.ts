import { StaticBackend } from "./backend.js";

export interface StaticPage {
  fetch: typeof fetch;
  EventSource: unknown;
  location: { href: string; origin: string };
}

function addressOf(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

export function installStaticBackend(page: StaticPage, base: string, product: string | null = null): StaticBackend {
  const pageFetch = page.fetch.bind(page);
  const backend = new StaticBackend({
    base,
    product,
    fetch: (input, init) => pageFetch(input, init),
    objectUrl: (bytes, type) => URL.createObjectURL(new Blob([bytes.slice().buffer], { type })),
  });
  page.fetch = (input, init) => {
    const url = new URL(addressOf(input), page.location.href);
    if (url.origin !== page.location.origin || !backend.serves(url)) return pageFetch(input, init);
    return backend.handle(input instanceof Request ? input : new Request(url, init));
  };
  page.EventSource = backend.EventSource;
  return backend;
}
