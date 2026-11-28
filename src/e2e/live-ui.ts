import { microphoneOff, openPanel } from "./panel.js";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page, type WebSocket as PageSocket, type WebSocketRoute } from "playwright";
import { WebSocket } from "ws";
import type { LiveStatus } from "../live/status.js";
import { LOOK_HEIGHT, LOOK_WIDTH, sameLook } from "../live-stage/look.js";
import { NOT_SENT, REPLACED } from "../live-stage/machine.js";
import { toScreen } from "../live-stage/point.js";
import { restoreTarget, stepsOf, type ShowStep } from "../live-stage/target.js";
import { frameAt, showOf, type Show } from "../player/frame.js";
import { resumeMoment } from "../player/resume.js";
import { VIEWPORT, type Box, type Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { countVotes } from "./live.js";
import { assertRunning, childEnv, runProcess, sleep } from "./processes.js";

const DESKTOP = { width: 1440, height: 820 };
const NARROW = { width: 820, height: 700 };
const SHORT = { width: 820, height: 240 };
const PHONE = { width: 390, height: 844 };
const WAKE_LIMIT_MS = 120_000;
const LIVE_LIMIT_MS = 90_000;
const EFFECT_LIMIT_MS = 10_000;
const EXACTLY_ONE_MS = 1500;
const PLAY_LEAD_MS = 1500;
const SURFACE = '[data-testid="live-surface"]';
const READY = '[data-testid="player"]:not([data-status="loading"])';
const BACK = '[data-testid="back-to-show"]';
const ANY_BACK = '[data-testid="back-to-show"], [data-testid="live-cancel"]';
const WARNING = '[data-testid="live-warning"]';
const PILL = '[data-testid="live-pill"]';
const HEADER_SPOT = { x: 1000, y: 24 };
const FIXTURE_ERROR = "The product did not start: node server.js exited with code 1 (Error: listen EADDRINUSE: address already in use 0.0.0.0:4870)";
const FIXTURE_REFUSAL = "This recap has no snapshot 99";
const VOTE = /\bvot(e|es|ing)\b/i;
const NOT_A_VOTE = /\b(back|undo|remove|unvote|retract|cancel|again)\b/i;

type Size = { width: number; height: number };
type Where = "desktop" | "phone";

interface Seen {
  mode: string;
  state: string;
  target: number | null;
  keys: boolean;
  player: string;
  time: number;
  marker: boolean;
  keysChip: boolean;
  frames: number;
  picture: string;
  address: string;
  scrollWidth: number;
}

interface Window {
  start: number;
  end: number;
}

async function look(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const surface = document.querySelector<HTMLElement>('[data-testid="live-surface"]');
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const canvas = document.querySelector<HTMLElement>('[data-testid="live-frame"]');
    const chip = document.querySelector<HTMLElement>('[data-testid="live-keys"]');
    const target = surface?.dataset.target;
    return {
      mode: surface?.dataset.mode ?? "",
      state: surface?.dataset.liveState ?? "",
      target: target === undefined ? null : Number(target),
      keys: surface?.dataset.keys !== undefined,
      player: player?.dataset.status ?? "",
      time: Number(player?.dataset.time ?? "NaN"),
      marker: document.querySelector('[data-testid="live-marker"]') !== null,
      keysChip: chip !== null && chip.getBoundingClientRect().width > 0,
      frames: Number(canvas?.dataset.frames ?? "0"),
      picture: document.querySelector('img[data-testid="snapshot"]')?.getAttribute("src") ?? "",
      address: document.querySelector('[data-testid="address"]')?.getAttribute("data-url") ?? "",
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

function windowsFor(show: Show, steps: ReturnType<typeof stepsOf>, target: number): Window[] {
  const found: Window[] = [];
  for (const range of show.timeline.points) {
    let start: number | null = null;
    for (let time = range.start; time <= range.end; time += 25) {
      const frame = frameAt(show, Math.min(time, range.end - 1));
      const fits = time < range.end && frame.layout !== "diagram" && frame.picture !== null && restoreTarget(frame.picture, steps) === target;
      if (fits && start === null) start = time;
      if (!fits && start !== null) {
        found.push({ start, end: time });
        start = null;
      }
    }
    if (start !== null) found.push({ start, end: range.end });
  }
  return found.sort((a, b) => b.end - b.start - (a.end - a.start));
}

function placeOf(url: string | null): string {
  if (!url || !URL.canParse(url)) return String(url);
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}

function fileOf(src: string): string {
  return decodeURIComponent(src.split("/").pop() ?? "");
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
    (idea): idea is { title: string } => typeof idea === "object" && idea !== null && typeof (idea as { title?: unknown }).title === "string",
  );
  return { text, votes: countVotes(data), titles: list.map((idea) => idea.title), of: (title) => countVotes(list.filter((idea) => idea.title === title)) };
}

async function postIdea(origin: string, title: string): Promise<void> {
  const response = await fetch(`${origin}/api/ideas`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title, details: "", author: "" }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`The product refused a new idea: ${response.status} ${await response.text()}`);
}

function namedIn(words: string, titles: string[]): string | null {
  const lower = words.toLowerCase();
  return titles.filter((title) => title !== "" && lower.includes(title.toLowerCase())).sort((a, b) => b.length - a.length)[0] ?? null;
}

class VoteWatch {
  readonly title: string | null;
  lastTotal: number | null = null;
  lastNamed: number | null = null;
  addedAt: number | null = null;
  private running = true;
  private readonly done: Promise<void>;

  constructor(
    private readonly origin: string,
    words: string,
    private readonly baseline: Ideas,
  ) {
    this.title = namedIn(words, baseline.titles);
    this.done = this.poll();
  }

  private get baseTotal(): number | null {
    return this.baseline.votes;
  }

  private async poll(): Promise<void> {
    while (this.running) {
      const now = await ideas(this.origin).catch(() => null);
      if (now) {
        this.lastTotal = now.votes;
        this.lastNamed = this.title === null ? null : now.of(this.title);
        if (this.addedAt === null && this.baseTotal !== null && now.votes === this.baseTotal + 1) this.addedAt = Date.now();
      }
      await sleep(25);
    }
  }

  get exactlyOne(): boolean {
    const base = this.baseTotal;
    if (base === null || this.lastTotal !== base + 1) return false;
    if (this.title === null) return true;
    const before = this.baseline.of(this.title);
    return before !== null && this.lastNamed === before + 1;
  }

  async settle(limitMs: number): Promise<void> {
    const deadline = Date.now() + limitMs;
    while (this.addedAt === null && Date.now() < deadline) await sleep(25);
    if (this.addedAt !== null) await sleep(EXACTLY_ONE_MS);
    this.running = false;
    await this.done;
  }

  describe(): string {
    const total = `the votes over all ideas went from ${this.baseTotal} to ${this.lastTotal}`;
    if (this.title === null) return `${total}; the step names no idea, so only the total was watched`;
    return `${total}, and "${this.title}" went from ${this.baseline.of(this.title)} to ${this.lastNamed}`;
  }
}

class Outsider {
  readonly statuses: LiveStatus[] = [];

  private constructor(private readonly socket: WebSocket) {}

  static open(url: string): Promise<Outsider> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      const outsider = new Outsider(socket);
      socket.on("message", (data, isBinary) => {
        if (isBinary) return;
        const parsed = JSON.parse(data.toString()) as { type?: string } & LiveStatus;
        if (parsed.type === "status") outsider.statuses.push(parsed);
      });
      socket.once("open", () => resolve(outsider));
      socket.once("error", reject);
    });
  }

  restore(snapshotId: number): void {
    this.socket.send(JSON.stringify({ type: "restore", snapshotId }));
  }

  async until(what: string, limitMs: number, done: (status: LiveStatus) => boolean): Promise<void> {
    const deadline = Date.now() + limitMs;
    while (Date.now() < deadline) {
      const status = this.statuses[this.statuses.length - 1];
      if (status && done(status)) return;
      await sleep(20);
      assertRunning();
    }
    throw new Error(`Waited ${limitMs / 1000} s for ${what}: ${JSON.stringify(this.statuses[this.statuses.length - 1] ?? null)}`);
  }

  close(): void {
    this.socket.terminate();
  }
}

class Sockets {
  readonly opened: PageSocket[] = [];
  readonly sent: string[] = [];

  constructor(page: Page) {
    page.on("websocket", (socket) => {
      if (!socket.url().endsWith("/live/stream")) return;
      this.opened.push(socket);
      socket.on("framesent", (frame) => {
        if (typeof frame.payload === "string") this.sent.push(frame.payload);
      });
    });
  }

  get open(): number {
    return this.opened.filter((socket) => !socket.isClosed()).length;
  }

  restores(): number {
    return this.sent.filter((payload) => payload.includes('"restore"')).length;
  }

  keysSince(index: number): { key: string; control: boolean }[] {
    return this.sent.slice(index).flatMap((payload) => {
      const message = JSON.parse(payload) as { type?: string; key?: string; control?: boolean; meta?: boolean };
      return message.type === "key" ? [{ key: message.key ?? "", control: message.control === true || message.meta === true }] : [];
    });
  }
}

async function rows(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="live-frame"]');
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return [];
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const result: number[] = [];
    for (let y = 0; y < canvas.height; y++) {
      let sum = 0;
      for (let x = 0; x < canvas.width; x += 4) {
        const index = (y * canvas.width + x) * 4;
        sum += (data[index] ?? 0) * 0.3 + (data[index + 1] ?? 0) * 0.59 + (data[index + 2] ?? 0) * 0.11;
      }
      result.push(sum / (canvas.width / 4));
    }
    return result;
  });
}

function shiftBetween(before: number[], after: number[]): { shift: number; gain: number } {
  const error = (shift: number): number => {
    let sum = 0;
    let count = 0;
    for (let y = 0; y < after.length; y++) {
      const other = before[y + shift];
      const value = after[y];
      if (other === undefined || value === undefined) continue;
      sum += Math.abs(other - value);
      count++;
    }
    return count < 300 ? Number.POSITIVE_INFINITY : sum / count;
  };
  let best = { shift: 0, error: error(0) };
  for (let shift = -400; shift <= 400; shift++) {
    const candidate = error(shift);
    if (candidate < best.error) best = { shift, error: candidate };
  }
  const still = error(0);
  return { shift: best.shift, gain: still === 0 ? 0 : 1 - best.error / still };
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
  await sleep(900);
}

async function tap(page: Page, selector: string): Promise<void> {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not on screen`);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

interface Pair {
  click: Snapshot;
  before: Snapshot;
}

function voteCandidates(recap: Recap): Pair[] {
  const snapshots = [...recap.snapshots].sort((a, b) => a.id - b.id);
  const pairs = snapshots.flatMap((snapshot, index) => {
    const beat = recap.presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
    const before = snapshots[index - 1];
    if (!beat || beat.action !== "click" || !snapshot.box || !snapshot.before || !before) return [];
    const words = `${beat.text} ${beat.query}`;
    return VOTE.test(words) && !NOT_A_VOTE.test(words) ? [{ click: snapshot, before, index }] : [];
  });
  return [...pairs.filter((pair) => pair.index >= 2), ...pairs.filter((pair) => pair.index < 2)];
}

function beforeFrames(recap: Recap): Pair[] {
  const snapshots = [...recap.snapshots].sort((a, b) => a.id - b.id);
  return snapshots.flatMap((snapshot, index) => {
    const before = snapshots[index - 1];
    return snapshot.before && before ? [{ click: snapshot, before }] : [];
  });
}

async function lookedAt(browser: Browser, origin: string, recap: Recap, pairs: Pair[]): Promise<(Pair & { alike: boolean })[]> {
  if (pairs.length === 0) return [];
  const url = (file: string) => `${origin}/api/recaps/${encodeURIComponent(recap.id)}/snapshots/${encodeURIComponent(file)}`;
  const files = [...new Set(pairs.flatMap((pair) => [pair.before.file, pair.click.before?.file ?? pair.before.file]))];
  const context = await microphoneOff(browser.newContext());
  try {
    const page = await context.newPage();
    await page.goto(`${origin}/api/health`);
    const pictures = await page.evaluate(
      async ({ urls, width, height }) => {
        const result: number[][] = [];
        for (const source of urls) {
          const image = new Image();
          image.src = source;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d");
          context?.drawImage(image, 0, 0, width, height);
          result.push(Array.from(context?.getImageData(0, 0, width, height).data ?? []));
        }
        return result;
      },
      { urls: files.map(url), width: LOOK_WIDTH, height: LOOK_HEIGHT },
    );
    const byFile = new Map(files.map((file, index) => [file, pictures[index] ?? []]));
    return pairs.map((pair) => ({ ...pair, alike: sameLook(byFile.get(pair.before.file) ?? [], byFile.get(pair.click.before?.file ?? "") ?? []) }));
  } finally {
    await context.close();
  }
}

async function connectionsTo(port: number): Promise<number | null> {
  const listed = await runProcess("ss", ["-Htn", "state", "established", `( dport = :${port} )`], { cwd: "/", env: childEnv(), timeoutMs: 5000 }).catch(() => null);
  if (!listed || listed.code !== 0) return null;
  return listed.stdout.split("\n").filter((line) => line.trim() !== "").length;
}

async function formSpots(browser: Browser, origin: string): Promise<{ title: Box; post: Box }> {
  const context = await microphoneOff(browser.newContext({ viewport: { ...VIEWPORT } }));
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

export async function checkLiveUi(pageUrl: string, liveUrl: string, recap: Recap, screensDir: string, screenshots: string[], log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(problem);
    return ok;
  };
  const { presentation, timeline } = recap;
  if (!presentation || !timeline) return ["The recap has no show for the live page check"];
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  const steps = stepsOf(recap.snapshots, presentation);
  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    return await checkWith(browser, pageUrl, liveUrl, recap, show, steps, screensDir, screenshots, log, problems, expect);
  } catch (error) {
    problems.push(`The live page check stopped: ${error instanceof Error ? error.message : String(error)}`);
    return problems;
  } finally {
    await browser.close().catch(() => {});
  }
}

async function checkWith(
  browser: Browser,
  pageUrl: string,
  liveUrl: string,
  recap: Recap,
  show: Show,
  steps: ShowStep[],
  screensDir: string,
  screenshots: string[],
  log: (line: string) => void,
  problems: string[],
  expect: (ok: boolean, problem: string) => boolean,
): Promise<string[]> {
  const presentation = { points: show.points };
  const timeline = show.timeline;
  const origin = new URL(pageUrl).origin;
  const candidates = await lookedAt(browser, origin, recap, voteCandidates(recap));
  const seeded = await readFile(join(recap.session.cwd, "seed.json"), "utf8").then(
    (text) => (JSON.parse(text) as { title?: unknown }[]).flatMap((idea) => (typeof idea.title === "string" ? [idea.title] : [])),
    () => [] as string[],
  );
  const wordsOf = (snapshot: Snapshot) => {
    const beat = recap.presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
    return `${beat?.query ?? ""} ${beat?.text ?? ""}`;
  };
  const plan = candidates.find((candidate) => candidate.alike && namedIn(wordsOf(candidate.click), seeded) !== null) ?? candidates.find((candidate) => candidate.alike) ?? null;
  const scrolled = (await lookedAt(browser, origin, recap, beforeFrames(recap))).find((candidate) => !candidate.alike) ?? null;
  if (!plan?.click.box) return ["The show has no click on a vote button, with the page not scrolled for it, that the live page check could repeat through the frame"];
  const { before, click } = plan;
  const other = recap.snapshots.find((snapshot) => snapshot.id !== before.id && snapshot.id !== click.id) as Snapshot | undefined;
  const vote = centerOf(plan.click.box);
  const beat = presentation.points[click.pointIndex]?.beats[click.beatIndex];
  const words = `${beat?.query ?? ""} ${beat?.text ?? ""}`;
  const window = windowsFor(show, steps, before.id)[0];
  const later = windowsFor(show, steps, click.id)[0];
  if (!window || !later) return [`No moment of the show has snapshot ${before.id} or ${click.id} on screen`];
  if (window.end - window.start < PLAY_LEAD_MS) log(`live page: snapshot ${before.id} is on screen for only ${window.end - window.start} ms of the show`);
  const shownFiles = new Set([before.file, click.before?.file ?? before.file]);
  const streamUrl = `${liveUrl.replace(/^http/, "ws")}/stream`;
  const resetData = async (): Promise<void> => {
    const reset = await runProcess("npm", ["run", "reset", "--silent"], { cwd: recap.session.cwd, env: childEnv(), timeoutMs: 60_000 });
    if (reset.code !== 0) throw new Error(`npm run reset failed in ${recap.session.cwd}:\n${(reset.stderr || reset.stdout).trim()}`);
  };
  const productOrigin = async (): Promise<string> => new URL((await liveStatus(liveUrl)).url ?? recap.product?.url ?? "").origin;
  const outsideRestore = async (snapshotId: number): Promise<void> => {
    const outsider = await Outsider.open(streamUrl);
    try {
      outsider.restore(snapshotId);
      await outsider.until(`an outside restore to snapshot ${snapshotId}`, LIVE_LIMIT_MS, (status) => status.state === "ready" && status.snapshotId === snapshotId && !status.offScript);
    } finally {
      outsider.close();
    }
  };

  await mkdir(screensDir, { recursive: true });
  const shoot = async (page: Page, where: Where, name: string): Promise<void> => {
    const path = join(screensDir, `live-ui-${where === "desktop" ? "1440x820" : "390x844"}-${name}.png`);
    await page.screenshot({ path });
    screenshots.push(path);
  };
  const watchErrors = (page: Page): void => {
    page.on("pageerror", (error) => problems.push(`Page error on the live page: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error" && message.location().url.startsWith(origin)) problems.push(`Console error on the live page: ${message.text()}`);
    });
  };
  const arrived = async (page: Page, snapshot: Snapshot, what: string): Promise<void> => {
    const status = await liveStatus(liveUrl);
    const seen = await look(page);
    expect(status.snapshotId === snapshot.id, `${what}: the live session is at snapshot ${status.snapshotId}, not ${snapshot.id}`);
    expect(placeOf(status.url) === placeOf(snapshot.url), `${what}: the live page is at ${status.url}, the snapshot was taken at ${snapshot.url}`);
    expect(seen.address === (status.url ?? ""), `${what}: the address bar reads "${seen.address}" instead of the live page's ${status.url}`);
  };

  try {
    await outsideRestore(before.id);
    const baseline = await ideas(await productOrigin());
    log(`live page: from a clean start, snapshot ${before.id} has ${baseline.votes} votes; every vote below is counted against that`);
    await fetch(`${liveUrl}/sleep`, { method: "POST", signal: AbortSignal.timeout(30_000) });
    await resetData();
    expect((await liveStatus(liveUrl)).state === "asleep", "The live session did not go to sleep before the page was opened");

    const desktop = await microphoneOff(browser.newContext({ viewport: DESKTOP, colorScheme: "light" }));
    const page = await desktop.newPage();
    watchErrors(page);
    const sockets = new Sockets(page);
    const opened = Date.now();
    await page.goto(pageUrl, { waitUntil: "load" });
    const states: string[] = [];
    await until(page, "the live page to wake in the background", WAKE_LIMIT_MS, (seen) => {
      if (seen.state !== "" && states[states.length - 1] !== seen.state) states.push(seen.state);
      return seen.state === "ready";
    });
    expect(states.includes("waking"), `Opening the recap did not wake the live page: its states were ${states.join(", ")}`);
    expect(sockets.opened.length === 0, "The page opened the live stream while it only showed the show");
    log(`live page: opening the recap woke the live page in ${Date.now() - opened} ms (${states.join(" → ")}) without opening the stream`);
    await page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    await page.keyboard.press("Space");
    await sleep(1000);
    expect((await look(page)).player === "playing", "Space did not start the show on the live page check");
    await shoot(page, "desktop", "01-show-playing");

    await page.evaluate(() => {
      const record = globalThis as unknown as { wheelKept?: boolean[] } & EventTarget;
      record.wheelKept = [];
      record.addEventListener("wheel", (event) => record.wheelKept?.push(!event.defaultPrevented), { passive: true });
    });
    const middle = await onScreen(page, VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.wheel(0, 400);
    await sleep(500);
    const wheeled = await look(page);
    const kept = await page.evaluate(() => (globalThis as unknown as { wheelKept?: boolean[] }).wheelKept ?? []);
    expect(wheeled.mode === "show" && wheeled.player === "playing", `A wheel turn over the show changed it: the stage is ${wheeled.mode} and the show is ${wheeled.player}`);
    expect(kept.length > 0 && kept.every(Boolean), "A wheel turn over the show was taken from the page instead of scrolling it");
    expect(sockets.opened.length === 0, "A wheel turn over the show opened the live stream");
    log("live page: a wheel turn over the show left the show playing and scrolled the recap page");

    await seek(page, window.start + 100, timeline.duration);
    if ((await look(page)).player !== "playing") await page.keyboard.press("Space");
    await sleep(250);
    const playing = await look(page);
    expect(playing.player === "playing", `The show is ${playing.player} instead of playing before the click`);
    expect(shownFiles.has(fileOf(playing.picture)), `Before the click the frame shows ${fileOf(playing.picture)}, not snapshot ${before.id} or the picture taken just before the vote`);

    const watch = new VoteWatch(await productOrigin(), words, baseline);
    await sleep(200);
    const at = await onScreen(page, vote.x, vote.y);
    const clicked = Date.now();
    await page.mouse.click(at.x, at.y);
    await shoot(page, "desktop", "02-going-live");
    const paused = await until(page, "the show to pause after the click", 2000, (seen) => seen.player !== "playing");
    expect(paused.player === "paused", `After the click the show is ${paused.player} instead of paused`);
    expect(paused.mode === "going" || paused.mode === "live", `After the click the stage is in "${paused.mode}" instead of going live`);
    await until(page, "the live page after the click", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    const liveMs = Date.now() - clicked;
    expect((await look(page)).marker, "The live marker is not shown on the live page");
    await arrived(page, before, "After the click");
    await watch.settle(EFFECT_LIMIT_MS);
    expect(watch.exactlyOne, `The click on the vote button inside the frame did not add exactly one vote in the product: ${watch.describe()}`);
    expect(sockets.open === 1, `While live the page has ${sockets.open} live streams open instead of one`);
    log(`live page: the click went live in ${liveMs} ms and its vote reached the product ${watch.addedAt === null ? "never" : `${watch.addedAt - clicked} ms`} after the click: ${watch.describe()}`);
    await until(page, "a frame of the live page", 5000, (seen) => seen.frames > 0);
    await sleep(600);
    await shoot(page, "desktop", "03-live-after-vote");

    const product = await productOrigin();
    const spots = await formSpots(browser, product);
    const middleAgain = await onScreen(page, VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.mouse.move(middleAgain.x, middleAgain.y);
    await page.mouse.wheel(0, -2400);
    await sleep(600);
    const title = `Typed live ${Date.now().toString(36)}`;
    const field = await onScreen(page, centerOf(spots.title).x, centerOf(spots.title).y);
    await page.mouse.click(field.x, field.y);
    await sleep(300);
    expect((await look(page)).keys, "After a click into the live page its keyboard marker is not on");
    await page.evaluate(() => {
      const record = globalThis as unknown as { keysKept?: { key: string; control: boolean; kept: boolean }[] } & EventTarget;
      record.keysKept = [];
      record.addEventListener("keydown", (event) => {
        const press = event as Event & { key: string; ctrlKey: boolean };
        record.keysKept?.push({ key: press.key, control: press.ctrlKey, kept: !event.defaultPrevented });
      });
    });
    await page.keyboard.type(title, { delay: 15 });
    await page.keyboard.press("Space");
    await page.keyboard.press("Backspace");
    const beforeFind = sockets.sent.length;
    await page.keyboard.press("Control+f");
    await sleep(500);
    const typing = await look(page);
    expect(typing.player === "paused" && typing.mode === "live", `Typing with spaces into the live page changed the show: it is ${typing.player}, the stage is ${typing.mode}`);
    const findKept = (await page.evaluate(() => (globalThis as unknown as { keysKept?: { key: string; control: boolean; kept: boolean }[] }).keysKept ?? [])).find(
      (press) => press.control && press.key.toLowerCase() === "f",
    );
    expect(findKept?.kept === true, "Control+F, the browser's find, was cancelled by the live page");
    expect(!sockets.keysSince(beforeFind).some((key) => key.control && key.key.toLowerCase() === "f"), "Control+F, the browser's find, was sent to the product");
    const post = await onScreen(page, centerOf(spots.post).x, centerOf(spots.post).y);
    await page.mouse.click(post.x, post.y);
    let posted = await ideas(product);
    for (const deadline = Date.now() + EFFECT_LIMIT_MS; !posted.titles.includes(title) && Date.now() < deadline; posted = await ideas(product)) await sleep(100);
    await sleep(EXACTLY_ONE_MS);
    posted = await ideas(product);
    const copies = posted.titles.filter((name) => name === title).length;
    expect(copies === 1, `The idea "${title}" typed through the frame is in the product ${copies} times instead of once`);
    if (copies === 1) log(`live page: "${title}" was typed through the frame, Space went to the page, Control+F stayed with the browser, and the idea was posted once`);

    const left = await look(page);
    await page.click(BACK);
    await sleep(500);
    const resumed = await look(page);
    expect(resumed.mode === "show" && !resumed.marker, `After "Back to the show" the stage is ${resumed.mode} and the live marker is ${resumed.marker ? "still shown" : "gone"}`);
    expect(resumed.player === "playing", `After "Back to the show" the show is ${resumed.player} instead of playing`);
    const resumeAt = resumeMoment(show, left.time);
    expect(resumed.time >= resumeAt && resumed.time <= resumeAt + 1500, `The show was left at ${left.time} ms and continued at ${resumed.time} ms instead of from the start of its sentence at ${resumeAt} ms`);
    await sleep(300);
    expect(sockets.open === 0, "The live stream stayed open after going back to the show");
    log(`live page: back to the show at ${left.time} ms, playing at ${resumed.time} ms, and the stream was closed`);

    await page.keyboard.press("Space");
    const header = await onScreen(page, HEADER_SPOT.x, HEADER_SPOT.y);
    await page.mouse.click(header.x, header.y);
    await until(page, "the live page for the Esc Esc check", LIVE_LIMIT_MS, (seen) => seen.mode === "live" && seen.keys);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await sleep(300);
    const released = await look(page);
    expect(!released.keys && released.mode === "live", `Esc pressed twice did not give the keys back: keys ${released.keys ? "still go to the page" : "are back"}, the stage is ${released.mode}`);
    const afterEscape = sockets.sent.length;
    await page.keyboard.press("Space");
    await sleep(500);
    const spaced = await look(page);
    expect(spaced.player === "playing" && spaced.mode === "show", `After Esc Esc, Space did not drive the show: it is ${spaced.player}, the stage is ${spaced.mode}`);
    expect(!sockets.keysSince(afterEscape).some((key) => key.key === " "), "After Esc Esc, Space was still sent to the product");
    log("live page: Esc pressed twice gave the keys back to the show");

    await page.keyboard.press("Space");
    await page.mouse.click(header.x, header.y);
    await until(page, "the live page for the scroll-away check", LIVE_LIMIT_MS, (seen) => seen.mode === "live" && seen.keys);
    await page.setViewportSize(SHORT);
    await page.evaluate(() => (globalThis as unknown as { scrollTo(x: number, y: number): void }).scrollTo(0, document.documentElement.scrollHeight));
    await sleep(600);
    const away = await look(page);
    const afterAway = sockets.sent.length;
    await page.keyboard.press("Enter");
    await sleep(300);
    expect(!away.keys, "The keyboard stayed with the live page after it was scrolled off the screen");
    expect(!sockets.keysSince(afterAway).some((key) => key.key === "Enter"), "Enter pressed with the live page off the screen was sent to the product");
    await page.setViewportSize(DESKTOP);
    await page.evaluate(() => (globalThis as unknown as { scrollTo(x: number, y: number): void }).scrollTo(0, 0));
    if ((await look(page)).mode === "live") await page.click(BACK);
    await sleep(300);
    log("live page: scrolling the live page off the screen gave the keys back");

    await page.keyboard.press("Space");
    await outsideRestore(before.id);
    await postIdea(await productOrigin(), `Added from outside ${Date.now().toString(36)}`);
    await seek(page, later.start + 100, timeline.duration);
    await until(page, "the pill to offer the live page", 10_000, (seen) => seen.mode === "show" && seen.state === "ready");
    await page.locator(`${PILL}[data-action="open"]`).waitFor({ state: "visible", timeout: 10_000 });
    await page.click(PILL);
    await until(page, "the live page opened from the pill", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    await arrived(page, click, "After opening the live page at a later moment");
    const warned = await page
      .locator(WARNING)
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (expect(warned, "After the product's data changed outside the show, the live page showed no warning that it is not exactly the snapshot")) {
      log(`live page: the warning reads "${(await page.locator(WARNING).innerText()).trim()}"`);
    }
    await sleep(400);
    await shoot(page, "desktop", "04-warning");
    await page.click(BACK);

    if (scrolled) {
      await page.keyboard.press("Space");
      const index = timeline.segments.findIndex((_, at) => show.own[at]?.id === scrolled.click.id);
      const segment = timeline.segments[index];
      if (segment) {
        await seek(page, segment.start + (segment.end - segment.start) * 0.3, timeline.duration);
        await sleep(300);
        const seen = await look(page);
        expect(fileOf(seen.picture) === scrolled.click.before?.file, `The frame shows ${fileOf(seen.picture)} instead of the picture taken just before snapshot ${scrolled.click.id}`);
        const sentBefore = sockets.sent.length;
        const spot = await onScreen(page, VIEWPORT.width / 2, VIEWPORT.height / 2);
        await page.mouse.click(spot.x, spot.y);
        await until(page, "the live page after a click on a scrolled picture", LIVE_LIMIT_MS, (state) => state.mode === "live");
        const note = await page
          .getByText(NOT_SENT)
          .waitFor({ state: "visible", timeout: 5000 })
          .then(() => true)
          .catch(() => false);
        const downs = sockets.sent.slice(sentBefore).filter((payload) => payload.includes('"down"')).length;
        expect(note, "A click on a picture the live page cannot match went live without saying the click was not sent");
        expect(downs === 0, `A click on a picture the live page cannot match was sent to the product (${downs} presses)`);
        log(`live page: a click on the picture taken just before snapshot ${scrolled.click.id}, scrolled for its step, went live at snapshot ${scrolled.before.id} without sending the click`);
        await page.click(BACK);
      }
    } else {
      log("live page: no picture of this show was scrolled for its next step, so a click that cannot be matched was not checked");
    }

    if (other) {
      await page.keyboard.press("Space");
      await resetData();
      await seek(page, window.start + 100, timeline.duration);
      await sleep(300);
      const replacedWatch = new VoteWatch(await productOrigin(), words, baseline);
      await sleep(200);
      const asked = sockets.restores();
      const spot = await onScreen(page, vote.x, vote.y);
      await page.mouse.click(spot.x, spot.y);
      await until(page, "the page's own restore to start", LIVE_LIMIT_MS, (seen) => seen.state === "restoring" || seen.mode === "live");
      const outsider = await Outsider.open(streamUrl);
      outsider.restore(other.id);
      await until(page, "the live page after its restore was replaced", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
      outsider.close();
      await arrived(page, before, "After a restore that was replaced");
      await replacedWatch.settle(EFFECT_LIMIT_MS);
      expect(replacedWatch.exactlyOne, `After its restore was replaced, the click did not add exactly one vote: ${replacedWatch.describe()}`);
      const askedAgain = sockets.restores() - asked;
      expect(askedAgain >= 2, `The page asked for its restore ${askedAgain} times, so the replaced restore was not asked for again`);
      log(`live page: a restore replaced by another viewer's was asked for again (${askedAgain} restores), the page went live at snapshot ${before.id}, and ${replacedWatch.describe()}`);
    }

    const open = sockets.opened.filter((socket) => !socket.isClosed());
    expect(open.length === 1, `Before the recap page was left ${open.length} live streams were open instead of one`);
    const hidden = Promise.all(open.map((socket) => socket.waitForEvent("close", { timeout: 5000 }).then(() => true, () => false)));
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
    expect((await hidden).every(Boolean), "The page did not close its live stream when it was being left");
    const port = Number(new URL(liveUrl).port);
    const idle = await connectionsTo(port);
    await page.goto(pageUrl, { waitUntil: "load" });
    await until(page, "the recap page to open again", 15_000, (seen) => seen.mode === "show");
    await page.locator(PILL).click();
    await until(page, "the live page after opening the recap again", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    const withStream = await connectionsTo(port);
    await page.goto("about:blank");
    await sleep(1000);
    const after = await connectionsTo(port);
    if (idle !== null && withStream !== null && after !== null) {
      expect(after < withStream, `Leaving the live page did not close its connection to RECAPP: ${withStream} connections while live, ${after} after leaving`);
    }
    log(`live page: leaving the recap page closed the live stream${after === null ? "" : ` (${withStream} connections to RECAPP while live, ${after} after leaving)`}`);
    await desktop.close();

    await resetData();
    const phone = await microphoneOff(browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true, colorScheme: "light" }));
    const small = await phone.newPage();
    watchErrors(small);
    await small.goto(`${pageUrl}?t=${window.start + 100}`, { waitUntil: "load" });
    await small.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    await until(small, "the live page on the phone", WAKE_LIMIT_MS, (seen) => seen.state === "ready");
    await small.locator(SURFACE).scrollIntoViewIfNeeded();
    await tap(small, '[data-testid="play"]');
    await sleep(300);
    await shoot(small, "phone", "01-show-playing");
    await tap(small, '[data-testid="play"]');
    await small.goto(`${pageUrl}?t=${window.start + 100}`, { waitUntil: "load" });
    await small.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    await small.locator(SURFACE).scrollIntoViewIfNeeded();
    const held = await look(small);
    expect(held.player === "paused" && shownFiles.has(fileOf(held.picture)), `Before the tap on the phone the show is ${held.player} on ${fileOf(held.picture)}, not paused on snapshot ${before.id}`);
    const phoneWatch = new VoteWatch(await productOrigin(), words, baseline);
    await sleep(200);
    const tapAt = await onScreen(small, vote.x, vote.y);
    const tapped = Date.now();
    await small.touchscreen.tap(tapAt.x, tapAt.y);
    await shoot(small, "phone", "02-going-live");
    const phoneLive = await until(small, "the live page after a tap on the phone", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    await phoneWatch.settle(EFFECT_LIMIT_MS);
    expect(phoneLive.marker, "The live marker is not shown on the phone");
    expect(phoneLive.keysChip, "The way to give the keyboard back is not visible on the phone");
    expect(phoneWatch.exactlyOne, `A tap on the vote button at ${PHONE.width}x${PHONE.height} did not add exactly one vote: ${phoneWatch.describe()}`);
    expect(phoneLive.scrollWidth <= PHONE.width, `On the live page at ${PHONE.width} px the page scrolls sideways to ${phoneLive.scrollWidth} px`);
    log(`live page: a tap at ${PHONE.width}x${PHONE.height} went live and voted once, ${phoneWatch.addedAt === null ? "never" : `${phoneWatch.addedAt - tapped} ms`} after the tap: ${phoneWatch.describe()}`);
    await until(small, "a frame of the live page on the phone", 5000, (seen) => seen.frames > 0);
    await sleep(600);
    await shoot(small, "phone", "03-live-after-vote");

    const phoneProduct = await productOrigin();
    const unchanged = await ideas(phoneProduct);
    await drag(small, 150);
    const top = await rows(small);
    await drag(small, -150);
    const lower = await rows(small);
    const moved = shiftBetween(top, lower);
    const dragged = await ideas(phoneProduct);
    expect(moved.shift >= 10 && moved.gain > 0.2, `Dragging up on the live page at ${PHONE.width}x${PHONE.height} did not scroll it down: the picture moved by ${moved.shift} px (fit gain ${moved.gain.toFixed(2)})`);
    expect(dragged.text === unchanged.text, "Dragging on the live page on the phone changed the product's data, as if it were a tap");
    log(`live page: a drag at ${PHONE.width}x${PHONE.height} scrolled the live page by ${moved.shift} px without clicking anything`);

    await tap(small, BACK);
    await sleep(400);
    const showAgain = await look(small);
    expect(showAgain.mode === "show" && showAgain.player === "playing", `After "Show" on the phone the stage is ${showAgain.mode} and the show is ${showAgain.player}`);
    await tap(small, '[data-testid="play"]');
    await outsideRestore(before.id);
    await postIdea(await productOrigin(), `Added from outside ${Date.now().toString(36)}`);
    await small.goto(`${pageUrl}?t=${later.start + 100}`, { waitUntil: "load" });
    await small.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    await small.locator(`${PILL}[data-action="open"]`).waitFor({ state: "visible", timeout: 15_000 });
    await tap(small, PILL);
    await until(small, "the live page opened from the pill on the phone", LIVE_LIMIT_MS, (seen) => seen.mode === "live");
    const phoneWarned = await small
      .locator(WARNING)
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    expect(phoneWarned, "On the phone, the live page showed no warning after the product's data changed outside the show");
    await sleep(400);
    await small.locator(SURFACE).scrollIntoViewIfNeeded();
    await shoot(small, "phone", "04-warning");

    const point = timeline.points.find((range) => range.end > window.start && range.end < timeline.duration) ?? null;
    if (point) {
      await small.goto(`${pageUrl}?t=${Math.max(point.start, point.end - 1200)}`, { waitUntil: "load" });
      await small.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
      await small.locator(SURFACE).scrollIntoViewIfNeeded();
      await tap(small, '[data-testid="play"]');
      await until(small, "the show to play on at the end of the point", 15_000, (seen) => seen.player === "playing" && seen.time >= point.end - 1000);
      const rect = await surfaceRect(small);
      await small.touchscreen.tap(rect.left + rect.width * 0.43, rect.top + rect.height * 0.68);
      await sleep(1500);
      const ended = await look(small);
      expect(ended.mode === "going" || ended.mode === "live", `A tap on the page while the show played on at the end of a point left the stage ${ended.mode} and the show ${ended.player}`);
      expect(ended.player !== "playing", "A tap on the page while the show played on at the end of a point kept the show playing instead of going live");
      if (ended.mode !== "show") log(`live page: a tap at ${PHONE.width}x${PHONE.height} while the show played on at the end of a point went live, where the opening cover's own Back button sits`);
    }
    await phone.close();

    for (const [where, viewport] of [
      ["desktop", DESKTOP],
      ["phone", PHONE],
    ] as const) {
      problems.push(...(await checkFixture(browser, `${pageUrl}?t=${window.start + 100}`, where, viewport, shoot, log)));
    }
  } catch (error) {
    problems.push(`The live page check stopped: ${error instanceof Error ? error.message : String(error)}`);
  }
  return problems;
}

type Answer = (socket: WebSocketRoute, snapshotId: number, asked: number) => void;

interface Fixture {
  page: Page;
  sockets: WebSocketRoute[];
  asked: () => number;
  answer: Answer;
  current: string;
}

function statusOf(state: LiveStatus["state"], extra: Partial<LiveStatus> = {}): LiveStatus {
  return { state, snapshotId: null, offScript: false, url: "http://localhost:4870/", warning: null, error: null, ...extra };
}

function said(state: LiveStatus["state"], extra: Partial<LiveStatus> = {}): string {
  return JSON.stringify({ type: "status", ...statusOf(state, extra) });
}

async function fixturePage(context: BrowserContext, pageUrl: string): Promise<Fixture> {
  const fixture: Fixture = {
    page: null as unknown as Page,
    sockets: [],
    asked: () => asked,
    answer: () => {},
    current: said("waking"),
  };
  let asked = 0;
  await context.route(/\/api\/recaps\/[^/]+\/live(\/wake)?$/, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(statusOf("failed", { error: FIXTURE_ERROR, url: null })) }));
  await context.routeWebSocket(/\/live\/stream$/, (socket) => {
    fixture.sockets.push(socket);
    socket.send(fixture.current);
    socket.onMessage((message) => {
      const data = JSON.parse(String(message)) as { type?: string; snapshotId?: number };
      if (data.type !== "restore") return;
      asked++;
      fixture.answer(socket, data.snapshotId ?? 0, asked);
    });
  });
  fixture.page = await context.newPage();
  await fixture.page.goto(pageUrl, { waitUntil: "load" });
  await fixture.page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
  return fixture;
}

async function touchFrame(page: Page, where: Where): Promise<void> {
  await page.locator(SURFACE).scrollIntoViewIfNeeded();
  const rect = await surfaceRect(page);
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  if (where === "phone") await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function press(page: Page, where: Where, selector: string): Promise<void> {
  if (where === "phone") await tap(page, selector);
  else await page.click(selector);
}

async function checkFixture(
  browser: Browser,
  pageUrl: string,
  where: Where,
  viewport: Size,
  shoot: (page: Page, where: Where, name: string) => Promise<void>,
  log: (line: string) => void,
): Promise<string[]> {
  const problems: string[] = [];
  const size = `${viewport.width}x${viewport.height}`;
  const context = await microphoneOff(browser.newContext({ viewport, hasTouch: where === "phone", isMobile: where === "phone", colorScheme: "light" }));
  try {
    const fixture = await fixturePage(context, pageUrl);
    const { page, sockets } = fixture;
    const say = (socket: WebSocketRoute, text: string) => {
      fixture.current = text;
      socket.send(text);
    };
    fixture.answer = (socket) => {
      say(socket, said("waking"));
      setTimeout(() => say(socket, said("failed", { error: FIXTURE_ERROR, url: null })), 300);
    };
    const pill = page.locator(PILL);
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.liveState === "failed", null, { timeout: 10_000 });
    if ((await pill.getAttribute("data-tone")) !== "idle") problems.push(`At ${size} a wake that failed in the background is not shown in a neutral tone`);
    if (where === "desktop" && !(await pill.innerText()).includes("EADDRINUSE")) problems.push(`At ${size} the reason a background wake failed cannot be read: the pill says "${await pill.innerText()}"`);
    if (sockets.length !== 0) problems.push(`At ${size} the page opened the stream for a failed background wake`);

    await touchFrame(page, where);
    const stopped = page.locator('[data-testid="live-stopped"]');
    await stopped.waitFor({ state: "visible", timeout: 5000 });
    const ways = await page.locator(ANY_BACK).count();
    if (ways !== 1) problems.push(`At ${size} the failed state offers ${ways} ways back to the show instead of one`);
    const text = await stopped.innerText();
    if (!text.includes(FIXTURE_ERROR)) problems.push(`At ${size} the failed state does not give its reason: it reads "${text}"`);
    if (!(await page.locator('[data-testid="live-retry"]').isVisible())) problems.push(`At ${size} the failed state offers no way to try again`);
    await shoot(page, where, "05-failed");

    fixture.answer = (socket, snapshotId) => {
      say(socket, said("restoring"));
      setTimeout(() => say(socket, said("ready", { snapshotId })), 200);
    };
    const askedBefore = fixture.asked();
    await press(page, where, '[data-testid="live-retry"]');
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.mode === "live", null, { timeout: 5000 });
    if (fixture.asked() <= askedBefore) problems.push(`At ${size} trying again did not ask the live page again`);
    const connections = sockets.length;
    await sockets[sockets.length - 1]?.close();
    const offline = await page
      .locator('[data-testid="live-banner"][data-kind="offline"]')
      .waitFor({ state: "visible", timeout: 3000 })
      .then(() => true)
      .catch(() => false);
    if (!offline) problems.push(`At ${size} a dropped stream on the live page was not shown`);
    await page.locator('[data-testid="live-banner"]').waitFor({ state: "hidden", timeout: 10_000 });
    if (sockets.length <= connections) problems.push(`At ${size} the live page did not connect again after the stream dropped`);

    await press(page, where, BACK);
    fixture.current = said("ready", { snapshotId: 999 });
    fixture.answer = (socket) => socket.send(JSON.stringify({ type: "refused", request: "restore", reason: FIXTURE_REFUSAL }));
    await touchFrame(page, where);
    await stopped.waitFor({ state: "visible", timeout: 5000 });
    const refusedNotes = await page.getByText(FIXTURE_REFUSAL).count();
    if (refusedNotes !== 1) problems.push(`At ${size} a refused restore is shown ${refusedNotes} times instead of once`);

    await press(page, where, '[data-testid="live-cancel"]');
    fixture.answer = (socket, _snapshotId, count) => {
      say(socket, said("restoring"));
      setTimeout(() => say(socket, said("ready", { snapshotId: 900 + count })), 150);
    };
    await touchFrame(page, where);
    await page.waitForFunction((replaced) => document.querySelector('[data-testid="live-stopped"]')?.textContent?.includes(replaced) ?? false, REPLACED, { timeout: 5000 }).catch(() => {});
    if (!(await stopped.innerText()).includes(REPLACED)) problems.push(`At ${size} a restore replaced twice does not say so: "${await stopped.innerText()}"`);
    log(`live page: at ${size} a failed wake, a failed and a refused restore, a restore replaced twice and a dropped stream were each shown with their reason`);
  } catch (error) {
    problems.push(`The fixture check at ${size} stopped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await context.close().catch(() => {});
  }
  return problems;
}

const ASK_QUESTION = "What happens if I vote for one more idea after all three of my votes are used? Try it on the live page and tell me what you saw.";
const ANSWER_LIMIT_MS = 6 * 60_000;
const QUESTION = '[data-testid="question"]:last-child';

interface Asked {
  status: string;
  pictures: number;
  actions: number;
  answer: string;
}

async function lastQuestion(page: Page): Promise<Asked> {
  return page.evaluate(() => {
    const cards = document.querySelectorAll<HTMLElement>('[data-testid="question"]');
    const card = cards[cards.length - 1];
    const pictures = [...(card?.querySelectorAll<HTMLImageElement>('[data-testid="answer-picture"]') ?? [])];
    return {
      status: card?.dataset.status ?? "",
      pictures: pictures.filter((image) => image.complete && image.naturalWidth > 0).length,
      actions: card?.querySelectorAll('[data-testid="answer-action"]').length ?? 0,
      answer: card?.querySelector('[data-testid="answer"]')?.textContent ?? "",
    };
  });
}

function short(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 200 ? `${line.slice(0, 197)}...` : line;
}

export async function checkLiveAsk(pageUrl: string, liveUrl: string, recap: Recap, screensDir: string, screenshots: string[], log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(problem);
    return ok;
  };
  const { presentation, timeline } = recap;
  if (!presentation || !timeline) return ["The recap has no show to ask about"];
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  const first = [...recap.snapshots].sort((a, b) => a.id - b.id)[0];
  if (!first) return ["The show has no snapshot to ask at"];
  let moment: number | null = null;
  for (let time = 0; time < timeline.duration && moment === null; time += 25) {
    const picture = frameAt(show, time).picture;
    if (picture?.snapshotId === first.id && !picture.before) moment = time + 200;
  }
  if (moment === null) return [`No moment of the show has snapshot ${first.id} on screen`];
  const reset = await runProcess("npm", ["run", "reset", "--silent"], { cwd: recap.session.cwd, env: childEnv(), timeoutMs: 60_000 });
  if (reset.code !== 0) return [`npm run reset failed in ${recap.session.cwd}:\n${(reset.stderr || reset.stdout).trim()}`];
  const outsider = await Outsider.open(`${liveUrl.replace(/^http/, "ws")}/stream`);
  try {
    outsider.restore(first.id);
    await outsider.until(`the live page at snapshot ${first.id}`, LIVE_LIMIT_MS, (status) => status.state === "ready" && status.snapshotId === first.id && !status.offScript);
  } finally {
    outsider.close();
  }
  const product = new URL((await liveStatus(liveUrl)).url ?? recap.product?.url ?? "").origin;
  const untouched = await ideas(product);

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    await mkdir(screensDir, { recursive: true });
    const shoot = async (page: Page, name: string): Promise<void> => {
      const path = join(screensDir, `live-ask-1440x820-${name}.png`);
      await page.screenshot({ path });
      screenshots.push(path);
    };
    const context = await microphoneOff(browser.newContext({ viewport: DESKTOP, colorScheme: "light" }));
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.push(`Page error while the copy acted: ${error.message}`));
    const sent: string[] = [];
    page.on("websocket", (socket) => {
      if (socket.url().endsWith("/live/stream")) socket.on("framesent", (frame) => sent.push(String(frame.payload)));
    });
    await page.goto(`${pageUrl}?t=${moment}`, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await openPanel(page, "ask");
    await page.locator('[data-testid="ask"][data-connection="open"]').waitFor({ timeout: 15_000 });
    await page.fill('[data-testid="ask-field"]', ASK_QUESTION);
    const asked = Date.now();
    await page.click('[data-testid="ask-send"]');
    await page.locator(QUESTION).waitFor({ timeout: 10_000 });

    let shown = false;
    for (const deadline = Date.now() + ANSWER_LIMIT_MS; Date.now() < deadline; await sleep(200)) {
      assertRunning();
      const seen = await look(page);
      const question = await lastQuestion(page);
      if (seen.mode === "live") {
        shown = true;
        break;
      }
      if (question.status === "done" || question.status === "failed") break;
    }
    if (expect(shown, "The copy acted for this tab's question, but the stage did not show the live page")) {
      const live = await look(page);
      const cause = await page.locator(SURFACE).getAttribute("data-cause");
      log(`live ask: the stage showed the live page ${Math.round((Date.now() - asked) / 1000)} s after the question, when the copy acted`);
      expect(cause === "app", `The live page came up for the copy with the cause "${cause}" instead of "app"`);
      expect(live.player === "paused", `While the copy acted the show is ${live.player} instead of paused`);
      await until(page, "a frame of the live page while the copy acts", 10_000, (seen) => seen.frames > 0).catch(() => null);
      await sleep(800);
      const backs = await page.locator(ANY_BACK).count();
      expect(backs === 1, `With the live page up and the Ask tab open there are ${backs} "Back to the show" controls instead of one`);
      await shoot(page, "01-live-page-with-ask");
    }

    let question = await lastQuestion(page);
    for (const deadline = asked + ANSWER_LIMIT_MS; question.status !== "done" && question.status !== "failed" && Date.now() < deadline; question = await lastQuestion(page)) {
      await sleep(500);
      assertRunning();
    }
    await sleep(1500);
    question = await lastQuestion(page);
    log(`live ask: the answer is ${question.status} with ${question.actions} actions and ${question.pictures} pictures: ${short(question.answer)}`);
    expect(question.status === "done", `The question "${ASK_QUESTION}" ended ${question.status}`);
    expect(question.actions > 0 && question.pictures > 0, `The answer has ${question.actions} actions and ${question.pictures} pictures of the live page, so the copy did not try it on the live page`);
    const stored = ((await (await fetch(`${new URL(pageUrl).origin}/api/recaps/${recap.id}/questions`)).json()) as { text: string; actions: { snapshotFile: string | null }[] }[]).filter((item) => item.text === ASK_QUESTION).pop();
    const file = stored?.actions.find((action) => action.snapshotFile !== null)?.snapshotFile ?? null;
    const picture = file === null ? null : await fetch(`${new URL(pageUrl).origin}/api/recaps/${recap.id}/answers/${file}`);
    expect(picture?.status === 200 && (picture.headers.get("content-type") ?? "").startsWith("image/png"), `The picture of the copy's action could not be fetched: ${picture?.status ?? "no picture stored"}`);
    const touched = await ideas(product);
    const status = await liveStatus(liveUrl);
    expect(touched.text !== untouched.text, "The copy's actions did not reach the product: its ideas and votes are as they were before the question");
    expect(status.offScript, "After the copy acted the live page is not off the show");
    if (touched.text !== untouched.text) log(`live ask: the product was touched, its votes went from ${countVotes(JSON.parse(untouched.text))} to ${countVotes(JSON.parse(touched.text))}`);
    const lastPicture = page.locator('[data-testid="answer-picture"]').last();
    if ((await lastPicture.count()) > 0) {
      await lastPicture.scrollIntoViewIfNeeded();
      await sleep(400);
      await shoot(page, "02-answer-with-live-picture");
    }

    const seen = await look(page);
    const backs = page.locator(ANY_BACK);
    expect((await backs.count()) === 1, `After the answer there are ${await backs.count()} "Back to the show" controls instead of one`);
    const restores = sent.filter((payload) => payload.includes('"restore"')).length;
    expect(restores === 0, `Showing the live page for the copy sent ${restores} restores, which would undo what the copy did`);
    if ((await backs.count()) === 1) {
      await backs.click();
      await sleep(600);
      const resumed = await look(page);
      expect(resumed.mode === "show" && resumed.player === "playing", `"Back to the show" after the answer left the stage ${resumed.mode} and the show ${resumed.player}`);
      const resumeAt = resumeMoment(show, moment);
      expect(resumed.time >= resumeAt - 50 && resumed.time <= resumeAt + 1500, `The show was first left at ${moment} ms for the question and continued at ${resumed.time} ms instead of from the start of its sentence at ${resumeAt} ms`);
      log(`live ask: back from the ${seen.mode === "live" ? "live page" : "answer"} to the show, playing from ${resumed.time} ms, where the question first left it`);
    }
    await context.close();
  } catch (error) {
    problems.push(`The check of the copy acting on the live page stopped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await browser.close().catch(() => {});
  }
  return problems;
}
