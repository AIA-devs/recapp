import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type Page, type WebSocketRoute } from "playwright";
import type { LiveStatus } from "../live/status.js";
import { toScreen } from "../live-stage/point.js";
import { restoreTarget } from "../live-stage/target.js";
import { frameAt, showOf, type Show } from "../player/frame.js";
import { VIEWPORT, type Box } from "../presentation.js";
import type { Recap } from "../recap.js";
import { countVotes, voteClick } from "./live.js";
import { assertRunning, childEnv, runProcess, sleep } from "./processes.js";

const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const WAKE_LIMIT_MS = 120_000;
const LIVE_LIMIT_MS = 60_000;
const EFFECT_LIMIT_MS = 10_000;
const PLAY_LEAD_MS = 1500;
const SURFACE = '[data-testid="live-surface"]';
const READY = '[data-testid="player"]:not([data-status="loading"])';
const MARKER = '[data-testid="live-marker"]';
const BACK = '[data-testid="back-to-show"]';
const WARNING = '[data-testid="live-warning"]';
const HEADER_SPOT = { x: 1000, y: 24 };
const FIXTURE_ERROR = "The product did not start: node server.js exited with code 1 (Error: listen EADDRINUSE: address already in use 0.0.0.0:4870)";

interface Seen {
  mode: string;
  state: string;
  target: number | null;
  keys: boolean;
  player: string;
  time: number;
  marker: boolean;
  frames: number;
  scrollWidth: number;
}

interface Window {
  start: number;
  end: number;
}

type Size = { width: number; height: number };

async function look(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const surface = document.querySelector<HTMLElement>('[data-testid="live-surface"]');
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const canvas = document.querySelector<HTMLElement>('[data-testid="live-frame"]');
    const target = surface?.dataset.target;
    return {
      mode: surface?.dataset.mode ?? "",
      state: surface?.dataset.liveState ?? "",
      target: target === undefined ? null : Number(target),
      keys: surface?.dataset.keys !== undefined,
      player: player?.dataset.status ?? "",
      time: Number(player?.dataset.time ?? "NaN"),
      marker: document.querySelector('[data-testid="live-marker"]') !== null,
      frames: Number(canvas?.dataset.frames ?? "0"),
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
}

async function until(page: Page, what: string, limitMs: number, done: (seen: Seen) => boolean): Promise<Seen> {
  const deadline = Date.now() + limitMs;
  let seen = await look(page);
  while (!done(seen)) {
    if (Date.now() > deadline) throw new Error(`Waited ${Math.round(limitMs / 1000)} s for ${what}. The page shows ${JSON.stringify(seen)}`);
    await sleep(40);
    assertRunning();
    seen = await look(page);
  }
  return seen;
}

function windowsFor(show: Show, target: number): Window[] {
  const ids = [...show.snapshots.keys()];
  const found: Window[] = [];
  const { timeline } = show;
  for (const range of timeline.points) {
    let start: number | null = null;
    for (let time = range.start; time <= range.end; time += 25) {
      const frame = frameAt(show, Math.min(time, range.end - 1));
      const fits = time < range.end && frame.picture !== null && restoreTarget(frame.picture, ids) === target;
      if (fits && start === null) start = time;
      if (!fits && start !== null) {
        found.push({ start, end: time });
        start = null;
      }
    }
  }
  return found.sort((a, b) => b.end - b.start - (a.end - a.start));
}

async function surfaceRect(page: Page): Promise<{ left: number; top: number; width: number; height: number }> {
  const box = await page.locator(SURFACE).boundingBox();
  if (!box) throw new Error("The browser frame of the show is not on screen");
  return { left: box.x, top: box.y, width: box.width, height: box.height };
}

async function onScreen(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const point = toScreen(x, y, await surfaceRect(page), VIEWPORT);
  if (!point) throw new Error("The browser frame of the show has no size");
  return point;
}

function centerOf(box: Box): { x: number; y: number } {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function seek(page: Page, time: number, duration: number): Promise<void> {
  const track = page.locator('[data-testid="timeline"]');
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error("The timeline is not visible");
  await page.mouse.click(box.x + (time / duration) * box.width, box.y + box.height / 2);
}

async function liveStatus(liveUrl: string): Promise<LiveStatus> {
  const response = await fetch(liveUrl, { signal: AbortSignal.timeout(10_000) });
  return (await response.json()) as LiveStatus;
}

interface Ideas {
  text: string;
  votes: number | null;
  titles: string[];
  of(title: string): number | null;
}

async function ideas(origin: string): Promise<Ideas> {
  const response = await fetch(`${origin}/api/ideas`, { signal: AbortSignal.timeout(5000) });
  const text = await response.text();
  const data = JSON.parse(text) as unknown;
  const list = (Array.isArray(data) ? data : ((data as { ideas?: unknown[] }).ideas ?? [])).filter(
    (idea): idea is { title: string; votes?: unknown } => typeof idea === "object" && idea !== null && typeof (idea as { title?: unknown }).title === "string",
  );
  return {
    text,
    votes: countVotes(data),
    titles: list.map((idea) => idea.title),
    of: (title) => countVotes(list.filter((idea) => idea.title === title)),
  };
}

function namedIn(words: string, titles: string[]): string | null {
  const lower = words.toLowerCase();
  return titles.filter((title) => title !== "" && lower.includes(title.toLowerCase())).sort((a, b) => b.length - a.length)[0] ?? null;
}

class VoteWatch {
  title: string | null = null;
  first: number | null = null;
  last: number | null = null;
  private running = true;
  private readonly done: Promise<void>;

  constructor(
    private readonly origin: string,
    private readonly words: string,
  ) {
    this.done = this.poll();
  }

  private async poll(): Promise<void> {
    while (this.running) {
      const now = await ideas(this.origin).catch(() => null);
      if (now) {
        this.title ??= namedIn(this.words, now.titles);
        const votes = this.title === null ? null : now.of(this.title);
        if (votes !== null) {
          this.first ??= votes;
          this.last = votes;
        }
      }
      await sleep(25);
    }
  }

  get added(): boolean {
    return this.first !== null && this.last === this.first + 1;
  }

  async until(limitMs: number): Promise<void> {
    const deadline = Date.now() + limitMs;
    while (!this.added && Date.now() < deadline) await sleep(25);
    this.running = false;
    await this.done;
  }
}

async function changed(origin: string, from: Ideas, limitMs: number, done: (now: Ideas) => boolean): Promise<Ideas> {
  let now = await ideas(origin);
  for (const deadline = Date.now() + limitMs; !done(now) && Date.now() < deadline; ) {
    await sleep(50);
    now = await ideas(origin);
  }
  return now;
}

async function formSpots(browser: Browser, origin: string): Promise<{ title: Box; post: Box }> {
  const context = await browser.newContext({ viewport: { ...VIEWPORT } });
  try {
    const page = await context.newPage();
    await page.goto(origin, { waitUntil: "load" });
    const title = await page.getByLabel("Your idea").boundingBox();
    const post = await page.getByRole("button", { name: "Post idea" }).boundingBox();
    if (!title || !post) throw new Error(`The product at ${origin} shows no "Your idea" field or "Post idea" button`);
    return { title, post };
  } finally {
    await context.close();
  }
}

async function picture(page: Page): Promise<string> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="live-frame"]');
    const data = canvas?.toDataURL("image/png") ?? "";
    let hash = 2166136261;
    for (let index = 0; index < data.length; index++) hash = Math.imul(hash ^ data.charCodeAt(index), 16777619);
    return `${data.length}:${hash >>> 0}`;
  });
}

async function drag(page: Page, distance: number): Promise<void> {
  const rect = await surfaceRect(page);
  const x = rect.left + rect.width / 2;
  const from = rect.top + rect.height / 2 - distance / 2;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
    for (let step = 1; step <= 10; step++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + (distance * step) / 10 }] });
      await sleep(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await cdp.detach().catch(() => {});
  }
  await sleep(800);
}

export async function checkLiveUi(pageUrl: string, liveUrl: string, recap: Recap, screensDir: string, screenshots: string[], log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(problem);
    return ok;
  };
  const { presentation, timeline } = recap;
  if (!presentation || !timeline) return ["The recap has no show for the live page check"];
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  const plan = voteClick(recap);
  if (!plan?.click.box) return ["The show has no click on a vote button that the live page check could repeat through the frame"];
  const { before } = plan;
  const vote = centerOf(plan.click.box);
  const window = windowsFor(show, before.id)[0];
  if (!window) return [`No moment of the show has snapshot ${before.id} on screen`];
  if (window.end - window.start < PLAY_LEAD_MS) log(`live page: snapshot ${before.id} is on screen for only ${window.end - window.start} ms of the show`);
  const resetData = async (): Promise<void> => {
    const reset = await runProcess("npm", ["run", "reset", "--silent"], { cwd: recap.session.cwd, env: childEnv(), timeoutMs: 60_000 });
    if (reset.code !== 0) throw new Error(`npm run reset failed in ${recap.session.cwd}:\n${(reset.stderr || reset.stdout).trim()}`);
  };

  await mkdir(screensDir, { recursive: true });
  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  const shoot = async (page: Page, size: "desktop" | "phone", name: string): Promise<void> => {
    const path = join(screensDir, `live-ui-${size === "desktop" ? "1440x820" : "390x844"}-${name}.png`);
    await page.screenshot({ path });
    screenshots.push(path);
  };
  const watchErrors = (page: Page, origin: string): void => {
    page.on("pageerror", (error) => problems.push(`Page error on the live page: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error" && message.location().url.startsWith(origin)) problems.push(`Console error on the live page: ${message.text()}`);
    });
  };
  const origin = new URL(pageUrl).origin;

  try {
    await fetch(`${liveUrl}/sleep`, { method: "POST", signal: AbortSignal.timeout(30_000) });
    await resetData();
    expect((await liveStatus(liveUrl)).state === "asleep", "The live session did not go to sleep before the page was opened");

    const desktop = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
    const page = await desktop.newPage();
    watchErrors(page, origin);
    const opened = Date.now();
    await page.goto(pageUrl, { waitUntil: "load" });
    const states: string[] = [];
    let playable: string | null = null;
    const awake = await until(page, "the live page to wake in the background", WAKE_LIMIT_MS, (seen) => {
      if (seen.state !== "" && states[states.length - 1] !== seen.state) states.push(seen.state);
      if (playable === null && seen.player !== "" && seen.player !== "loading") playable = seen.state;
      return seen.state === "ready";
    });
    const wakeMs = Date.now() - opened;
    expect(states.includes("waking"), `Opening the recap did not wake the live page: its states were ${states.join(", ")}`);
    log(`live page: opening the recap woke the live page in ${wakeMs} ms (${states.join(" → ")}); the show could play while it was ${playable ?? "still loading snapshots"}`);
    await page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    expect(awake.player !== "playing", "The show started by itself");
    await page.keyboard.press("Space");
    await sleep(1000);
    expect((await look(page)).player === "playing", "Space did not start the show on the live page check");
    await shoot(page, "desktop", "01-show-playing");

    await seek(page, window.start + 100, timeline.duration);
    if ((await look(page)).player !== "playing") await page.keyboard.press("Space");
    await sleep(250);
    const playing = await look(page);
    const shown = restoreTarget(frameAt(show, playing.time).picture, [...show.snapshots.keys()]);
    expect(playing.player === "playing", `The show is ${playing.player} instead of playing before the click`);
    expect(shown === before.id, `At ${playing.time} ms the show is not on snapshot ${before.id} but on ${shown}`);

    const status = await liveStatus(liveUrl);
    const productOrigin = new URL(status.url ?? recap.product?.url ?? "").origin;
    const beat = presentation.points[plan.click.pointIndex]?.beats[plan.click.beatIndex];
    const words = `${beat?.query ?? ""} ${beat?.text ?? ""}`;
    const watch = new VoteWatch(productOrigin, words);
    await sleep(200);
    const at = await onScreen(page, vote.x, vote.y);
    const clicked = Date.now();
    await page.mouse.click(at.x, at.y);
    await shoot(page, "desktop", "02-going-live");
    const paused = await until(page, "the show to pause after the click", 2000, (seen) => seen.player !== "playing");
    expect(paused.player === "paused", `After the click the show is ${paused.player} instead of paused`);
    expect(paused.mode === "going" || paused.mode === "live", `After the click the stage is in "${paused.mode}" instead of going live`);
    expect(paused.target === before.id, `The click asked for snapshot ${paused.target} instead of ${before.id}, the one on screen`);
    const live = await until(page, "the live page after the click", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    const liveMs = Date.now() - clicked;
    expect(live.marker, "The live marker is not shown on the live page");
    await watch.until(EFFECT_LIMIT_MS);
    const effectMs = Date.now() - clicked;
    expect(
      watch.added,
      watch.title === null
        ? `The product has no idea named in the clicked step "${words.trim()}", so the vote could not be checked`
        : `The click on the vote for "${watch.title}" inside the frame did not add one vote in the product: it went from ${watch.first} to ${watch.last}`,
    );
    log(`live page: the click went live in ${liveMs} ms and its vote for "${watch.title}" reached the product ${effectMs} ms after the click (${watch.first} → ${watch.last})`);
    const votesAfter = await ideas(productOrigin);
    await until(page, "a frame of the live page", 5000, (seen) => seen.frames > 0);
    await sleep(600);
    await shoot(page, "desktop", "03-live-after-vote");

    const spots = await formSpots(browser, productOrigin);
    const middle = await onScreen(page, VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.wheel(0, -2400);
    await sleep(600);
    const title = `Typed live ${Date.now().toString(36)}`;
    const field = await onScreen(page, centerOf(spots.title).x, centerOf(spots.title).y);
    await page.mouse.click(field.x, field.y);
    await sleep(300);
    expect((await look(page)).keys, "After a click into the live page its keyboard marker is not on");
    await page.keyboard.type(title, { delay: 15 });
    await page.keyboard.press("Space");
    await page.keyboard.press("Backspace");
    await sleep(500);
    const typing = await look(page);
    expect(typing.player === "paused" && typing.mode === "live", `Typing with spaces into the live page changed the show: it is ${typing.player}, the stage is ${typing.mode}`);
    const post = await onScreen(page, centerOf(spots.post).x, centerOf(spots.post).y);
    await page.mouse.click(post.x, post.y);
    const posted = await changed(productOrigin, votesAfter, EFFECT_LIMIT_MS, (now) => now.titles.includes(title));
    expect(posted.titles.includes(title), `The idea "${title}" typed through the frame is not in the product: it has ${JSON.stringify(posted.titles)}`);
    if (posted.titles.includes(title)) log(`live page: "${title}" was typed into the product's form through the frame, with Space going to the page, and posted`);

    const left = await look(page);
    await page.click(BACK);
    await sleep(500);
    const resumed = await look(page);
    expect(resumed.mode === "show" && !resumed.marker, `After "Back to the show" the stage is ${resumed.mode} and the live marker is ${resumed.marker ? "still shown" : "gone"}`);
    expect(resumed.player === "playing", `After "Back to the show" the show is ${resumed.player} instead of playing`);
    expect(resumed.time >= left.time && resumed.time <= left.time + 1500, `The show was left at ${left.time} ms and continued at ${resumed.time} ms`);
    log(`live page: back to the show at ${left.time} ms, playing at ${resumed.time} ms half a second later`);

    await page.keyboard.press("Space");
    const header = await onScreen(page, HEADER_SPOT.x, HEADER_SPOT.y);
    await page.mouse.click(header.x, header.y);
    await until(page, "the live page after a click at a later moment", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    const warned = await page
      .locator(WARNING)
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (expect(warned, "After the product's data changed, going live again showed no warning that the page is not exactly the snapshot")) {
      log(`live page: the warning reads "${(await page.locator(WARNING).innerText()).trim()}"`);
    }
    await sleep(400);
    await shoot(page, "desktop", "04-warning");
    await desktop.close();

    await resetData();
    const phone = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true, colorScheme: "light" });
    const small = await phone.newPage();
    watchErrors(small, origin);
    await small.goto(`${pageUrl}?t=${window.start + 100}`, { waitUntil: "load" });
    await small.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    await until(small, "the live page on the phone", WAKE_LIMIT_MS, (seen) => seen.state === "ready");
    const play = await small.locator('[data-testid="play"]').boundingBox();
    if (!play) throw new Error("The play control is not on the phone screen");
    await small.touchscreen.tap(play.x + play.width / 2, play.y + play.height / 2);
    await sleep(300);
    await small.locator(SURFACE).scrollIntoViewIfNeeded();
    await shoot(small, "phone", "01-show-playing");
    const phoneWatch = new VoteWatch(productOrigin, words);
    await sleep(200);
    const tap = await onScreen(small, vote.x, vote.y);
    const tapped = Date.now();
    await small.touchscreen.tap(tap.x, tap.y);
    await shoot(small, "phone", "02-going-live");
    const phoneLive = await until(small, "the live page after a tap on the phone", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    await phoneWatch.until(EFFECT_LIMIT_MS);
    expect(phoneLive.marker, "The live marker is not shown on the phone");
    expect(phoneWatch.added, `A tap on the vote for "${phoneWatch.title}" at ${PHONE.width}x${PHONE.height} did not add one vote in the product: it went from ${phoneWatch.first} to ${phoneWatch.last}`);
    expect(phoneLive.scrollWidth <= PHONE.width, `On the live page at ${PHONE.width} px the page scrolls sideways to ${phoneLive.scrollWidth} px`);
    log(`live page: a tap at ${PHONE.width}x${PHONE.height} went live and its vote for "${phoneWatch.title}" reached the product ${Date.now() - tapped} ms after the tap (${phoneWatch.first} → ${phoneWatch.last})`);
    await until(small, "a frame of the live page on the phone", 5000, (seen) => seen.frames > 0);
    await sleep(600);
    await shoot(small, "phone", "03-live-after-vote");
    const unchanged = await ideas(productOrigin);
    await drag(small, 140);
    const scrolledUp = await picture(small);
    await drag(small, -140);
    const scrolledDown = await picture(small);
    const dragged = await ideas(productOrigin);
    expect(scrolledUp !== scrolledDown, `Dragging on the live page at ${PHONE.width}x${PHONE.height} did not scroll it: the frame stayed the same`);
    expect(dragged.text === unchanged.text, "Dragging on the live page on the phone changed the product's data, as if it were a tap");
    if (scrolledUp !== scrolledDown) log(`live page: a drag at ${PHONE.width}x${PHONE.height} scrolled the live page without clicking anything`);
    await small.locator(BACK).tap();
    await sleep(300);
    const showAgain = await look(small);
    expect(showAgain.mode === "show" && showAgain.player === "playing", `After "Show" on the phone the stage is ${showAgain.mode} and the show is ${showAgain.player}`);
    const pause = await small.locator('[data-testid="play"]').boundingBox();
    if (pause) await small.touchscreen.tap(pause.x + pause.width / 2, pause.y + pause.height / 2);
    const top = await onScreen(small, HEADER_SPOT.x, HEADER_SPOT.y);
    await small.touchscreen.tap(top.x, top.y);
    await until(small, "the live page after a second tap on the phone", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    const phoneWarned = await small
      .locator(WARNING)
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    expect(phoneWarned, "On the phone, going live after the vote showed no warning that the page is not exactly the snapshot");
    await sleep(400);
    await shoot(small, "phone", "04-warning");
    await phone.close();

    for (const [size, viewport] of [
      ["desktop", DESKTOP],
      ["phone", PHONE],
    ] as const) {
      problems.push(...(await checkFailure(browser, pageUrl, size, viewport, shoot, log)));
    }
  } catch (error) {
    problems.push(`The live page check stopped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await browser.close().catch(() => {});
  }
  return problems;
}

async function checkFailure(
  browser: Browser,
  pageUrl: string,
  size: "desktop" | "phone",
  viewport: Size,
  shoot: (page: Page, size: "desktop" | "phone", name: string) => Promise<void>,
  log: (line: string) => void,
): Promise<string[]> {
  const problems: string[] = [];
  const context = await browser.newContext({ viewport, hasTouch: size === "phone", isMobile: size === "phone", colorScheme: "light" });
  let connections = 0;
  let restores = 0;
  let firstSocket: WebSocketRoute | null = null;
  const status = (state: LiveStatus["state"], extra: Partial<LiveStatus> = {}) => JSON.stringify({ type: "status", state, snapshotId: null, offScript: false, url: null, warning: null, error: null, ...extra });
  try {
    const page = await context.newPage();
    await page.routeWebSocket(/\/live\/stream$/, (socket) => {
      connections++;
      const first = connections === 1;
      socket.onMessage((message) => {
        const data = JSON.parse(String(message)) as { type?: string };
        if (data.type !== "restore") return;
        restores++;
        socket.send(status("waking"));
        setTimeout(() => socket.send(status("failed", { error: FIXTURE_ERROR })), 300);
      });
      if (first) {
        firstSocket = socket;
        socket.send(status("ready", { snapshotId: 0 }));
      } else {
        socket.send(status("failed", { error: FIXTURE_ERROR }));
      }
    });
    await page.goto(pageUrl, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    const pill = page.locator('[data-testid="live-pill"]');
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.liveState === "ready", null, { timeout: 10_000 });
    const reconnectingSeen = page
      .waitForFunction(() => /reconnecting/i.test(document.querySelector('[data-testid="live-pill"]')?.textContent ?? ""), null, { timeout: 5000, polling: 20 })
      .then(() => true)
      .catch(() => false);
    await (firstSocket as WebSocketRoute | null)?.close();
    const reconnecting = await reconnectingSeen;
    if (!reconnecting) problems.push(`At ${viewport.width}x${viewport.height} the dropped stream was not shown as reconnecting`);
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.liveState === "failed", null, { timeout: 10_000 });
    if (connections < 2) problems.push("The page did not connect to the stream again after it dropped");
    if ((await pill.getAttribute("data-tone")) !== "bad") problems.push(`At ${viewport.width}x${viewport.height} the failed live page is not marked as failed in the frame`);
    await page.locator(SURFACE).scrollIntoViewIfNeeded();
    const rect = await surfaceRect(page);
    const middle = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    if (size === "phone") await page.touchscreen.tap(middle.x, middle.y);
    else await page.mouse.click(middle.x, middle.y);
    const cover = page.locator('[data-testid="live-stopped"]');
    await cover.waitFor({ state: "visible", timeout: 5000 });
    const text = await cover.innerText();
    if (!text.includes(FIXTURE_ERROR)) problems.push(`The failed state does not give its reason: it reads "${text}"`);
    if (!(await page.locator('[data-testid="live-retry"]').isVisible())) problems.push("The failed state offers no way to try again");
    await shoot(page, size, "05-failed");
    const asked = restores;
    await page.click('[data-testid="live-retry"]');
    await sleep(300);
    if (restores <= asked) problems.push("Trying again after the failure did not ask the live page again");
    log(`live page: at ${viewport.width}x${viewport.height} a dropped stream showed as reconnecting, came back, and the failure was shown with its reason and a way to try again`);
  } catch (error) {
    problems.push(`The failed state check at ${viewport.width}x${viewport.height} stopped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await context.close().catch(() => {});
  }
  return problems;
}
