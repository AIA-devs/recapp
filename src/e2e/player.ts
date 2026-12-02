import { microphoneOff, openPanel, closePanel } from "./panel.js";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { ASLEEP } from "../live/status.js";
import { shownAddress } from "../player/address.js";
import { diagramOf, frameAt, showOf } from "../player/frame.js";
import { pointIndexAt, swapTime } from "../player/timeline.js";
import type { Recap } from "../recap.js";
import { seekBackPair, seekTargets, type SeekTarget } from "./checks.js";

const PLAYER = '[data-testid="player"]';
const READY = '[data-testid="player"]:not([data-status="loading"])';
const PLAY_PAUSE = '[data-testid="play"]';
const TIMELINE = '[data-testid="timeline"]';
const PANEL_TABS = '[data-testid="side-panel"] [role="tab"]';
const TOLERANCE_MS = 60;
const END_OF_POINT_LEAD_MS = 900;
const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };

interface PlayerState {
  time: number;
  status: string;
  waiting: boolean;
  point: number;
  frame: string | null;
  frameBefore: boolean;
  frameShown: boolean;
  frameLoaded: boolean;
  overScreen: string[];
  address: string;
  shownAddress: string;
  says: string;
}

interface Fit {
  scrollWidth: number;
  scrollHeight: number;
  controlsBottom: number;
  stageTop: number;
}

export interface PlayerReport {
  problems: string[];
  warnings: string[];
  screenshots: string[];
}

async function readState(page: Page): Promise<PlayerState> {
  return page.evaluate(() => {
    const byTest = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const frame = document.querySelector<HTMLImageElement>('img[data-testid="snapshot"]');
    return {
      time: Number(byTest("player")?.dataset.time ?? "NaN"),
      status: byTest("player")?.dataset.status ?? "",
      waiting: byTest("continue") !== null,
      point: Number(byTest("player")?.dataset.point ?? "-1"),
      frame: frame?.getAttribute("src") ?? null,
      frameBefore: frame?.dataset.before !== undefined,
      frameShown: frame ? !frame.hidden : false,
      frameLoaded: frame ? frame.complete && frame.naturalWidth > 0 : false,
      overScreen: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="screen"] > :not([data-testid="snapshot"], .screen-device)'), (element) => element.dataset.testid ?? element.className),
      address: byTest("address")?.dataset.url ?? "",
      shownAddress: byTest("address")?.textContent ?? "",
      says: byTest("caption")?.textContent ?? "",
    };
  });
}

async function readFit(page: Page): Promise<Fit> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    controlsBottom: document.querySelector(".controls")?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
    stageTop: document.querySelector('[data-testid="stage"]')?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
  }));
}

export async function seek(page: Page, time: number, duration: number): Promise<void> {
  const track = page.locator(TIMELINE);
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error("The timeline is not visible");
  await page.mouse.click(box.x + (time / duration) * box.width, box.y + box.height / 2);
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`;
}

async function checkPhone(browser: Browser, url: string, expect: (ok: boolean, message: string) => boolean): Promise<void> {
  const context = await microphoneOff(browser.newContext({ viewport: PHONE, colorScheme: "light" }));
  await context.route(/\/live(\/wake)?$/, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(ASLEEP) }));
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
    const fit = await readFit(page);
    expect(fit.scrollWidth <= PHONE.width, `At ${PHONE.width} px wide the page scrolls sideways to ${fit.scrollWidth} px`);
    expect(fit.controlsBottom <= PHONE.height, `At ${PHONE.width}x${PHONE.height} the controls end at ${Math.round(fit.controlsBottom)} px, below the screen`);
  } finally {
    await context.close();
  }
}

export async function checkPlayer(url: string, recap: Recap, screensDir: string): Promise<PlayerReport> {
  const problems: string[] = [];
  const warnings: string[] = [];
  const screenshots: string[] = [];
  const timeline = recap.timeline;
  const presentation = recap.presentation;
  if (!timeline || !presentation) return { problems: ["The recap has no show to play"], warnings, screenshots };
  const duration = timeline.duration;
  const origin = new URL(url).origin;
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  await mkdir(screensDir, { recursive: true });

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    const context = await microphoneOff(browser.newContext({ viewport: DESKTOP, colorScheme: "light" }));
    await context.route(/\/live(\/wake)?$/, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(ASLEEP) }));
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.push(`Page error: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const where = message.location().url;
      const line = `Console error${where ? ` at ${where}` : ""}: ${message.text()}`;
      if (where === "" || where.startsWith(origin)) problems.push(line);
      else warnings.push(line);
    });
    page.on("requestfailed", (request) => {
      const line = `Request failed: ${request.url()} (${request.failure()?.errorText ?? "unknown"})`;
      if (request.url().startsWith(origin)) problems.push(line);
      else warnings.push(line);
    });
    page.on("response", (response) => {
      if (response.url().startsWith(origin) && response.status() >= 400) problems.push(`${response.status()} for ${response.url()}`);
    });

    const shoot = async (name: string): Promise<void> => {
      const path = join(screensDir, name);
      await page.screenshot({ path });
      screenshots.push(path);
    };
    const state = () => readState(page);
    const expect = (ok: boolean, message: string): boolean => {
      if (!ok) problems.push(message);
      return ok;
    };
    await page.goto(url, { waitUntil: "load" });
    await page.locator(PLAYER).waitFor({ state: "visible", timeout: 15_000 });
    const loaded = await page
      .locator(READY)
      .waitFor({ state: "visible", timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    if (!expect(loaded, "The player did not finish loading its snapshots within 15 s")) return { problems, warnings, screenshots };
    await page.waitForTimeout(500);
    const initial = await state();
    expect(initial.time < TOLERANCE_MS, `The player opened at ${seconds(initial.time)} instead of the start`);
    expect(initial.status === "paused", `The player opened ${initial.status} instead of paused`);
    await shoot("01-opened.png");

    const fit = await readFit(page);
    expect(
      fit.scrollWidth <= DESKTOP.width && fit.scrollHeight <= DESKTOP.height,
      `At ${DESKTOP.width}x${DESKTOP.height} the page scrolls: it is ${fit.scrollWidth}x${fit.scrollHeight}`,
    );
    expect(fit.controlsBottom <= DESKTOP.height, `At ${DESKTOP.width}x${DESKTOP.height} the controls end at ${Math.round(fit.controlsBottom)} px, below the screen`);

    expect(!(await page.locator('[data-testid="side-panel"]').isVisible()), "The side panel is open when the page opens");
    await openPanel(page, "ask");
    const tabs = await page.locator(PANEL_TABS).evaluateAll((list) => list.map((tab) => tab.getAttribute("data-testid")));
    expect(tabs.join(" ") === "tab-ask tab-changes", `The side panel has the tabs ${tabs.join(", ")} instead of Ask and Changes`);
    await page.locator('[data-testid="side-panel"][data-state="open"]').waitFor({ timeout: 5000 });
    const beside = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="side-panel"]')?.getBoundingClientRect();
      const player = document.querySelector('[data-testid="player"]')?.getBoundingClientRect();
      return panel && player ? { panelLeft: Math.round(panel.left), panelRight: Math.round(panel.right), playerRight: Math.round(player.right) } : null;
    });
    expect(
      beside !== null && beside.panelRight === DESKTOP.width && beside.playerRight <= beside.panelLeft,
      `At ${DESKTOP.width} px the open panel does not stand beside the show: ${JSON.stringify(beside)}`,
    );
    await closePanel(page);
    expect((await readFit(page)).scrollWidth <= DESKTOP.width, "Closing the panel left the page wider than the window");

    await page.keyboard.press("Space");
    await page.waitForTimeout(1500);
    const playing = await state();
    expect(playing.status === "playing", `Space did not start the show: it is ${playing.status}`);
    expect(playing.time > initial.time + 500, `Time did not advance after pressing Space: ${seconds(initial.time)} then ${seconds(playing.time)}`);
    await shoot("02-playing.png");

    const boundaries = timeline.points.flatMap((range, index) => {
      const next = timeline.points.slice(index + 1).find((candidate) => candidate.end > candidate.start);
      return range.end > range.start && next ? [{ index, range, next, nextIndex: timeline.points.indexOf(next) }] : [];
    });
    if (boundaries.length === 0) warnings.push("The show has only one point with beats, so going on between points was not checked");
    for (const [number, { index, range, next, nextIndex }] of boundaries.entries()) {
      await seek(page, Math.max(range.start, range.end - END_OF_POINT_LEAD_MS), duration);
      if ((await state()).status !== "playing") await page.click(PLAY_PAUSE);
      const before = await state();
      expect(before.status === "playing", `Before the end of point ${index + 1} the player is ${before.status} instead of playing`);
      const passed = await page
        .waitForFunction((at) => Number(document.querySelector<HTMLElement>('[data-testid="player"]')?.dataset.time ?? "0") > at, next.start + 600, { timeout: END_OF_POINT_LEAD_MS + 6000 })
        .then(() => true)
        .catch(() => false);
      const after = await state();
      expect(passed, `The show did not go on from point ${index + 1} into point ${nextIndex + 1}: it is ${after.status} at ${seconds(after.time)}`);
      expect(after.status === "playing", `After the end of point ${index + 1} the player is ${after.status} instead of playing`);
      const reached = pointIndexAt(timeline, after.time);
      expect(reached === nextIndex, `After the end of point ${index + 1}, the show is in point ${reached + 1} instead of point ${nextIndex + 1}`);
      expect(!after.waiting, `A control to continue is shown after the end of point ${index + 1}`);
      if (number === 0) await shoot("03-next-point.png");
    }
    const ending = timeline.points.filter((range) => range.end > range.start).at(-1);
    if (ending) {
      await seek(page, Math.max(ending.start, duration - END_OF_POINT_LEAD_MS), duration);
      if ((await state()).status !== "playing") await page.click(PLAY_PAUSE);
      const ended = await page
        .waitForSelector('[data-testid="player"][data-status="ended"]', { timeout: END_OF_POINT_LEAD_MS + 4000 })
        .then(() => true)
        .catch(() => false);
      expect(ended, `The show did not stop at its own end: it is ${(await state()).status}`);
      await shoot("04-ended.png");
      await page.keyboard.press("Space");
      await page.waitForTimeout(300);
      const again = await state();
      expect(again.status === "playing" && again.time < 1500, `Play at the end did not play again from the start: ${again.status} at ${seconds(again.time)}`);
    }

    if ((await state()).status === "playing") await page.keyboard.press("Space");
    const paused = await state();
    expect(paused.status === "paused", `Space did not pause the show: it is ${paused.status}`);

    const targeted = timeline.segments.find((segment, index) => {
      const own = show.own[index];
      return own?.before && own.box;
    });
    if (targeted) {
      const index = timeline.segments.indexOf(targeted);
      const own = show.own[index];
      const moment = Math.round((targeted.start + swapTime(show.points, targeted)) / 2);
      await seek(page, moment, duration);
      await page.waitForTimeout(400);
      const seen = await state();
      const before = own?.before?.file ?? "";
      const where = `${seconds(seen.time)}, while the cursor moves to its target,`;
      expect(seen.frameBefore && (seen.frame ?? "").endsWith(`/snapshots/${before}`), `At ${where} the page shows ${seen.frame ?? "no snapshot"} instead of ${before}`);
      expect(seen.frameLoaded, `At ${where} the frame before the action did not load`);
      expect(seen.overScreen.join(", ") === "cursor", `At ${where} the screen draws ${seen.overScreen.join(", ") || "nothing"} over the page instead of only the cursor`);
      await shoot("05-before-an-action.png");
    } else {
      warnings.push("The show has no action with a target, so the frame before an action was not checked");
    }

    for (const [pointIndex, point] of presentation.points.entries()) {
      const range = timeline.points[pointIndex];
      if (!diagramOf(point, pointIndex) || !range || range.end <= range.start) continue;
      await seek(page, range.start + 200, duration);
      await page.waitForTimeout(200);
      const drawn = await page
        .waitForSelector('[data-testid="diagram"]:is([data-state="drawn"], [data-state="failed"])', { timeout: 15_000 })
        .then((element) => element.getAttribute("data-state"))
        .catch(() => "missing");
      expect(drawn === "drawn", `The diagram of point ${pointIndex + 1} was not drawn: it is ${drawn}`);
    }

    const pair = seekBackPair(seekTargets(recap));
    if (!expect(pair !== null, "The show has no two different snapshots to seek between")) return { problems, warnings, screenshots };
    const { later, earlier } = pair as { later: SeekTarget; earlier: SeekTarget };

    const checkFrame = async (target: SeekTarget, label: string): Promise<void> => {
      await seek(page, target.time, duration);
      await page.waitForTimeout(400);
      const seen = await state();
      const where = `${label} to ${seconds(target.time)}`;
      const caption = frameAt(show, seen.time).caption;
      expect(Math.abs(seen.time - target.time) < 250, `After seeking ${where} the player is at ${seconds(seen.time)}`);
      expect(seen.status === "paused", `After seeking ${where} the player is ${seen.status} instead of paused`);
      expect(seen.frameShown && (seen.frame ?? "").endsWith(`/snapshots/${target.snapshot.file}`), `After seeking ${where} the page shows ${seen.frame ?? "no snapshot"} instead of ${target.snapshot.file}`);
      expect(seen.frameLoaded, `After seeking ${where} the snapshot image did not load`);
      expect(seen.address === target.snapshot.url, `After seeking ${where} the address is "${seen.address}" instead of "${target.snapshot.url}"`);
      expect(seen.shownAddress === shownAddress(target.snapshot.url), `After seeking ${where} the address bar reads "${seen.shownAddress}" instead of "${shownAddress(target.snapshot.url)}", the path inside the product`);
      expect(seen.says === caption && target.text.replace(/\s+/g, " ").includes(caption), `After seeking ${where} the caption reads "${seen.says}" instead of "${caption}"`);
      expect(seen.point === target.pointIndex, `After seeking ${where} point ${seen.point + 1} is current instead of point ${target.pointIndex + 1}`);
    };

    await checkFrame(later, "forward");
    await shoot("06-late-moment.png");
    await checkFrame(earlier, "back");
    await shoot("07-after-seeking-back.png");
    await context.close();

    await checkPhone(browser, url, expect);
  } finally {
    await browser.close().catch(() => {});
  }
  return { problems, warnings, screenshots };
}
