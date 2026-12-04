import type { Browser, BrowserContext, Page } from "playwright";
import { GUARDED_CONTEXT, guardPage, type Refusal } from "../guard.js";
import { COLOR_SCHEME, VIEWPORT } from "../presentation.js";
import { sizesOf, sizesProblem } from "../viewport.js";
import type { DriverHandle } from "./driver/page.js";
import { DriverLink, PROTOCOL, type Acted, type Command, type Commands, type CommandType, type DriverEvent, type FailureCode, type Pace, type Place, type Seen, type SerializedPage, type Step } from "./protocol.js";

const EVENT_BINDING = "__recappEvent";
const READY_LIMIT_MS = 20_000;
const REFUSALS_KEPT = 5;
const LAYOUT_LIMIT_MS = 250;

type Driven = { __recappDriver?: DriverHandle };

export interface HeadlessFrame {
  send<K extends CommandType>(type: K, body: Commands[K]["body"], limitMs?: number): Promise<Commands[K]["result"]>;
  ready(limitMs?: number): Promise<Place>;
  act(step: Step, pace?: Pace): Promise<Acted>;
  look(): Promise<Seen>;
  serialize(): Promise<SerializedPage>;
  picture(): Promise<Buffer>;
  onEvent(listener: (event: DriverEvent) => void): () => void;
  refusals(): Refusal[];
  close(): Promise<void>;
}

export interface HeadlessOptions {
  path?: string;
  viewport?: { width: number; height: number };
  cookies?: Record<string, string>;
}

function leftThePage(error: unknown): boolean {
  return /context was destroyed|navigat|Target (page, context or browser has been )?closed|frame was detached/i.test(error instanceof Error ? error.message : String(error));
}

export async function openHeadlessFrame(browser: Browser, embedOrigin: string, options: HeadlessOptions = {}): Promise<HeadlessFrame> {
  const context: BrowserContext = await browser.newContext({ viewport: { ...(options.viewport ?? VIEWPORT) }, deviceScaleFactor: 1, colorScheme: COLOR_SCHEME, ...GUARDED_CONTEXT });
  const cookies = Object.entries(options.cookies ?? {}).map(([name, value]) => ({ name, value, url: embedOrigin }));
  if (cookies.length > 0) await context.addCookies(cookies).catch(() => {});
  const page: Page = await context.newPage();
  const listeners = new Set<(event: DriverEvent) => void>();
  const refused: Refusal[] = [];
  let place: Place | null = null;
  let waiting: ((place: Place) => void)[] = [];
  let closed = false;
  let stalled: string | null = null;

  const failed = (id: number, code: FailureCode, error: string): object => ({ recapp: PROTOCOL, id, ok: false, code, error });
  const arrived = (at: Place): void => {
    place = at;
    for (const resolve of waiting.splice(0)) resolve(at);
  };

  const link = new DriverLink((command: Command) => {
    page
      .evaluate((sent) => (window as unknown as Driven).__recappDriver?.command(sent) ?? null, command)
      .then(
        (answer) => link.receive(answer ?? failed(command.id, "gone", "The page that is open has no driver, so it is not a page of the product")),
        (error: unknown) => {
          if (!leftThePage(error)) link.receive(failed(command.id, "failed", error instanceof Error ? error.message : String(error)));
        },
      );
  });

  await guardPage(context, page, embedOrigin, (refusal) => {
    refused.push(refusal);
    if (refused.length > REFUSALS_KEPT) refused.shift();
  });
  await page.exposeFunction(EVENT_BINDING, (data: unknown) => {
    const event = link.receive(data);
    if (!event) return;
    if (event.event === "leaving") place = null;
    else if (event.event === "stalled") stalled = event.reason;
    else if (event.event === "ready" || event.event === "moved") {
      stalled = null;
      arrived({ url: event.url, title: event.title });
    }
    for (const listener of [...listeners]) listener(event);
  });
  page.on("load", () => {
    void page
      .evaluate(() => ((window as unknown as Driven).__recappDriver ? null : { url: location.pathname + location.search + location.hash, title: document.title }))
      .then(
        (bare) => {
          if (!bare) return;
          link.drop("The page that opened has no driver, so it is not a page of the product");
          arrived(bare);
        },
        () => {},
      );
  });

  function ready(limitMs = READY_LIMIT_MS): Promise<Place> {
    if (place) return Promise.resolve(place);
    return new Promise((resolve, reject) => {
      const done = (at: Place): void => {
        clearTimeout(timer);
        resolve(at);
      };
      const timer = setTimeout(() => {
        waiting = waiting.filter((one) => one !== done);
        reject(new Error(stalled === null ? `The page did not finish loading in ${Math.round(limitMs / 1000)} s` : `The product is not answering: ${stalled}`));
      }, limitMs);
      waiting.push(done);
    });
  }

  const frame: HeadlessFrame = {
    send: (type, body, limitMs) => link.send(type, body, limitMs),
    ready,
    async act(step, pace = "fast") {
      await ready();
      if (step.action === "viewport") {
        const size = sizesOf(step.value)?.[0];
        if (!size) throw new Error(sizesProblem(step.value) ?? `"${step.value}" is not a size`);
        await page.setViewportSize(size);
        await page
          .evaluate(
            (limitMs) =>
              new Promise<void>((resolve) => {
                setTimeout(resolve, limitMs);
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
              }),
            LAYOUT_LIMIT_MS,
          )
          .catch(() => {});
      }
      const acted = await link.send("act", { step, pace });
      if (!acted.navigating) return acted;
      if (step.action === "goto") place = null;
      const at = await ready();
      await link.send("quiet", { limitMs: 2500 }).catch(() => {});
      return { ...acted, ...at };
    },
    async look() {
      await ready();
      return link.send("look", {});
    },
    async serialize() {
      await ready();
      return link.send("serialize", {});
    },
    async picture() {
      await ready();
      return page.screenshot({ type: "png", scale: "css" });
    },
    onEvent(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refusals: () => [...refused],
    async close() {
      if (closed) return;
      closed = true;
      link.drop("The page was closed");
      await context.close().catch(() => {});
    },
  };

  try {
    await page.goto(new URL(options.path ?? "/", embedOrigin).href, { waitUntil: "commit", timeout: READY_LIMIT_MS });
    await ready();
  } catch (error) {
    await frame.close();
    throw error;
  }
  return frame;
}
