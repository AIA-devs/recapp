import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from "playwright";
import { freePort, planLaunch, runReset, startApp, type LaunchPlan, type RunningApp } from "../app.js";
import { daemonHost } from "../config.js";
import { localEmbedOrigin, openHeadlessFrame, renderPage, type EmbedProxy, type EmbedStarter, type HeadlessFrame } from "../embed/index.js";
import type { Acted, SerializedPage, Step } from "../embed/protocol.js";
import { limitForCopy } from "../embed/limits.js";
import { manyPorts } from "../embed/ports.js";
import { GUARDED_CONTEXT, GUARDED_LAUNCH, guardPage, insideProduct, type Refusal } from "../guard.js";
import { VIEWPORT, type Beat } from "../presentation.js";
import type { Recap } from "../recap.js";
import { ariaFileOf, ariaOf, PageHung, runBeat, settle, STEP_LIMIT_MS, within } from "../recorder.js";
import { IdleTimer } from "./idle.js";
import { forPlatform, keyPlan, leavesScript, modifierChanges, nextPress, queueInput, type Button, type Input, type KeyInput, type PointerInput, type Press } from "./input.js";
import { exactness, matchesRecording, placeOf, planReplay, replaySteps } from "./replay.js";
import { glide } from "./scroll.js";
import type { Watcher } from "./routes.js";
import { advance, ASLEEP, type LiveEvent, type LiveStatus } from "./status.js";
import { FrameRoom } from "./frames.js";

export type { Watcher } from "./routes.js";

export const IDLE_MS = 10 * 60_000;
const QUICK_LIMIT_MS = 20_000;
const RESTART_LIMIT_MS = 180_000;
const FRAME_QUALITY = 80;
const FRAME_GAP_MS = 40;
const FIRST_FRAME_MS = 300;
const CAST_RETRY_MS = 1000;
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

export interface SessionOptions {
  idleMs?: number;
  stepLimitMs?: number;
  quickLimitMs?: number;
  embed?: EmbedStarter;
}

export class Replaced extends Error {
  constructor() {
    super("A newer restore took over before this one was done");
  }
}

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
  swapping: boolean;
  embed: EmbedProxy | null;
  embedProblem: string | null;
}

interface Heard extends Refusal {
  at: number;
}

interface Task {
  doing: string;
  limitMs: number;
  waking?: boolean;
  quiet?: boolean;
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

export const COPY_ACTING_MS = 30_000;
const REPLAY_CHECK_MS = 60;

async function settleReplay(page: Page, recorded: string, recordedUrl: string): Promise<void> {
  let settled = false;
  const full = settle(page).finally(() => {
    settled = true;
  });
  const matched = (async () => {
    while (!settled) {
      if (matchesRecording(recorded, recordedUrl, await ariaOf(page), page.url())) return;
      await new Promise((resolve) => setTimeout(resolve, REPLAY_CHECK_MS));
    }
  })();
  await Promise.race([full, matched]);
}

interface Headless {
  run: Running;
  frame: HeadlessFrame;
  at: number | null;
}

function stepOf(beat: Beat): Step {
  return { text: beat.text, action: beat.action, find: beat.find, role: beat.role, query: beat.query, value: beat.value };
}

export class LiveSession {
  readonly frames = new FrameRoom();
  private headless: Headless | null = null;
  private current: LiveStatus = ASLEEP;
  private running: Running | null = null;
  private power: Promise<void> = Promise.resolve();
  private starting: Promise<void> = Promise.resolve();
  private wakes = 0;
  private lane: Promise<unknown> = Promise.resolve();
  private closed = false;
  private readonly watchers = new Set<Watcher>();
  private readonly idle: IdleTimer;
  private readonly stepLimitMs: number;
  private readonly quickLimitMs: number;
  private readonly embed: EmbedStarter | null;
  private frame: Buffer | null = null;
  private position: number | null = null;
  private changes = 0;
  private dataChanged = false;
  private restores = 0;
  private lastActAt = 0;
  private readonly recordings = new Map<string, Promise<string | null>>();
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
    options: SessionOptions = {},
  ) {
    this.idle = new IdleTimer(options.idleMs ?? IDLE_MS, () => void this.sleep());
    this.stepLimitMs = options.stepLimitMs ?? STEP_LIMIT_MS;
    this.quickLimitMs = options.quickLimitMs ?? QUICK_LIMIT_MS;
    this.embed = process.env.RECAPP_EMBED === "off" ? null : (options.embed ?? null);
  }

  status(): LiveStatus {
    const run = this.running;
    if (run?.embed) return { ...this.current, embed: { port: run.embed.port } };
    return run?.embedProblem ? { ...this.current, embedProblem: run.embedProblem } : { ...this.current };
  }

  wake(): LiveStatus {
    if (this.closed) return this.status();
    if (this.current.state === "asleep" || this.current.state === "failed") {
      this.apply({ type: "wake" });
      const wake = ++this.wakes;
      this.starting = this.power = this.power.then(() => (wake === this.wakes ? this.start(wake) : undefined));
    }
    return this.status();
  }

  async sleep(): Promise<LiveStatus> {
    const waking = this.current.state === "waking";
    this.wakes++;
    const run = this.running;
    this.running = null;
    this.forget();
    this.apply({ type: "slept" });
    const stopped = this.power.then(() => (run ? this.stop(run) : undefined));
    this.power = stopped;
    if (!waking) await stopped;
    return this.status();
  }

  async close(): Promise<void> {
    this.closed = true;
    await this.sleep();
    await this.power;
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
      if (this.watchers.size === 0 && this.running) {
        void this.job((run) => this.releaseInputs(run.view), { doing: "the keys a viewer held were being let go", limitMs: this.quickLimitMs, waking: false, quiet: true }).catch(() => {});
      }
    };
  }

  restore(snapshotId: number, fromViewer = false): Promise<void> {
    const recap = this.recap();
    const index = recap ? [...recap.snapshots].sort((a, b) => a.id - b.id).findIndex((snapshot) => snapshot.id === snapshotId) : -1;
    if (!recap || index < 0) return Promise.reject(new Error(`This recap has no snapshot ${snapshotId}`));
    const ticket = ++this.restores;
    const replaced = () => ticket !== this.restores;
    const handOver = () => {
      if (!fromViewer) throw new Replaced();
    };
    const limitMs = this.quickLimitMs + (index + 1) * this.stepLimitMs + RESTART_LIMIT_MS;
    return this.use(async (run) => {
      if (replaced()) return handOver();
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
          const reset = await this.resetData(run, recap);
          aboutReset = reset.note;
          if (reset.restarted || !run.view.pristine) await this.replaceView(run);
          this.position = null;
          this.dataChanged = this.changes > 0;
        } else {
          await this.releaseInputs(run.view);
        }
        run.view.pristine = false;
        for (const id of plan.play) {
          if (replaced()) return handOver();
          const step = steps.find((candidate) => candidate.snapshotId === id);
          if (!step) throw new Error(`The show has no snapshot ${id}`);
          const shot = recap.snapshots.find((snapshot) => snapshot.id === id);
          const recorded = shot ? await this.recording(shot.file) : null;
          const settle = shot && recorded ? (page: Page) => settleReplay(page, recorded, shot.url) : undefined;
          await runBeat(run.view.page, this.onProduct(step.beat, run, recap), run.app.url, { limitMs: this.stepLimitMs, settle });
          if (this.running !== run) throw new Error("The live page was put to sleep");
          this.position = id;
          this.apply({ type: "reached", snapshotId: id }, run);
        }
        if (replaced()) return handOver();
        this.restoreNote = sentences(await this.compare(run, recap, snapshotId), aboutReset);
        this.apply({ type: "restored", warning: this.warning() }, run);
      } catch (error) {
        if (error instanceof Replaced || error instanceof PageHung || this.running !== run) throw error;
        const reached = this.position;
        this.position = null;
        const where = reached === null ? "before the first snapshot" : `after snapshot ${reached}`;
        const reason = messageOf(error).replace(/[.\s]+$/, "");
        this.restoreNote = `The live page could not be brought to snapshot ${snapshotId}. Replaying stopped ${where}: ${reason}. The action that failed may have changed the page, so it is not known to be at any snapshot.`;
        this.apply({ type: "restored", warning: this.warning(), offScript: true }, run);
        throw new Error(this.restoreNote);
      } finally {
        this.replaying = false;
      }
    }, { doing: `it was being brought to snapshot ${snapshotId}`, limitMs });
  }

  follow(snapshotId: number): LiveStatus {
    if (this.closed || this.watchers.size > 0 || Date.now() - this.lastActAt < COPY_ACTING_MS) return this.status();
    if (!this.recap()?.snapshots.some((snapshot) => snapshot.id === snapshotId)) return this.status();
    if (this.current.state === "ready" && !this.current.offScript && this.position === snapshotId) {
      this.idle.touch();
      return this.status();
    }
    void this.restore(snapshotId, true).catch(() => {});
    return this.status();
  }

  putBack(): Promise<string | null> {
    this.restores++;
    return this.use(
      async (run) => {
        const recap = this.recap();
        if (!recap) throw new Error("This recap no longer exists");
        this.restoreNote = null;
        this.heard = [];
        this.apply({ type: "restoring", fresh: true }, run);
        try {
          const reset = await this.resetData(run, recap);
          if (reset.restarted || !run.view.pristine) await this.replaceView(run);
          this.position = null;
          this.dataChanged = false;
          this.restoreNote = reset.note;
          return reset.note;
        } finally {
          this.apply({ type: "restored", warning: this.warning() }, run);
        }
      },
      { doing: "the product's data was being put back", limitMs: this.quickLimitMs + RESTART_LIMIT_MS },
    );
  }

  keep(): LiveStatus {
    if (!this.closed && this.running) this.idle.touch();
    return this.status();
  }

  act(beat: Beat): Promise<{ url: string; status: number | null }> {
    this.lastActAt = Date.now();
    return this.use((run) => this.actHere(run, beat), { doing: `"${beat.text}" was being done on it`, limitMs: this.stepLimitMs + this.quickLimitMs });
  }

  private async actHere(run: Running, beat: Beat): Promise<{ url: string; status: number | null }> {
    this.settle(run);
    const step = this.onProduct(beat, run, this.recap());
    await this.releaseInputs(run.view);
    this.leaveScript(run);
    const before = this.refusals;
    run.view.navigationStatus = null;
    await runBeat(run.view.page, step, run.app.url, { limitMs: this.stepLimitMs, reveal: glide });
    const refused = this.heard.find((refusal) => refusal.breaks && refusal.at > before);
    if (refused) throw new Error(refused.text);
    return { url: run.view.page.url(), status: run.view.navigationStatus };
  }

  private async lookHere(run: Running): Promise<{ url: string; title: string; aria: string }> {
    this.settle(run);
    const page = run.view.page;
    return { url: page.url(), title: await page.title(), aria: await ariaOf(page) };
  }

  private async headlessFrame(run: Running, path = "/"): Promise<HeadlessFrame> {
    const embed = run.embed;
    if (!embed) throw new Error("The product is not embedded, so it has no headless frame");
    if (this.headless?.run === run) return this.headless.frame;
    await this.closeHeadless();
    const frame = await openHeadlessFrame(run.browser, localEmbedOrigin(embed.port, daemonHost()), { path });
    if (this.running !== run) {
      await frame.close();
      throw new Error("The live page was put to sleep");
    }
    this.headless = { run, frame, at: null };
    return frame;
  }

  private async closeHeadless(): Promise<void> {
    const open = this.headless;
    this.headless = null;
    await open?.frame.close().catch(() => {});
  }

  private async headlessAct(run: Running, beat: Beat): Promise<Acted> {
    const frame = await this.headlessFrame(run);
    if (this.headless) this.headless.at = null;
    const before = new Set(frame.refusals());
    const acted = await frame.act(stepOf(beat), "fast");
    const refused = frame.refusals().find((refusal) => refusal.breaks && !before.has(refusal));
    if (refused) throw new Error(refused.text);
    return acted;
  }

  private async headlessAt(run: Running, snapshotId: number): Promise<void> {
    if (this.headless?.run === run && this.headless.at === snapshotId) return;
    const recap = this.recap();
    if (!recap) throw new Error("This recap no longer exists");
    const steps = replaySteps(recap.presentation, recap.snapshots);
    const upTo = steps.findIndex((step) => step.snapshotId === snapshotId);
    if (upTo < 0) throw new Error(`The show has no snapshot ${snapshotId}`);
    await this.closeHeadless();
    await this.resetData(run, recap);
    const first = steps[0];
    const opens = first?.beat.action === "goto";
    const frame = await this.headlessFrame(run, opens && first ? placeOf(first.beat.value) : "/");
    for (const step of steps.slice(opens ? 1 : 0, upTo + 1)) await frame.act(stepOf(step.beat), "fast");
    if (this.headless?.frame === frame) this.headless.at = snapshotId;
  }


  copyStatus(): LiveStatus {
    const status = this.status();
    return this.running?.embed ? { ...status, snapshotId: null, offScript: false } : status;
  }

  async copyRestore(snapshotId: number): Promise<void> {
    if (!this.running) await this.use(async () => undefined, { doing: "it was being woken", limitMs: this.quickLimitMs });
    const run = this.running;
    if (!run || !run.embed) {
      if (this.current.offScript || this.current.snapshotId === snapshotId) return;
      return this.restore(snapshotId);
    }
    if (this.frames.current()) return;
    await this.use((awake) => (awake.embed && !this.frames.current() ? this.headlessAt(awake, snapshotId) : Promise.resolve()), {
      doing: `the page for the copy was being brought to snapshot ${snapshotId}`,
      limitMs: this.quickLimitMs + RESTART_LIMIT_MS + this.stepLimitMs * 4,
    });
  }

  copyAct(beat: Beat): Promise<{ url: string; status: number | null }> {
    if (this.running && !this.running.embed) return this.act(beat);
    this.lastActAt = Date.now();
    return this.use(
      async (run) => {
        if (!run.embed) return this.actHere(run, beat);
        const host = this.frames.current();
        const acted: Acted = host ? await this.frames.act(host, stepOf(beat), "show") : await this.headlessAct(run, beat);
        return { url: new URL(acted.url || "/", run.app.url).href, status: null };
      },
      { doing: `"${beat.text}" was being done on it`, limitMs: this.stepLimitMs + this.quickLimitMs },
    );
  }

  copyLook(): Promise<{ url: string; title: string; aria: string; note?: string }> {
    if (this.running && !this.running.embed) return this.look();
    return this.use(
      async (run) => {
        if (!run.embed) return this.lookHere(run);
        const host = this.frames.current();
        const seen = host ? await this.frames.look(host) : await (await this.headlessFrame(run)).look();
        const page = { url: new URL(seen.url || "/", run.app.url).href, title: seen.title, aria: seen.aria };
        return seen.limit ? { ...page, note: limitForCopy(seen.limit, host !== null) } : page;
      },
      { doing: "it was being read", limitMs: this.quickLimitMs },
    );
  }

  copyPicture(): Promise<Buffer> {
    if (this.running && !this.running.embed) return this.screenshot();
    return this.use(
      async (run) => {
        const embed = run.embed;
        if (!embed) return run.view.page.screenshot({ type: "png", scale: "css" });
        const host = this.frames.current();
        const page: SerializedPage = host ? await this.frames.serialize(host) : await (await this.headlessFrame(run)).serialize();
        return renderPage(run.browser, page, localEmbedOrigin(embed.port, daemonHost()));
      },
      { doing: "a picture of it was being taken", limitMs: this.quickLimitMs },
    );
  }

  look(): Promise<{ url: string; title: string; aria: string }> {
    return this.use((run) => this.lookHere(run), { doing: "it was being read", limitMs: this.quickLimitMs });
  }

  screenshot(): Promise<Buffer> {
    return this.use(
      (run) => {
        this.settle(run);
        return run.view.page.screenshot({ type: "png", scale: "css" });
      },
      { doing: "a picture of it was being taken", limitMs: this.quickLimitMs },
    );
  }

  input(input: Input): string | null {
    if (this.current.state !== "ready" || !this.running) return NO_INPUT[this.current.state];
    this.idle.touch();
    if (!queueInput(this.inputs, input)) return "Too much input is waiting for the live page, so this was dropped";
    this.pump();
    return null;
  }

  private use<T>(work: (run: Running) => Promise<T>, task: Task): Promise<T> {
    this.idle.touch();
    this.wake();
    return this.job(work, task);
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

  private settle(run: Running): void {
    if (this.current.state === "restoring") this.apply({ type: "restored", warning: this.warning() }, run);
  }

  private onRefusal(view: View, refusal: Refusal): void {
    if (this.running?.view !== view) return;
    const at = ++this.refusals;
    this.heard = [...this.heard.filter((known) => known.text !== refusal.text), { ...refusal, at }].slice(-REFUSALS_KEPT);
    if (!this.replaying) this.apply({ type: "warned", warning: this.warning() });
  }

  private forget(): void {
    this.idle.stop();
    void this.closeHeadless();
    this.frames.drop("The live page was put to sleep");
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

  private job<T>(work: (run: Running) => Promise<T>, task: Task): Promise<T> {
    const result = this.lane.then(async () => {
      if (task.waking !== false) this.wake();
      await this.starting;
      const run = this.running;
      if (!run) throw new Error(this.current.error ?? "The live page is asleep");
      if (!task.quiet) this.idle.hold();
      try {
        const late = () => new PageHung(`The live page did not answer for ${Math.round(task.limitMs / 1000)} s while ${task.doing}`);
        return await within(work(run), task.limitMs, late);
      } catch (error) {
        if (error instanceof PageHung) await this.fail(run, `${error.message}. It was stopped, together with the product, and can be woken again.`);
        if (this.running !== run) throw new Error(this.current.error ?? "The live page was put to sleep");
        throw error;
      } finally {
        if (!task.quiet) this.idle.release();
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

  private async launch(recap: Recap, preferred: number | null): Promise<LaunchPlan> {
    const run = recap.brief?.run ?? { start: "", url: "", portEnv: "" };
    const portEnv = run.portEnv ?? "";
    return planLaunch({ start: run.start, url: run.url, portEnv }, portEnv.trim() === "" ? null : await pickPort(preferred));
  }

  private async start(wake: number): Promise<void> {
    let app: RunningApp | null = null;
    let browser: Browser | null = null;
    let embed: EmbedProxy | null = null;
    try {
      const recap = this.prepared();
      const plan = await this.launch(recap, recap.product?.port ?? null);
      const [startedApp, startedBrowser] = await Promise.allSettled([
        startApp(plan, recap.session.cwd, join(this.dir, "live.log")),
        chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, ...GUARDED_LAUNCH }),
      ]);
      if (startedApp.status === "fulfilled") app = startedApp.value;
      if (startedBrowser.status === "fulfilled") browser = startedBrowser.value;
      if (startedApp.status === "rejected") throw startedApp.reason;
      if (startedBrowser.status === "rejected") throw startedBrowser.reason;
      if (!app || !browser) throw new Error("The live page could not be started");
      const view = await this.openView(browser, app.url);
      let embedProblem = this.embed ? manyPorts(recap.brief?.run) : null;
      if (this.embed && embedProblem === null) {
        embed = await this.embed(app.url, () => this.idle.touch()).catch((error: unknown) => {
          embedProblem = `The product could not be put in a frame: ${messageOf(error)}`;
          return null;
        });
      }
      if (wake !== this.wakes) throw new Error("The live page was put to sleep while it was waking");
      const running: Running = { app, browser, view, swapping: false, embed, embedProblem };
      this.running = running;
      browser.on("disconnected", () => void this.fail(running, "The browser showing the live page stopped"));
      this.watchProduct(running, app);
      this.idle.start();
      this.apply({ type: "woken" });
      this.syncCast();
    } catch (error) {
      await Promise.allSettled([browser?.close(), app?.stop(), embed?.close()]);
      if (wake === this.wakes) this.apply({ type: "failed", error: messageOf(error) });
    }
  }

  private watchProduct(run: Running, app: RunningApp): void {
    void app.exited.then(() => {
      if (run.app !== app || run.swapping) return;
      void this.fail(run, `The product stopped on its own while the live page was open. What it printed is in ${join(this.dir, "live.log")}`);
    });
  }

  private async stop(run: Running): Promise<void> {
    await Promise.allSettled([run.browser.close(), run.app.stop(), run.embed?.close()]);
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

  private async resetData(run: Running, recap: Recap): Promise<{ note: string | null; restarted: boolean }> {
    const command = (recap.brief?.run.reset ?? "").trim();
    if (command === "") return { note: null, restarted: false };
    const unchanged = "The product's data was not put back before this replay";
    if (recap.options.reset !== true) {
      return { note: `${unchanged}: the project has a command for that, "${command}", but RECAPP was not allowed to run it. Start the recap with --reset to allow that.`, restarted: false };
    }
    const port = Number(new URL(run.app.url).port) || null;
    run.swapping = true;
    let note: string | null = null;
    try {
      await run.app.stop();
      await runReset(command, recap.session.cwd, join(this.dir, "live.log")).catch((error: unknown) => {
        note = `${unchanged}: ${messageOf(error).replace(/[.\s]+$/, "")}.`;
      });
      const app = await startApp(await this.launch(recap, port), recap.session.cwd, join(this.dir, "live.log"));
      if (this.running !== run) {
        await app.stop();
        throw new Error("The live page was put to sleep");
      }
      run.app = app;
      run.embed?.retarget(app.url);
      this.watchProduct(run, app);
    } catch (error) {
      await this.fail(run, `The product did not start again after it was stopped to put its data back: ${messageOf(error)}`);
      throw error;
    } finally {
      run.swapping = false;
    }
    this.changes = 0;
    return { note, restarted: true };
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
    if (!view) return;
    void this.cast(view).catch(() => {
      view.casting = false;
      if (this.running?.view === view) setTimeout(() => this.syncCast(), CAST_RETRY_MS).unref();
    });
  }

  private async cast(view: View): Promise<void> {
    const wanted = this.watchers.size > 0;
    if (view.casting === wanted) return;
    view.casting = wanted;
    if (!wanted) {
      this.frame = null;
      await view.cdp.send("Page.stopScreencast").catch(() => {});
      return;
    }
    await view.cdp.send("Page.startScreencast", { format: "jpeg", quality: FRAME_QUALITY, maxWidth: VIEWPORT.width, maxHeight: VIEWPORT.height });
    await new Promise((resolve) => setTimeout(resolve, FIRST_FRAME_MS));
    if (this.running?.view !== view || !view.casting || this.frame !== null) return;
    const picture = await view.page.screenshot({ type: "jpeg", quality: FRAME_QUALITY, scale: "css", timeout: this.quickLimitMs }).catch(() => null);
    if (picture && this.running?.view === view && view.casting && this.frame === null) this.pushFrame(picture);
  }

  private recording(file: string): Promise<string | null> {
    let known = this.recordings.get(file);
    if (!known) {
      known = readFile(join(this.dir, "snapshots", ariaFileOf(file)), "utf8").catch(() => null);
      this.recordings.set(file, known);
    }
    return known;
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
    this.job((run) => this.drain(run), { doing: "a viewer's input was being passed to it", limitMs: this.quickLimitMs, waking: false }).catch(() => {
      this.draining = false;
      this.inputs.length = 0;
    });
  }

  private async drain(run: Running): Promise<void> {
    try {
      this.settle(run);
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
      if (this.inputs.length > 0 && this.running === run) this.pump();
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
