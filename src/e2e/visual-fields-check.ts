import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import type { Recap } from "../recap.js";
import type { Segment } from "../presentation.js";
import { beatIssues } from "../visuals/fill.js";
import type { Library } from "../visuals/library.js";
import { microphoneOff } from "./panel.js";
import { seek } from "./player.js";
import { expectedStates, fieldRecap, FIELD_VISUALS, stepFields, type FieldVisual, type StepState } from "./visual-fields.js";
import { checkVisuals } from "./visuals.js";

const READY = '[data-testid="player"]:not([data-status="loading"])';
const DRAWN = '[data-testid="visual"][data-state="drawn"]';
const PLAY_PAUSE = '[data-testid="play"]';
const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const SETTLE_MS = 450;
const RETURN_MS = 900;
const PHONE_ZOOM = 1.3;

export interface FieldReport {
  problems: string[];
  screenshots: string[];
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Picture {
  time: number;
  status: string;
  step: number | null;
  transform: string;
  scale: number;
  visible: string[];
  texts: string[];
  marks: Record<string, string[]>;
  rings: string[];
  boxes: Record<string, Box>;
  canvas: Box | null;
  hash: number;
}

function squeeze(text: string): string {
  return text.replace(/\s+/g, "");
}

async function picture(page: Page): Promise<Picture> {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-testid="visual"]');
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const shown = (element: Element): boolean => {
      for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < 0.01) return false;
      }
      return true;
    };
    const rect = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const visible: string[] = [];
    const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
    const marks: Record<string, string[]> = {};
    for (const element of root?.querySelectorAll("[data-id]") ?? []) {
      if (!shown(element)) continue;
      const id = element.getAttribute("data-id") ?? "";
      visible.push(id);
      boxes[id] = rect(element);
    }
    for (const glyph of root?.querySelectorAll('[class*="rv-markglyph-"]') ?? []) {
      if (!shown(glyph)) continue;
      const owner = glyph.closest("[data-id]")?.getAttribute("data-id") ?? "";
      const names = (glyph.getAttribute("class") ?? "").split(/\s+/).filter((name) => name.startsWith("rv-markglyph-")).map((name) => name.slice("rv-markglyph-".length));
      marks[owner] = [...(marks[owner] ?? []), ...names];
    }
    const rings = [...(root?.querySelectorAll(".rv-ring, .rv-halo-line") ?? [])].filter(shown).map((ring) => ring.closest("[data-id]")?.getAttribute("data-id") ?? "");
    const texts = [...(root?.querySelectorAll("text") ?? [])].filter(shown).map((text) => text.textContent ?? "");
    for (const element of root?.querySelectorAll(".rv-point-text, .rv-tip-text, .rv-hud *") ?? []) if (shown(element) && element.children.length === 0) texts.push(element.textContent ?? "");
    const world = root?.querySelector(".rv-world");
    const transform = world?.getAttribute("transform") ?? "";
    const scale = Number(/scale\(([-\d.]+)/.exec(transform)?.[1] ?? "NaN");
    const canvas = root?.querySelector(".visual-canvas");
    const svg = root?.querySelector("svg");
    let hash = 0;
    const markup = svg?.outerHTML ?? "";
    for (let index = 0; index < markup.length; index++) hash = (hash * 31 + markup.charCodeAt(index)) | 0;
    return {
      time: Number(player?.dataset.time ?? "NaN"),
      status: player?.dataset.status ?? "",
      step: root ? Number(root.dataset.step) : null,
      transform,
      scale,
      visible: visible.sort(),
      texts,
      marks,
      rings,
      boxes,
      canvas: canvas ? rect(canvas) : null,
      hash,
    };
  });
}

function union(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function view(seen: Picture): string {
  return `${seen.transform} | ${seen.visible.join(",")}`;
}

function same(a: Picture, b: Picture): boolean {
  return view(a) === view(b) && JSON.stringify(a.marks) === JSON.stringify(b.marks) && a.texts.map(squeeze).sort().join("|") === b.texts.map(squeeze).sort().join("|");
}

async function openPage(browser: Browser, url: string, recap: Recap, viewport: { width: number; height: number }, problems: string[]): Promise<Page> {
  const context = await microphoneOff(browser.newContext({ viewport, colorScheme: "light" }));
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`Page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`Console error: ${message.text()}`);
  });
  await page.route(new URL(`/api/recaps/${recap.id}`, url).href, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...recap, status: "ready" }) }));
  await page.goto(url, { waitUntil: "load" });
  await page.locator(READY).waitFor({ state: "visible", timeout: 15_000 });
  return page;
}

export async function checkStepFields(url: string, recap: Recap, screensDir: string): Promise<FieldReport> {
  const problems: string[] = [];
  const screenshots: string[] = [];
  const timeline = recap.timeline;
  const pointIndex = (recap.presentation?.points ?? []).findIndex((point) => point.scene);
  const point = recap.presentation?.points[pointIndex];
  const visual = point?.scene?.visual;
  if (!timeline || !point || !visual) return { problems: ["The recap has no visual to check"], screenshots };
  const name = visual.template;
  const states = expectedStates(visual);
  const segments = timeline.segments.filter((segment) => segment.pointIndex === pointIndex);
  const shows = segments.filter((segment) => segment.kind === "show");
  const settledAt = (segment: Segment): number => {
    const next = segments[segments.indexOf(segment) + 1];
    return next ? Math.round((next.start + next.end) / 2) : segment.end - 50;
  };
  const range = timeline.points[pointIndex];
  if (!range || shows.length !== visual.steps.length) return { problems: [`The ${name} visual has ${visual.steps.length} steps but ${shows.length} show beats`], screenshots };
  await mkdir(screensDir, { recursive: true });
  const expect = (ok: boolean, message: string): boolean => {
    if (!ok) problems.push(`${name}: ${message}`);
    return ok;
  };
  const settle = async (page: Page, time: number): Promise<Picture> => {
    await seek(page, time, timeline.duration);
    await page.waitForSelector(DRAWN, { timeout: 15_000 }).catch(() => null);
    await page.waitForTimeout(SETTLE_MS);
    return picture(page);
  };
  const shoot = async (page: Page, file: string): Promise<void> => {
    const path = join(screensDir, `fields-${name}-${file}.png`);
    await page.screenshot({ path });
    screenshots.push(path);
  };
  const waitFor = (page: Page, time: number) =>
    page.waitForFunction((moment) => Number(document.querySelector<HTMLElement>('[data-testid="player"]')?.dataset.time ?? "0") >= moment, time, { timeout: 20_000 }).catch(() => null);
  const status = (page: Page) => page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="player"]')?.dataset.status ?? "");

  const verify = (seen: Picture, state: StepState, step: number, overview: Picture): void => {
    const at = `at step ${step}`;
    expect(seen.step === step, `${at} the visual shows step ${seen.step}`);
    const texts = seen.texts.map(squeeze);
    for (const id of state.hidden) expect(!seen.visible.includes(id), `${at} "${id}" is hidden by the visual but drawn`);
    for (const id of state.shown) expect(seen.visible.includes(id), `${at} "${id}" is shown by the step but not drawn`);
    if (state.open) {
      for (const id of state.inner) expect(seen.visible.includes(id), `${at} "${state.open}" is open but its inner "${id}" is not drawn`);
      for (const id of state.outer) expect(!seen.visible.includes(id), `${at} "${state.open}" is open but "${id}" outside it is still drawn`);
    } else {
      for (const id of Object.keys(seen.boxes)) expect(!states.some((other) => other.inner.includes(id)), `${at} no node is open but the inner "${id}" is drawn`);
    }
    for (const [id, mark] of Object.entries(state.marks)) {
      if (!seen.visible.includes(id) || state.hidden.includes(id)) continue;
      expect((seen.marks[id] ?? []).includes(mark) || (seen.marks[""] ?? []).includes(mark), `${at} "${id}" should carry the mark ${mark}, it carries ${(seen.marks[id] ?? []).join(", ") || "none"}`);
    }
    for (const id of state.cleared) if (seen.visible.includes(id)) expect((seen.marks[id] ?? []).length === 0, `${at} the mark of "${id}" was cleared but it still carries ${(seen.marks[id] ?? []).join(", ")}`);
    if (state.title) expect(texts.includes(squeeze(state.title)), `${at} the title "${state.title}" is not drawn`);
    for (const text of state.callouts) expect(texts.some((line) => line.includes(squeeze(text))), `${at} the callout "${text}" is not drawn`);
    for (const [id, badge] of Object.entries(state.badges)) if (seen.visible.includes(id)) expect(texts.includes(squeeze(badge)), `${at} the badge "${badge}" of "${id}" is not drawn`);
    for (const id of state.pulse) expect(seen.rings.includes(id) || seen.rings.includes(""), `${at} "${id}" pulses but has no ring`);
    if (state.camera === "all" && !state.open) expect(seen.transform === overview.transform, `${at} the camera is back on the whole picture but the view is ${seen.transform} instead of ${overview.transform}`);
    if (Array.isArray(state.camera) && seen.canvas) {
      const targets = union(state.camera.flatMap((id) => (seen.boxes[id] ? [seen.boxes[id] as Box] : [])));
      if (expect(targets !== null, `${at} none of the camera's objects ${state.camera.join(", ")} is drawn`) && targets) {
        expect(seen.transform !== overview.transform, `${at} the camera on ${state.camera.join(", ")} leaves the view of the whole picture`);
        expect(seen.scale >= overview.scale - 0.001, `${at} the camera zooms out to ${seen.scale} from ${overview.scale}`);
      }
    }
  };

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    const page = await openPage(browser, url, recap, DESKTOP, problems);
    const firstShow = shows[0] as Segment;
    const overview = await settle(page, Math.max(range.start + 50, firstShow.start - 400));
    expect(overview.step === -1, `before the first show beat the visual shows step ${overview.step}`);
    const forward: Picture[] = [];
    for (const [step, segment] of shows.entries()) {
      const seen = await settle(page, settledAt(segment));
      verify(seen, states[step] as StepState, step, overview);
      forward.push(seen);
      await shoot(page, `step${step}`);
    }
    for (let step = shows.length - 2; step >= 0; step--) {
      const back = await settle(page, settledAt(shows[step] as Segment));
      expect(same(back, forward[step] as Picture), `seeking back to step ${step} gives ${view(back)} instead of ${view(forward[step] as Picture)}`);
    }
    const before = await settle(page, Math.max(range.start + 50, firstShow.start - 400));
    expect(same(before, overview), `seeking back before the first step gives ${view(before)} instead of ${view(overview)}`);

    const moving = shows.findIndex((_, step) => "camera" in (visual.steps[step] ?? {}) || "open" in (visual.steps[step] ?? {}));
    if (expect(moving >= 0, "no step moves the camera or opens a node") && moving >= 0) {
      const segment = shows[moving] as Segment;
      await settle(page, segment.start - 500);
      await page.click(PLAY_PAUSE);
      await waitFor(page, segment.start + 300);
      await page.click(PLAY_PAUSE);
      const paused = await picture(page);
      await page.waitForTimeout(700);
      const still = await picture(page);
      await shoot(page, `paused-in-step${moving}`);
      expect(paused.status === "paused" && paused.step === moving, `pausing during step ${moving} left the player ${paused.status} at step ${paused.step}`);
      expect(paused.hash === still.hash, `the picture keeps moving while the show is paused in step ${moving}`);
      await page.click(PLAY_PAUSE);
      await waitFor(page, segment.end + 200);
      await page.click(PLAY_PAUSE);
      await page.waitForTimeout(SETTLE_MS);
      const resumed = await picture(page);
      expect(view(resumed) === view(forward[moving] as Picture), `after pausing and resuming step ${moving} the picture ends as ${view(resumed)} instead of ${view(forward[moving] as Picture)}`);
    }

    const gesture = states.findIndex((state) => !state.open && state.camera === "all");
    if (expect(gesture >= 0, "no step shows the whole picture to try the viewer's gestures on") && gesture >= 0) {
      const segment = shows[gesture] as Segment;
      const settled = forward[gesture] as Picture;
      await settle(page, settledAt(segment));
      await page.click(PLAY_PAUSE);
      await page.waitForTimeout(300);
      const canvas = settled.canvas as Box;
      const cx = canvas.x + canvas.width / 2;
      const cy = canvas.y + canvas.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(500);
      const wheeled = await picture(page);
      expect(wheeled.status === "paused", `the wheel over the picture left the show ${wheeled.status}`);
      const anchor = settled.visible.find((id) => settled.boxes[id] && !id.includes("->")) ?? "";
      expect(JSON.stringify(wheeled.boxes[anchor]) !== JSON.stringify(settled.boxes[anchor]), "the wheel did not change the view");
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 140, cy + 70, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(500);
      const dragged = await picture(page);
      expect(JSON.stringify(dragged.boxes[anchor]) !== JSON.stringify(wheeled.boxes[anchor]), "dragging did not move the view");
      const openable = states.find((state) => state.open)?.open ?? null;
      if (openable) {
        const box = dragged.boxes[openable];
        if (expect(box !== undefined, `"${openable}" is not drawn to double-click it`) && box) {
          await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
          await page.waitForTimeout(800);
          const opened = await picture(page);
          const inner = states.find((state) => state.open === openable)?.inner ?? [];
          expect(inner.every((id) => opened.visible.includes(id)), `double-clicking "${openable}" did not draw its inside`);
        }
      }
      await shoot(page, "viewer-gestures");
      await page.click(PLAY_PAUSE);
      await page.waitForTimeout(RETURN_MS);
      const back = await picture(page);
      expect(back.status === "playing", `Play after the viewer's gestures left the show ${back.status}`);
      expect(back.step === gesture, `Play after the viewer's gestures shows step ${back.step} instead of ${gesture}`);
      expect(view(back) === view(settled), `Play after the viewer's gestures kept the viewer's view ${view(back)} instead of returning to the show's ${view(settled)}`);
      await shoot(page, "play-after-gestures");
      if ((await status(page)) === "playing") await page.click(PLAY_PAUSE);
    }
    await page.context().close();

    const phone = await openPage(browser, url, recap, PHONE, problems);
    const phoneOverview = await settle(phone, Math.max(range.start + 50, firstShow.start - 400));
    for (const [step, state] of states.entries()) {
      if (!Array.isArray(state.camera) || !(visual.steps[step] ?? {}).camera) continue;
      const seen = await settle(phone, settledAt(shows[step] as Segment));
      const camera = state.camera;
      const now = union(camera.flatMap((id) => (seen.boxes[id] ? [seen.boxes[id] as Box] : [])));
      const then = union(camera.flatMap((id) => (phoneOverview.boxes[id] ? [phoneOverview.boxes[id] as Box] : [])));
      if (!state.open && now && then) {
        const zoom = now.width / then.width;
        expect(zoom >= PHONE_ZOOM, `at ${PHONE.width} px wide the camera of step ${step} on ${camera.join(", ")} zooms ${zoom.toFixed(2)} times, less than ${PHONE_ZOOM}`);
      }
      await shoot(phone, `phone-camera-step${step}`);
    }
    await phone.context().close();
  } finally {
    await browser.close().catch(() => {});
  }
  return { problems, screenshots };
}

export interface FieldsSummary {
  problems: string[];
  warnings: string[];
  screenshots: string[];
}

const NO_PAGE = "No show could be made with the visual beside-the-page";

export interface FieldsTarget {
  url(id: string): string;
  id(template: string): string;
  cwd: string;
  generic: boolean;
}

export function fieldRecaps(library: Library, target: Pick<FieldsTarget, "id" | "cwd">): { field: FieldVisual; recap: Recap | null; issues: string[] }[] {
  return FIELD_VISUALS.map((field) => {
    const checked = library.validate(field.visual);
    const issues = checked.issues.map((issue) => `The hand-made ${field.name} visual does not pass validateVisual: ${issue.path}: ${issue.message}`);
    return { field, recap: checked.ok ? fieldRecap(field, library.stepMs(field.visual), target.id(field.name), target.cwd) : null, issues };
  });
}

export async function checkFieldVisuals(target: FieldsTarget, library: Library, screensDir: string, log: (line: string) => void): Promise<FieldsSummary> {
  const summary: FieldsSummary = { problems: [], warnings: [], screenshots: [] };
  for (const { field, recap, issues } of fieldRecaps(library, target)) {
    summary.problems.push(...issues);
    if (!recap) continue;
    const point = recap.presentation?.points[0];
    if (point?.scene) for (const issue of beatIssues(point.beats, point.scene.visual.steps.length)) summary.problems.push(`The hand-made ${field.name} visual is shown wrongly: ${issue.path}: ${issue.message}`);
    const url = target.url(recap.id);
    const played = target.generic ? await checkVisuals(url, recap, join(screensDir, `fields-${field.name}`)) : { problems: [], warnings: [], screenshots: [] };
    const generic = played.problems.filter((problem) => problem !== NO_PAGE);
    summary.problems.push(...generic.map((problem) => `${field.name}: ${problem}`));
    summary.warnings.push(...played.warnings.map((warning) => `${field.name}: ${warning}`));
    summary.screenshots.push(...played.screenshots);
    const fields = await checkStepFields(url, recap, screensDir);
    summary.problems.push(...fields.problems);
    summary.screenshots.push(...fields.screenshots);
    const failed = generic.length + fields.problems.length;
    log(failed === 0 ? `The hand-made ${field.name} visual plays every step field it uses (${stepFields(field.visual).join(", ")})` : `The hand-made ${field.name} visual has ${failed} problem(s)`);
  }
  return summary;
}
