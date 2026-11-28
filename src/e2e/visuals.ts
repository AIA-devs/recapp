import { microphoneOff } from "./panel.js";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { visualStepAt } from "../player/visual.js";
import { buildTimeline, type Point, type Segment } from "../presentation.js";
import type { Recap } from "../recap.js";
import { beatIssues } from "../visuals/fill.js";
import type { Library } from "../visuals/library.js";
import { seek } from "./player.js";

const READY = '[data-testid="player"]:not([data-status="loading"])';
const VISUAL = '[data-testid="visual"]';
const DRAWN = '[data-testid="visual"][data-state="drawn"]';
const PLAY_PAUSE = '[data-testid="play"]';
const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const SETTLE_MS = 400;
const BEFORE_SHOW_MS = 700;
const INTO_SHOW_MS = 500;
const SEEK_SLACK_MS = 250;
const SAMPLE_MS = 80;

export interface VisualReport {
  problems: string[];
  warnings: string[];
  screenshots: string[];
}

interface Seen {
  time: number;
  status: string;
  layout: string;
  state: string | null;
  step: number | null;
  point: number | null;
  theme: string | null;
  signature: string;
  markup: string;
  stageWidth: number;
  visualWidth: number;
  visualTop: number;
  screenShown: boolean;
  screenTop: number;
}

export function visualPoints(recap: Recap): number[] {
  return (recap.presentation?.points ?? []).flatMap((point, index) => (point.scene ? [index] : []));
}

export function visualProblems(recap: Recap, library: Library): string[] {
  const { presentation, timeline } = recap;
  if (!presentation || !timeline) return ["There is no show to look for visuals in"];
  const note = recap.stages.find((stage) => stage.name === "visuals")?.note ?? "the visuals stage left no note";
  const drawn = visualPoints(recap);
  if (drawn.length === 0) return [`No point of the show has an animated visual (${note})`];
  const problems: string[] = [];
  const offered = library.templates.map((template) => template.name);
  if (!drawn.some((index) => offered.includes(presentation.points[index]?.scene?.visual.template ?? ""))) {
    problems.push(`No point of the show has a visual of a template the catalog lists (${offered.join(", ")}) (${note})`);
  }
  for (const index of drawn) {
    const point = presentation.points[index] as Point;
    const scene = point.scene;
    if (!scene) continue;
    const name = `The visual of point ${index + 1}`;
    const checked = library.validate(scene.visual);
    for (const issue of checked.issues) problems.push(`${name} does not pass validateVisual: ${issue.path}: ${issue.message}`);
    for (const issue of beatIssues(point.beats, scene.visual.steps.length)) problems.push(`${name} is shown wrongly: ${issue.path}: ${issue.message}`);
    if (checked.ok) {
      const expected = library.stepMs(scene.visual);
      if (JSON.stringify(expected) !== JSON.stringify(scene.stepMs)) problems.push(`${name} keeps step lengths ${scene.stepMs.join(", ")} ms, but the library times them ${expected.join(", ")} ms`);
    }
    for (const segment of timeline.segments) {
      if (segment.pointIndex !== index || segment.kind !== "show") continue;
      const step = point.beats[segment.beatIndex]?.step ?? -1;
      const needed = scene.stepMs[step] ?? 0;
      if (segment.end - segment.start < needed) problems.push(`${name} gets ${segment.end - segment.start} ms for step ${step}, which needs ${needed} ms`);
      if (segment.visualStep !== step) problems.push(`The timeline says step ${segment.visualStep} during the show beat of step ${step} in point ${index + 1}`);
    }
  }
  return problems;
}

export function aloneVariant(recap: Recap, pointIndex: number): Recap {
  const point = recap.presentation?.points[pointIndex];
  if (!point) throw new Error(`The show has no point ${pointIndex + 1}`);
  const told: Point = { ...point, beats: point.beats.filter((beat) => beat.kind !== "do") };
  const presentation = { points: [told] };
  return { ...recap, presentation, snapshots: [], failures: [], timeline: buildTimeline(presentation, [], []) };
}

export function besideVariant(recap: Recap, pointIndex: number): Recap | null {
  const point = recap.presentation?.points[pointIndex];
  const snapshot = recap.snapshots.find((candidate) => recap.presentation?.points[candidate.pointIndex]?.beats[candidate.beatIndex]?.kind === "do");
  const action = snapshot ? recap.presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex] : undefined;
  if (!point || !snapshot || !action) return null;
  const mixed: Point = { ...point, beats: [action, ...point.beats.filter((beat) => beat.kind !== "do")] };
  const presentation = { points: [mixed] };
  const snapshots = [{ ...snapshot, id: 0, pointIndex: 0, beatIndex: 0 }];
  return { ...recap, presentation, snapshots, failures: [], timeline: buildTimeline(presentation, snapshots, []) };
}

async function look(page: Page): Promise<Seen> {
  return page.evaluate((selector) => {
    const root = document.querySelector<HTMLElement>(selector);
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const stage = document.querySelector<HTMLElement>('[data-testid="stage"]');
    const screen = stage?.querySelector<HTMLElement>(".stage-screen") ?? null;
    const shown = (element: Element): boolean => {
      for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < 0.01) return false;
      }
      return true;
    };
    const opacity = (element: Element): number => {
      let value = 1;
      for (let node: Element | null = element; node && node !== root; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
      return value;
    };
    const lines: string[] = [];
    const box = root?.getBoundingClientRect();
    if (root && box) {
      for (const element of root.querySelectorAll("[data-id]")) {
        if (!shown(element)) continue;
        const texts = [...element.querySelectorAll("text")].filter(shown).map((text) => text.textContent ?? "");
        lines.push(`${element.getAttribute("data-id")} ${element.getAttribute("class")} ${opacity(element).toFixed(2)} ${texts.join("|")}`);
      }
      const loose = [...root.querySelectorAll("text")]
        .filter((text) => !text.closest("[data-id]") && shown(text))
        .map((text) => {
          const place = text.getBoundingClientRect();
          return `${text.textContent ?? ""} ${opacity(text).toFixed(1)} ${Math.round((place.left - box.left) / 10)},${Math.round((place.top - box.top) / 10)}`;
        });
      const camera = (root.querySelector(".rv-world")?.getAttribute("transform") ?? "").replace(/-?\d+(\.\d+)?/g, (number) => Number(number).toFixed(1));
      lines.sort();
      lines.push("--", ...loose.sort(), "--", camera);
    }
    const screenBox = screen?.getBoundingClientRect();
    const svg = root?.querySelector("svg");
    let hash = 0;
    const text = (svg?.outerHTML ?? "").replace(/rv\d+s\d+-/g, "rv-").replace(/-?\d+\.\d+/g, (number) => Number(number).toFixed(1));
    for (let index = 0; index < text.length; index++) hash = (hash * 31 + text.charCodeAt(index)) | 0;
    return {
      markup: svg ? String(hash) : "",
      time: Number(player?.dataset.time ?? "NaN"),
      status: player?.dataset.status ?? "",
      layout: stage?.dataset.layout ?? "",
      state: root?.dataset.state ?? null,
      step: root ? Number(root.dataset.step) : null,
      point: root ? Number(root.dataset.point) : null,
      theme: root?.querySelector<HTMLElement>(".rv-root")?.dataset.theme ?? null,
      signature: root?.querySelector("svg") ? lines.join("\n") : "",
      stageWidth: stage?.getBoundingClientRect().width ?? 0,
      visualWidth: box?.width ?? 0,
      visualTop: box?.top ?? 0,
      screenShown: screen !== null && screenBox !== undefined && screenBox.width > 0 && getComputedStyle(screen).display !== "none" && getComputedStyle(screen).visibility !== "hidden",
      screenTop: screenBox?.top ?? 0,
    };
  }, VISUAL);
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`;
}

function middle(segment: Segment): number {
  return Math.round((segment.start + segment.end) / 2);
}

async function open(browser: Browser, url: string, viewport: { width: number; height: number }, recap: Recap | null, problems: string[], scheme: "light" | "dark" = "light"): Promise<Page> {
  const context = await microphoneOff(browser.newContext({ viewport, colorScheme: scheme }));
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`Page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`Console error: ${message.text()}`);
  });
  if (recap) {
    const address = new URL(`/api/recaps/${recap.id}`, url).href;
    await page.route(address, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...recap, status: "ready" }) }));
  }
  await page.goto(url, { waitUntil: "load" });
  await page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
  return page;
}

export async function checkVisuals(url: string, recap: Recap, screensDir: string): Promise<VisualReport> {
  const problems: string[] = [];
  const warnings: string[] = [];
  const screenshots: string[] = [];
  const timeline = recap.timeline;
  const points = recap.presentation?.points ?? [];
  const pointIndex = visualPoints(recap)[0];
  if (!timeline || pointIndex === undefined) return { problems: ["There is no visual to play"], warnings, screenshots };
  const range = timeline.points[pointIndex];
  const own = timeline.segments.filter((segment) => segment.pointIndex === pointIndex);
  const shows = own.filter((segment) => segment.kind === "show");
  const first = shows[0];
  const last = shows[shows.length - 1];
  if (!range || !first || !last) return { problems: [`Point ${pointIndex + 1} has a visual but no show beat`], warnings, screenshots };
  const duration = timeline.duration;
  const after = (segment: Segment): Segment => timeline.segments[timeline.segments.indexOf(segment) + 1]?.pointIndex === pointIndex ? (timeline.segments[timeline.segments.indexOf(segment) + 1] as Segment) : segment;
  const stepOf = (segment: Segment): number => points[pointIndex]?.beats[segment.beatIndex]?.step ?? -1;
  const clicks = points[pointIndex]?.beats.some((beat) => beat.kind === "do") ?? false;
  await mkdir(screensDir, { recursive: true });

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    const expect = (ok: boolean, message: string): boolean => {
      if (!ok) problems.push(message);
      return ok;
    };
    const settleAt = async (page: Page, time: number, length = duration): Promise<Seen> => {
      await seek(page, time, length);
      await page.waitForSelector(DRAWN, { timeout: 15_000 }).catch(() => null);
      await page.waitForTimeout(SETTLE_MS);
      return look(page);
    };
    const expectStep = (seen: Seen, where: string): void => {
      const step = visualStepAt(timeline, seen.time);
      expect(seen.state === "drawn", `${where} the visual is ${seen.state ?? "missing"} instead of drawn`);
      expect(seen.point === pointIndex, `${where} the visual of point ${(seen.point ?? -2) + 1} is on screen instead of point ${pointIndex + 1}`);
      expect(seen.step === step, `${where} the visual shows step ${seen.step} instead of step ${step}`);
      expect(seen.signature !== "", `${where} the visual has no picture`);
    };
    const shoot = async (page: Page, name: string): Promise<void> => {
      const path = join(screensDir, name);
      await page.screenshot({ path });
      screenshots.push(path);
    };
    const waitForTime = (page: Page, at: number) =>
      page.waitForFunction((moment) => Number(document.querySelector<HTMLElement>('[data-testid="player"]')?.dataset.time ?? "0") >= moment, at, { timeout: 10_000 }).catch(() => null);

    const desktop = await open(browser, url, DESKTOP, null, problems);
    const beforeTime = Math.max(range.start + 50, first.start - BEFORE_SHOW_MS);
    const before = await settleAt(desktop, beforeTime);
    expectStep(before, `At ${seconds(before.time)}, before the first show beat,`);
    if (before.time >= first.start) warnings.push(`Seeking to just before the first show beat landed at ${seconds(before.time)}, after it starts at ${seconds(first.start)}`);
    const expectedLayout = clicks ? "split" : "diagram";
    expect(before.layout === expectedLayout, `Point ${pointIndex + 1} ${clicks ? "has" : "has no"} browser actions, but the stage is laid out as ${before.layout} instead of ${expectedLayout}`);

    await desktop.click(PLAY_PAUSE);
    await waitForTime(desktop, first.start + INTO_SHOW_MS);
    const playing = await look(desktop);
    await desktop.click(PLAY_PAUSE);
    await desktop.waitForTimeout(SETTLE_MS);
    const played = await look(desktop);
    expect(playing.status === "playing", `Playing into the first show beat, the player is ${playing.status}`);
    expectStep(played, `After playing the first show beat, at ${seconds(played.time)},`);
    expect(playing.step === stepOf(first), `While its show beat plays, the visual shows step ${playing.step} instead of step ${stepOf(first)}`);

    let watched: Segment | null = null;
    for (const segment of shows) {
      const ahead = await settleAt(desktop, Math.max(range.start, segment.start - 1));
      const behind = await settleAt(desktop, segment.end - 1);
      if (ahead.markup !== behind.markup) {
        watched = segment;
        break;
      }
    }
    if (expect(watched !== null, "No step of the visual changes its picture") && watched) {
      const from = await settleAt(desktop, Math.max(range.start, watched.start - BEFORE_SHOW_MS));
      await desktop.click(PLAY_PAUSE);
      await waitForTime(desktop, watched.start);
      const shotAt = middle(watched);
      const frames = new Set<string>();
      let shot = false;
      for (let seen = await look(desktop); seen.status === "playing" && seen.time < watched.end; seen = await look(desktop)) {
        if (seen.markup !== from.markup) frames.add(seen.markup);
        if (!shot && seen.time >= shotAt) {
          await shoot(desktop, "visual-01-playing-a-step.png");
          shot = true;
        }
        await desktop.waitForTimeout(SAMPLE_MS);
      }
      if (!shot) await shoot(desktop, "visual-01-playing-a-step.png");
      if ((await look(desktop)).status === "playing") await desktop.click(PLAY_PAUSE);
      expect(frames.size >= 2, `While step ${stepOf(watched)} plays the visual shows ${frames.size} picture(s) other than the one before it, so it jumped instead of moving`);
    }

    const settled: Seen[] = [];
    for (const segment of last !== first ? [first, last] : [first]) {
      const seen = await settleAt(desktop, middle(after(segment)));
      expectStep(seen, `After seeking to ${seconds(seen.time)}`);
      settled.push(seen);
    }
    const firstSettled = settled[0] as Seen;
    const lastSettled = settled[settled.length - 1] as Seen;
    const back = await settleAt(desktop, before.time);
    expectStep(back, `After seeking back to ${seconds(back.time)}`);
    expect(Math.abs(back.time - before.time) <= SEEK_SLACK_MS, `Seeking back landed at ${seconds(back.time)} instead of ${seconds(before.time)}`);
    expect(back.signature === before.signature, `Seeking back to ${seconds(back.time)} did not put the visual back as it was at step ${before.step}`);
    if (settled.every((seen) => seen.signature === before.signature)) warnings.push("The visual ends its steps looking as it did before them, so seeking back could not be told apart from staying");
    const again = await settleAt(desktop, middle(after(first)));
    expect(again.signature === firstSettled.signature, `Seeking forward again to ${seconds(again.time)} did not draw step ${again.step} as before`);

    if (last !== first) {
      await settleAt(desktop, middle(after(last)));
      await desktop.click(PLAY_PAUSE);
      await desktop.waitForTimeout(SETTLE_MS);
      await seek(desktop, middle(first), duration);
      await desktop.waitForTimeout(SETTLE_MS);
      const backPlaying = await look(desktop);
      if (backPlaying.status === "playing") await desktop.click(PLAY_PAUSE);
      const expected = visualStepAt(timeline, backPlaying.time);
      expect(backPlaying.status === "playing", `Seeking back while playing stopped the show: it is ${backPlaying.status}`);
      expect(expected !== null && expected >= 0 && expected < stepOf(last), `Seeking back while playing landed at ${seconds(backPlaying.time)}, which is not an earlier step`);
      expect(backPlaying.step === expected, `Seeking back while playing from step ${stepOf(last)} left the visual at step ${backPlaying.step} instead of step ${expected}`);
      expect(backPlaying.signature !== lastSettled.signature, `Seeking back while playing to step ${expected} still shows the picture of step ${stepOf(last)}`);
    } else {
      warnings.push("The visual has one show beat, so seeking back from one step to another while playing was not checked");
    }

    const elsewhere = timeline.points[pointIndex + 1] ?? timeline.points[pointIndex - 1];
    if (expect(elsewhere !== undefined, `The show has only the point with the visual, so leaving it could not be checked`) && elsewhere) {
      await seek(desktop, Math.round((elsewhere.start + elsewhere.end) / 2), duration);
      await desktop.waitForTimeout(SETTLE_MS);
      const left = await look(desktop);
      expect(left.state === null || left.point !== pointIndex, `After leaving point ${pointIndex + 1} for ${seconds(left.time)} its visual is still on screen`);
      const into = await settleAt(desktop, middle(last));
      expectStep(into, `After seeking from another point into the middle of step ${stepOf(last)}`);
      expect(into.signature === lastSettled.signature, `Seeking from another point into the middle of step ${stepOf(last)} did not draw that step settled`);
    }
    await desktop.context().close();

    const dark = await open(browser, url, DESKTOP, null, problems, "dark");
    const darkSeen = await settleAt(dark, middle(after(first)));
    expectStep(darkSeen, "In the dark colour scheme");
    expect(darkSeen.theme === "dark", `In the dark colour scheme the visual is drawn with the ${darkSeen.theme ?? "no"} theme`);
    await shoot(dark, "visual-02-dark-desktop.png");
    await dark.context().close();

    const variants: [string, Recap | null, string][] = [
      ["alone", aloneVariant(recap, pointIndex), "diagram"],
      ["beside-the-page", besideVariant(recap, pointIndex), "split"],
    ];
    for (const [name, variant, layout] of variants) {
      const variantTimeline = variant?.timeline;
      const target = variantTimeline?.segments.filter((segment) => segment.kind === "show").pop();
      if (!expect(Boolean(variant && variantTimeline && target), `No show could be made with the visual ${name}`) || !variant || !variantTimeline || !target) continue;
      for (const [viewport, size] of [
        [DESKTOP, "desktop"],
        [PHONE, "phone"],
      ] as const) {
        const page = await open(browser, url, viewport, variant, problems);
        const seen = await settleAt(page, middle(target), variantTimeline.duration);
        const where = `With the visual ${name} at ${viewport.width}x${viewport.height}`;
        expect(seen.layout === layout, `${where} the stage is laid out as ${seen.layout} instead of ${layout}`);
        expect(seen.state === "drawn" && seen.signature !== "", `${where} the visual is ${seen.state ?? "missing"}`);
        const share = seen.stageWidth > 0 ? seen.visualWidth / seen.stageWidth : 0;
        if (layout === "diagram") {
          expect(share >= 0.95, `${where} the visual takes ${Math.round(share * 100)}% of the stage width instead of all of it`);
          expect(!seen.screenShown, `${where} the page is still shown`);
        } else if (size === "desktop") {
          expect(share >= 0.43, `${where} the visual takes ${Math.round(share * 100)}% of the stage width, less than 45%`);
          expect(seen.screenShown, `${where} the page is not shown`);
        } else {
          expect(share >= 0.95, `${where} the visual takes ${Math.round(share * 100)}% of the width instead of all of it`);
          expect(seen.screenShown && seen.visualTop < seen.screenTop, `${where} the visual is not above the page`);
        }
        await shoot(page, `visual-03-${name}-${size}.png`);
        await page.context().close();
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }
  return { problems, warnings, screenshots };
}
