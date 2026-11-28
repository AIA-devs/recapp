import assert from "node:assert/strict";
import { createServer, request, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { freePort } from "../app.js";
import { embedProxies } from "./index.js";
import { ALIVE_PATH, DRIVER_PATH, DriverFailure, STALLED_MARK } from "./protocol.js";
import { isNavigation, readablePage, stalledPage, type EmbedProxy } from "./proxy.js";
import { noBrowser, openStage, type Stage } from "./testing.js";

const NAVIGATION = { "upgrade-insecure-requests": "1", accept: "text/html,application/xhtml+xml" };
const allow = { viewer: () => ({ allowed: true }) as const };

class Product {
  private server: Server | null = null;
  port = 0;
  hang = false;

  async start(port = this.port): Promise<void> {
    const server = createServer((req, res) => {
      if (this.hang) return;
      const { pathname } = new URL(req.url ?? "/", "http://product.local");
      if (pathname === "/api/missing") {
        res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
        res.end('{"error":"Not <found>"}');
      } else if (pathname === "/echo") {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => res.end(Buffer.concat(chunks)));
      } else {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(`<!doctype html><html><head><title>Product at ${pathname}</title></head><body><h1>The product</h1><a href="/second">Second page</a></body></html>`);
      }
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
    this.server = server;
    this.port = (server.address() as AddressInfo).port;
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (!server) return;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }

  get url(): string {
    return `http://127.0.0.1:${this.port}/`;
  }
}

interface Got {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

function navigate(port: number, path: string): Promise<Got> {
  return new Promise((resolve, reject) => {
    const sent = request({ host: "127.0.0.1", port, path, headers: NAVIGATION }, (answer) => {
      const chunks: Buffer[] = [];
      answer.on("data", (chunk: Buffer) => chunks.push(chunk));
      answer.on("end", () => resolve({ status: answer.statusCode ?? 0, headers: answer.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    sent.on("error", reject);
    sent.end();
  });
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const product = new Product();
const proxies: EmbedProxy[] = [];
const stages: Stage[] = [];
let browser: Browser;

async function proxyFor(settings: { holdMs?: number; slowPageMs?: number }): Promise<EmbedProxy> {
  const proxy = await embedProxies({ gate: allow, host: "127.0.0.1", port: 4821, ...settings })(product.url, () => {});
  proxies.push(proxy);
  return proxy;
}

async function stageFor(settings: { holdMs?: number; slowPageMs?: number }): Promise<Stage> {
  const stage = await openStage(product.url, browser, settings);
  stages.push(stage);
  return stage;
}

before(async () => {
  product.port = await freePort();
  if (!noBrowser) browser = await chromium.launch({ headless: true });
});

afterEach(async () => {
  for (const stage of stages.splice(0)) await stage.close();
  for (const proxy of proxies.splice(0)) await proxy.close();
  product.hang = false;
  await product.stop();
});

after(async () => {
  if (!noBrowser) await browser.close();
});

test("a request for a page is told from a request for data", () => {
  assert.equal(isNavigation({ headers: { "sec-fetch-mode": "navigate" } }), true);
  assert.equal(isNavigation({ headers: { "sec-fetch-mode": "cors", "upgrade-insecure-requests": "1" } }), false);
  assert.equal(isNavigation({ headers: { "upgrade-insecure-requests": "1" } }), true);
  assert.equal(isNavigation({ headers: { accept: "text/html" } }), false);
});

test("the proxy's own pages carry the driver and nothing that could run from what they show", () => {
  const stalled = stalledPage('nothing listens "there" <now>');
  assert.ok(stalled.includes(`<script src="${DRIVER_PATH}"></script>`));
  assert.ok(stalled.includes(`${STALLED_MARK}="nothing listens &quot;there&quot; &lt;now&gt;"`));
  const readable = readablePage('{"a":"</pre><script>alert(1)</script>"}', "application/json", "/api?x=<1>");
  assert.ok(readable.includes(`<script src="${DRIVER_PATH}"></script>`));
  assert.ok(readable.includes("&lt;/pre&gt;&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.equal(readable.match(/<script/g)?.length, 1);
});

test("a page asked for while the product restarts is held until the product is back", async () => {
  const proxy = await proxyFor({ holdMs: 4000 });
  const began = Date.now();
  const asked = navigate(proxy.port, "/first");
  await pause(450);
  await product.start();
  const answer = await asked;
  assert.equal(answer.status, 200);
  assert.match(answer.body, /<title>Product at \/first<\/title>/);
  assert.ok(answer.body.includes(DRIVER_PATH));
  assert.ok(Date.now() - began >= 450);
});

test("what was sent is sent again when the product comes back, and the address the product moved to is followed", async () => {
  const proxy = await proxyFor({ holdMs: 4000 });
  const asked = fetch(`http://127.0.0.1:${proxy.port}/echo`, { method: "POST", body: "the request the viewer made" });
  await pause(300);
  await product.start(await freePort());
  proxy.retarget(product.url);
  assert.equal(await (await asked).text(), "the request the viewer made");
});

test("when the product stays away a page gets the proxy's own page with the driver, and data gets a plain refusal", async () => {
  const proxy = await proxyFor({ holdMs: 250 });
  const began = Date.now();
  const page = await navigate(proxy.port, "/first?x=1");
  assert.equal(page.status, 503);
  assert.ok(Date.now() - began >= 250, "the proxy waited for the product first");
  assert.match(page.headers["content-type"] ?? "", /text\/html/);
  assert.equal(page.headers["content-security-policy"], "frame-ancestors http://127.0.0.1:4821");
  assert.equal(page.headers["cache-control"], "no-store");
  assert.ok(page.body.includes(`<script src="${DRIVER_PATH}"></script>`));
  assert.ok(page.body.includes(`${STALLED_MARK}="nothing listens at its address"`));
  const data = await fetch(`http://127.0.0.1:${proxy.port}/api/reviews`);
  assert.equal(data.status, 503);
  assert.match(await data.text(), /^The product is not answering/);
  assert.equal((await fetch(`http://127.0.0.1:${proxy.port}${DRIVER_PATH}`)).status, 200);
  assert.equal((await fetch(`http://127.0.0.1:${proxy.port}${ALIVE_PATH}`)).status, 503);
  await product.start();
  assert.equal((await fetch(`http://127.0.0.1:${proxy.port}${ALIVE_PATH}`)).status, 204);
});

test("a product that takes the request and never answers gets the same page after a while", async () => {
  await product.start();
  product.hang = true;
  const proxy = await proxyFor({ holdMs: 200, slowPageMs: 400 });
  const page = await navigate(proxy.port, "/");
  assert.equal(page.status, 503);
  assert.match(page.body, new RegExp(`${STALLED_MARK}="it took more than`));
});

test("an answer that is not a page is shown as a page with the driver when the frame goes to it, and left alone for the product's own code", async () => {
  await product.start();
  const proxy = await proxyFor({});
  const shown = await navigate(proxy.port, "/api/missing");
  assert.equal(shown.status, 404);
  assert.match(shown.headers["content-type"] ?? "", /text\/html/);
  assert.ok(shown.body.includes(`<script src="${DRIVER_PATH}"></script>`));
  assert.ok(shown.body.includes("{&quot;error&quot;:&quot;Not &lt;found&gt;&quot;}"));
  assert.equal(shown.headers["content-length"], String(Buffer.byteLength(shown.body)));
  const raw = await fetch(`http://127.0.0.1:${proxy.port}/api/missing`);
  assert.match(raw.headers.get("content-type") ?? "", /application\/json/);
  assert.deepEqual(await raw.json(), { error: "Not <found>" });
});

test("a frame that loads before the product is up says so and opens the product by itself when it comes", { skip: noBrowser }, async () => {
  const stage = await stageFor({ holdMs: 250 });
  const stalled = stage.next("stalled");
  await stage.load("/first");
  assert.deepEqual(await stalled, { recapp: 1, event: "stalled", url: "/first", reason: "nothing listens at its address" });
  assert.deepEqual(await stage.link.send("ping", {}), {});
  await assert.rejects(stage.link.send("look", {}), (error: unknown) => error instanceof DriverFailure && error.code === "gone" && /not answering/.test(error.message));
  const ready = stage.next("ready");
  await product.start();
  assert.deepEqual(await ready, { recapp: 1, event: "ready", url: "/first", title: "Product at /first" });
  assert.match((await stage.link.send("look", {})).aria, /heading "The product"/);
});

test("a loaded frame that is reloaded while the product is being restarted waits for it without a word", { skip: noBrowser }, async () => {
  await product.start();
  const stage = await stageFor({ holdMs: 5000 });
  await stage.open("/first");
  await product.stop();
  const seen = stage.events.length;
  const ready = stage.next("ready");
  assert.deepEqual(await stage.link.send("reload", { url: "/second" }), { navigating: true });
  await pause(500);
  await product.start(await freePort());
  stage.proxy.retarget(product.url);
  assert.deepEqual(await ready, { recapp: 1, event: "ready", url: "/second", title: "Product at /second" });
  const since = stage.events.slice(seen).map((event) => event.event);
  assert.equal(since.includes("stalled"), false);
  assert.equal(since.at(-1), "ready");
});

test("a loaded frame whose product died says so on its next page and recovers when the product is started again", { skip: noBrowser }, async () => {
  await product.start();
  const stage = await stageFor({ holdMs: 250 });
  await stage.open("/first");
  await product.stop();
  const stalled = stage.next("stalled");
  const acted = await stage.link.send("act", { step: { text: "Opens the second page", action: "click", find: "role", role: "link", query: "Second page", value: "" }, pace: "fast" });
  assert.equal(acted.navigating, true);
  assert.equal((await stalled).event, "stalled");
  await assert.rejects(stage.link.send("act", { step: { text: "Clicks", action: "click", find: "text", role: "", query: "The product", value: "" }, pace: "fast" }), (error: unknown) => error instanceof DriverFailure && error.code === "gone");
  const ready = stage.next("ready");
  await product.start();
  assert.deepEqual(await ready, { recapp: 1, event: "ready", url: "/second", title: "Product at /second" });
});

test("a frame sent to an answer that is not a page still has the driver to say where it is", { skip: noBrowser }, async () => {
  await product.start();
  const stage = await stageFor({});
  await stage.open("/api/missing");
  const seen = await stage.link.send("look", {});
  assert.equal(seen.url, "/api/missing");
  assert.match(seen.aria, /\{"error":"Not <found>"\}/);
});
