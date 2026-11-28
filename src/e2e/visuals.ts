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
const SAMPLE_MS = 120;

export const TEMPLATE = "flow";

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
  signature: string;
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
  if (!drawn.some((index) => presentation.points[index]?.scene?.visual.template === TEMPLATE)) {
    problems.push(`No point of the show has a visual of the ${TEMPLATE} template (${note})`);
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

async function look(page: Page): Promise<Seen> {
  return page.evaluate((selector) => {
    const root = document.querySelector<HTMLElement>(selector);
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const stage = document.querySelector<HTMLElement>('[data-testid="stage"]');
    const shown = (element: Element): boolean => {
      for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < 0.01) return false;
      }
      return true;
    };
    const opacity = (element: Element): string => {
      let value = 1;
      for (let node: Element | null = element; node && node !== root; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
      return value.toFixed(2);
    };
    const lines: string[] = [];
    if (root) {
      for (const element of root.querySelectorAll("[data-id]")) {
        if (!shown(element)) continue;
        const texts = [...element.querySelectorAll("text")].filter(shown).map((text) => text.textContent ?? "");
        lines.push(`${element.getAttribute("data-id")} ${element.getAttribute("class")} ${opacity(element)} ${texts.join("|")}`);
      }
      const loose = [...root.querySelectorAll("text")].filter((text) => !text.closest("[data-id]") && shown(text)).map((text) => text.textContent ?? "");
      const camera = (root.querySelector(".rv-world")?.getAttribute("transform") ?? "").replace(/-?\d+(\.\d+)?/g, (number) => Number(number).toFixed(1));
      lines.sort();
      lines.push("--", ...loose.sort(), "--", camera);
    }
    return {
      time: Number(player?.dataset.time ?? "NaN"),
      status: player?.dataset.status ?? "",
      layout: stage?.dataset.layout ?? "",
      state: root?.dataset.state ?? null,
      step: root ? Number(root.dataset.step) : null,
      point: root ? Number(root.dataset.point) : null,
      signature: root?.querySelector("svg") ? lines.join("\n") : "",
    };
  }, VISUAL);
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)} s`;
}

function middle(segment: Segment): number {
  return Math.round((segment.start + segment.end) / 2);
}

async function open(browser: Browser, url: string, viewport: { width: number; height: number }, recap: Recap | null, problems: string[]): Promise<Page> {
  const context = await browser.newContext({ viewport, colorScheme: "light" });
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
  const pointIndex = visualPoints(recap).find((index) => recap.presentation?.points[index]?.scene?.visual.template === TEMPLATE);
  if (!timeline || pointIndex === undefined) return { problems: ["There is no visual to play"], warnings, screenshots };
  const range = timeline.points[pointIndex];
  const own = timeline.segments.filter((segment) => segment.pointIndex === pointIndex);
  const shows = own.filter((segment) => segment.kind === "show");
  const first = shows[0];
  const last = shows[shows.length - 1];
  if (!range || !first || !last) return { problems: [`Point ${pointIndex + 1} has a visual but no show beat`], warnings, screenshots };
  const duration = timeline.duration;
  const after = (segment: Segment): Segment => timeline.segments[timeline.segments.indexOf(segment) + 1]?.pointIndex === pointIndex ? (timeline.segments[timeline.segments.indexOf(segment) + 1] as Segment) : segment;
  await mkdir(screensDir, { recursive: true });

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    const expect = (ok: boolean, message: string): boolean => {
      if (!ok) problems.push(message);
      return ok;
    };
    const settleAt = async (page: Page, time: number): Promise<Seen> => {
      await seek(page, time, duration);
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

    const desktop = await open(browser, url, DESKTOP, null, problems);
    const beforeTime = Math.max(range.start + 50, first.start - BEFORE_SHOW_MS);
    const before = await settleAt(desktop, beforeTime);
    expectStep(before, `At ${seconds(before.time)}, before the first show beat,`);
    if (before.time >= first.start) warnings.push(`Seeking to just before the first show beat landed at ${seconds(before.time)}, after it starts at ${seconds(first.start)}`);

    await desktop.click(PLAY_PAUSE);
    await desktop.waitForFunction((at) => Number(document.querySelector<HTMLElement>('[data-testid="player"]')?.dataset.time ?? "0") >= at, first.start + INTO_SHOW_MS, { timeout: 10_000 }).catch(() => null);
    const playing = await look(desktop);
    const shotAt = Math.max(playing.time, Math.round((first.start + first.end) / 2));
    let changed = playing.signature !== before.signature;
    let shot = false;
    for (let seen = playing; seen.status === "playing" && seen.time < first.end; seen = await look(desktop)) {
      if (seen.signature !== before.signature) changed = true;
      if (!shot && seen.time >= shotAt) {
        await shoot(desktop, "visual-01-playing-a-step.png");
        shot = true;
      }
      await desktop.waitForTimeout(SAMPLE_MS);
    }
    if (!shot) await shoot(desktop, "visual-01-playing-a-step.png");
    await desktop.click(PLAY_PAUSE);
    await desktop.waitForTimeout(SETTLE_MS);
    const played = await look(desktop);
    expect(playing.status === "playing", `Playing into the first show beat, the player is ${playing.status}`);
    expectStep(played, `After playing the first show beat, at ${seconds(played.time)},`);
    const firstStep = recap.presentation?.points[pointIndex]?.beats[first.beatIndex]?.step ?? 0;
    expect(playing.step === firstStep, `While its show beat plays, the visual shows step ${playing.step} instead of step ${firstStep}`);
    expect(changed, "Playing the first show beat did not change the visual");

    const shots: [Segment, string][] = [[first, "a"], ...(last !== first ? ([[last, "b"]] as [Segment, string][]) : [])];
    const layouts: Seen[] = [];
    for (const [segment, letter] of shots) {
      const seen = await settleAt(desktop, middle(after(segment)));
      expectStep(seen, `After seeking to ${seconds(seen.time)}`);
      layouts.push(seen);
      await shoot(desktop, `visual-02${letter}-beside-the-page-step-${(seen.step ?? 0) + 1}-desktop.png`);
    }
    const back = await settleAt(desktop, before.time);
    expectStep(back, `After seeking back to ${seconds(back.time)}`);
    expect(Math.abs(back.time - before.time) <= SEEK_SLACK_MS, `Seeking back landed at ${seconds(back.time)} instead of ${seconds(before.time)}`);
    expect(back.signature === before.signature, `Seeking back to ${seconds(back.time)} did not put the visual back as it was at step ${before.step}`);
    if (layouts.every((seen) => seen.signature === before.signature)) warnings.push("The visual ends its steps looking as it did before them, so seeking back could not be told apart from staying");
    const again = await settleAt(desktop, middle(after(first)));
    expect(again.signature === layouts[0]?.signature, `Seeking forward again to ${seconds(again.time)} did not draw step ${again.step} as before`);
    if (!layouts.every((seen) => seen.layout === "split")) warnings.push(`The visual of point ${pointIndex + 1} is not beside a page in this show (layout ${layouts.map((seen) => seen.layout).join(", ")})`);
    await seek(desktop, Math.min(duration, range.end + 50), duration);
    await desktop.waitForTimeout(SETTLE_MS);
    const left = await look(desktop);
    if (left.time > range.end) expect(left.state === null || left.point !== pointIndex, `After leaving point ${pointIndex + 1} its visual is still on screen`);
    await desktop.context().close();

    const phone = await open(browser, url, PHONE, null, problems);
    for (const [segment, letter] of shots) {
      const seen = await settleAt(phone, middle(after(segment)));
      expectStep(seen, `On a phone, after seeking to ${seconds(seen.time)}`);
      const box = await phone.locator(VISUAL).boundingBox();
      expect((box?.width ?? 0) > 0 && (box?.height ?? 0) > 0, "On a phone the visual has no size");
      await shoot(phone, `visual-03${letter}-beside-the-page-step-${(seen.step ?? 0) + 1}-phone.png`);
    }
    await phone.context().close();

    const alone = aloneVariant(recap, pointIndex);
    const aloneTimeline = alone.timeline;
    const aloneLast = aloneTimeline?.segments.filter((segment) => segment.kind === "show").pop();
    if (aloneTimeline && aloneLast) {
      for (const [viewport, name] of [
        [DESKTOP, "desktop"],
        [PHONE, "phone"],
      ] as const) {
        const page = await open(browser, url, viewport, alone, problems);
        await seek(page, middle(aloneLast), aloneTimeline.duration);
        await page.waitForSelector(DRAWN, { timeout: 15_000 }).catch(() => null);
        await page.waitForTimeout(SETTLE_MS);
        const seen = await look(page);
        expect(seen.layout === "diagram", `Without a page the stage is laid out as ${seen.layout} instead of the visual alone (${name})`);
        expect(seen.state === "drawn" && seen.signature !== "", `Without a page the visual is ${seen.state ?? "missing"} (${name})`);
        await shoot(page, `visual-04-alone-${name}.png`);
        await page.context().close();
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }
  return { problems, warnings, screenshots };
}
