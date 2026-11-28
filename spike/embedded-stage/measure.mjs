import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import WebSocket, { WebSocketServer } from "ws";
import { startProxy } from "./proxy.mjs";
import { startAll, stageOriginFor } from "./serve.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const { Access } = await import(join(here, "..", "..", "dist", "access.js"));

const PORTS = { productPort: 4931, proxyPort: 4932, stagePort: 4930, probePort: 4933, probeProxyPort: 4934, prefixProxyPort: 4935 };
const report = {};
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const round = (value) => Math.round(value * 100) / 100;
const LIMIT_MS = Number(process.env.SPIKE_LIMIT_MS ?? 90_000);

const access = new Access({ key: "a".repeat(64), listenHost: "0.0.0.0", port: PORTS.stagePort });
const apiCalls = [];
const asRemoteViewer = (req) => access.knownHost(req.headers.host) && access.hasKey(req);
function guard(req, res) {
  if (access.admit(req, res)) return true;
  const { pathname } = new URL(req.url ?? "/", "http://stage.local");
  if (!pathname.startsWith("/api/")) return false;
  const allowed = asRemoteViewer(req);
  apiCalls.push({ method: req.method, path: pathname, keyCookieArrived: access.hasKey(req), origin: req.headers.origin ?? null, allowed });
  res.writeHead(allowed ? 200 : 403, { "content-type": "application/json" });
  res.end(JSON.stringify({ secret: allowed ? "recap list" : null }));
  return true;
}

const running = await startAll({ ...PORTS, guard });
running.stage.server.on("upgrade", (req, socket) => {
  apiCalls.push({ method: "WEBSOCKET", path: req.url, keyCookieArrived: access.hasKey(req), origin: req.headers.origin ?? null, allowed: asRemoteViewer(req) });
  socket.destroy();
});

const probe = createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://probe.local");
  if (pathname === "/headers") {
    res.writeHead(200, { "content-type": "application/json", "set-cookie": "session=1; Domain=example.test; Path=/" });
    res.end(JSON.stringify(req.headers));
  } else if (pathname === "/redirect") {
    res.writeHead(302, { location: `http://127.0.0.1:${PORTS.probePort}/framed?from=redirect` }).end();
  } else if (pathname === "/framed") {
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "x-frame-options": "DENY",
      "content-security-policy": "default-src 'self'; script-src 'nonce-abc123'; frame-ancestors 'none'",
    });
    res.end("<!doctype html><html><head><title>Framed</title></head><body><h1>A page that forbids framing</h1><button>Go</button></body></html>");
  } else if (pathname === "/sse") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    let sent = 0;
    const timer = setInterval(() => {
      res.write(`data: ${++sent}\n\n`);
      if (sent === 3) {
        clearInterval(timer);
        res.end();
      }
    }, 150);
  } else {
    res.writeHead(404).end();
  }
});
new WebSocketServer({ server: probe }).on("connection", (socket, req) => {
  socket.on("message", (data) => socket.send(`echo:${data}:${req.headers.origin ?? ""}`));
});
await new Promise((resolve) => probe.listen(PORTS.probePort, "127.0.0.1", resolve));
const probeProxy = await startProxy({ productPort: PORTS.probePort, port: PORTS.probeProxyPort, stageOrigin: stageOriginFor(PORTS.stagePort) });
const prefixProxy = await startProxy({ productPort: PORTS.productPort, port: PORTS.prefixProxyPort, stageOrigin: stageOriginFor(PORTS.stagePort), prefix: "/p/demo" });

const browser = await chromium.launch();
const late = setTimeout(() => {
  console.log(JSON.stringify(report, null, 2));
  console.error(`Not finished after ${LIMIT_MS} ms; the report above is what was measured by then`);
  running.close().finally(() => process.exit(1));
}, LIMIT_MS);
try {
  const context = await browser.newContext({ viewport: { width: 1700, height: 900 } });
  const page = await context.newPage();
  await page.goto(`http://localhost:${PORTS.stagePort}/?k=${access.key}`);
  await page.evaluate(() => window.spike.untilReady());
  const product = page.frames().find((frame) => frame.url().includes(`:${PORTS.proxyPort}`));

  const show = await page.evaluate(() => window.spike.runShow());
  report.fourSteps = {
    steps: show.steps.map((step) => ({ text: step.text, locateMs: round(step.locateMs ?? 0), performMs: round(step.performMs ?? 0), how: step.how, error: step.error ?? null })),
    commandRoundTripMs: { median: round(show.ping.median), worst: round(show.ping.worst) },
    nameField: await product.locator("#request-name").inputValue(),
    select: await product.locator("#request-service").inputValue(),
    result: await product.locator("#request-result").textContent(),
    inputEventsSeenByThePage: await product.locator("#request-result").getAttribute("data-inputs"),
    focusedAfterClick: await product.evaluate(() => document.activeElement?.tagName),
  };
  await page.screenshot({ path: process.env.SPIKE_PICTURE ?? join(here, "after-four-steps.png") });

  const seen = await page.evaluate(() => window.spike.look());
  report.look = { tookMs: round(seen.tookMs), characters: seen.aria.length, playwrightAriaCharacters: (await product.locator("body").ariaSnapshot()).length, form: seen.aria.split("\n").filter((line) => /Your name|Service|Send request|Thanks/.test(line)) };

  const loads = [];
  const replays = [];
  for (let i = 0; i < 5; i += 1) {
    let started = Date.now();
    await page.evaluate(() => window.spike.load("/#request"));
    loads.push(Date.now() - started);
    started = Date.now();
    await page.evaluate(async () => {
      const beats = [
        { action: "click", find: "label", query: "Your name" },
        { action: "fill", find: "label", query: "Your name", value: "Andrei", fast: true },
        { action: "select", find: "label", query: "Service", value: "Deep cleaning" },
        { action: "click", find: "role", role: "button", query: "Send request" },
      ];
      const acted = [];
      for (const beat of beats) acted.push((await window.spike.call("perform", beat)).actedMs);
      return acted;
    }).then((acted) => replays.push({ wallMs: Date.now() - started, actedMs: round(acted.reduce((a, b) => a + b, 0)) }));
  }
  report.reloadAndReplay = { reloadMs: median(loads), replayOfFourStepsMs: median(replays.map((one) => one.wallMs)), ofWhichActingMs: median(replays.map((one) => one.actedMs)), note: "the rest of the replay is the driver waiting 120 ms of quiet after each step" };

  await page.evaluate(() => window.spike.load("/#request"));
  const before = await page.evaluate(() => window.spike.viewerActed);
  const box = await product.locator("#request-name").boundingBox();
  await page.mouse.click(box.x + 20, box.y + box.height / 2);
  await page.keyboard.type("Nastya");
  await page.waitForTimeout(100);
  report.viewerUsesItNatively = { value: await product.locator("#request-name").inputValue(), trustedInputsReportedToTheStage: (await page.evaluate(() => window.spike.viewerActed)) - before };

  const scaled = await context.newPage();
  await scaled.goto(`http://localhost:${PORTS.stagePort}/?scale=0.6`);
  await scaled.evaluate(() => window.spike.untilReady());
  const scaledShow = await scaled.evaluate(() => window.spike.runShow());
  const scaledFrame = scaled.frames().find((frame) => frame.url().includes(`:${PORTS.proxyPort}`));
  report.scaledStage = { errors: scaledShow.steps.filter((step) => step.error).length, result: await scaledFrame.locator("#request-result").textContent() };
  await scaled.close();

  const cast = await context.newPage();
  await cast.setViewportSize({ width: 1280, height: 800 });
  await cast.goto(`http://localhost:${PORTS.proxyPort}/#request`);
  const cdp = await context.newCDPSession(cast);
  let onFrame = null;
  let bytes = 0;
  cdp.on("Page.screencastFrame", (event) => {
    bytes = Math.round((event.data.length * 3) / 4);
    setTimeout(() => void cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {}), 40);
    onFrame?.();
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, maxWidth: 1280, maxHeight: 800 });
  await cast.locator("#request-name").click();
  await cast.waitForTimeout(600);
  const frameDelays = [];
  for (const char of "Andrei Kireyeu") {
    const started = performance.now();
    const next = new Promise((resolve) => (onFrame = resolve));
    await cdp.send("Input.insertText", { text: char });
    await next;
    frameDelays.push(performance.now() - started);
    await cast.waitForTimeout(150);
  }
  await cdp.send("Page.stopScreencast");
  report.screencastPath = { keyToNextFrameOnTheServerMs: { median: round(median(frameDelays)), worst: round(Math.max(...frameDelays)) }, frameBytes: bytes, note: "measured inside the server only: the network, the WebSocket, decoding and painting in the viewer's browser come on top, and so does the trip of the key to the server" };
  await cast.close();

  const fromProduct = await product.evaluate(async (stage) => {
    const out = { documentCookie: document.cookie };
    out.get = await fetch(`${stage}/api/recaps`, { credentials: "include" }).then((answer) => answer.text(), (error) => `not readable: ${error.message}`);
    out.post = await fetch(`${stage}/api/recaps/x/questions`, { method: "POST", credentials: "include", body: "{}" }).then((answer) => `sent, status ${answer.status}`, (error) => `not readable: ${error.message}`);
    out.jsonPost = await fetch(`${stage}/api/recaps/x/questions`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: "{}" }).then((answer) => `sent, status ${answer.status}`, (error) => `not readable: ${error.message}`);
    await new Promise((resolve) => {
      const socket = new WebSocket(`${stage.replace("http", "ws")}/api/recaps/x/live/stream`);
      socket.onclose = socket.onerror = resolve;
    });
    try {
      out.parentDom = String(window.parent.document.title);
    } catch (error) {
      out.parentDom = `refused: ${error.name}`;
    }
    return out;
  }, `http://localhost:${PORTS.stagePort}`);
  report.security = { whatTheProductPageGot: fromProduct, whatReachedRecapp: apiCalls };

  const echoed = await fetch(`http://localhost:${PORTS.probeProxyPort}/headers`, { headers: { cookie: `recapp_key_${PORTS.stagePort}=${access.key}; theme=dark`, origin: `http://localhost:${PORTS.probeProxyPort}` } });
  const headers = await echoed.json();
  const redirect = await fetch(`http://localhost:${PORTS.probeProxyPort}/redirect`, { redirect: "manual" });
  const sseStarted = Date.now();
  const sse = await fetch(`http://localhost:${PORTS.probeProxyPort}/sse`);
  const arrivals = [];
  for await (const chunk of sse.body) arrivals.push(`${Date.now() - sseStarted} ms: ${Buffer.from(chunk).toString().trim()}`);
  const echo = await new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://localhost:${PORTS.probeProxyPort}/hot`, { origin: `http://localhost:${PORTS.probeProxyPort}` });
    socket.on("open", () => socket.send("hello"));
    socket.on("message", (data) => {
      resolve(String(data));
      socket.close();
    });
    socket.on("error", reject);
  });
  const direct = await context.newPage();
  await direct.goto(`http://localhost:${PORTS.stagePort}/`);
  const framing = (address) =>
    direct.evaluate(
      (to) =>
        new Promise((resolve) => {
          const frame = document.createElement("iframe");
          window.addEventListener("message", (event) => {
            if (event.source === frame.contentWindow && event.data?.event === "ready") resolve(`loaded, and its driver reported "${event.data.title}"`);
          });
          frame.onload = () => setTimeout(() => resolve("a frame loaded, but no driver answered from it"), 1000);
          frame.src = to;
          document.body.append(frame);
          setTimeout(() => resolve("nothing appeared in the frame"), 3000);
        }),
      address,
    );
  const framedDirect = await framing(`http://127.0.0.1:${PORTS.probePort}/framed`);
  const framedProxied = await framing(`http://localhost:${PORTS.probeProxyPort}/framed`);
  await direct.close();
  report.proxy = {
    cookieTheProductSaw: headers.cookie,
    hostAndOriginTheProductSaw: `${headers.host} / ${headers.origin}`,
    setCookieTheViewerGot: echoed.headers.get("set-cookie"),
    redirectLocation: redirect.headers.get("location"),
    serverSentEvents: arrivals,
    webSocket: echo,
    pageThatForbidsFraming: { withoutProxy: framedDirect, throughProxy: framedProxied },
  };

  const prefixed = await context.newPage();
  const failed = [];
  prefixed.on("response", (answer) => {
    if (answer.status() >= 400) failed.push(`${answer.status()} ${new URL(answer.url()).pathname}`);
  });
  await prefixed.goto(`http://localhost:${PORTS.prefixProxyPort}/p/demo/`);
  await prefixed.waitForTimeout(500);
  report.pathPrefixWithoutRewriting = { failedRequests: failed, reviewsShown: await prefixed.locator("#reviews-list figure").count() };
  await prefixed.close();
} finally {
  clearTimeout(late);
  await browser.close();
  await probeProxy.close();
  await prefixProxy.close();
  probe.closeAllConnections();
  probe.close();
  await running.close();
}

console.log(JSON.stringify(report, null, 2));
process.exit(0);
