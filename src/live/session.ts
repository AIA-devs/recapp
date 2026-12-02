import { appendFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium, type Browser } from "playwright";
import { freePort, groupListensOn, planLaunch, runReset, startApp, type LaunchPlan, type RunningApp } from "../app.js";
import { daemonHost } from "../config.js";
import { localEmbedOrigin, openHeadlessFrame, renderPage, wantedPort, type EmbedExtras, type EmbedProxy, type EmbedStarter, type HeadlessFrame } from "../embed/index.js";
import type { Acted, SerializedPage, Step } from "../embed/protocol.js";
import { limitForCopy } from "../embed/limits.js";
import { manyPorts } from "../embed/ports.js";
import { GUARDED_LAUNCH, isLoopback } from "../guard.js";
import { signInKey, type SessionStore } from "../signin-store.js";
import { isEmpty, pageSession, renewedBy, savedFrom, type PostedSession, type ProductSession } from "../signin.js";
import type { Beat } from "../presentation.js";
import { productDir, type Recap } from "../recap.js";
import { PageHung, STEP_LIMIT_MS, within } from "../recorder.js";
import { cleanUpAccount, hiddenText, prepareAccount, recipeOf, recipeProblem, signInProduct, type Values } from "../test-account.js";
import type { SignInRecipe } from "../recap.js";
import { IdleTimer } from "./idle.js";
import { placeOf, replaySteps } from "./replay.js";
import { advance, ASLEEP, type LiveEvent, type LiveStatus } from "./status.js";
import { FrameRoom } from "./frames.js";

export const IDLE_MS = 10 * 60_000;
const QUICK_LIMIT_MS = 20_000;
const RESTART_LIMIT_MS = 180_000;
const NO_PROXY = "RECAPP has no proxy to put the product in a frame";

export interface SessionOptions {
  idleMs?: number;
  stepLimitMs?: number;
  quickLimitMs?: number;
  embed?: EmbedStarter;
  sessions?: SessionStore;
}

export interface SignInAddress {
  status: LiveStatus;
  declared: string | null;
}

interface Account {
  recipe: SignInRecipe;
  cwd: string;
  values: Values;
}

interface Running {
  app: RunningApp;
  embed: EmbedProxy;
  browser: Browser | null;
  swapping: boolean;
  account: Account | null;
}

interface Task {
  doing: string;
  limitMs: number;
}

interface Headless {
  run: Running;
  frame: HeadlessFrame;
  at: number | null;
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
  private readonly idle: IdleTimer;
  private readonly stepLimitMs: number;
  private readonly quickLimitMs: number;
  private readonly embed: EmbedStarter | null;
  private readonly sessions: SessionStore | null;
  private saved: ProductSession | null = null;

  constructor(
    private readonly dir: string,
    private readonly recap: () => Recap | null,
    options: SessionOptions = {},
  ) {
    this.idle = new IdleTimer(options.idleMs ?? IDLE_MS, () => void this.sleep());
    this.stepLimitMs = options.stepLimitMs ?? STEP_LIMIT_MS;
    this.quickLimitMs = options.quickLimitMs ?? QUICK_LIMIT_MS;
    this.embed = options.embed ?? null;
    this.sessions = options.sessions ?? null;
  }

  status(): LiveStatus {
    const run = this.running;
    if (!run) return { ...this.current };
    return { ...this.current, embed: { port: run.embed.port }, signedIn: this.saved ? { at: this.saved.savedAt, origin: this.saved.origin } : null };
  }

  signIn(): Promise<SignInAddress> {
    return this.use(
      async (run) => {
        const recap = this.recap();
        if (!recap) throw new Error("This recap no longer exists");
        const own = this.ownPort(recap, run.app.url);
        if (own !== null && run.embed.port !== own && this.embed) {
          const moved = await this.embed(run.app.url, () => this.idle.touch(), { ...this.extras(), port: own }).catch(() => null);
          if (moved && moved.port === own && this.running === run) {
            const before = run.embed;
            run.embed = moved;
            await this.closeHeadless();
            await before.close();
          } else await moved?.close();
        }
        const declared = recap.brief?.run.url ?? "";
        return { status: this.status(), declared: URL.canParse(declared) ? new URL(declared).origin : null };
      },
      { doing: "the product was being put at its own address for the sign-in", limitMs: this.quickLimitMs },
    );
  }

  private ownPort(recap: Recap, appUrl: string): number | null {
    const declared = recap.brief?.run.url ?? "";
    if (wantedPort(process.env.RECAPP_EMBED_PORT) !== undefined || !URL.canParse(declared)) return null;
    const port = Number(new URL(declared).port || 80);
    return port === Number(new URL(appUrl).port || 80) ? null : port;
  }

  private extras(): EmbedExtras {
    return { session: () => pageSession(this.saved), cookies: () => this.saved?.cookies ?? null, onSession: (posted) => this.takeSession(posted) };
  }

  private takeSession(posted: PostedSession): void {
    const recap = this.recap();
    const key = recap ? signInKey(recap) : null;
    if (key === null || !this.running) return;
    const next = posted.update ? (this.saved ? renewedBy(this.saved, posted) : null) : isEmpty(posted) ? null : savedFrom(posted);
    if (!next) return;
    this.saved = next;
    this.idle.touch();
    void this.sessions?.write(key, next).catch((error: unknown) => console.error(`The sign-in of recap ${recap?.id ?? ""} could not be kept: ${messageOf(error)}`));
    if (!posted.update) void this.closeHeadless();
  }

  private headlessOrigin(run: Running): string {
    const local = localEmbedOrigin(run.embed.port, daemonHost());
    if (!this.saved || !URL.canParse(this.saved.origin)) return local;
    const signedIn = new URL(this.saved.origin);
    return signedIn.protocol === "http:" && isLoopback(signedIn.hostname) && Number(signedIn.port || 80) === run.embed.port ? signedIn.origin : local;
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

  keep(): LiveStatus {
    if (!this.closed && this.running) this.idle.touch();
    return this.status();
  }

  putBack(): Promise<string | null> {
    return this.use(
      async (run) => {
        const recap = this.recap();
        if (!recap) throw new Error("This recap no longer exists");
        if (this.headless) this.headless.at = null;
        return this.resetData(run, recap);
      },
      { doing: "the product's data was being put back", limitMs: this.quickLimitMs + RESTART_LIMIT_MS },
    );
  }

  async copyRestore(snapshotId: number): Promise<void> {
    if (this.frames.current()) return;
    await this.use((run) => (this.frames.current() ? Promise.resolve() : this.headlessAt(run, snapshotId)), {
      doing: `the page for the copy was being brought to snapshot ${snapshotId}`,
      limitMs: this.quickLimitMs + RESTART_LIMIT_MS + this.stepLimitMs * 4,
    });
  }

  copyAct(beat: Beat): Promise<{ url: string; status: number | null }> {
    return this.use(
      async (run) => {
        const host = this.frames.current();
        const acted: Acted = host ? await this.frames.act(host, stepOf(beat), "show") : await this.headlessAct(run, beat);
        return { url: new URL(acted.url || "/", run.app.url).href, status: null };
      },
      { doing: `"${beat.text}" was being done on it`, limitMs: this.stepLimitMs + this.quickLimitMs },
    );
  }

  copyLook(): Promise<{ url: string; title: string; aria: string; note?: string }> {
    return this.use(
      async (run) => {
        const host = this.frames.current();
        const seen = host ? await this.frames.look(host) : await (await this.headlessFrame(run)).look();
        const page = { url: new URL(seen.url || "/", run.app.url).href, title: seen.title, aria: seen.aria };
        return seen.limit ? { ...page, note: limitForCopy(seen.limit, host !== null) } : page;
      },
      { doing: "it was being read", limitMs: this.quickLimitMs },
    );
  }

  copyPicture(): Promise<Buffer> {
    return this.use(
      async (run) => {
        const host = this.frames.current();
        const page: SerializedPage = host ? await this.frames.serialize(host) : await (await this.headlessFrame(run)).serialize();
        return renderPage(await this.browserFor(run), page, localEmbedOrigin(run.embed.port, daemonHost()));
      },
      { doing: "a picture of it was being taken", limitMs: this.quickLimitMs },
    );
  }

  private async browserFor(run: Running): Promise<Browser> {
    if (run.browser?.isConnected()) return run.browser;
    const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, ...GUARDED_LAUNCH });
    if (this.running !== run) {
      await browser.close().catch(() => {});
      throw new Error("The live page was put to sleep");
    }
    run.browser = browser;
    browser.on("disconnected", () => {
      if (run.browser !== browser) return;
      run.browser = null;
      if (this.headless?.run === run) this.headless = null;
    });
    return browser;
  }

  private async headlessFrame(run: Running, path = "/"): Promise<HeadlessFrame> {
    if (this.headless?.run === run) return this.headless.frame;
    await this.closeHeadless();
    const browser = await this.browserFor(run);
    const frame = await openHeadlessFrame(browser, this.headlessOrigin(run), { path, cookies: this.saved?.cookies });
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

  private use<T>(work: (run: Running) => Promise<T>, task: Task): Promise<T> {
    this.idle.touch();
    return this.job(work, task);
  }

  private apply(event: LiveEvent, run?: Running): void {
    if (run && this.running !== run) return;
    this.current = advance(this.current, event);
  }

  private forget(): void {
    this.idle.stop();
    void this.closeHeadless();
    this.frames.drop("The live page was put to sleep");
  }

  private job<T>(work: (run: Running) => Promise<T>, task: Task): Promise<T> {
    const result = this.lane.then(async () => {
      this.wake();
      await this.starting;
      const run = this.running;
      if (!run) throw new Error(this.current.error ?? "The live page is asleep");
      this.idle.hold();
      try {
        const late = () => new PageHung(`The live page did not answer for ${Math.round(task.limitMs / 1000)} s while ${task.doing}`);
        return await within(work(run), task.limitMs, late);
      } catch (error) {
        if (error instanceof PageHung) await this.fail(run, `${error.message}. It was stopped, together with the product, and can be woken again.`);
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
    if (recap.snapshots.length === 0 && !recap.signIn) throw new Error("The show of this recap has no browser steps, so there is no live page");
    if (!recap.brief || recap.brief.run.url === "") throw new Error("The recap does not say how to start the product, so there is no live page");
    const problem = manyPorts(recap.brief.run);
    if (problem) throw new Error(problem);
    return recap;
  }

  private async launch(recap: Recap, preferred: number | null): Promise<LaunchPlan> {
    const run = recap.brief?.run ?? { start: "", url: "", portEnv: "" };
    const portEnv = run.portEnv ?? "";
    return planLaunch({ start: run.start, url: run.url, portEnv }, portEnv.trim() === "" ? null : await pickPort(preferred));
  }

  private async start(wake: number): Promise<void> {
    let app: RunningApp | null = null;
    let embed: EmbedProxy | null = null;
    let account: Account | null = null;
    try {
      const recap = this.prepared();
      const starter = this.embed;
      if (!starter) throw new Error(NO_PROXY);
      const plan = await this.launch(recap, recap.product?.port ?? null);
      const started = await startApp(plan, productDir(recap), join(this.dir, "live.log"));
      app = started;
      const own = Number(new URL(started.url).port);
      const problem = manyPorts(recap.brief?.run, (port) => port !== own && groupListensOn(started.pid, port));
      if (problem) throw new Error(problem);
      const key = signInKey(recap);
      account = await this.signInWithAccount(recap, started.url, key);
      this.saved = key !== null && this.sessions ? await this.sessions.read(key) : null;
      const declared = recap.signIn || this.saved ? this.ownPort(recap, app.url) : null;
      embed = await starter(app.url, () => this.idle.touch(), { ...this.extras(), port: declared ?? undefined }).catch((error: unknown) => {
        throw new Error(`The product could not be put in a frame: ${messageOf(error)}`);
      });
      if (wake !== this.wakes) throw new Error("The live page was put to sleep while it was waking");
      const running: Running = { app, embed, browser: null, swapping: false, account };
      this.running = running;
      this.watchProduct(running, app);
      this.idle.start();
      this.apply({ type: "woken" });
    } catch (error) {
      await Promise.allSettled([app?.stop(), embed?.close()]);
      await this.removeAccount(account);
      if (wake === this.wakes) this.apply({ type: "failed", error: messageOf(error) });
    }
  }

  private async signInWithAccount(recap: Recap, productUrl: string, key: string | null): Promise<Account | null> {
    const recipe = recipeOf(recap.brief?.run);
    if (!recipe || key === null || !this.sessions) return null;
    const log = join(this.dir, "live.log");
    const problem = recipeProblem(recipe);
    if (problem) {
      await appendFile(log, `${problem}\n`).catch(() => {});
      return null;
    }
    const account: Account = { recipe, cwd: productDir(recap), values: {} };
    try {
      account.values = await prepareAccount(recipe, account.cwd, log, productUrl);
      await this.sessions.write(key, await signInProduct(recipe, productUrl, account.values));
    } catch (error) {
      await appendFile(log, `Signing in with the test account did not work, so the live page opens without it: ${hiddenText(messageOf(error), account.values)}\n`).catch(() => {});
    }
    return account;
  }

  private async removeAccount(account: Account | null): Promise<void> {
    if (!account || account.recipe.cleanup === "") return;
    const log = join(this.dir, "live.log");
    await cleanUpAccount(account.recipe, account.cwd, log, account.values).catch((error: unknown) =>
      appendFile(log, `The test account could not be removed: ${hiddenText(messageOf(error), account.values)}\n`).catch(() => {}),
    );
  }

  private watchProduct(run: Running, app: RunningApp): void {
    void app.exited.then(() => {
      if (run.app !== app || run.swapping) return;
      void this.fail(run, `The product stopped on its own while the live page was open. What it printed is in ${join(this.dir, "live.log")}`);
    });
  }

  private async stop(run: Running): Promise<void> {
    await Promise.allSettled([run.browser?.close(), run.app.stop(), run.embed.close()]);
    await this.removeAccount(run.account);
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

  private async resetData(run: Running, recap: Recap): Promise<string | null> {
    const command = (recap.brief?.run.reset ?? "").trim();
    if (command === "") return null;
    const unchanged = "The product's data was not put back before this replay";
    if (recap.options.reset !== true) {
      return `${unchanged}: the project has a command for that, "${command}", but RECAPP was not allowed to run it. Start the recap with --reset to allow that.`;
    }
    const port = Number(new URL(run.app.url).port) || null;
    run.swapping = true;
    let note: string | null = null;
    try {
      await run.app.stop();
      await runReset(command, productDir(recap), join(this.dir, "live.log")).catch((error: unknown) => {
        note = `${unchanged}: ${messageOf(error).replace(/[.\s]+$/, "")}.`;
      });
      const app = await startApp(await this.launch(recap, port), productDir(recap), join(this.dir, "live.log"));
      if (this.running !== run) {
        await app.stop();
        throw new Error("The live page was put to sleep");
      }
      run.app = app;
      run.embed.retarget(app.url);
      this.watchProduct(run, app);
    } catch (error) {
      await this.fail(run, `The product did not start again after it was stopped to put its data back: ${messageOf(error)}`);
      throw error;
    } finally {
      run.swapping = false;
    }
    return note;
  }
}
