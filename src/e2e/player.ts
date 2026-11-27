import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import type { Recap } from "../recap.js";
import { seekBackPair, seekTargets, type SeekTarget } from "./checks.js";

const PLAY_PAUSE = ".controls button:nth-child(2)";
const PROCEED = ".controls button.primary";
const PAUSED = "\u25B6";
const PLAYING = "\u23F8";
const TOLERANCE_MS = 60;
const END_OF_POINT_LEAD_MS = 900;

interface PlayerState {
  time: number;
  toggle: string;
  waiting: boolean;
  point: number;
  frame: string | null;
  frameShown: boolean;
  frameLoaded: boolean;
  address: string;
  says: string;
}

export interface PlayerReport {
  problems: string[];
  warnings: string[];
  screenshots: string[];
}

async function readState(page: Page, duration: number): Promise<PlayerState> {
  const raw = await page.evaluate(() => {
    const fill = document.querySelector<HTMLElement>(".player .track .fill");
    const toggle = document.querySelector(".controls button:nth-child(2)");
    const proceed = document.querySelector<HTMLElement>(".controls button.primary");
    const chips = Array.from(document.querySelectorAll(".points .point"));
    const frame = document.querySelector<HTMLImageElement>(".screen img");
    return {
      ratio: parseFloat(fill?.style.width ?? "0") || 0,
      toggle: toggle?.textContent ?? "",
      waiting: proceed ? !proceed.hidden : false,
      point: chips.findIndex((chip) => chip.classList.contains("current")),
      frame: frame?.getAttribute("src") ?? null,
      frameShown: frame ? !frame.hidden : false,
      frameLoaded: frame ? frame.complete && frame.naturalWidth > 0 : false,
      address: document.querySelector(".address span")?.textContent ?? "",
      says: document.querySelector(".says")?.textContent ?? "",
    };
  });
  return { ...raw, time: (raw.ratio / 100) * duration };
}

async function seek(page: Page, time: number, duration: number): Promise<void> {
  const track = page.locator(".player .track");
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error("The timeline is not visible");
  await page.mouse.click(box.x + (time / duration) * box.width, box.y + box.height / 2);
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`;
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
  await mkdir(screensDir, { recursive: true });

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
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
      await page.locator(".player").screenshot({ path });
      screenshots.push(path);
    };
    const state = () => readState(page, duration);
    const expect = (ok: boolean, message: string): boolean => {
      if (!ok) problems.push(message);
      return ok;
    };

    await page.goto(url, { waitUntil: "load" });
    await page.locator(".player .track").waitFor({ state: "visible", timeout: 15_000 });
    await page.waitForTimeout(500);
    const initial = await state();
    expect(initial.time < TOLERANCE_MS, `The player opened at ${seconds(initial.time)} instead of the start`);
    expect(initial.toggle === PAUSED, "The player started playing on its own");
    await shoot("01-opened.png");

    await page.click(PLAY_PAUSE);
    await page.waitForTimeout(1500);
    const playing = await state();
    expect(playing.time > initial.time + 500, `Time did not advance after pressing play: ${seconds(initial.time)} then ${seconds(playing.time)}`);
    await shoot("02-playing.png");

    const firstPoint = timeline.points[0];
    const secondPoint = timeline.points[1];
    if (firstPoint && secondPoint) {
      await seek(page, Math.max(firstPoint.start, firstPoint.end - END_OF_POINT_LEAD_MS), duration);
      if ((await state()).toggle !== PLAYING) await page.click(PLAY_PAUSE);
      const stopped = await page
        .waitForSelector(`${PROCEED}:not([hidden])`, { timeout: END_OF_POINT_LEAD_MS + 4000 })
        .then(() => true)
        .catch(() => false);
      if (expect(stopped, "The player did not stop at the end of the first point")) {
        const atEnd = await state();
        await page.waitForTimeout(800);
        const later = await state();
        expect(atEnd.toggle === PAUSED, "The player kept playing at the end of the first point");
        expect(Math.abs(atEnd.time - firstPoint.end) < TOLERANCE_MS, `It stopped at ${seconds(atEnd.time)}, not at the end of the point (${seconds(firstPoint.end)})`);
        expect(Math.abs(later.time - atEnd.time) < 1, "Time kept moving while the player waited at the end of the point");
        expect(atEnd.point === 0, `While waiting, point ${atEnd.point + 1} is marked current instead of point 1`);
        await shoot("03-end-of-point.png");

        await page.click(PROCEED);
        await page.waitForTimeout(1000);
        const resumed = await state();
        expect(resumed.toggle === PLAYING, "The player did not play on after the end of the first point");
        expect(
          resumed.time > secondPoint.start && resumed.time < secondPoint.start + 2500,
          `After the first point it went on at ${seconds(resumed.time)} instead of from ${seconds(secondPoint.start)}`,
        );
        expect(resumed.point === 1 || resumed.time >= secondPoint.end, `After the first point, point ${resumed.point + 1} is current instead of point 2`);
        await shoot("04-next-point.png");
      }
    } else {
      warnings.push("The show has a single point, so stopping between points was not checked");
    }

    if ((await state()).toggle === PLAYING) await page.click(PLAY_PAUSE);
    const pair = seekBackPair(seekTargets(recap));
    if (!expect(pair !== null, "The show has no two different snapshots to seek between")) return { problems, warnings, screenshots };
    const { later, earlier } = pair as { later: SeekTarget; earlier: SeekTarget };

    const checkFrame = async (target: SeekTarget, label: string): Promise<void> => {
      await seek(page, target.time, duration);
      await page.waitForTimeout(400);
      const seen = await state();
      const where = `${label} to ${seconds(target.time)}`;
      expect(Math.abs(seen.time - target.time) < 250, `After seeking ${where} the player is at ${seconds(seen.time)}`);
      expect(seen.toggle === PAUSED, `Seeking ${where} started playback`);
      expect(seen.frameShown && (seen.frame ?? "").endsWith(`/snapshots/${target.snapshot.file}`), `After seeking ${where} the page shows ${seen.frame ?? "no snapshot"} instead of ${target.snapshot.file}`);
      expect(seen.frameLoaded, `After seeking ${where} the snapshot image did not load`);
      expect(seen.address === target.snapshot.url, `After seeking ${where} the address reads "${seen.address}" instead of "${target.snapshot.url}"`);
      expect(seen.says === target.text, `After seeking ${where} the caption reads "${seen.says}" instead of "${target.text}"`);
      expect(seen.point === target.pointIndex, `After seeking ${where} point ${seen.point + 1} is current instead of point ${target.pointIndex + 1}`);
    };

    await checkFrame(later, "forward");
    await shoot("05-late-moment.png");
    await checkFrame(earlier, "back");
    await shoot("06-after-seeking-back.png");
    await context.close();
  } finally {
    await browser.close().catch(() => {});
  }
  return { problems, warnings, screenshots };
}
