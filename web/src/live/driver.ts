import { DriverLink, embedOrigin, fromFrame, type Acted, type Limit, type NativeList, type EmbedAddress, type Pace, type Seen, type SerializedPage, type Step, type Touched, type ViewerInput, type ViewerPress, viewerPressOf } from "../../../src/embed/protocol.js";
import type { Beat, Box } from "../../../src/presentation.js";
import { currentOption, placeIn, productPath, productPlace, type StepTiming } from "../../../src/live-stage/embed.js";

export interface FramePage {
  place: string;
  title: string;
}

export interface Located {
  box: Box;
  options: string[] | null;
  list: NativeList | null;
}

export interface SelectState {
  box: Box;
  options: string[];
  disabled: boolean[];
  current: number | null;
}

export function listState(list: NativeList): SelectState {
  const current = list.options.findIndex((option) => option.selected);
  return { box: list.box, options: list.options.map((option) => option.label), disabled: list.options.map((option) => option.disabled), current: current >= 0 ? current : null };
}

export interface Performed {
  box: Box | null;
  settled: boolean;
  chosen: string | null;
  list: NativeList | null;
  limit: Limit | null;
  page: FramePage;
}

export type FrameEvent =
  | { kind: "ready"; page: FramePage }
  | { kind: "moved"; page: FramePage }
  | { kind: "leaving" }
  | { kind: "outside"; url: string }
  | { kind: "typed"; key: string }
  | { kind: "viewer"; input: ViewerInput; press: ViewerPress | null }
  | { kind: "lost" };

const NAVIGATION_LIMIT_MS = 20_000;
const BLANK_LIMIT_MS = 400;
const DRIVER_GRACE_MS = 800;
export const NO_DRIVER = "The frame showed a page without RECAPP's driver: an error from the product, or a page from outside it";

export function frameOrigin(embed: EmbedAddress | null | undefined): string | null {
  if (!embed) return null;
  if (embed.port === undefined) return embed.path === undefined ? null : window.location.origin;
  return embedOrigin({ protocol: window.location.protocol, hostname: window.location.hostname }, { port: embed.port });
}

export function frameBase(embed: EmbedAddress | null | undefined): string {
  return embed?.path ?? "";
}

export function stepOf(beat: Pick<Beat, "text" | "action" | "find" | "role" | "query" | "value">): Step {
  return { text: beat.text, action: beat.action, find: beat.find, role: beat.role, query: beat.query, value: beat.value };
}

export class FrameDriver {
  private frame: HTMLIFrameElement | null = null;
  private current: string | null = null;
  private root = "";
  private page: FramePage | null = null;
  private readyWaiters: { after: number; done: (page: FramePage) => void; fail: (error: Error) => void }[] = [];
  private readonly listeners = new Set<(event: FrameEvent) => void>();
  private readonly link: DriverLink;
  private readies = 0;

  constructor() {
    this.link = new DriverLink((command) => {
      const target = this.frame?.contentWindow;
      if (!target || this.current === null) throw new Error("There is no frame to command");
      target.postMessage(command, this.current);
    });
    window.addEventListener("message", this.onMessage);
  }

  get origin(): string | null {
    return this.current;
  }

  get ready(): FramePage | null {
    return this.page;
  }

  get base(): string {
    return this.root;
  }

  setOrigin(origin: string | null, base = ""): boolean {
    if (origin === this.current && base === this.root) return false;
    this.current = origin;
    this.root = base;
    this.forget("The product moved to another address");
    return true;
  }

  attach(frame: HTMLIFrameElement | null): void {
    this.frame?.removeEventListener("load", this.onFrameLoad);
    this.frame = frame;
    frame?.addEventListener("load", this.onFrameLoad);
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
    const origin = this.current;
    if (!frame || origin === null) throw new Error("There is no frame to load the product in");
    this.forget("The frame was loaded again");
    await this.blank(frame);
    if (this.frame !== frame || this.current !== origin) throw new Error("The frame was replaced while it was loading");
    const readies = this.readies;
    frame.src = new URL(productPath(place, this.root), origin).href;
    return this.untilNewPage(readies, limitMs);
  }

  reach(place: string, limitMs: number): Promise<FramePage | null> {
    if (!this.page || this.page.place === place) return Promise.resolve(this.page);
    return new Promise((resolve) => {
      const done = (): void => {
        stop();
        clearTimeout(timer);
        resolve(this.page);
      };
      const stop = this.on((event) => {
        if (event.kind === "lost" || ((event.kind === "moved" || event.kind === "ready") && event.page.place === place)) done();
      });
      const timer = setTimeout(done, limitMs);
    });
  }

  unload(): void {
    this.forget("The frame was emptied");
    if (this.frame && this.frame.getAttribute("src") !== "about:blank") this.frame.src = "about:blank";
  }

  async locate(beat: Pick<Beat, "find" | "role" | "query">, centreMs: number | null = null): Promise<Located> {
    this.mustBeReady();
    const target = { find: beat.find, role: beat.role, query: beat.query };
    const found = await this.link.send("find", centreMs === null ? { target } : { target, centreMs });
    return { box: found.box, options: found.options, list: found.list ?? null };
  }

  async selectState(beat: Pick<Beat, "find" | "role" | "query">, found?: Located): Promise<SelectState | null> {
    const located = found ?? (await this.locate(beat));
    if (located.list) return listState(located.list);
    if (!located.options) return null;
    const seen = await this.look().catch(() => null);
    return { box: located.box, options: located.options, disabled: located.options.map(() => false), current: seen ? currentOption(seen.aria, beat.query, located.options) : null };
  }

  async perform(beat: Pick<Beat, "text" | "action" | "find" | "role" | "query" | "value">, fast: boolean, limitMs?: number, timing: StepTiming | null = null): Promise<Performed> {
    this.mustBeReady();
    const readies = this.readies;
    const pace: Pace = fast ? "fast" : "show";
    const step = stepOf(beat);
    if (this.root !== "" && step.action === "goto") step.value = productPath(placeIn(step.value), this.root);
    const body = timing === null ? { step, pace } : { step, pace, keyGapMs: timing.keyGapMs, result: timing.result };
    const acted: Acted | { navigating: true } = await this.link.send("act", body, limitMs);
    if (acted.navigating || this.readies !== readies || !this.page) {
      const page = await this.untilNewPage(readies, NAVIGATION_LIMIT_MS);
      const full = "box" in acted ? acted : null;
      return { box: full?.box ?? null, settled: true, chosen: full?.chosen ?? null, list: full?.list ?? null, limit: full?.limit ?? null, page };
    }
    const page = this.pageOf(acted);
    this.page = page;
    return { box: acted.box, settled: acted.quiet, chosen: acted.chosen, list: acted.list ?? null, limit: acted.limit ?? null, page };
  }

  async ping(limitMs: number): Promise<void> {
    this.mustBeReady();
    await this.link.send("ping", {}, limitMs);
  }

  async look(): Promise<Seen> {
    this.mustBeReady();
    return this.link.send("look", {});
  }

  async touched(): Promise<Touched> {
    this.mustBeReady();
    return this.link.send("touched", {});
  }

  async serialize(): Promise<SerializedPage> {
    this.mustBeReady();
    return this.link.send("serialize", {});
  }

  destroy(): void {
    window.removeEventListener("message", this.onMessage);
    this.frame?.removeEventListener("load", this.onFrameLoad);
    this.forget("The stage was closed");
    this.listeners.clear();
    this.frame = null;
  }

  private pageOf(place: { url: string; title: string }): FramePage {
    return { place: productPlace(placeIn(place.url || "/"), this.root), title: place.title };
  }

  private blank(frame: HTMLIFrameElement): Promise<void> {
    const src = frame.getAttribute("src");
    if (src === null || src === "about:blank") return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        frame.removeEventListener("load", done);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, BLANK_LIMIT_MS);
      frame.addEventListener("load", done);
      frame.src = "about:blank";
    });
  }

  private mustBeReady(): void {
    if (!this.page || !this.frame?.contentWindow) throw new Error("The product's page is not ready in the frame");
  }

  private untilNewPage(after: number, limitMs: number): Promise<FramePage> {
    if (this.readies > after && this.page) return Promise.resolve(this.page);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.readyWaiters = this.readyWaiters.filter((waiter) => waiter !== entry);
        reject(new Error(`The product's page did not load in the frame within ${Math.round(limitMs / 1000)} s`));
      }, limitMs);
      const entry = {
        after,
        done: (page: FramePage) => {
          clearTimeout(timer);
          resolve(page);
        },
        fail: (error: Error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
      this.readyWaiters.push(entry);
    });
  }

  private forget(reason: string): void {
    this.page = null;
    this.link.drop(reason);
  }

  private emit(event: FrameEvent): void {
    for (const listener of [...this.listeners]) listener(event);
  }

  private readonly onFrameLoad = (): void => {
    const frame = this.frame;
    if (!frame) return;
    try {
      if (frame.contentWindow?.location.href === "about:blank") return;
    } catch {}
    const readies = this.readies;
    setTimeout(() => {
      if (this.frame !== frame || this.readies !== readies) return;
      this.page = null;
      const waiting = this.readyWaiters;
      this.readyWaiters = [];
      this.link.drop(NO_DRIVER);
      for (const waiter of waiting) waiter.fail(new Error(NO_DRIVER));
      if (waiting.length === 0) this.emit({ kind: "lost" });
    }, DRIVER_GRACE_MS);
  };

  private readonly onMessage = (event: MessageEvent): void => {
    if (this.current === null || !fromFrame(event, this.current, this.frame?.contentWindow)) return;
    const message = this.link.receive(event.data);
    if (!message) return;
    switch (message.event) {
      case "ready": {
        this.readies++;
        const page = this.pageOf(message);
        this.page = page;
        const waiting = this.readyWaiters;
        this.readyWaiters = waiting.filter((waiter) => waiter.after >= this.readies);
        for (const waiter of waiting) if (waiter.after < this.readies) waiter.done(page);
        this.emit({ kind: "ready", page });
        return;
      }
      case "moved": {
        const page = this.pageOf(message);
        if (this.page) this.page = page;
        this.emit({ kind: "moved", page });
        return;
      }
      case "leaving":
        this.page = null;
        this.emit({ kind: "leaving" });
        return;
      case "outside":
        this.emit({ kind: "outside", url: message.url });
        return;
      case "typed":
        this.emit({ kind: "typed", key: message.key });
        return;
      case "viewer":
        this.emit({ kind: "viewer", input: message.input, press: viewerPressOf(message.press) });
        return;
    }
  };
}
