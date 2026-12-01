import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { Access } from "../access.js";
import { FrameRoom } from "../live/frames.js";
import { attachLive, type Watched } from "../live/routes.js";
import { ASLEEP } from "../live/status.js";
import { embedProxies } from "./index.js";
import type { EmbedProxy } from "./proxy.js";
import { noBrowser } from "./testing.js";

const KEY = "d".repeat(64);
const RECAP = "0a1b2c3d";

interface Arrival {
  method: string;
  path: string;
  origin: string | null;
  withKey: boolean;
  allowed: boolean;
}

let recapp: Server;
let product: Server;
let proxy: EmbedProxy;
let browser: Browser;
let page: Page;
let access: Access;
let recappOrigin = "";
let detach: () => void = () => {};
const arrivals: Arrival[] = [];
const joined: string[] = [];

function fromAnotherMachine(req: IncomingMessage): IncomingMessage {
  req.headers["x-forwarded-for"] = "100.90.1.2";
  return req;
}

const frames = new FrameRoom();
const join = frames.join.bind(frames);
frames.join = (host) => {
  joined.push("join");
  return join(host);
};

const session: Watched = {
  status: () => ({ ...ASLEEP }),
  wake: () => ({ ...ASLEEP }),
  sleep: async () => ({ ...ASLEEP }),
  keep: () => ({ ...ASLEEP }),
  putBack: async () => null,
  signIn: async () => ({ status: { ...ASLEEP }, declared: null }),
  frames,
};

before(async () => {
  if (noBrowser) return;
  product = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html><head><title>Product</title></head><body><h1>The product</h1></body></html>");
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  recapp = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://recapp.local").pathname;
    const verdict = access.check(fromAnotherMachine(req), path.startsWith("/api/"));
    if (path.startsWith("/api/")) arrivals.push({ method: req.method ?? "", path, origin: req.headers.origin ?? null, withKey: access.hasKey(req), allowed: verdict.allowed });
    if (!verdict.allowed) {
      res.writeHead(verdict.status, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: verdict.message }));
      return;
    }
    if (access.admit(req, res)) return;
    if (path.startsWith("/api/")) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ recaps: ["a private recap"] }));
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><title>RECAPP</title><iframe id="frame" src="http://localhost:${proxy.port}/"></iframe>`);
  });
  await new Promise<void>((resolve) => recapp.listen(0, "127.0.0.1", resolve));
  const port = (recapp.address() as AddressInfo).port;
  recappOrigin = `http://localhost:${port}`;
  access = new Access({ key: KEY, listenHost: "127.0.0.1", port });
  const gate = {
    check: (req: IncomingMessage, needsKey?: boolean) => access.check(fromAnotherMachine(req), needsKey),
    localOnly: (req: IncomingMessage) => access.localOnly(fromAnotherMachine(req)),
    viewer: (req: IncomingMessage) => access.viewer(fromAnotherMachine(req)),
  };
  detach = attachLive(recapp, { find: () => session }, gate);
  proxy = await embedProxies({ gate, host: "127.0.0.1", port })(`http://127.0.0.1:${(product.address() as AddressInfo).port}/`, () => {});
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage();
  await page.goto(`${recappOrigin}/r/${RECAP}?k=${KEY}`);
  await page.frameLocator("#frame").locator("h1").waitFor();
});

after(async () => {
  if (noBrowser) return;
  await browser.close();
  detach();
  await proxy.close();
  for (const server of [recapp, product]) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("RECAPP's own page reads its API with the viewer's key", { skip: noBrowser }, async () => {
  arrivals.length = 0;
  const answer = await page.evaluate(() => fetch("/api/recaps").then((got) => got.json()));
  assert.deepEqual(answer, { recaps: ["a private recap"] });
  const posted = await page.evaluate(() => fetch("/api/recaps/0a1b2c3d/questions", { method: "POST", body: "{}" }).then((got) => got.status));
  assert.equal(posted, 200);
  assert.deepEqual(
    arrivals.map((one) => [one.method, one.withKey, one.allowed]),
    [
      ["GET", true, true],
      ["POST", true, true],
    ],
  );
});

test("the product's page behind the proxy has the viewer's cookie sent along and is refused all the same", { skip: noBrowser }, async () => {
  arrivals.length = 0;
  joined.length = 0;
  const frame = page.frames().find((one) => one !== page.mainFrame());
  assert.ok(frame);
  const tried = await frame.evaluate(async (recappAt) => {
    const out: Record<string, string> = { cookie: document.cookie };
    const attempt = (name: string, work: Promise<string>) => work.then((result) => (out[name] = result), (error: Error) => (out[name] = `failed: ${error.name}`));
    await attempt("read", fetch(`${recappAt}/api/recaps`, { credentials: "include" }).then((got) => got.text()));
    await attempt("blind read", fetch(`${recappAt}/api/recaps`, { credentials: "include", mode: "no-cors" }).then((got) => `${got.type} ${got.status}`));
    await attempt("write", fetch(`${recappAt}/api/recaps/0a1b2c3d/questions`, { method: "POST", credentials: "include", body: "{}" }).then((got) => got.text()));
    await attempt("blind write", fetch(`${recappAt}/api/recaps/0a1b2c3d/questions`, { method: "POST", credentials: "include", mode: "no-cors", body: "{}" }).then((got) => `${got.type} ${got.status}`));
    await attempt(
      "events",
      new Promise<string>((resolve) => {
        const source = new EventSource(`${recappAt}/api/recaps/0a1b2c3d/events`, { withCredentials: true });
        source.onopen = () => resolve("opened");
        source.onerror = () => {
          source.close();
          resolve("refused");
        };
      }),
    );
    await attempt(
      "frame channel",
      new Promise<string>((resolve) => {
        const socket = new WebSocket(`${recappAt.replace("http", "ws")}/api/recaps/0a1b2c3d/live/frame`);
        socket.onopen = () => resolve("opened");
        socket.onerror = () => resolve("refused");
      }),
    );
    return out;
  }, recappOrigin);
  assert.equal(tried.cookie, "");
  assert.equal(tried.read, "failed: TypeError");
  assert.equal(tried.write, "failed: TypeError");
  assert.equal(tried["blind read"], "opaque 0");
  assert.equal(tried["blind write"], "opaque 0");
  assert.equal(tried.events, "refused");
  assert.equal(tried["frame channel"], "refused");
  assert.deepEqual(joined, []);
  assert.ok(arrivals.length >= 5, JSON.stringify(arrivals));
  assert.ok(arrivals.some((one) => one.withKey), "the browser sends the key's cookie to another port of the host");
  assert.deepEqual(
    arrivals.filter((one) => one.allowed),
    [],
  );
});
