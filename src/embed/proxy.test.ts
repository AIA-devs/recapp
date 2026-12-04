import assert from "node:assert/strict";
import { createServer, request, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import WebSocket, { WebSocketServer } from "ws";
import { Access } from "../access.js";
import { SESSION_PATH, type PostedSession } from "../signin.js";
import { embedProxies } from "./index.js";
import { DRIVER_PATH } from "./protocol.js";
import { ancestorsFor, cookieForProxy, framedBy, insideProxy, stageOriginOf, withDriver, withKeptCookies, withoutRecappCookies, type EmbedProxy } from "./proxy.js";

const RECAPP_PORT = 4821;
const KEY = "c".repeat(64);
const access = new Access({ key: KEY, listenHost: "127.0.0.1", port: RECAPP_PORT });
const viewerCookie = `recapp_key_${RECAPP_PORT}=${KEY}`;
const remote = { "x-forwarded-for": "100.64.0.7" };

let product: Server;
let productPort = 0;
let proxy: EmbedProxy;
let used = 0;
const at = (path: string): string => `http://127.0.0.1:${proxy.port}${path}`;

function ask(path: string, headers: Record<string, string>, body?: string, port = proxy.port): Promise<{ status: number; headers: IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const sent = request({ host: "127.0.0.1", port, path, headers, method: body === undefined ? "GET" : "POST" }, (answer) => {
      const chunks: Buffer[] = [];
      answer.on("data", (chunk: Buffer) => chunks.push(chunk));
      answer.on("end", () => resolve({ status: answer.statusCode ?? 0, headers: answer.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    sent.on("error", reject);
    sent.end(body);
  });
}

before(async () => {
  product = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://product.local");
    if (pathname === "/headers") {
      res.writeHead(200, { "content-type": "application/json", "set-cookie": ["session=1; Domain=example.test; Path=/; Secure; SameSite=None"] });
      res.end(JSON.stringify(req.headers));
    } else if (pathname === "/redirect") {
      res.writeHead(302, { location: `http://localhost:${productPort}/page?from=redirect#top` }).end();
    } else if (pathname === "/away") {
      res.writeHead(302, { location: "https://example.test/login" }).end();
    } else if (pathname === "/page") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "content-security-policy": "default-src 'self'; script-src 'nonce-abc123'; frame-ancestors 'none'", etag: '"v1"' });
      res.end("<!doctype html><html><head><title>Framed</title></head><body><h1>Hello</h1></body></html>");
    } else if (pathname === "/bare") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<h1>No head at all</h1>");
    } else if (pathname === "/events") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      let sent = 0;
      const timer = setInterval(() => {
        res.write(`data: ${++sent}\n\n`);
        if (sent === 3) {
          clearInterval(timer);
          res.end();
        }
      }, 120);
    } else if (pathname === "/action" && req.method === "POST") {
      const asked = req.headers["x-forwarded-host"] ?? req.headers.host;
      const from = req.headers.origin && URL.canParse(req.headers.origin) ? new URL(req.headers.origin).host : null;
      req.resume();
      if (from !== asked) res.writeHead(500, { "content-type": "text/plain" }).end(`Invalid Server Actions request: ${from} is not ${asked}`);
      else res.writeHead(303, { location: `${req.headers["x-forwarded-proto"] ?? "http"}://${asked}/portal` }).end();
    } else if (pathname === "/echo" && req.method === "POST") {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => res.end(Buffer.concat(chunks)));
    } else {
      res.writeHead(404, { "content-type": "application/json" }).end('{"error":"Not found"}');
    }
  });
  new WebSocketServer({ server: product }).on("connection", (socket, req) => {
    socket.on("message", (data) => socket.send(JSON.stringify({ said: String(data), origin: req.headers.origin ?? null, cookie: req.headers.cookie ?? null, host: req.headers.host })));
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  productPort = (product.address() as AddressInfo).port;
  proxy = await embedProxies({ gate: access, host: "127.0.0.1", port: RECAPP_PORT, holdMs: 200 })(`http://127.0.0.1:${productPort}/`, () => {
    used += 1;
  });
});

after(async () => {
  await proxy.close();
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
});

test("RECAPP's cookie is taken out and the product's own cookies stay", () => {
  assert.equal(withoutRecappCookies(`${viewerCookie}; theme=dark; recapp_key_5000=x`), "theme=dark");
  assert.equal(withoutRecappCookies(viewerCookie), undefined);
  assert.equal(withoutRecappCookies(undefined), undefined);
});

test("the stage's address is the same host on RECAPP's port", () => {
  assert.equal(stageOriginOf("claude-box:39001", 4821), "http://claude-box:4821");
  assert.equal(stageOriginOf("[::1]:39001", 4821), "http://[::1]:4821");
  assert.equal(stageOriginOf("evil.test/@claude-box", 4821), null);
  assert.equal(stageOriginOf(undefined, 4821), null);
  assert.equal(stageOriginOf("claude-box.example.ts.net:4850", 4821, "https"), "https://claude-box.example.ts.net:4821");
  assert.equal(stageOriginOf("claude-box.example.ts.net:4850", 4821, "https, http"), "https://claude-box.example.ts.net:4821");
  assert.equal(stageOriginOf("claude-box:39001", 4821, "http"), "http://claude-box:4821");
  assert.equal(stageOriginOf("claude-box:39001", 4821, "ftp"), "http://claude-box:4821");
});

test("a policy that forbids framing allows the stage and nothing else, and lets the driver run", () => {
  assert.equal(framedBy("default-src 'self'; frame-ancestors 'none'", "http://claude-box:4821"), "default-src 'self'; frame-ancestors http://claude-box:4821");
  assert.equal(framedBy("script-src https://cdn.test", "http://h:1"), "script-src https://cdn.test 'self'; frame-ancestors http://h:1");
  assert.equal(framedBy("script-src 'nonce-n1' 'strict-dynamic'", "http://h:1"), "script-src 'nonce-n1' 'strict-dynamic'; frame-ancestors http://h:1");
});

test("the pages that embed the player may frame the product too", () => {
  assert.equal(ancestorsFor("http://claude-box:4821"), "http://claude-box:4821");
  assert.equal(ancestorsFor("http://claude-box:4821", ["http://claude-box:4872", "http://claude-box:4821"]), "http://claude-box:4821 http://claude-box:4872");
  assert.equal(framedBy("frame-ancestors 'none'", ancestorsFor("http://claude-box:4821", ["http://claude-box:4872"])), "frame-ancestors http://claude-box:4821 http://claude-box:4872");
});

test("the driver goes first in the page, with the page's nonce when it has one", () => {
  assert.equal(withDriver("<!doctype html><html><head><title>T</title></head></html>", null), `<!doctype html><html><head><script src="${DRIVER_PATH}"></script><title>T</title></head></html>`);
  assert.equal(withDriver("<h1>Bare</h1>", "n1"), `<script src="${DRIVER_PATH}" nonce="n1"></script><h1>Bare</h1>`);
  assert.equal(withDriver("<!DOCTYPE html>\n<html lang=\"en\">\n<body>x</body></html>", null), `<!DOCTYPE html>\n<html lang="en"><script src="${DRIVER_PATH}"></script>\n<body>x</body></html>`);
  assert.match(withDriver("<header>Not a head</header>", null), /^<script/);
});

test("a redirect inside the product stays behind the proxy and one that leaves is passed as it is", () => {
  const target = new URL("http://127.0.0.1:5173/");
  assert.equal(insideProxy("http://127.0.0.1:5173/tasks?done=1#a", target), "/tasks?done=1#a");
  assert.equal(insideProxy("http://localhost:5173/tasks", target), "/tasks");
  assert.equal(insideProxy("/login", target), "/login");
  assert.equal(insideProxy("https://accounts.example.test/login", target), "https://accounts.example.test/login");
  assert.equal(insideProxy("http://127.0.0.1:9999/other", target), "http://127.0.0.1:9999/other");
});

test("a cookie of the product is kept for the proxy's address", () => {
  assert.equal(cookieForProxy("session=1; Domain=example.test; Path=/; Secure; SameSite=None"), "session=1; Path=/; SameSite=Lax");
  assert.equal(cookieForProxy("a=b; HttpOnly"), "a=b; HttpOnly");
});

test("the product sees its own address and never RECAPP's cookie", async () => {
  const answer = await fetch(at("/headers"), { headers: { cookie: `${viewerCookie}; theme=dark`, origin: `http://127.0.0.1:${proxy.port}`, referer: `http://127.0.0.1:${proxy.port}/form?x=1` } });
  const seen = (await answer.json()) as Record<string, string>;
  assert.equal(seen.cookie, "theme=dark");
  assert.equal(seen.host, `127.0.0.1:${productPort}`);
  assert.equal(seen.origin, `http://127.0.0.1:${productPort}`);
  assert.equal(seen.referer, `http://127.0.0.1:${productPort}/form?x=1`);
  assert.equal(answer.headers.get("set-cookie"), "session=1; Path=/; SameSite=Lax");
});

test("a request the tailnet forwarded reaches the product as one made to its own address, so its check of the origin passes and its redirects stay inside", async () => {
  const served = new Access({ key: KEY, listenHost: "127.0.0.1", port: RECAPP_PORT, publicUrl: "https://claude-box.example.ts.net:4821" });
  const live = await embedProxies({ gate: served, host: "127.0.0.1", port: RECAPP_PORT, holdMs: 200 })(`http://127.0.0.1:${productPort}/`, () => {});
  try {
    const page = "claude-box.example.ts.net:4850";
    const tailnet = { ...remote, cookie: viewerCookie, host: page, origin: `https://${page}`, "x-forwarded-host": page, "x-forwarded-proto": "https", "x-forwarded-port": "4850", forwarded: `for=100.64.0.7;host=${page};proto=https`, "content-type": "text/plain;charset=UTF-8", "next-action": "7f3a" };
    const answer = await ask("/action", tailnet, "[]", live.port);
    assert.equal(answer.status, 303, answer.body);
    assert.equal(answer.headers.location, "/portal");
    const seen = JSON.parse((await ask("/headers", tailnet, undefined, live.port)).body) as Record<string, string>;
    for (const name of ["forwarded", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-port"]) assert.equal(seen[name], undefined, name);
    assert.equal(seen["x-forwarded-for"], "100.64.0.7");
  } finally {
    await live.close();
  }
});

test("the cookies of a kept sign-in go to the product with every request, and the viewer's own cookies win", async () => {
  assert.equal(withKeptCookies(undefined, { boatshow_session: "t-1" }), "boatshow_session=t-1");
  assert.equal(withKeptCookies("theme=dark; boatshow_session=mine", { boatshow_session: "t-1", lang: "en" }), "theme=dark; boatshow_session=mine; lang=en");
  assert.equal(withKeptCookies("theme=dark", null), "theme=dark");
  assert.equal(withKeptCookies(undefined, {}), undefined);
  assert.equal(withKeptCookies(undefined, { recapp_key_5000: "x" }), undefined);
  const signedIn = await embedProxies({ gate: access, host: "127.0.0.1", port: RECAPP_PORT, holdMs: 200 })(`http://127.0.0.1:${productPort}/`, () => {}, { cookies: () => ({ boatshow_session: "t-1" }) });
  try {
    const answer = await fetch(`http://127.0.0.1:${signedIn.port}/headers`, { headers: { cookie: `${viewerCookie}; theme=dark` } });
    const seen = (await answer.json()) as Record<string, string>;
    assert.equal(seen.cookie, "theme=dark; boatshow_session=t-1");
  } finally {
    await signedIn.close();
  }
});

test("a sign-in made on the live page over https is kept for its https address", async () => {
  const served = new Access({ key: KEY, listenHost: "127.0.0.1", port: RECAPP_PORT, publicUrl: "https://claude-box.example.ts.net:4821" });
  const posted: PostedSession[] = [];
  const live = await embedProxies({ gate: served, host: "127.0.0.1", port: RECAPP_PORT, holdMs: 200 })(`http://127.0.0.1:${productPort}/`, () => {}, { onSession: (session) => posted.push(session) });
  try {
    const sent = JSON.stringify({ local: { token: "t-1" }, session: {}, cookie: "" });
    const headers = { "content-type": "application/json", cookie: `${viewerCookie}; sid=s-1` };
    const page = "claude-box.example.ts.net:4850";
    assert.equal((await ask(SESSION_PATH, { ...headers, host: page, "x-forwarded-proto": "https", origin: `https://${page}` }, sent, live.port)).status, 204);
    assert.equal((await ask(SESSION_PATH, { ...headers, host: `127.0.0.1:${live.port}` }, sent, live.port)).status, 204);
    assert.deepEqual(
      posted.map((session) => session.origin),
      [`https://${page}`, `http://127.0.0.1:${live.port}`],
    );
    assert.deepEqual(posted[0]?.cookies, { sid: "s-1" });
  } finally {
    await live.close();
  }
});

test("a viewer on another machine needs the key, on the pages and on the driver alike", async () => {
  for (const path of ["/page", DRIVER_PATH]) {
    assert.equal((await fetch(at(path), { headers: remote })).status, 403);
    assert.equal((await fetch(at(path), { headers: { ...remote, cookie: viewerCookie } })).status, 200);
  }
  assert.equal((await ask("/page", { host: "evil.test" })).status, 403);
});

test("a page that forbids framing is shown in the stage's frame, with the driver in it", async () => {
  const answer = await ask("/page", { host: `localhost:${proxy.port}` });
  assert.equal(answer.headers["x-frame-options"], undefined);
  assert.equal(answer.headers["content-security-policy"], `default-src 'self'; script-src 'nonce-abc123'; frame-ancestors http://localhost:${RECAPP_PORT}`);
  assert.match(answer.body, /<head><script src="\/__recapp\/driver\.js" nonce="abc123"><\/script><title>Framed/);
  assert.equal(answer.headers["content-length"], String(Buffer.byteLength(answer.body)));
  assert.equal(answer.headers.etag, undefined);
  const bare = await fetch(at("/bare"));
  assert.match(await bare.text(), /^<script src="\/__recapp\/driver\.js"><\/script><h1>/);
  assert.equal(bare.headers.get("content-security-policy"), `frame-ancestors http://127.0.0.1:${RECAPP_PORT}`);
});

test("the driver is served for the stage the request came through", async () => {
  const unknown = await ask(DRIVER_PATH, { host: `some-other-name:${proxy.port}`, ...remote, cookie: viewerCookie });
  assert.equal(unknown.status, 403);
  const known = await ask(DRIVER_PATH, { host: `localhost:${proxy.port}` });
  const source = known.body;
  assert.match(known.headers["content-type"] ?? "", /javascript/);
  assert.match(source, new RegExp(`"stageOrigin":"http://localhost:${RECAPP_PORT}"`));
  assert.doesNotThrow(() => new Function(source));
});

test("redirects are rewritten and other answers pass as they are", async () => {
  const inside = await fetch(at("/redirect"), { redirect: "manual" });
  assert.equal(inside.status, 302);
  assert.equal(inside.headers.get("location"), "/page?from=redirect#top");
  assert.equal((await fetch(at("/away"), { redirect: "manual" })).headers.get("location"), "https://example.test/login");
  const missing = await fetch(at("/nothing"));
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { error: "Not found" });
  const echoed = await fetch(at("/echo"), { method: "POST", body: "hello product" });
  assert.equal(await echoed.text(), "hello product");
});

test("server-sent events arrive as they are sent, not at the end", async () => {
  const started = Date.now();
  const answer = await fetch(at("/events"));
  const arrivals: number[] = [];
  for await (const _chunk of answer.body as unknown as AsyncIterable<Uint8Array>) arrivals.push(Date.now() - started);
  assert.ok(arrivals.length >= 3, `events came in ${arrivals.length} pieces`);
  assert.ok((arrivals[0] ?? 999) < 300, `the first event took ${arrivals[0]} ms`);
});

test("a WebSocket passes both ways, without RECAPP's cookie and with the product's own origin", async () => {
  const heard = await new Promise<Record<string, unknown>>((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${proxy.port}/hot`, { origin: `http://127.0.0.1:${proxy.port}`, headers: { cookie: `${viewerCookie}; theme=dark` } });
    socket.on("open", () => socket.send("hello"));
    socket.on("message", (data) => {
      resolve(JSON.parse(String(data)) as Record<string, unknown>);
      socket.close();
    });
    socket.on("error", reject);
  });
  assert.deepEqual(heard, { said: "hello", origin: `http://127.0.0.1:${productPort}`, cookie: "theme=dark", host: `127.0.0.1:${productPort}` });
  await assert.rejects(
    new Promise((resolve, reject) => {
      const socket = new WebSocket(`ws://127.0.0.1:${proxy.port}/hot`, { headers: remote });
      socket.on("open", resolve);
      socket.on("error", reject);
    }),
    /403/,
  );
});

test("pages and changes count as use of the product, and plain reads do not", async () => {
  used = 0;
  await fetch(at("/headers"));
  await fetch(at("/nothing"));
  assert.equal(used, 0);
  await fetch(at("/page"));
  await fetch(at("/echo"), { method: "POST", body: "x" });
  assert.equal(used, 2);
});

test("the proxy follows the product to a new port and says so when the product is gone", async () => {
  const other = createServer((_req, res) => res.end("the product after a restart"));
  await new Promise<void>((resolve) => other.listen(0, "127.0.0.1", resolve));
  proxy.retarget(`http://127.0.0.1:${(other.address() as AddressInfo).port}/`);
  assert.equal(await (await fetch(at("/"))).text(), "the product after a restart");
  await new Promise((resolve) => other.close(resolve));
  other.closeAllConnections();
  const gone = await fetch(at("/"));
  assert.equal(gone.status, 503);
  assert.match(await gone.text(), /The product is not answering/);
  proxy.retarget(`http://127.0.0.1:${productPort}/`);
});
