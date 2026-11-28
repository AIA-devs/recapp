import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from "playwright";
import { freePort, planLaunch, runReset, startApp, type RunningApp } from "../app.js";
import { GUARDED_CONTEXT, guardPage, insideProduct, type Refusal } from "../guard.js";
import { VIEWPORT, type Beat } from "../presentation.js";
import type { Recap } from "../recap.js";
import { ariaFileOf, ariaOf, runBeat } from "../recorder.js";
import { IdleTimer } from "./idle.js";
import { forPlatform, keyPlan, leavesScript, modifierChanges, nextPress, queueInput, type Button, type Input, type KeyInput, type PointerInput, type Press } from "./input.js";
import { exactness, planReplay, replaySteps } from "./replay.js";
import type { Watcher } from "./routes.js";
import { advance, ASLEEP, type LiveEvent, type LiveStatus } from "./status.js";

export type { Watcher } from "./routes.js";

export const IDLE_MS = 10 * 60_000;
const FRAME_QUALITY = 80;
const FRAME_GAP_MS = 40;
const FIRST_FRAME_MS = 300;
const PRODUCT_CHECK_MS = 2000;
const INPUTS_PER_TURN = 25;
const REFUSALS_KEPT = 3;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);
const NO_INPUT: Record<LiveStatus["state"], string> = {
  asleep: "The live page is asleep, so it takes no input",
  waking: "The live page is still waking, so it takes no input yet",
  restoring: "The live page is being brought to a snapshot, so it takes no input until that is done",
  failed: "The live page is not running, so it takes no input",
  ready: "The live page is not running, so it takes no input",
};

interface View {
  context: BrowserContext;
  page: Page;
  cdp: CDPSession;
  navigationStatus: number | null;
  pristine: boolean;
  casting: boolean;
}

interface Running {
  app: RunningApp;
  browser: Browser;
  view: View;
}

interface Heard extends Refusal {
  at: number;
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

function sentences(...parts: (string | null)[]): string | null {
  const said = parts.filter((part): part is string => part !== null && part !== "");
  return said.length > 0 ? said.join(" ") : null;
}

export class LiveSession {
  private current: LiveStatus = ASLEEP;
  private running: Running | null = null;
  private power: Promise<void> = Promise.resolve();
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
  private replaying = false;
  private restoreNote: string | null = null;
  private heard: Heard[] = [];
  private refusals = 0;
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
      const wake = ++this.wakes;
      this.starting = this.power = this.power.then(() => (wake === this.wakes ? this.start(wake) : undefined));
    }
    return this.status();
  }

  async sleep(): Promise<LiveStatus> {
    this.wakes++;
    const run = this.running;
    this.running = null;
    this.forget();
    this.apply({ type: "slept" });
    const stopped = this.power.then(() => (run ? this.stop(run) : undefined));
    this.power = stopped;
    await stopped;
    return this.status();
  }

  async close(): Promise<void> {
    this.closed = true;
    await this.sleep();
  }

  watch(watcher: Watcher): () => void {
    this.watchers.add(watcher);
    this.wake();
    watcher.status(this.status());
    if (this.frame) watcher.frame(this.frame);
    this.syncCast();
    let watching = true;
    return () => {
      if (!watching) return;
      watching = false;
      this.watchers.delete(watcher);
      this.syncCast();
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
      this.replaying = true;
      try {
        const steps = replaySteps(recap.presentation, recap.snapshots);
        const plan = planReplay(
          steps.map((step) => step.snapshotId),
          snapshotId,
          this.position,
        );
        if (!plan.fresh && plan.play.length === 0 && this.current.state === "ready") {
          this.announce();
          return;
        }
        this.restoreNote = null;
        this.heard = [];
        this.apply({ type: "restoring", fresh: plan.fresh }, run);
        let aboutReset: string | null = null;
        if (plan.fresh) {
          aboutReset = await this.resetData(recap);
          if (!run.view.pristine) await this.replaceView(run);
          this.position = null;
          this.dataChanged = this.changes > 0;
        } else {
          await this.releaseInputs(run.view);
        }
        run.view.pristine = false;
        for (const id of plan.play) {
          if (superseded()) return;
          const step = steps.find((candidate) => candidate.snapshotId === id);
          if (!step) throw new Error(`The show has no snapshot ${id}`);
          await runBeat(run.view.page, this.onProduct(step.beat, run, recap), run.app.url);
          if (this.running !== run) throw new Error("The live page was put to sleep");
          this.position = id;
          this.apply({ type: "reached", snapshotId: id }, run);
        }
        if (superseded()) return;
        const difference = await this.compare(run, recap, snapshotId);
        this.restoreNote = difference === null ? null : sentences(difference, aboutReset);
        this.apply({ type: "restored", warning: this.warning() }, run);
      } catch (error) {
        const reached = this.position;
        this.position = null;
        const where = reached === null ? "before the first snapshot" : `after snapshot ${reached}`;
        const reason = messageOf(error).replace(/[.\s]+$/, "");
        this.restoreNote = `The live page could not be brought to snapshot ${snapshotId}. Replaying stopped ${where}: ${reason}. The action that failed may have changed the page, so it is not known to be at any snapshot.`;
        this.apply({ type: "restored", warning: this.warning(), offScript: true }, run);
        void this.checkProduct(run);
        throw new Error(this.restoreNote);
      } finally {
        this.replaying = false;
      }
    });
  }

  act(beat: Beat): Promise<{ url: string; status: number | null }> {
    this.wake();
    return this.job(async (run) => {
      const step = this.onProduct(beat, run, this.recap());
      await this.releaseInputs(run.view);
      this.leaveScript(run);
      const before = this.refusals;
      run.view.navigationStatus = null;
      try {
        await runBeat(run.view.page, step, run.app.url);
      } catch (error) {
        void this.checkProduct(run);
        throw error;
      }
      const refused = this.heard.find((refusal) => refusal.breaks && refusal.at > before);
      if (refused) throw new Error(refused.text);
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

  input(input: Input): string | null {
    if (this.current.state !== "ready" || !this.running) return NO_INPUT[this.current.state];
    this.idle.touch();
    if (!queueInput(this.inputs, input)) return "Too much input is waiting for the live page, so this was dropped";
    this.pump();
    return null;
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

  private warning(): string | null {
    return sentences(this.restoreNote, ...this.heard.map((refusal) => refusal.text));
  }

  private onRefusal(view: View, refusal: Refusal): void {
    if (this.running?.view !== view) return;
    const at = ++this.refusals;
    this.heard = [...this.heard.filter((known) => known.text !== refusal.text), { ...refusal, at }].slice(-REFUSALS_KEPT);
    if (!this.replaying) this.apply({ type: "warned", warning: this.warning() });
  }

  private forget(): void {
    this.idle.stop();
    this.frame = null;
    this.position = null;
    this.changes = 0;
    this.dataChanged = false;
    this.restoreNote = null;
    this.heard = [];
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
        if (this.running !== run) throw new Error(this.current.error ?? "The live page was put to sleep");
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
      const view = await this.openView(browser, app.url);
      if (wake !== this.wakes) throw new Error("The live page was put to sleep while it was waking");
      const running: Running = { app, browser, view };
      this.running = running;
      browser.on("disconnected", () => void this.fail(running, "The browser showing the live page stopped"));
      void app.exited.then(() => this.fail(running, `The product stopped on its own while the live page was open. What it printed is in ${join(this.dir, "live.log")}`));
      this.idle.start();
      this.apply({ type: "woken" });
      this.syncCast();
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
    const stopped = this.power.then(() => this.stop(run));
    this.power = stopped;
    await stopped;
  }

  private async checkProduct(run: Running): Promise<void> {
    const answers = await fetch(run.app.url, { signal: AbortSignal.timeout(PRODUCT_CHECK_MS), redirect: "manual" }).then(
      () => true,
      () => false,
    );
    if (!answers) await this.fail(run, `The product stopped answering at ${run.app.url}`);
  }

  private async resetData(recap: Recap): Promise<string | null> {
    const command = (recap.brief?.run.reset ?? "").trim();
    if (command === "") return null;
    if (recap.options.reset !== true) {
      return `The project has a command that puts its data back, "${command}", but RECAPP was not allowed to run it. Start the recap with --reset to allow that.`;
    }
    try {
      await runReset(command, recap.session.cwd, join(this.dir, "live.log"));
      this.changes = 0;
      return null;
    } catch (error) {
      return `The command that puts the product's data back, "${command}", failed: ${messageOf(error).replace(/[.\s]+$/, "")}.`;
    }
  }

  private onProduct(beat: Beat, run: Running, recap: Recap | null): Beat {
    if (beat.action !== "goto") return beat;
    return { ...beat, value: insideProduct(beat.value, run.app.url, [recap?.brief?.run.url ?? "", recap?.product?.url ?? ""]) };
  }

  private async openView(browser: Browser, productUrl: string): Promise<View> {
    const context = await browser.newContext({ viewport: { ...VIEWPORT }, deviceScaleFactor: 2, ...GUARDED_CONTEXT });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const view: View = { context, page, cdp, navigationStatus: null, pristine: true, casting: false };
    const shown = () => this.running?.view === view;
    await guardPage(context, page, productUrl, (refusal) => this.onRefusal(view, refusal));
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
    cdp.on("Page.screencastFrame", (event) => {
      if (shown() && view.casting) this.pushFrame(Buffer.from(event.data, "base64"));
      setTimeout(() => void cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {}), FRAME_GAP_MS);
    });
    return view;
  }

  private async replaceView(run: Running): Promise<void> {
    const old = run.view;
    this.forgetInputs();
    run.view = await this.openView(run.browser, run.app.url);
    this.syncCast();
    await old.context.close().catch(() => {});
  }

  private syncCast(): void {
    const view = this.running?.view;
    if (view) void this.cast(view).catch(() => {});
  }

  private async cast(view: View): Promise<void> {
    const wanted = this.watchers.size > 0;
    if (view.casting === wanted) return;
    view.casting = wanted;
    if (!wanted) {
      this.frame = null;
      await view.cdp.send("Page.stopScreencast");
      return;
    }
    await view.cdp.send("Page.startScreencast", { format: "jpeg", quality: FRAME_QUALITY, maxWidth: VIEWPORT.width, maxHeight: VIEWPORT.height });
    await new Promise((resolve) => setTimeout(resolve, FIRST_FRAME_MS));
    if (this.running?.view !== view || !view.casting || this.frame !== null) return;
    const picture = await view.page.screenshot({ type: "jpeg", quality: FRAME_QUALITY, scale: "css" });
    if (this.running?.view === view && view.casting && this.frame === null) this.pushFrame(picture);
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

  private pump(): void {
    if (this.draining) return;
    this.draining = true;
    this.job((run) => this.drain(run), false).catch(() => {
      this.draining = false;
      this.inputs.length = 0;
    });
  }

  private async drain(run: Running): Promise<void> {
    try {
      for (let taken = 0; taken < INPUTS_PER_TURN; taken++) {
        const input = this.inputs.shift();
        if (!input) return;
        if (this.running !== run || this.current.state !== "ready") {
          this.inputs.length = 0;
          return;
        }
        if (leavesScript(input)) this.leaveScript(run);
        await this.perform(run.view, input).catch(() => {});
      }
    } finally {
      this.draining = false;
      if (this.inputs.length > 0) this.pump();
    }
  }

  private async perform(view: View, input: Input): Promise<void> {
    if (input.type === "text") await view.page.keyboard.insertText(input.text);
    else if (input.type === "pointer") await this.point(view, input);
    else await this.type(view, forPlatform(input));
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
    const plan = keyPlan(input);
    const id = input.code || input.key;
    if (input.action === "down" && plan.names.length === 0) {
      if (plan.text !== null) await keyboard.insertText(plan.text);
      return;
    }
    const held = new Set(this.keys.values());
    const { press, release } = modifierChanges(held, input);
    for (const modifier of press) {
      await keyboard.down(modifier);
      this.keys.set(`modifier:${modifier}`, modifier);
    }
    for (const modifier of release) {
      for (const [key, name] of this.keys) if (name === modifier) this.keys.delete(key);
      await keyboard.up(modifier);
    }
    if (input.action === "up") {
      const name = this.keys.get(id);
      if (name === undefined) return;
      this.keys.delete(id);
      await keyboard.up(name);
      return;
    }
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
