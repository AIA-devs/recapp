import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from "playwright";
import { freePort, planLaunch, startApp, type RunningApp } from "../app.js";
import { VIEWPORT, type Beat } from "../presentation.js";
import type { Recap } from "../recap.js";
import { ariaFileOf, ariaOf, insideProduct, runBeat } from "../recorder.js";
import { IdleTimer } from "./idle.js";
import { keyPlan, leavesScript, modifierChanges, nextPress, queueInput, type Button, type Input, type KeyInput, type PointerInput, type Press } from "./input.js";
import { exactness, planReplay, replaySteps } from "./replay.js";
import { advance, ASLEEP, type LiveEvent, type LiveStatus } from "./status.js";

export const IDLE_MS = 10 * 60_000;
const FRAME_QUALITY = 80;
const FRAME_GAP_MS = 40;
const PRODUCT_CHECK_MS = 2000;
const POPUP_LOAD_MS = 5000;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

export interface Watcher {
  status(status: LiveStatus): void;
  frame(frame: Buffer): void;
}

interface View {
  context: BrowserContext;
  page: Page;
  cdp: CDPSession;
  navigationStatus: number | null;
  pristine: boolean;
}

interface Running {
  app: RunningApp;
  browser: Browser;
  view: View;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function portIsFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "0.0.0.0", () => probe.close(() => resolve(true)));
  });
}

async function pickPort(preferred: number | null): Promise<number> {
  if (preferred !== null && (await portIsFree(preferred))) return preferred;
  return freePort();
}

function shownUrl(url: string): string | null {
  return /^https?:/.test(url) ? url : null;
}

function changesData(method: string, url: string): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return false;
  return URL.canParse(url) && LOCAL_HOSTS.has(new URL(url).hostname);
}

function unknownKey(error: unknown): boolean {
  return /Unknown key/.test(messageOf(error));
}

export class LiveSession {
  private current: LiveStatus = ASLEEP;
  private running: Running | null = null;
  private starting: Promise<void> = Promise.resolve();
  private wakes = 0;
  private lane: Promise<unknown> = Promise.resolve();
  private closed = false;
  private readonly watchers = new Set<Watcher>();
  private readonly idle: IdleTimer;
  private frame: Buffer | null = null;
  private position: number | null = null;
  private changes = 0;
  private dataChanged = false;
  private viewerRestores = 0;
  private readonly inputs: Input[] = [];
  private draining = false;
  private readonly keys = new Map<string, string>();
  private readonly buttons = new Set<Button>();
  private pointer: { x: number; y: number } | null = null;
  private press: Press | null = null;

  constructor(
    private readonly dir: string,
    private readonly recap: () => Recap | null,
    idleMs: number = IDLE_MS,
  ) {
    this.idle = new IdleTimer(idleMs, () => void this.sleep());
  }

  status(): LiveStatus {
    return { ...this.current };
  }

  wake(): LiveStatus {
    if (this.closed) return this.status();
    this.idle.touch();
    if (this.current.state === "asleep" || this.current.state === "failed") {
      this.apply({ type: "wake" });
      this.starting = this.start(++this.wakes);
    }
    return this.status();
  }

  async sleep(): Promise<LiveStatus> {
    this.wakes++;
    const starting = this.starting;
    const run = this.running;
    this.running = null;
    this.forget();
    this.apply({ type: "slept" });
    await Promise.allSettled([starting, run ? this.stop(run) : null]);
    return this.status();
  }

  async close(): Promise<void> {
    this.closed = true;
    await this.sleep();
  }

  watch(watcher: Watcher): () => void {
    this.watchers.add(watcher);
    this.idle.hold();
    this.wake();
    watcher.status(this.status());
    if (this.frame) watcher.frame(this.frame);
    let watching = true;
    return () => {
      if (!watching) return;
      watching = false;
      this.watchers.delete(watcher);
      this.idle.release();
      if (this.watchers.size === 0 && this.running) void this.job((run) => this.releaseInputs(run.view), false).catch(() => {});
    };
  }

  restore(snapshotId: number, fromViewer = false): Promise<void> {
    const recap = this.recap();
    if (!recap?.snapshots.some((snapshot) => snapshot.id === snapshotId)) {
      return Promise.reject(new Error(`This recap has no snapshot ${snapshotId}`));
    }
    const ticket = fromViewer ? ++this.viewerRestores : null;
    const superseded = () => ticket !== null && ticket !== this.viewerRestores;
    this.wake();
    return this.job(async (run) => {
      if (superseded()) return;
      const steps = replaySteps(recap.presentation, recap.snapshots);
      const plan = planReplay(
        steps.map((step) => step.snapshotId),
        snapshotId,
        this.position,
      );
      if (!plan.fresh && plan.play.length === 0) {
        this.announce();
        return;
      }
      this.apply({ type: "restoring", fresh: plan.fresh }, run);
      try {
        if (plan.fresh) {
          if (!run.view.pristine) await this.replaceView(run);
          this.position = null;
          this.dataChanged = this.changes > 0;
        } else {
          await this.releaseInputs(run.view);
        }
        run.view.pristine = false;
        for (const id of plan.play) {
          if (superseded()) break;
          const step = steps.find((candidate) => candidate.snapshotId === id);
          if (!step) throw new Error(`The show has no snapshot ${id}`);
          await runBeat(run.view.page, step.beat, run.app.url);
          if (this.running !== run) throw new Error("The live page was put to sleep");
          this.position = id;
          this.apply({ type: "reached", snapshotId: id }, run);
        }
        const warning = this.position === snapshotId ? await this.compare(run, recap, snapshotId) : null;
        this.apply({ type: "restored", warning }, run);
      } catch (error) {
        const reached = this.position;
        this.position = null;
        const where = reached === null ? "from the start of the show" : `after snapshot ${reached}`;
        this.apply({ type: "restored", warning: `The live page could not be brought to snapshot ${snapshotId}. Replaying stopped ${where}: ${messageOf(error)}` }, run);
        void this.checkProduct(run);
        throw error;
      }
    });
  }

  act(beat: Beat): Promise<{ url: string; status: number | null }> {
    this.wake();
    return this.job(async (run) => {
      if (beat.action === "goto") insideProduct(beat.value, run.app.url);
      await this.releaseInputs(run.view);
      this.leaveScript(run);
      try {
        await runBeat(run.view.page, beat, run.app.url);
      } catch (error) {
        void this.checkProduct(run);
        throw error;
      }
      return { url: run.view.page.url(), status: run.view.navigationStatus };
    });
  }

  look(): Promise<{ url: string; title: string; aria: string }> {
    this.wake();
    return this.job(async (run) => {
      const page = run.view.page;
      return { url: page.url(), title: await page.title(), aria: await ariaOf(page) };
    });
  }

  screenshot(): Promise<Buffer> {
    this.wake();
    return this.job((run) => run.view.page.screenshot({ type: "png", scale: "css" }));
  }

  input(input: Input): void {
    if (this.current.state !== "ready" || !this.running) return;
    this.idle.touch();
    if (!queueInput(this.inputs, input) || this.draining) return;
    this.draining = true;
    this.job((run) => this.drain(run), false).catch(() => {
      this.draining = false;
      this.inputs.length = 0;
    });
  }

  private apply(event: LiveEvent, run?: Running): void {
    if (run && this.running !== run) return;
    const next = advance(this.current, event);
    if (next === this.current) return;
    this.current = next;
    this.announce();
  }

  private announce(): void {
    const status = this.status();
    for (const watcher of this.watchers) watcher.status(status);
  }

  private pushFrame(frame: Buffer): void {
    this.frame = frame;
    for (const watcher of this.watchers) watcher.frame(frame);
  }

  private forget(): void {
    this.idle.stop();
    this.frame = null;
    this.position = null;
    this.changes = 0;
    this.dataChanged = false;
    this.inputs.length = 0;
    this.forgetInputs();
  }

  private forgetInputs(): void {
    this.keys.clear();
    this.buttons.clear();
    this.pointer = null;
    this.press = null;
  }

  private job<T>(work: (run: Running) => Promise<T>, waking = true): Promise<T> {
    const result = this.lane.then(async () => {
      if (waking) this.wake();
      await this.starting;
      const run = this.running;
      if (!run) throw new Error(this.current.error ?? "The live page is asleep");
      this.idle.hold();
      try {
        return await work(run);
      } catch (error) {
        if (this.running !== run) throw new Error("The live page was put to sleep");
        throw error;
      } finally {
        this.idle.release();
      }
    });
    this.lane = result.catch(() => {});
    return result;
  }

  private prepared(): Recap {
    const recap = this.recap();
    if (!recap) throw new Error("This recap no longer exists");
    const failed = recap.stages.some((stage) => stage.status === "failed");
    if (recap.stages.some((stage) => stage.status === "running" || (stage.status === "pending" && !failed))) {
      throw new Error("The recap is still being prepared, so its live page cannot be started yet");
    }
    if (recap.snapshots.length === 0) throw new Error("The show of this recap has no browser steps, so there is no live page");
    if (!recap.brief || recap.brief.run.url === "") throw new Error("The recap does not say how to start the product, so there is no live page");
    return recap;
  }

  private async start(wake: number): Promise<void> {
    let app: RunningApp | null = null;
    let browser: Browser | null = null;
    try {
      const recap = this.prepared();
      const run = recap.brief?.run ?? { start: "", url: "", portEnv: "" };
      const portEnv = run.portEnv ?? "";
      const plan = planLaunch({ start: run.start, url: run.url, portEnv }, portEnv.trim() === "" ? null : await pickPort(recap.product?.port ?? null));
      const [startedApp, startedBrowser] = await Promise.allSettled([
        startApp(plan, recap.session.cwd, join(this.dir, "live.log")),
        chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false }),
      ]);
      if (startedApp.status === "fulfilled") app = startedApp.value;
      if (startedBrowser.status === "fulfilled") browser = startedBrowser.value;
      if (startedApp.status === "rejected") throw startedApp.reason;
      if (startedBrowser.status === "rejected") throw startedBrowser.reason;
      if (!app || !browser) throw new Error("The live page could not be started");
      const view = await this.openView(browser);
      const first = await view.page.screenshot({ type: "jpeg", quality: FRAME_QUALITY, scale: "css" });
      if (wake !== this.wakes) throw new Error("The live page was put to sleep while it was waking");
      const running: Running = { app, browser, view };
      this.running = running;
      browser.on("disconnected", () => void this.fail(running, "The browser showing the live page stopped"));
      this.pushFrame(first);
      this.idle.start();
      this.apply({ type: "woken" });
    } catch (error) {
      await Promise.allSettled([browser?.close(), app?.stop()]);
      if (wake === this.wakes) this.apply({ type: "failed", error: messageOf(error) });
    }
  }

  private async stop(run: Running): Promise<void> {
    await Promise.allSettled([run.browser.close(), run.app.stop()]);
  }

  private async fail(run: Running, message: string): Promise<void> {
    if (this.running !== run) return;
    this.running = null;
    this.forget();
    this.apply({ type: "failed", error: message });
    await this.stop(run);
  }

  private async checkProduct(run: Running): Promise<void> {
    const answers = await fetch(run.app.url, { signal: AbortSignal.timeout(PRODUCT_CHECK_MS), redirect: "manual" }).then(
      () => true,
      () => false,
    );
    if (!answers) await this.fail(run, `The product stopped answering at ${run.app.url}`);
  }

  private async openView(browser: Browser): Promise<View> {
    const context = await browser.newContext({ viewport: { ...VIEWPORT }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const view: View = { context, page, cdp, navigationStatus: null, pristine: true };
    const shown = () => this.running?.view === view;
    page.on("response", (response) => {
      if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) view.navigationStatus = response.status();
    });
    page.on("request", (request) => {
      if (shown() && changesData(request.method(), request.url())) this.changes++;
    });
    page.on("framenavigated", (frame) => {
      if (shown() && frame === page.mainFrame()) this.apply({ type: "moved", url: shownUrl(page.url()) });
    });
    page.on("crash", () => {
      const running = this.running;
      if (running?.view === view) void this.fail(running, "The live page crashed");
    });
    context.on("page", (other) => {
      if (other !== page) void this.adopt(view, other);
    });
    cdp.on("Page.screencastFrame", (event) => {
      if (shown()) this.pushFrame(Buffer.from(event.data, "base64"));
      setTimeout(() => void cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {}), FRAME_GAP_MS);
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: FRAME_QUALITY, maxWidth: VIEWPORT.width, maxHeight: VIEWPORT.height });
    return view;
  }

  private async replaceView(run: Running): Promise<void> {
    const old = run.view;
    this.forgetInputs();
    run.view = await this.openView(run.browser);
    await old.context.close().catch(() => {});
  }

  private async adopt(view: View, popup: Page): Promise<void> {
    await popup.waitForLoadState("domcontentloaded", { timeout: POPUP_LOAD_MS }).catch(() => {});
    const url = popup.url();
    await popup.close().catch(() => {});
    if (this.running?.view === view && shownUrl(url)) await view.page.goto(url).catch(() => {});
  }

  private async compare(run: Running, recap: Recap, snapshotId: number): Promise<string | null> {
    const snapshot = recap.snapshots.find((candidate) => candidate.id === snapshotId);
    if (!snapshot) return null;
    const recorded = await readFile(join(this.dir, "snapshots", ariaFileOf(snapshot.file)), "utf8").catch(() => null);
    const page = run.view.page;
    return exactness({
      snapshotId,
      recordedUrl: snapshot.url,
      url: page.url(),
      recordedContent: recorded,
      content: recorded === null ? null : await ariaOf(page),
      dataChanged: this.dataChanged,
    });
  }

  private leaveScript(run: Running): void {
    this.position = null;
    run.view.pristine = false;
    this.apply({ type: "acted" }, run);
  }

  private async drain(run: Running): Promise<void> {
    try {
      for (let input = this.inputs.shift(); input; input = this.inputs.shift()) {
        if (this.running !== run || this.current.state !== "ready") {
          this.inputs.length = 0;
          return;
        }
        if (leavesScript(input)) this.leaveScript(run);
        await this.perform(run.view, input).catch(() => {});
      }
    } finally {
      this.draining = false;
    }
  }

  private async perform(view: View, input: Input): Promise<void> {
    if (input.type === "text") await view.page.keyboard.insertText(input.text);
    else if (input.type === "pointer") await this.point(view, input);
    else await this.type(view, input);
  }

  private async point(view: View, input: PointerInput): Promise<void> {
    const mouse = view.page.mouse;
    if (input.action === "move" || this.pointer?.x !== input.x || this.pointer.y !== input.y) {
      await mouse.move(input.x, input.y);
      this.pointer = { x: input.x, y: input.y };
    }
    if (input.action === "down") {
      this.press = nextPress(this.press, Date.now(), input.x, input.y, input.button);
      this.buttons.add(input.button);
      await mouse.down({ button: input.button, clickCount: this.press.count });
    } else if (input.action === "up") {
      this.buttons.delete(input.button);
      await mouse.up({ button: input.button, clickCount: this.press?.button === input.button ? this.press.count : 1 });
    } else if (input.action === "wheel") {
      await mouse.wheel(input.deltaX, input.deltaY);
    }
  }

  private async type(view: View, input: KeyInput): Promise<void> {
    const keyboard = view.page.keyboard;
    const held = new Set(this.keys.values());
    const { press, release } = modifierChanges(held, input);
    for (const modifier of press) {
      await keyboard.down(modifier);
      this.keys.set(`modifier:${modifier}`, modifier);
    }
    for (const modifier of release) {
      for (const [id, name] of this.keys) if (name === modifier) this.keys.delete(id);
      await keyboard.up(modifier);
    }
    const id = input.code || input.key;
    if (input.action === "up") {
      const name = this.keys.get(id);
      if (name === undefined) return;
      this.keys.delete(id);
      await keyboard.up(name);
      return;
    }
    const plan = keyPlan(input);
    for (const name of plan.names) {
      try {
        await keyboard.down(name);
        this.keys.set(id, name);
        return;
      } catch (error) {
        if (!unknownKey(error)) throw error;
      }
    }
    if (plan.text !== null) await keyboard.insertText(plan.text);
  }

  private async releaseInputs(view: View): Promise<void> {
    const names = new Set(this.keys.values());
    const buttons = [...this.buttons];
    this.keys.clear();
    this.buttons.clear();
    this.press = null;
    for (const name of names) await view.page.keyboard.up(name).catch(() => {});
    for (const button of buttons) await view.page.mouse.up({ button }).catch(() => {});
  }
}
