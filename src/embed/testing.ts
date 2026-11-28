import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, type Browser, type Frame, type Page } from "playwright";
import { embedProxies } from "./index.js";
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
window.open_ = (to, from) => { origin = from; frame.src = to; };
window.post = (command) => frame.contentWindow.postMessage(command, origin);
</script></body></html>`;

export interface Stage {
  page: Page;
  link: DriverLink;
  events: DriverEvent[];
  proxy: EmbedProxy;
  origin: string;
  frame(): Frame;
  open(path?: string): Promise<void>;
  next(event: DriverEvent["event"], limitMs?: number): Promise<DriverEvent>;
  close(): Promise<void>;
}

export interface StageOptions {
  admit?: (req: IncomingMessage) => boolean;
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
  })(productUrl, () => {});
  const origin = embedOrigin({ protocol: "http:", hostname: "localhost" }, { port: proxy.port });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const events: DriverEvent[] = [];
  const waiters = new Set<(event: DriverEvent) => void>();
  const link = new DriverLink((command: Command) => void page.evaluate((sent) => (window as unknown as { post(command: unknown): void }).post(sent), command).catch(() => link.drop()));
  await page.exposeFunction("heard", (data: unknown) => {
    const event = link.receive(data);
    if (!event) return;
    events.push(event);
    for (const waiter of [...waiters]) waiter(event);
  });
  await page.goto(`http://localhost:${stagePort}/`);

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
    async open(path = "/") {
      const ready = next("ready");
      await page.evaluate(([to, from]) => (window as unknown as { open_(to: string, from: string): void }).open_(to as string, from as string), [origin + path, origin]);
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
