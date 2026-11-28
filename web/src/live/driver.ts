import type { Beat } from "../../../src/presentation.js";
import { embedOriginFrom, placeIn, reloadsPage } from "../../../src/live-stage/embed.js";

export interface PageBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FramePage {
  place: string;
  title: string;
}

export interface Located {
  box: PageBox;
  options: string[] | null;
}

export interface Performed {
  box: PageBox | null;
  settled: boolean;
  page: FramePage;
}

export type FrameEvent = { kind: "ready"; page: FramePage } | { kind: "leaving" } | { kind: "typed"; char: string } | { kind: "viewer"; input: string };

type Answer = Record<string, unknown> & { ok: boolean; error?: unknown };

const CALL_LIMIT_MS = 15_000;
const NAVIGATION_LIMIT_MS = 20_000;
const SAME_PAGE_MS = 400;

export function embedOrigin(): string | null {
  return embedOriginFrom(window.location.search, window.location.protocol, window.location.hostname);
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function boxOf(value: unknown): PageBox | null {
  if (typeof value !== "object" || value === null) return null;
  const box = value as Record<string, unknown>;
  const numbers = [box.x, box.y, box.width, box.height];
  if (!numbers.every((one) => typeof one === "number" && Number.isFinite(one))) return null;
  return { x: box.x as number, y: box.y as number, width: box.width as number, height: box.height as number };
}

function pageOf(answer: Record<string, unknown>): FramePage {
  return { place: placeIn(textOf(answer.url) || "/"), title: textOf(answer.title) };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FrameDriver {
  private frame: HTMLIFrameElement | null = null;
  private page: FramePage | null = null;
  private readonly waiting = new Map<number, { resolve: (answer: Answer) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private readyWaiters: ((page: FramePage) => void)[] = [];
  private leavingWaiters: (() => void)[] = [];
  private readonly listeners = new Set<(event: FrameEvent) => void>();
  private nextId = 1;
  private leaves = 0;

  constructor(readonly origin: string) {
    window.addEventListener("message", this.onMessage);
  }

  get ready(): FramePage | null {
    return this.page;
  }

  attach(frame: HTMLIFrameElement | null): void {
    this.frame = frame;
    if (!frame) this.forget("The frame was removed");
  }

  on(listener: (event: FrameEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async load(place: string, limitMs: number): Promise<FramePage> {
    const frame = this.frame;
    if (!frame) throw new Error("There is no frame to load the product in");
    this.forget("The frame was loaded again");
    await this.blank(frame);
    if (this.frame !== frame) throw new Error("The frame was removed");
    frame.src = new URL(place, this.origin).href;
    return this.untilReady(limitMs);
  }

  unload(): void {
    this.forget("The frame was emptied");
    if (this.frame && this.frame.getAttribute("src") !== "about:blank") this.frame.src = "about:blank";
  }

  untilReady(limitMs: number): Promise<FramePage> {
    if (this.page) return Promise.resolve(this.page);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.readyWaiters = this.readyWaiters.filter((waiter) => waiter !== done);
        reject(new Error(`The product's page did not load in the frame within ${Math.round(limitMs / 1000)} s`));
      }, limitMs);
      const done = (page: FramePage) => {
        clearTimeout(timer);
        resolve(page);
      };
      this.readyWaiters.push(done);
    });
  }

  async locate(beat: Beat): Promise<Located> {
    const answer = await this.call("locate", beat);
    const box = boxOf(answer.box);
    if (!box) throw new Error(`The page did not say where "${beat.text}" acts`);
    const options = Array.isArray(answer.options) ? answer.options.map(textOf) : null;
    return { box, options };
  }

  async perform(beat: Beat, fast: boolean): Promise<Performed> {
    if (beat.action === "goto") return this.go(placeIn(beat.value));
    const leaves = this.leaves;
    let answer: Answer;
    try {
      answer = await this.call("perform", { ...beat, fast });
    } catch (error) {
      if (this.leaves === leaves) throw error;
      return { box: null, settled: true, page: await this.untilReady(NAVIGATION_LIMIT_MS) };
    }
    if (this.leaves !== leaves || !this.page) return { box: boxOf(answer.box), settled: true, page: await this.untilReady(NAVIGATION_LIMIT_MS) };
    const page = pageOf(answer);
    this.page = page;
    return { box: boxOf(answer.box), settled: answer.settled === true, page };
  }

  async look(): Promise<{ page: FramePage; aria: string }> {
    const answer = await this.call("look", null);
    return { page: pageOf(answer), aria: textOf(answer.aria) };
  }

  destroy(): void {
    window.removeEventListener("message", this.onMessage);
    this.forget("The stage was closed");
    this.listeners.clear();
    this.frame = null;
  }

  private async go(place: string): Promise<Performed> {
    const reloads = reloadsPage(this.page?.place ?? null, place);
    const leaves = this.leaves;
    const left = reloads ? this.untilLeaving(NAVIGATION_LIMIT_MS) : null;
    left?.catch(() => {});
    try {
      await this.call("perform", { kind: "do", text: `Open ${place}`, action: "goto", find: "", role: "", query: "", value: place });
    } catch (error) {
      if (this.leaves === leaves) throw error;
    }
    if (left) {
      await left;
      return { box: null, settled: true, page: await this.untilReady(NAVIGATION_LIMIT_MS) };
    }
    await sleep(SAME_PAGE_MS / 4);
    const page = (await this.look()).page;
    this.page = page;
    return { box: null, settled: true, page };
  }

  private untilLeaving(limitMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.leavingWaiters = this.leavingWaiters.filter((waiter) => waiter !== done);
        reject(new Error(`The product's page did not open the next page within ${Math.round(limitMs / 1000)} s`));
      }, limitMs);
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      this.leavingWaiters.push(done);
    });
  }

  private call(type: string, beat: unknown): Promise<Answer> {
    const target = this.frame?.contentWindow;
    if (!target || !this.page) return Promise.reject(new Error("The product's page is not ready in the frame"));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiting.delete(id)) reject(new Error(`The product's page did not answer "${type}"`));
      }, CALL_LIMIT_MS);
      this.waiting.set(id, { resolve, reject, timer });
      target.postMessage({ recapp: 1, id, type, beat }, this.origin);
    });
  }

  private blank(frame: HTMLIFrameElement): Promise<void> {
    if (frame.getAttribute("src") === null || frame.getAttribute("src") === "about:blank") return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        frame.removeEventListener("load", done);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, SAME_PAGE_MS);
      frame.addEventListener("load", done);
      frame.src = "about:blank";
    });
  }

  private forget(reason: string): void {
    this.page = null;
    for (const [id, call] of this.waiting) {
      clearTimeout(call.timer);
      call.reject(new Error(reason));
      this.waiting.delete(id);
    }
  }

  private emit(event: FrameEvent): void {
    for (const listener of [...this.listeners]) listener(event);
  }

  private readonly onMessage = (event: MessageEvent): void => {
    if (event.origin !== this.origin || !this.frame || event.source !== this.frame.contentWindow) return;
    const message = event.data as Record<string, unknown> | null;
    if (!message || typeof message !== "object" || message.recapp !== 1) return;
    if (message.event === "ready") {
      this.page = pageOf(message);
      const page = this.page;
      for (const waiter of this.readyWaiters.splice(0)) waiter(page);
      this.emit({ kind: "ready", page });
      return;
    }
    if (message.event === "leaving") {
      this.leaves++;
      this.forget("The product's page was left");
      for (const waiter of this.leavingWaiters.splice(0)) waiter();
      this.emit({ kind: "leaving" });
      return;
    }
    if (message.event === "typed") {
      this.emit({ kind: "typed", char: textOf(message.char) });
      return;
    }
    if (message.event === "viewer") {
      this.emit({ kind: "viewer", input: textOf(message.input) });
      return;
    }
    if (typeof message.id !== "number") return;
    const call = this.waiting.get(message.id);
    if (!call) return;
    this.waiting.delete(message.id);
    clearTimeout(call.timer);
    if (message.ok === true) call.resolve(message as Answer);
    else call.reject(new Error(textOf(message.error) || "The product's page refused the command"));
  };
}
