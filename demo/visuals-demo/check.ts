import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";

const HOME = process.env.RECAPP_HOME ?? "/home/ivan_zhukau_work/.recapp-visuals-demo";
const PUBLIC_URL = process.env.RECAPP_PUBLIC_URL ?? "http://100.70.248.69:4830";
const id = process.argv[2] ?? "";
const only = process.argv.slice(3);
const OUT = join(HOME, "check");
const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const READY = '[data-testid="player"]:not([data-status="loading"])';
const QUESTION = "What does the sender do when the gateway says it is busy?";

interface Segment {
  pointIndex: number;
  beatIndex: number;
  kind: string;
  start: number;
  end: number;
  visualStep: number | null;
  clip?: { file: string; durationMs: number } | null;
}

interface RecapView {
  presentation: { points: { title: string; beats: { kind: string; step?: number }[]; scene?: { visual: { template: string; steps: unknown[] } } | null }[] };
  timeline: { duration: number; segments: Segment[]; points: { start: number; end: number }[] };
}

interface Sample {
  time: number;
  status: string;
  point: number | null;
  state: string | null;
  step: number | null;
  template: string | null;
  layout: string | null;
}

const problems: string[] = [];
const notes: string[] = [];

function expect(ok: boolean, message: string): void {
  if (!ok) problems.push(message);
}

async function open(context: BrowserContext): Promise<Page> {
  await context.addInitScript(() => {
    try {
      window.localStorage.setItem("recapp.voice", JSON.stringify({ handsFree: true, muted: true }));
    } catch {
      return;
    }
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`Page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") notes.push(`Console error: ${message.text().slice(0, 300)}`);
  });
  const key = (await readFile(join(HOME, "viewer-key"), "utf8")).trim();
  await page.goto(`${PUBLIC_URL}/r/${id}?k=${key}`, { waitUntil: "load" });
  await page.locator(READY).waitFor({ state: "visible", timeout: 30_000 });
  return page;
}

async function sample(page: Page): Promise<Sample> {
  return page.evaluate(() => {
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const visual = document.querySelector<HTMLElement>('[data-testid="visual"]');
    const stage = document.querySelector<HTMLElement>('[data-testid="stage"]');
    const number = (value: string | undefined) => (value === undefined ? null : Number(value));
    return {
      time: Number(player?.dataset.time ?? "NaN"),
      status: player?.dataset.status ?? "",
      point: number(player?.dataset.point),
      state: visual?.dataset.state ?? null,
      step: number(visual?.dataset.step),
      template: visual?.dataset.template ?? null,
      layout: stage?.dataset.layout ?? null,
    };
  });
}

async function seek(page: Page, time: number, duration: number): Promise<void> {
  const track = page.locator('[data-testid="timeline"]');
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error("The timeline is not visible");
  await page.mouse.click(box.x + (time / duration) * box.width, box.y + box.height / 2);
}

function shotTimes(recap: RecapView): { point: number; time: number; name: string }[] {
  const shots: { point: number; time: number; name: string }[] = [];
  recap.presentation.points.forEach((point, index) => {
    const range = recap.timeline.points[index];
    if (!range) return;
    const shows = recap.timeline.segments.filter((segment) => segment.pointIndex === index && segment.kind === "show");
    if (shows.length === 0) {
      shots.push({ point: index, time: Math.round((range.start + range.end) / 2), name: `p${index + 1}` });
      return;
    }
    const picks = [...new Set([shows[Math.floor(shows.length / 2)], shows[shows.length - 1]])];
    for (const segment of picks) {
      if (!segment) continue;
      shots.push({ point: index, time: segment.end - 150, name: `p${index + 1}-step${(segment.visualStep ?? 0) + 1}` });
    }
  });
  return shots;
}

async function playThrough(page: Page, recap: RecapView): Promise<void> {
  const duration = recap.timeline.duration;
  const seen = new Map<number, { drawn: boolean; failed: boolean; maxStep: number; template: string | null; layouts: Set<string> }>();
  const shots = shotTimes(recap);
  await page.click('[data-testid="play"]');
  const deadline = Date.now() + duration + 120_000;
  let last = await sample(page);
  while (Date.now() < deadline) {
    last = await sample(page);
    if (last.point !== null) {
      const entry = seen.get(last.point) ?? { drawn: false, failed: false, maxStep: -1, template: null, layouts: new Set<string>() };
      if (last.state === "drawn") entry.drawn = true;
      if (last.state === "failed") entry.failed = true;
      if (last.step !== null) entry.maxStep = Math.max(entry.maxStep, last.step);
      if (last.template) entry.template = last.template;
      if (last.layout) entry.layouts.add(last.layout);
      seen.set(last.point, entry);
    }
    const due = shots.find((shot) => shot.time <= last.time);
    if (due) {
      shots.splice(shots.indexOf(due), 1);
      await page.screenshot({ path: join(OUT, `desktop-${due.name}.png`) });
    }
    if (last.status === "ended") break;
    if (last.status === "paused" && last.time < duration - 500) {
      notes.push(`The show paused by itself at ${Math.round(last.time / 1000)} s; pressing play`);
      await page.click('[data-testid="play"]');
    }
    await page.waitForTimeout(200);
  }
  expect(last.status === "ended", `The show did not reach its end: ${last.status} at ${Math.round(last.time / 1000)} s of ${Math.round(duration / 1000)} s`);
  recap.presentation.points.forEach((point, index) => {
    const entry = seen.get(index);
    expect(entry !== undefined, `Point ${index + 1} was never on screen`);
    if (!entry) return;
    const steps = point.scene?.visual.steps.length ?? 0;
    const layouts = [...entry.layouts].join(", ");
    if (point.scene) {
      expect(entry.drawn && !entry.failed, `The ${point.scene.visual.template} visual of point ${index + 1} was not drawn (failed: ${entry.failed})`);
      expect(entry.maxStep === steps - 1, `The visual of point ${index + 1} reached step ${entry.maxStep} of ${steps - 1}`);
      notes.push(`Point ${index + 1}: ${entry.template}, drawn, steps reached ${entry.maxStep + 1} of ${steps}, layout ${layouts}`);
    } else {
      notes.push(`Point ${index + 1}: no visual, layout ${layouts}`);
    }
  });
}

async function phoneShots(page: Page, recap: RecapView): Promise<void> {
  for (const shot of shotTimes(recap)) {
    await seek(page, shot.time, recap.timeline.duration);
    await page.waitForTimeout(1800);
    const now = await sample(page);
    if (now.status === "playing") await page.click('[data-testid="play"]');
    await page.screenshot({ path: join(OUT, `phone-${shot.name}.png`), fullPage: true });
  }
}

async function recordings(page: Page, recap: RecapView): Promise<void> {
  const files = recap.timeline.segments.flatMap((segment) => (segment.clip ? [segment.clip.file] : []));
  const says = recap.timeline.segments.filter((segment) => segment.kind === "say").length;
  const statuses = await page.evaluate(
    async ({ recapId, list }) => Promise.all(list.map(async (file) => {
      const response = await fetch(`/api/recaps/${recapId}/voice/${encodeURIComponent(file)}`, { credentials: "same-origin" });
      return { file, status: response.status, bytes: (await response.arrayBuffer()).byteLength };
    })),
    { recapId: id, list: files },
  );
  const bad = statuses.filter((entry) => entry.status !== 200 || entry.bytes === 0);
  expect(files.length === says, `${files.length} of ${says} say beats have a recording`);
  expect(bad.length === 0, `Recordings that do not load: ${bad.map((entry) => `${entry.file} ${entry.status}`).join(", ")}`);
  notes.push(`Recordings: ${files.length} of ${says} say beats, all load: ${bad.length === 0}`);
}

async function askWithSelection(page: Page, recap: RecapView): Promise<void> {
  const flowPoint = recap.presentation.points.findIndex((point) => point.scene?.visual.template === "flow");
  const segment = recap.timeline.segments.filter((candidate) => candidate.pointIndex === flowPoint && candidate.kind === "show")[4];
  if (!segment) throw new Error("No step of the flow to ask at");
  await seek(page, segment.end - 100, recap.timeline.duration);
  await page.waitForTimeout(1500);
  if ((await sample(page)).status === "playing") await page.click('[data-testid="play"]');
  await page.waitForTimeout(800);
  const node = page.locator('[data-testid="visual"] [data-id="sender"]').first();
  let selected: unknown = null;
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/questions$/.test(request.url())) {
      try {
        selected = (JSON.parse(request.postData() ?? "{}") as { at?: { selected?: unknown } }).at?.selected ?? (JSON.parse(request.postData() ?? "{}") as { selected?: unknown }).selected ?? null;
      } catch {
        selected = null;
      }
    }
  });
  if ((await node.count()) > 0) {
    await node.click();
    await page.waitForTimeout(600);
  } else {
    notes.push("No element with data-id=sender in the drawn flow");
  }
  await page.screenshot({ path: join(OUT, "desktop-selected-sender.png") });
  if ((await page.locator('[data-testid="side-panel"]').isVisible()) === false) await page.locator('[data-testid="open-history"], [data-testid="open-ask"]').first().click();
  const tab = page.locator('[data-testid="tab-ask"], [data-testid="tab-history"]').first();
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await page.locator('[data-testid="ask"][data-connection="open"]').waitFor({ timeout: 15_000 });
  await page.fill('[data-testid="ask-field"]', QUESTION);
  const started = Date.now();
  await page.keyboard.press("Enter");
  const card = page.locator('[data-testid="question"]').last();
  await card.locator(":scope").waitFor({ timeout: 10_000 });
  await page.locator('[data-testid="question"]:last-child:is([data-status="done"], [data-status="failed"])').waitFor({ timeout: 240_000 });
  const status = await card.getAttribute("data-status");
  const answer = ((await card.locator('[data-testid="answer"]').textContent().catch(() => "")) ?? "").trim();
  expect(status === "done", `The question ended as ${status}`);
  expect(/sender|gateway|tr(y|ies)|second/i.test(answer), `The answer does not look like it is about this project: ${answer.slice(0, 200)}`);
  notes.push(`Question: ${QUESTION}`);
  notes.push(`Answer in ${Math.round((Date.now() - started) / 1000)} s: ${answer}`);
  notes.push(`Selection sent with the question: ${JSON.stringify(selected)?.slice(0, 300)}`);
  await page.screenshot({ path: join(OUT, "desktop-answer.png") });
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
try {
  const desktop = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
  const page = await open(desktop);
  const recap = (await page.evaluate(async (recapId) => (await fetch(`/api/recaps/${recapId}`, { credentials: "same-origin" })).json(), id)) as RecapView;
  notes.push(`Opened ${page.url()} through ${PUBLIC_URL}; ${recap.presentation.points.length} points, ${Math.round(recap.timeline.duration / 1000)} s`);
  if (only.length === 0 || only.includes("recordings")) await recordings(page, recap);
  if (only.length === 0 || only.includes("play")) await playThrough(page, recap);
  if (only.length === 0 || only.includes("phone")) {
    const phone = await browser.newContext({ viewport: PHONE, colorScheme: "light", isMobile: true, hasTouch: true });
    await phoneShots(await open(phone), recap);
  }
  if (only.length === 0 || only.includes("ask")) await askWithSelection(page, recap);
} finally {
  await browser.close();
}
await writeFile(join(OUT, "report.json"), JSON.stringify({ problems, notes }, null, 2) + "\n");
for (const note of notes) console.log(note);
for (const problem of problems) console.log(`PROBLEM: ${problem}`);
process.exit(problems.length === 0 ? 0 : 1);
