import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { build } from "vite";
import { ROOT } from "../../e2e/paths.js";
import { noBrowser, openStage, type Stage } from "../testing.js";

const ENTRY = join(ROOT, "src", "embed", "driver", "hydrated-page.entry.js");

const SOURCE = `
import { createElement as h } from "react";
import { hydrateRoot } from "react-dom/client";
import { App } from "${join(ROOT, "src", "embed", "driver", "hydrated-app.entry.js")}";

window.__heard = [];
const said = console.error.bind(console);
console.error = (...args) => {
  window.__heard.push(args.map(String).join(" "));
  said(...args);
};
hydrateRoot(document, h(App), { onRecoverableError: (error) => window.__heard.push(String(error)) });
window.__hydrated = true;
`;

const APP = `
import { createElement as h } from "react";
export function App() {
  return h("html", { lang: "en", className: "font" },
    h("head", null, h("title", null, "Hydrated")),
    h("body", { className: "page" }, h("main", null, h("h1", null, "Boats"))));
}
`;

function App() {
  return h("html", { lang: "en", className: "font" }, h("head", null, h("title", null, "Hydrated")), h("body", { className: "page" }, h("main", null, h("h1", null, "Boats"))));
}

let browser: Browser;
let product: Server;
let stage: Stage;

async function bundle(): Promise<string> {
  const app = join(ROOT, "src", "embed", "driver", "hydrated-app.entry.js");
  const built = await build({
    root: ROOT,
    configFile: false,
    logLevel: "silent",
    mode: "development",
    define: { "process.env.NODE_ENV": JSON.stringify("development") },
    plugins: [
      {
        name: "hydrated-page",
        resolveId: (id: string) => (id === ENTRY || id === app ? id : null),
        load: (id: string) => (id === ENTRY ? SOURCE : id === app ? APP : null),
      },
    ],
    build: { write: false, minify: false, lib: { entry: ENTRY, formats: ["iife"], name: "HydratedPage" } },
  });
  const outputs = Array.isArray(built) ? built : [built];
  for (const output of outputs) {
    if (!("output" in output)) continue;
    for (const chunk of output.output) if (chunk.type === "chunk") return chunk.code;
  }
  throw new Error("The page for the test was not built");
}

before(async () => {
  if (noBrowser) return;
  const script = await bundle();
  const page = `<!doctype html>${renderToString(h(App)).replace("</body>", '<script src="/page.js"></script></body>')}`;
  product = createServer((req, res) => {
    if (req.url === "/page.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      res.end(script);
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(page);
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  browser = await chromium.launch({ headless: true });
  stage = await openStage(`http://127.0.0.1:${(product.address() as AddressInfo).port}/`, browser);
});

after(async () => {
  if (noBrowser) return;
  await stage.close();
  await browser.close();
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
});

test("a page React renders on the server hydrates in the frame without a mismatch, and still keeps its scrolling to itself", { skip: noBrowser }, async () => {
  await stage.open("/");
  for (let waited = 0; !(await stage.peek<boolean>("window.__hydrated === true")) && waited < 5000; waited += 50) await new Promise((resolve) => setTimeout(resolve, 50));
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(await stage.peek<boolean>("window.__hydrated === true"), true);
  assert.deepEqual(await stage.peek<string[]>("window.__heard"), []);
  assert.equal(await stage.peek<string | null>('document.documentElement.getAttribute("style")'), null);
  assert.equal(await stage.peek<string | null>('document.body.getAttribute("style")'), null);
  assert.deepEqual(await stage.peek<string[]>("[getComputedStyle(document.documentElement).overscrollBehaviorY, getComputedStyle(document.body).overscrollBehaviorY]"), ["contain", "contain"]);
});
