import { microphoneOff, openPanel } from "./panel.js";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import type { Question } from "../ask/types.js";
import { ASLEEP } from "../live/status.js";
import { momentOf } from "../conversation/moment.js";
import { frameAt, showOf } from "../player/frame.js";
import { resumeMoment } from "../player/resume.js";
import type { Recap } from "../recap.js";
import { CROSS_SITE, DENIED } from "../conversation/readiness.js";
import { looksEnglish } from "./checks.js";

const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const ANSWER_TIMEOUT_MS = 4 * 60_000;
const SEEK_TOLERANCE_MS = 300;
const PLAYER = '[data-testid="player"]';
const READY = '[data-testid="player"]:not([data-status="loading"])';
const FIELD = '[data-testid="ask-field"]';
const NEWEST = '[data-testid="question"]:last-child';
const WHERE_QUESTION = "Where in the show do you cover taking a vote back?";
const FIXTURE_ID = "f00d00000001";
const FIXTURE_ERROR = "The answer took longer than 5 minutes and was stopped.";
const FIXTURE_REFUSAL = "8 questions are already waiting. Ask again when one of them is answered.";
const FIXTURE_NOT_READY = "The recap is still being prepared. Ask once the show is ready.";
const FIXTURE_ASKED_ID = "f00d00000002";
const FIXTURE_ELSEWHERE_ID = "f00d00000003";
const KEY_MESSAGE = "From another machine, RECAPP needs its viewer key. Open the link that recapp start printed.";

interface PlayerState {
  time: number;
  status: string;
}

interface Layout {
  scrollWidth: number;
  field: { top: number; bottom: number } | null;
  dockTop: number;
  answer: { top: number; bottom: number } | null;
}

function short(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 160 ? `${line.slice(0, 157)}...` : line;
}

function clockText(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

async function playerState(page: Page): Promise<PlayerState> {
  return page.locator(PLAYER).evaluate((element) => ({ time: Number((element as HTMLElement).dataset.time ?? "NaN"), status: (element as HTMLElement).dataset.status ?? "" }));
}

async function openAsk(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: "load" });
  await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
  await openPanel(page, "ask");
  await page.locator('[data-testid="ask"][data-connection="open"]').waitFor({ timeout: 10_000 });
}

async function toBottom(page: Page): Promise<void> {
  await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('[data-testid="panel-ask"]');
    if (panel && getComputedStyle(panel).overflowY !== "visible") panel.scrollTop = panel.scrollHeight;
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForTimeout(150);
}

async function layout(page: Page): Promise<Layout> {
  return page.evaluate(() => {
    const box = (element: Element | null) => {
      const rect = element?.getBoundingClientRect();
      return rect ? { top: rect.top, bottom: rect.bottom } : null;
    };
    const answers = document.querySelectorAll('[data-testid="question"]:last-child .ask-answer');
    return {
      scrollWidth: document.documentElement.scrollWidth,
      field: box(document.querySelector('[data-testid="ask-field"]')),
      dockTop: document.querySelector('[data-testid="ask-dock"]')?.getBoundingClientRect().top ?? Number.NaN,
      answer: box(answers[answers.length - 1] ?? null),
    };
  });
}

async function seekOnTimeline(page: Page, time: number, duration: number): Promise<void> {
  const track = page.locator('[data-testid="timeline"]');
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  if (!box) throw new Error("The timeline is not visible");
  await page.mouse.click(box.x + (time / duration) * box.width, box.y + box.height / 2);
}

function fixtureQuestion(recap: Recap): Question {
  const presentation = recap.presentation;
  const timeline = recap.timeline;
  if (!presentation || !timeline) throw new Error("The recap has no show");
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  const pointIndex = Math.max(
    0,
    presentation.points.findIndex((point) => /back/i.test(point.title)),
  );
  const range = timeline.points[pointIndex] ?? { start: 0, end: timeline.duration };
  const at = momentOf(show, frameAt(show, (range.start + range.end) / 2));
  return {
    id: FIXTURE_ID,
    text: "Can you take my vote back on the live page and show me?",
    at,
    askedAt: new Date().toISOString(),
    status: "failed",
    answer: "I opened the idea board and clicked the vote button of the top idea, but",
    actions: [{ text: "Click the vote button of the top idea", snapshotFile: `${FIXTURE_ID}-01.png` }],
    error: FIXTURE_ERROR,
  };
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function bodyOf(req: IncomingMessage): Promise<{ text?: unknown; at?: unknown }> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as { text?: unknown; at?: unknown };
  } catch {
    return {};
  }
}

class FixtureServer {
  private readonly streams = new Set<ServerResponse>();
  readonly questions: Question[];
  denied = false;
  opened = 0;

  private constructor(
    private readonly server: Server,
    readonly origin: string,
    questions: Question[],
  ) {
    this.questions = [...questions];
  }

  static async start(target: string, recap: Recap, questions: Question[]): Promise<FixtureServer> {
    const prefix = `/api/recaps/${recap.id}`;
    const picture = recap.snapshots[recap.snapshots.length - 1]?.file ?? null;
    let fixture: FixtureServer | null = null;
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      const self = fixture;
      const address = new URL(req.url ?? "/", "http://fixture.local");
      const path = address.pathname;
      if (!self) return json(res, 503, { error: "Starting" });
      if (self.denied && (path === `${prefix}/events` || path === `${prefix}/questions`)) {
        req.resume();
        return json(res, 403, { error: KEY_MESSAGE });
      }
      if (path === `${prefix}/events`) {
        self.opened++;
        res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" });
        res.write("retry: 2000\n\n");
        for (const question of self.questions) res.write(`event: question\ndata: ${JSON.stringify(question)}\n\n`);
        self.streams.add(res);
        res.on("close", () => self.streams.delete(res));
        return;
      }
      if (path === `${prefix}/questions` && req.method === "POST") {
        void bodyOf(req).then((body) => self.asked(res, body));
        return;
      }
      if (path === `${prefix}/questions`) return json(res, 200, self.questions);
      if (path === `${prefix}/live/wake` && req.method === "POST") {
        req.resume();
        return json(res, 200, ASLEEP);
      }
      const source = path.startsWith(`${prefix}/answers/`) ? (picture ? `${prefix}/snapshots/${picture}` : null) : `${path}${address.search}`;
      if (source === null || req.method !== "GET") return json(res, 404, { error: "Not in the fixture" });
      void fetch(`${target}${source}`)
        .then(async (response) => {
          const type = response.headers.get("content-type") ?? "application/octet-stream";
          res.writeHead(response.status, { "content-type": type, "cache-control": "no-store" });
          const body = Buffer.from(await response.arrayBuffer());
          if (path !== `${prefix}/live` || !type.startsWith("application/json")) return res.end(body);
          const { embed: _embed, embedProblem: _problem, ...status } = JSON.parse(body.toString("utf8")) as Record<string, unknown>;
          res.end(JSON.stringify(status));
        })
        .catch((error: unknown) => {
          res.writeHead(502, { "content-type": "text/plain" });
          res.end(error instanceof Error ? error.message : String(error));
        });
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    fixture = new FixtureServer(server, `http://127.0.0.1:${port}`, questions);
    return fixture;
  }

  private asked(res: ServerResponse, body: { text?: unknown; at?: unknown }): void {
    const text = typeof body.text === "string" ? body.text : "";
    if (/too many/i.test(text)) return json(res, 429, { error: FIXTURE_REFUSAL });
    if (/not ready/i.test(text)) return json(res, 409, { error: FIXTURE_NOT_READY });
    if (/another site/i.test(text)) return json(res, 403, { error: "Cross-site requests are not accepted" });
    if (/viewer key/i.test(text)) {
      this.denied = true;
      return json(res, 403, { error: KEY_MESSAGE });
    }
    const question: Question = {
      id: FIXTURE_ASKED_ID,
      text,
      at: body.at as Question["at"],
      askedAt: new Date().toISOString(),
      status: "answering",
      answer: "",
      actions: [],
      error: null,
    };
    this.questions.push(question);
    json(res, 201, { id: question.id });
    this.publish("question", question);
  }

  publish(event: string, data: unknown): void {
    for (const res of this.streams) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  settle(id: string, answer: string): void {
    const question = this.questions.find((candidate) => candidate.id === id);
    if (!question) return;
    question.status = "done";
    question.answer = answer;
    this.publish("question", question);
  }

  drop(): number {
    const dropped = this.streams.size;
    for (const res of this.streams) res.end();
    this.streams.clear();
    return dropped;
  }

  replace(): number {
    this.publish("closed", { reason: "replaced" });
    return this.drop();
  }

  async stop(): Promise<void> {
    for (const res of this.streams) res.end();
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }
}

export async function checkAskUi(url: string, recap: Recap, screensDir: string, screenshots: string[], log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const expect = (ok: boolean, message: string): boolean => {
    if (!ok) problems.push(message);
    return ok;
  };
  const duration = recap.timeline?.duration ?? 0;
  if (!recap.timeline || !recap.presentation) return ["The recap has no show to ask about"];
  const origin = new URL(url).origin;
  await mkdir(screensDir, { recursive: true });

  let refusalsExpected = false;
  const watch = (page: Page, label: string) => {
    page.on("pageerror", (error) => problems.push(`Ask tab (${label}): page error: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error" && !refusalsExpected) problems.push(`Ask tab (${label}): console error: ${message.text()}`);
    });
  };
  const shoot = async (page: Page, name: string): Promise<void> => {
    const path = join(screensDir, name);
    await page.screenshot({ path });
    screenshots.push(path);
  };

  const browser: Browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  const contexts: BrowserContext[] = [];
  let fixture: FixtureServer | null = null;
  try {
    const desktop = await microphoneOff(browser.newContext({ viewport: DESKTOP, colorScheme: "light" }));
    const phone = await microphoneOff(browser.newContext({ viewport: PHONE, colorScheme: "light", hasTouch: true, isMobile: true }));
    contexts.push(desktop, phone);
    const page = await desktop.newPage();
    const small = await phone.newPage();
    watch(page, "desktop");
    watch(small, "phone");

    await openAsk(page, url);
    const empty = await page.locator('[data-testid="ask-empty"]').isVisible();
    if (!expect(empty, "The Ask tab of a recap with no questions does not show its empty state")) return problems;
    await shoot(page, "ask-01-empty.png");
    await openAsk(small, url);
    await toBottom(small);
    await shoot(small, "ask-01-empty-phone.png");

    if ((await playerState(page)).status === "playing") await page.click('[data-testid="play"]');
    await page.click(FIELD);
    for (const key of ["k", "Space"]) {
      const before = await playerState(page);
      await page.keyboard.press(key);
      await page.waitForTimeout(400);
      const after = await playerState(page);
      expect(after.status !== "playing", `Pressing ${key} in the question field started the show: it is ${after.status}`);
      expect(Math.abs(after.time - before.time) < 1, `Pressing ${key} in the question field moved the show from ${clockText(before.time)} to ${clockText(after.time)}`);
    }
    const typed = await page.locator(FIELD).inputValue();
    expect(typed === "k ", `Typing "k" and a space into the question field left "${typed}" in it`);
    await page.locator(FIELD).fill("");

    await page.click('[data-testid="play"]');
    await page.waitForTimeout(1500);
    const playing = await playerState(page);
    expect(playing.status === "playing", `The show did not play before the question was asked: it is ${playing.status}`);
    await page.click(FIELD);
    await page.keyboard.type(WHERE_QUESTION.slice(0, 1));
    const started = await playerState(page);
    expect(started.status !== "playing", `The first character of a question did not pause the show: it is ${started.status}`);
    const typingFrom = Date.now();
    await page.keyboard.type(WHERE_QUESTION.slice(1), { delay: 25 });
    const typingMs = Date.now() - typingFrom;
    const typedAll = await playerState(page);
    expect(Math.abs(typedAll.time - started.time) < 1, `The show moved while the question was typed: ${clockText(started.time)}, then ${clockText(typedAll.time)}`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const paused = await playerState(page);
    const leftInField = await page.locator(FIELD).inputValue();
    expect(paused.status !== "playing", `Asking let the show play on: it is ${paused.status}`);
    expect(leftInField === "", `After Enter the question is still in the field: "${short(leftInField)}"`);

    const card = page.locator(NEWEST);
    await card.waitFor({ timeout: 10_000 });
    const questionText = (await card.locator('[data-testid="question-text"]').textContent()) ?? "";
    if (!expect(questionText === WHERE_QUESTION, `The newest question in the list reads "${short(questionText)}", not the one sent with Enter`)) return problems;
    const id = (await card.getAttribute("data-id")) ?? "";
    const askedAt = Number(await card.locator('[data-testid="question-moment"]').getAttribute("data-time"));
    expect(
      Math.abs(askedAt - started.time) < SEEK_TOLERANCE_MS && typingMs > 1000,
      `The question was sent with the moment ${clockText(askedAt)}, not ${clockText(started.time)} where its first character was typed ${(typingMs / 1000).toFixed(1)} s before Enter`,
    );

    const firstPiece = (target: Page) =>
      target
        .waitForFunction(
          (questionId) => {
            const item = document.querySelector(`[data-testid="question"][data-id="${questionId}"]`);
            const status = item?.getAttribute("data-status");
            const text = item?.querySelector('[data-testid="answer"]')?.textContent ?? "";
            if (status === "answering" && text.trim() !== "") return "streaming";
            if (status === "done" || status === "failed") return status;
            return null;
          },
          id,
          { timeout: ANSWER_TIMEOUT_MS, polling: "raf" },
        )
        .then((handle) => handle.jsonValue() as Promise<string>);
    const [desktopSeen, phoneSeen] = await Promise.all([
      firstPiece(page).then(async (seen) => {
        await shoot(page, "ask-02-answering.png");
        return seen;
      }),
      firstPiece(small).then(async (seen) => {
        await shoot(small, "ask-02-answering-phone.png");
        return seen;
      }),
    ]);
    expect(desktopSeen === "streaming", `No text of the answer appeared before it was ${desktopSeen}`);
    if (phoneSeen !== "streaming") log(`ask-ui: the phone page saw the answer only once it was ${phoneSeen}`);

    await page.locator(`[data-testid="question"][data-id="${id}"]:is([data-status="done"], [data-status="failed"])`).waitFor({ timeout: ANSWER_TIMEOUT_MS });
    const status = await card.getAttribute("data-status");
    const answer = ((await card.locator('[data-testid="answer"]').textContent().catch(() => "")) ?? "").trim();
    log(`ask-ui: "${WHERE_QUESTION}" ${status}: ${short(answer)}`);
    if (!expect(status === "done", `The answer to "${WHERE_QUESTION}" ${status}: ${short((await card.locator('[data-testid="answer-error"]').textContent().catch(() => "")) ?? "")}`)) return problems;
    expect(looksEnglish(answer), `The answer to the English question is not in English: "${short(answer)}"`);

    const back = page.locator('.controls [data-testid="back-to-show"]');
    const links = card.locator('[data-testid="moment-link"]');
    const linkCount = await links.count();
    let returnKept = true;
    if (expect(linkCount > 0, `The answer to "${WHERE_QUESTION}" has no moment link: "${short(answer)}"`)) {
      const link = links.first();
      const target = Number(await link.getAttribute("data-time"));
      if (Math.abs((await playerState(page)).time - target) < 1500) await card.locator('[data-testid="question-moment"]').click();
      if (Math.abs((await playerState(page)).time - target) < 1500) {
        await seekOnTimeline(page, target < duration / 2 ? duration * 0.95 : duration * 0.05, duration);
        returnKept = false;
      }
      await page.waitForTimeout(300);
      const away = (await playerState(page)).time;
      await link.click();
      await page.waitForTimeout(400);
      const landed = await playerState(page);
      expect(Math.abs(landed.time - target) < SEEK_TOLERANCE_MS, `Clicking the moment link ${clockText(target)} left the player at ${clockText(landed.time)} (it was at ${clockText(away)})`);
      expect(landed.status !== "playing", `Clicking a moment link started the show: it is ${landed.status}`);
    }
    await shoot(page, "ask-03-answered.png");
    await toBottom(small);
    await shoot(small, "ask-03-answered-phone.png");

    if (returnKept && expect(await back.isVisible(), "There is no control to go back to the show after the answer and a moment link")) {
      const label = (await back.textContent()) ?? "";
      expect(label.includes(clockText(askedAt)), `The control to go back reads "${label}", not the moment ${clockText(askedAt)} the question was asked at`);
      await back.click();
      await page.locator(`${PLAYER}[data-status="playing"]`).waitFor({ timeout: 10_000 }).catch(() => {});
      const resumed = await playerState(page);
      expect(resumed.status === "playing", `Going back to the show did not play it: it is ${resumed.status}`);
      const resumeAt = recap.presentation && recap.timeline ? resumeMoment(showOf({ presentation: recap.presentation, timeline: recap.timeline, snapshots: recap.snapshots, failures: recap.failures }), askedAt) : askedAt;
      expect(resumed.time >= resumeAt && resumed.time < resumeAt + 2500, `Going back to the show went on at ${clockText(resumed.time)}, not from the start of the sentence the question was asked in, ${clockText(resumeAt)}`);
      expect(!(await back.isVisible()), "The control to go back to the show stays after the show plays again");
      await page.click('[data-testid="play"]');
    }

    await page.reload({ waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await openPanel(page, "ask");
    await page.locator('[data-testid="ask"][data-connection="open"]').waitFor({ timeout: 10_000 });
    const kept = page.locator(`[data-testid="question"][data-id="${id}"]`);
    await kept.waitFor({ timeout: 10_000 }).catch(() => {});
    const keptOk = (await kept.count()) === 1 && (await kept.getAttribute("data-status")) === "done";
    const keptAnswer = keptOk ? ((await kept.locator('[data-testid="answer"]').textContent()) ?? "").trim() : "";
    expect(keptOk && keptAnswer === answer, `After a reload the question is ${keptOk ? `there, but its answer reads "${short(keptAnswer)}"` : "missing or not done"}`);

    refusalsExpected = true;
    const fromElsewhere = (paths: RegExp) =>
      page.route(paths, (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": "203.0.113.9" } }));
    await fromElsewhere(new RegExp(`/api/recaps/${recap.id}/(events|questions)$`));
    await page.reload({ waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await openPanel(page, "ask");
    const denied = await page
      .locator('[data-testid="ask-denied"]')
      .waitFor({ timeout: 15_000 })
      .then(() => page.locator('[data-testid="ask-denied"]').textContent())
      .catch(() => null);
    expect(denied !== null && denied.includes("recapp start"), `When RECAPP refuses the questions with 403 the tab says "${short(denied ?? "nothing")}" instead of naming the link recapp start printed`);
    expect(await page.locator(FIELD).isDisabled(), "The question field stays open while RECAPP refuses the page");
    await shoot(page, "ask-05-refused.png");
    await page.unrouteAll();
    await fromElsewhere(/\/api\//);
    await page.reload({ waitUntil: "load" });
    const pageMessage = await page
      .locator('[data-testid="missing"]')
      .waitFor({ timeout: 15_000 })
      .then(() => page.locator('[data-testid="missing"]').textContent())
      .catch(() => null);
    expect(pageMessage !== null && pageMessage.includes("recapp start"), `When RECAPP refuses the page with 403 it says "${short(pageMessage ?? "nothing")}" instead of naming the link recapp start printed`);
    await page.unrouteAll();
    refusalsExpected = false;

    await toBottom(small);
    const fit = await layout(small);
    expect(fit.scrollWidth <= PHONE.width, `At ${PHONE.width} px wide the page scrolls sideways to ${fit.scrollWidth} px`);
    expect(fit.field !== null && fit.field.top >= 0 && fit.field.bottom <= PHONE.height, `At ${PHONE.width}x${PHONE.height} the question field is off the screen: ${JSON.stringify(fit.field)}`);
    expect(
      fit.answer !== null && fit.answer.bottom <= fit.dockTop + 1 && fit.answer.bottom > 0,
      `At ${PHONE.width}x${PHONE.height} the newest answer cannot be read above the question field: ${JSON.stringify(fit.answer)}, field area starts at ${Math.round(fit.dockTop)}`,
    );
    await small.locator(FIELD).focus();
    await small.waitForTimeout(400);
    const focused = await layout(small);
    expect(focused.field !== null && focused.field.top >= 0 && focused.field.bottom <= PHONE.height, `At ${PHONE.width}x${PHONE.height} the focused question field is off the screen`);

    const listed = (await (await fetch(`${origin}/api/recaps/${recap.id}/questions`)).json()) as Question[];
    fixture = await FixtureServer.start(origin, recap, [...listed, fixtureQuestion(recap)]);
    const failedUrl = `${fixture.origin}${new URL(url).pathname}`;
    for (const [target, name] of [
      [page, "ask-04-failed.png"],
      [small, "ask-04-failed-phone.png"],
    ] as const) {
      await openAsk(target, failedUrl);
      const failed = target.locator(`[data-testid="question"][data-id="${FIXTURE_ID}"]`);
      await failed.waitFor({ timeout: 10_000 });
      const reason = (await failed.locator('[data-testid="answer-error"]').textContent()) ?? "";
      expect((await failed.getAttribute("data-status")) === "failed" && reason.includes(FIXTURE_ERROR), `A failed answer does not show why it failed: "${short(reason)}"`);
      const pictureLoaded = await failed
        .locator('[data-testid="answer-picture"]')
        .evaluate((image) => new Promise<boolean>((resolve) => {
          const element = image as HTMLImageElement;
          if (element.complete) resolve(element.naturalWidth > 0);
          else {
            element.addEventListener("load", () => resolve(true), { once: true });
            element.addEventListener("error", () => resolve(false), { once: true });
          }
        }))
        .catch(() => false);
      expect(pictureLoaded, "The picture of an action in an answer did not load");
      await toBottom(target);
      await shoot(target, name);
    }

    refusalsExpected = true;
    const sendAndRead = async (text: string): Promise<string | null> => {
      await page.locator(FIELD).fill(text);
      await page.locator(FIELD).press("Enter");
      return page
        .locator('[data-testid="ask-error"]')
        .waitFor({ timeout: 10_000 })
        .then(() => page.locator('[data-testid="ask-error"]').textContent())
        .catch(() => null);
    };
    const tooMany = await sendAndRead("One question too many?");
    expect(tooMany === FIXTURE_REFUSAL, `When RECAPP refuses a question with 429 the tab says "${short(tooMany ?? "nothing")}"`);
    expect((await page.locator(FIELD).inputValue()) === "One question too many?", "A refused question was taken out of the field");
    expect(await back.isVisible(), "A refused question leaves the show paused with no way back to it");
    const notReady = await sendAndRead("Is it not ready yet?");
    expect(notReady === FIXTURE_NOT_READY, `When RECAPP refuses a question with 409 the tab says "${short(notReady ?? "nothing")}"`);
    const otherSite = await sendAndRead("Is this from another site?");
    expect(otherSite === CROSS_SITE, `A cross-site refusal reads "${short(otherSite ?? "nothing")}"`);
    expect(!(await page.locator('[data-testid="ask-denied"]').isVisible()) && !(await page.locator(FIELD).isDisabled()), "A cross-site refusal was taken for a missing viewer key");

    fixture.questions.push({ ...fixtureQuestion(recap), id: FIXTURE_ELSEWHERE_ID, text: "Asked in another tab while this one was away", status: "done", answer: "Yes.", actions: [], error: null });
    const dropped = fixture.drop();
    const lost = await page
      .locator('[data-testid="ask"][data-connection="lost"]')
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    expect(dropped > 0 && lost, `When the event stream is closed the tab does not say the connection dropped (${dropped} streams closed)`);
    const reopened = await page
      .locator('[data-testid="ask"][data-connection="open"]')
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    const resynced = await page
      .locator(`[data-testid="question"][data-id="${FIXTURE_ELSEWHERE_ID}"]`)
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    const listedAgain = await page.locator('[data-testid="question"]').count();
    expect(reopened && resynced && listedAgain === fixture.questions.length, `After the event stream came back the tab is ${reopened ? "open" : "not open"} and shows ${listedAgain} of ${fixture.questions.length} questions`);

    await openAsk(small, failedUrl);
    const smallBefore = await playerState(small);
    await page.locator(FIELD).fill("Show me where it happens?");
    await page.locator(FIELD).press("Enter");
    await page.locator(`[data-testid="question"][data-id="${FIXTURE_ASKED_ID}"][data-status="answering"]`).waitFor({ timeout: 10_000 });
    const longest = [...(recap.timeline?.points ?? [])].filter((range) => range.start > 2000).sort((a, b) => b.end - b.start - (a.end - a.start))[0] ?? { start: duration / 2, end: duration };
    const pointAt = Math.round(longest.start + 300);
    fixture.publish("player", { seek: pointAt });
    await page.waitForTimeout(500);
    const pointed = await playerState(page);
    const notPointed = await playerState(small);
    expect(Math.abs(pointed.time - pointAt) < SEEK_TOLERANCE_MS, `The copy pointed at ${clockText(pointAt)} for this tab's question, but the show stayed at ${clockText(pointed.time)}`);
    expect(Math.abs(notPointed.time - smallBefore.time) < 1, `The copy's pointer moved a tab that did not ask: ${clockText(smallBefore.time)}, then ${clockText(notPointed.time)}`);
    await page.click('[data-testid="play"]');
    await page.waitForTimeout(600);
    const elsewhere = Math.round(longest.start > duration / 2 ? duration * 0.05 : duration * 0.95);
    fixture.publish("player", { seek: elsewhere });
    await page.waitForTimeout(500);
    const stillPlaying = await playerState(page);
    expect(stillPlaying.status === "playing" && Math.abs(stillPlaying.time - elsewhere) > 2000, `The copy's pointer moved a show that was playing to ${clockText(stillPlaying.time)}`);
    await page.click('[data-testid="play"]');
    fixture.settle(FIXTURE_ASKED_ID, "It happens at 1:00.");

    const keyed = await sendAndRead("Do I need the viewer key?");
    const deniedNotice = await page
      .locator('[data-testid="ask-denied"]')
      .waitFor({ timeout: 10_000 })
      .then(() => page.locator('[data-testid="ask-denied"]').textContent())
      .catch(() => null);
    expect(keyed === DENIED && deniedNotice !== null && deniedNotice.includes("recapp start"), `A 403 for a missing key on asking reads "${short(keyed ?? "nothing")}" with the notice "${short(deniedNotice ?? "nothing")}"`);
    expect(await page.locator(FIELD).isDisabled(), "The question field stays open after RECAPP refused the page");
    fixture.denied = false;
    await page.click('[data-testid="ask-retry"]');
    const recovered = await page
      .locator('[data-testid="ask"][data-connection="open"]')
      .waitFor({ timeout: 10_000 })
      .then(async () => !(await page.locator(FIELD).isDisabled()) && !(await page.locator('[data-testid="ask-denied"]').isVisible()))
      .catch(() => false);
    expect(recovered, "After RECAPP let the page in again the tab did not recover without a reload");

    const openedBefore = fixture.opened;
    const replaced = fixture.replace();
    const replacedShown = await page
      .locator('[data-testid="ask"][data-connection="replaced"] [data-testid="ask-replaced"]')
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    await page.waitForTimeout(3000);
    expect(replaced > 0 && replacedShown && fixture.opened === openedBefore, `After the server replaced the stream the tab ${replacedShown ? "said so" : "did not say so"} and reconnected ${fixture.opened - openedBefore} times by itself`);
    await shoot(page, "ask-06-replaced.png");
    await page.click('[data-testid="ask-reconnect"]');
    const reconnected = await page
      .locator('[data-testid="ask"][data-connection="open"]')
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    expect(reconnected && fixture.opened > openedBefore, "Reconnecting a replaced tab did not open the stream again");
    refusalsExpected = false;
    log("ask-ui: asked with Enter, the show paused, the answer streamed, a moment link seeked, the show resumed, the list survived a reload");
  } catch (error) {
    problems.push(`Ask tab: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    for (const context of contexts) await context.close().catch(() => {});
    await browser.close().catch(() => {});
    await fixture?.stop().catch(() => {});
  }
  return problems;
}
