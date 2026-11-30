import { spawn, type ChildProcess } from "node:child_process";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { chromium, type Browser, type Frame, type Page } from "playwright";
import { freePort } from "../app.js";
import { embedProxies, type EmbedExtras } from "./index.js";
import { DriverLink, embedOrigin, type Command, type DriverEvent } from "./protocol.js";
import type { EmbedProxy } from "./proxy.js";

export const hasBrowser = await chromium.launch({ headless: true }).then(
  (browser) => browser.close().then(() => true),
  () => false,
);
export const noBrowser = hasBrowser ? false : "the Playwright browser is not installed";

const STAGE_PAGE = `<!doctype html><html><head><title>Stage</title><style>body{margin:0}iframe{border:0;width:1280px;height:800px;display:block}</style></head>
<body><iframe id="frame"></iframe><script>
const frame = document.getElementById("frame");
let origin = "";
window.addEventListener("message", (event) => {
  if (event.origin === origin && event.source === frame.contentWindow) window.heard(event.data);
});
window.open_ = (to, from, sandbox) => { origin = from; if (sandbox) frame.setAttribute("sandbox", sandbox); frame.src = to; };
window.post = (command) => frame.contentWindow.postMessage(command, origin);
</script></body></html>`;

export interface Stage {
  page: Page;
  link: DriverLink;
  events: DriverEvent[];
  proxy: EmbedProxy;
  origin: string;
  frame(): Frame;
  peek<T>(expression: string): Promise<T>;
  open(path?: string): Promise<void>;
  load(path?: string): Promise<void>;
  next(event: DriverEvent["event"], limitMs?: number): Promise<DriverEvent>;
  close(): Promise<void>;
}

export interface StageOptions {
  admit?: (req: IncomingMessage) => boolean;
  holdMs?: number;
  slowPageMs?: number;
  sandbox?: string;
  extras?: EmbedExtras;
}

export async function openStage(productUrl: string, browser: Browser, options: StageOptions = {}): Promise<Stage> {
  const stage: Server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(STAGE_PAGE);
  });
  await new Promise<void>((resolve) => stage.listen(0, "127.0.0.1", resolve));
  const stagePort = (stage.address() as AddressInfo).port;
  const proxy = await embedProxies({
    gate: { viewer: (req) => (options.admit?.(req) === false ? { allowed: false, status: 403, message: "Refused" } : { allowed: true }) },
    host: "127.0.0.1",
    port: stagePort,
    holdMs: options.holdMs,
    slowPageMs: options.slowPageMs,
  })(productUrl, () => {}, options.extras);
  const origin = embedOrigin({ protocol: "http:", hostname: "localhost" }, { port: proxy.port });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const events: DriverEvent[] = [];
  const waiters = new Set<(event: DriverEvent) => void>();
  const quietly = (expression: string): Promise<unknown> => cdp.send("Runtime.evaluate", { expression, userGesture: false });
  const link = new DriverLink((command: Command) => void quietly(`window.post(${JSON.stringify(command)})`).catch(() => link.drop()));
  await page.exposeFunction("heard", (data: unknown) => {
    const event = link.receive(data);
    if (!event) return;
    events.push(event);
    for (const waiter of [...waiters]) waiter(event);
  });
  await page.goto(`http://localhost:${stagePort}/`);
  const worlds = new Map<string, number>();
  cdp.on("Runtime.executionContextCreated", (event) => {
    const about = event.context.auxData as { frameId?: string; isDefault?: boolean } | undefined;
    if (about?.frameId && about.isDefault) worlds.set(about.frameId, event.context.id);
  });
  await cdp.send("Runtime.enable");

  function next(name: DriverEvent["event"], limitMs = 10_000): Promise<DriverEvent> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.delete(waiter);
        reject(new Error(`The page did not report "${name}" in ${limitMs} ms`));
      }, limitMs);
      const waiter = (event: DriverEvent): void => {
        if (event.event !== name) return;
        clearTimeout(timer);
        waiters.delete(waiter);
        resolve(event);
      };
      waiters.add(waiter);
    });
  }

  return {
    page,
    link,
    events,
    proxy,
    origin,
    frame() {
      const found = page.frames().find((frame) => frame !== page.mainFrame());
      if (!found) throw new Error("The stage has no frame");
      return found;
    },
    async load(path = "/") {
      await quietly(`window.open_(${JSON.stringify(origin + path)}, ${JSON.stringify(origin)}, ${JSON.stringify(options.sandbox ?? "")})`);
    },
    async peek<T>(expression: string): Promise<T> {
      const tree = await cdp.send("Page.getFrameTree");
      const child = tree.frameTree.childFrames?.[0]?.frame.id;
      const world = child ? worlds.get(child) : undefined;
      if (world === undefined) throw new Error("The frame of the stage is in another process or has no page yet");
      const answer = await cdp.send("Runtime.evaluate", { expression, contextId: world, returnByValue: true, awaitPromise: true, userGesture: false });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
      return answer.result.value as T;
    },
    async open(path = "/") {
      const ready = next("ready");
      await quietly(`window.open_(${JSON.stringify(origin + path)}, ${JSON.stringify(origin)}, ${JSON.stringify(options.sandbox ?? "")})`);
      await ready;
    },
    next,
    async close() {
      link.drop();
      await context.close();
      await proxy.close();
      stage.closeAllConnections();
      await new Promise((resolve) => stage.close(resolve));
    },
  };
}

export interface StartedProduct {
  url: string;
  stop(): Promise<void>;
}

export async function startProduct(source: string): Promise<StartedProduct> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-embed-product-"));
  await cp(source, dir, { recursive: true, filter: (path) => basename(path) !== "data" });
  const port = await freePort();
  const server: ChildProcess = spawn("node", ["server.js"], { cwd: dir, env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" }, stdio: "ignore" });
  const began = Date.now();
  for (;;) {
    const up = await fetch(`http://127.0.0.1:${port}/`).then(
      () => true,
      () => false,
    );
    if (up) break;
    if (Date.now() - began > 10_000) {
      server.kill();
      throw new Error(`The product in ${source} did not start`);
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  return {
    url: `http://127.0.0.1:${port}/`,
    async stop() {
      const exited = server.exitCode !== null ? Promise.resolve() : new Promise((resolve) => server.once("exit", resolve));
      server.kill();
      await exited;
      await rm(dir, { recursive: true, force: true });
    },
  };
}
