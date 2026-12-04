import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type CDPSession, type Locator, type Page } from "playwright";
import { GUARDED_CONTEXT, GUARDED_LAUNCH, guardPage, guardTab, insideProduct, type Refusal } from "./guard.js";
import { looksLikeLoginPage, mappedHost, pageSession, restoreSession, SESSION_MARK, signInWords, type ProductSession, type SignIn } from "./signin.js";
import { noPage } from "./player/address.js";
import { aimScroll, changedSpan, resultScroll, watchChanges, type Span, type View } from "./player/scroll.js";
import { beforeFileFor, COLOR_SCHEME, sideFileFor, VIEWPORT, type Beat, type Box, type PageShot, type Shot, type SideShot, type Snapshot, type SnapshotScroll } from "./presentation.js";
import { keptSize, MOST_SIDE_BY_SIDE, sizesOf, sizesProblem, touches, type Size } from "./viewport.js";

const TARGET_TIMEOUT_MS = 4000;
const ACTION_TIMEOUT_MS = 6000;
const NAVIGATION_TIMEOUT_MS = 20_000;
const NETWORK_QUIET_MS = 2500;
const SETTLE_MS = 250;
const ARIA_LIMIT = 6000;
const ARIA_TIMEOUT_MS = 3000;
const PICTURE_TIMEOUT_MS = 15_000;
const SIDE_LIMIT_MS = 30_000;
export const STEP_LIMIT_MS = 60_000;

type Role = Parameters<Page["getByRole"]>[0];

export class PageHung extends Error {}

export interface Aimed {
  from: number;
  aim: number;
  near: Span | null;
}

export interface Acted {
  box: Box | null;
  from: number;
  aim: number;
  landed: number;
  result: number;
}

export interface StepOptions {
  onTarget?: (aimed: Aimed) => Promise<void>;
  alsoKnownAs?: string[];
  limitMs?: number;
  settle?: (page: Page) => Promise<void>;
}

export class StepError extends Error {
  constructor(
    message: string,
    readonly url: string,
    readonly aria: string,
  ) {
    super(message);
  }
}

export class SignInNeeded extends StepError {
  constructor(
    readonly signIn: SignIn,
    url: string,
    aria: string,
  ) {
    super(`${signInWords(signIn)}, so this step could not be recorded`, url, aria);
  }
}

export interface RecorderSession {
  session: ProductSession;
  actualUrl: string;
}

function firstLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split("\n")[0] ?? message;
}

function locate(page: Page, beat: Beat): Locator {
  if (beat.query === "") throw new Error(`The step "${beat.text}" does not say what to act on`);
  switch (beat.find) {
    case "role":
      return page.getByRole(beat.role as Role, { name: beat.query });
    case "label":
      return page.getByLabel(beat.query);
    case "text":
      return page.getByText(beat.query);
    case "placeholder":
      return page.getByPlaceholder(beat.query);
    case "css":
      return page.locator(beat.query);
    default:
      throw new Error(`The step "${beat.text}" does not say how to find its target`);
  }
}

function viewOf(page: Page): Promise<View> {
  return page.evaluate(() => ({ scroll: window.scrollY, height: window.innerHeight, page: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0) }));
}

async function scrollTo(page: Page, top: number): Promise<number> {
  return page.evaluate((wanted) => {
    window.scrollTo({ top: wanted, left: window.scrollX, behavior: "instant" });
    return window.scrollY;
  }, top);
}

async function target(page: Page, beat: Beat): Promise<{ locator: Locator; aimed: Aimed }> {
  const locator = locate(page, beat).first();
  await locator.waitFor({ state: "visible", timeout: TARGET_TIMEOUT_MS });
  const view = await viewOf(page);
  const span = await locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top + window.scrollY, height: rect.height };
  });
  await scrollTo(page, aimScroll(span, view));
  await locator.scrollIntoViewIfNeeded({ timeout: ACTION_TIMEOUT_MS });
  return { locator, aimed: { from: view.scroll, aim: (await viewOf(page)).scroll, near: span } };
}

const touchSessions = new WeakMap<Page, Promise<CDPSession>>();

export async function resize(page: Page, size: Size): Promise<void> {
  let session = touchSessions.get(page);
  if (!session) {
    session = page.context().newCDPSession(page);
    touchSessions.set(page, session);
  }
  await (await session).send("Emulation.setTouchEmulationEnabled", touches(size) ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  await page.setViewportSize(size);
}

async function perform(page: Page, beat: Beat, baseUrl: string, step: StepOptions): Promise<{ box: Box | null; aimed: Aimed }> {
  const options = { timeout: ACTION_TIMEOUT_MS };
  if (beat.action === "viewport") {
    const size = sizesOf(beat.value)?.[0];
    if (!size) throw new Error(sizesProblem(beat.value) ?? `The step "${beat.text}" does not say which size`);
    const from = (await viewOf(page).catch(() => null))?.scroll ?? 0;
    await resize(page, size);
    return { box: null, aimed: { from, aim: from, near: null } };
  }
  if (beat.action === "goto") {
    const from = (await viewOf(page).catch(() => null))?.scroll ?? 0;
    await page.goto(insideProduct(beat.value, baseUrl, step.alsoKnownAs), { waitUntil: "load", timeout: NAVIGATION_TIMEOUT_MS });
    return { box: null, aimed: { from, aim: from, near: null } };
  }
  if (beat.action === "press") {
    const from = (await viewOf(page)).scroll;
    await page.evaluate(watchChanges).catch(() => {});
    await page.keyboard.press(beat.value);
    return { box: null, aimed: { from, aim: from, near: null } };
  }
  const { locator, aimed } = await target(page, beat);
  await step.onTarget?.(aimed);
  const box = await locator.boundingBox();
  await page.evaluate(watchChanges).catch(() => {});
  if (beat.action === "click") await locator.click(options);
  else if (beat.action === "fill") await locator.fill(beat.value, options);
  else if (beat.action === "select") await locator.selectOption(beat.value, options);
  else if (beat.action === "hover") await locator.hover(options);
  else throw new Error(`The step "${beat.text}" has no action`);
  return { box, aimed };
}

async function showResult(page: Page, near: Span | null): Promise<{ landed: number; result: number }> {
  const view = await viewOf(page);
  const span = await page.evaluate(changedSpan, near).catch(() => null);
  const wanted = resultScroll(span, view);
  const result = wanted === view.scroll ? view.scroll : await scrollTo(page, wanted);
  return { landed: view.scroll, result };
}

export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("load", { timeout: NAVIGATION_TIMEOUT_MS }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: NETWORK_QUIET_MS }).catch(() => {});
  await page.waitForTimeout(SETTLE_MS);
}

export function within<T>(work: Promise<T>, limitMs: number, late: () => Error): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(late()), limitMs);
  });
  work.catch(() => {});
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

export function readAria(page: Page): Promise<string | null> {
  const read = page.locator("body").ariaSnapshot({ timeout: ARIA_TIMEOUT_MS });
  return within(read, ARIA_TIMEOUT_MS * 2, () => new Error("The page did not answer")).catch(() => null);
}

export async function ariaOf(page: Page): Promise<string> {
  return (await readAria(page)) ?? "";
}

export function pageFileFor(snapshotFile: string): string {
  return snapshotFile.replace(/\.png$/, "-page.png");
}

export function sideFilesOf(snapshotFile: string): string[] {
  return Array.from({ length: MOST_SIDE_BY_SIDE - 1 }, (_unused, index) => sideFileFor(snapshotFile, index + 1));
}

export function ariaFileOf(snapshotFile: string): string {
  return snapshotFile.replace(/\.png$/, ".aria.yml");
}

export async function runBeat(page: Page, beat: Beat, baseUrl: string, step: StepOptions = {}): Promise<Acted> {
  const limitMs = step.limitMs ?? STEP_LIMIT_MS;
  const hung = () => new PageHung(`The page stopped answering: "${beat.text}" was not finished after ${Math.round(limitMs / 1000)} s`);
  try {
    return await within(
      (async () => {
        const { box, aimed } = await perform(page, beat, baseUrl, step);
        await (step.settle ?? settle)(page);
        return { box, from: aimed.from, aim: aimed.aim, ...(await showResult(page, aimed.near)) };
      })(),
      limitMs,
      hung,
    );
  } catch (error) {
    if (error instanceof PageHung) throw error;
    throw new StepError(firstLine(error), page.url(), (await ariaOf(page)).slice(0, ARIA_LIMIT));
  }
}

function pathOf(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const address = new URL(url);
  return address.pathname + address.search;
}

const openRecorders = new Set<Recorder>();

export async function closeAllRecorders(): Promise<void> {
  await Promise.all([...openRecorders].map((recorder) => recorder.close()));
}

interface Side {
  size: Size;
  page: Page | null;
}

export class Recorder {
  private count = 0;
  private status: number | null = null;
  private readonly refusals: Refusal[] = [];
  private hung = false;
  private sides: Side[] = [];
  private opening = 0;

  private constructor(
    private readonly browser: Browser,
    private readonly context: BrowserContext,
    private readonly productUrl: string,
    private readonly page: Page,
    private readonly dir: string,
    private readonly alsoKnownAs: string[],
    private readonly limitMs: number,
  ) {
    page.on("response", (response) => {
      if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) this.status = response.status();
    });
  }

  static async open(dir: string, productUrl: string, alsoKnownAs: string[] = [], limitMs: number = STEP_LIMIT_MS, signedIn: RecorderSession | null = null): Promise<Recorder> {
    await mkdir(dir, { recursive: true });
    const mapped = signedIn ? mappedHost(productUrl, signedIn.actualUrl) : null;
    const launch = mapped ? { args: [...GUARDED_LAUNCH.args, `--host-resolver-rules=${mapped}`] } : GUARDED_LAUNCH;
    const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, ...launch });
    try {
      const context = await browser.newContext({ viewport: { ...VIEWPORT }, deviceScaleFactor: 2, colorScheme: COLOR_SCHEME, ...GUARDED_CONTEXT });
      if (signedIn) {
        const origin = new URL(productUrl).origin;
        const cookies = Object.entries(signedIn.session.cookies).map(([name, value]) => ({ name, value, url: origin }));
        if (cookies.length > 0) await context.addCookies(cookies).catch(() => {});
        await context.addInitScript(`(${restoreSession.toString()})(${JSON.stringify(pageSession(signedIn.session))}, ${JSON.stringify(origin)}, ${JSON.stringify(SESSION_MARK)});`);
      }
      const page = await context.newPage();
      const recorder = new Recorder(browser, context, productUrl, page, dir, alsoKnownAs, limitMs);
      await guardPage(
        context,
        page,
        productUrl,
        (refusal) => recorder.refusals.push(refusal),
        () => recorder.opening > 0,
      );
      openRecorders.add(recorder);
      return recorder;
    } catch (error) {
      await browser.close().catch(() => {});
      throw error;
    }
  }

  private async wholePage(name: string): Promise<PageShot> {
    await this.page.screenshot({ path: join(this.dir, name), type: "png", fullPage: true, timeout: PICTURE_TIMEOUT_MS });
    return { file: name, height: (await viewOf(this.page)).page };
  }

  private address(): string {
    const url = this.page.url();
    return noPage(url) ? "" : url;
  }

  async close(): Promise<void> {
    openRecorders.delete(this);
    await this.browser.close().catch(() => {});
  }

  private async placeSides(sizes: Size[]): Promise<void> {
    const kept = this.sides;
    this.sides = sizes.map((size, index) => ({ size, page: kept[index]?.page ?? null }));
    await Promise.all(kept.slice(sizes.length).map((side) => side.page?.close().catch(() => {})));
  }

  private async sidePage(side: Side): Promise<Page> {
    if (side.page && !side.page.isClosed()) return side.page;
    this.opening++;
    let page: Page;
    try {
      page = await this.context.newPage();
    } finally {
      this.opening--;
    }
    await guardTab(this.context, page, this.productUrl, () => {});
    side.page = page;
    return page;
  }

  private async shootSide(side: Side, file: string, url: string, share: number): Promise<SideShot> {
    const page = await this.sidePage(side);
    await resize(page, side.size);
    const loaded = await page.goto(url, { waitUntil: "load", timeout: NAVIGATION_TIMEOUT_MS });
    if (loaded === null) await page.reload({ waitUntil: "load", timeout: NAVIGATION_TIMEOUT_MS });
    await settle(page);
    if (share > 0) {
      const view = await viewOf(page);
      await scrollTo(page, Math.round(share * Math.max(0, view.page - view.height)));
    }
    await page.screenshot({ path: join(this.dir, file), type: "png", timeout: PICTURE_TIMEOUT_MS });
    return { file, viewport: { ...side.size } };
  }

  private async shootSides(file: string): Promise<SideShot[] | null> {
    if (this.sides.length === 0) return null;
    const url = this.address();
    const view = url === "" ? null : await viewOf(this.page).catch(() => null);
    const share = view && view.page > view.height ? view.scroll / (view.page - view.height) : 0;
    return Promise.all(
      this.sides.map(async (side, index) => {
        const name = sideFileFor(file, index + 1);
        const empty: SideShot = { file: "", viewport: { ...side.size } };
        if (url === "") return empty;
        const shot = this.shootSide(side, name, url, share);
        return within(shot, SIDE_LIMIT_MS, () => new Error("The page did not open at this size in time")).catch(async () => {
          const stale = side.page;
          side.page = null;
          await stale?.close().catch(() => {});
          await rm(join(this.dir, name), { force: true });
          return empty;
        });
      }),
    );
  }

  async run(pointIndex: number, beatIndex: number, beat: Beat, baseUrl: string): Promise<Snapshot> {
    if (this.hung) throw new PageHung("The page stopped answering earlier in the show, so this step was not tried");
    const file = `${String(this.count).padStart(4, "0")}.png`;
    const beforeFile = beforeFileFor(file);
    const taken: { before: Shot | null; page: PageShot | null } = { before: null, page: null };
    this.refusals.length = 0;
    try {
      const acted = await runBeat(this.page, beat, baseUrl, {
        alsoKnownAs: this.alsoKnownAs,
        limitMs: this.limitMs,
        onTarget: async (aimed) => {
          await this.page.screenshot({ path: join(this.dir, beforeFile), type: "png", timeout: PICTURE_TIMEOUT_MS });
          taken.before = { file: beforeFile, url: this.address() };
          if (aimed.aim !== aimed.from) taken.page = await this.wholePage(pageFileFor(beforeFile));
        },
      });
      const refused = this.refusals.find((refusal) => refusal.breaks);
      if (refused) throw new StepError(refused.text, this.page.url(), (await ariaOf(this.page)).slice(0, ARIA_LIMIT));
      const sizes = beat.action === "viewport" ? sizesOf(beat.value) : null;
      if (sizes) await this.placeSides(sizes.slice(1));
      await this.page.screenshot({ path: join(this.dir, file), type: "png", timeout: PICTURE_TIMEOUT_MS });
      const after = acted.result !== acted.landed ? await this.wholePage(pageFileFor(file)) : null;
      const aria = await readAria(this.page);
      if (aria !== null) await writeFile(join(this.dir, ariaFileOf(file)), aria).catch(() => {});
      const id = this.count++;
      const scroll: SnapshotScroll | null =
        taken.page || after ? { from: acted.from, aim: acted.aim, landed: acted.landed, result: acted.result, before: taken.page, after } : null;
      const size = keptSize(this.page.viewportSize() ?? VIEWPORT);
      const side = await this.shootSides(file);
      return { id, pointIndex, beatIndex, file, url: this.address(), status: this.status, box: acted.box, before: taken.before, scroll, ...(size ? { viewport: size } : {}), ...(side ? { side } : {}) };
    } catch (error) {
      if (error instanceof PageHung) this.hung = true;
      await Promise.all([beforeFile, file, ariaFileOf(file), pageFileFor(beforeFile), pageFileFor(file), ...sideFilesOf(file)].map((name) => rm(join(this.dir, name), { force: true })));
      const refused = this.refusals.find((refusal) => refusal.breaks);
      if (!(error instanceof StepError)) throw error;
      const provider = this.refusals.find((refusal) => refusal.signIn !== undefined)?.signIn;
      if (provider !== undefined) throw new SignInNeeded({ provider, page: pathOf(error.url) }, error.url, error.aria);
      throw refused ? new StepError(refused.text, error.url, error.aria) : error;
    }
  }

  async loginPage(): Promise<{ page: string; form: boolean } | null> {
    if (this.hung) return null;
    const url = this.page.url();
    const asks = this.page.locator('input[type="password"]:visible').count();
    const form = await within(asks, ARIA_TIMEOUT_MS, () => new Error("The page did not answer")).then(
      (found) => found > 0,
      () => false,
    );
    return form || looksLikeLoginPage(url) ? { page: pathOf(url) ?? "/", form } : null;
  }
}
