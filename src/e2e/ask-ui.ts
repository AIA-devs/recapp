import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import type { Question } from "../ask/types.js";
import { momentOf } from "../conversation/moment.js";
import { frameAt, showOf } from "../player/frame.js";
import type { Recap } from "../recap.js";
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
  await page.click('[data-testid="tab-ask"]');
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

class FixtureServer {
  private readonly streams = new Set<ServerResponse>();

  private constructor(
    private readonly server: Server,
    readonly origin: string,
  ) {}

  static async start(target: string, recap: Recap, questions: Question[]): Promise<FixtureServer> {
    const prefix = `/api/recaps/${recap.id}`;
    const picture = recap.snapshots[recap.snapshots.length - 1]?.file ?? null;
    let fixture: FixtureServer | null = null;
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      const path = new URL(req.url ?? "/", "http://fixture.local").pathname;
      if (path === `${prefix}/events`) {
        res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" });
        res.write("retry: 2000\n\n");
        for (const question of questions) res.write(`event: question\ndata: ${JSON.stringify(question)}\n\n`);
        fixture?.streams.add(res);
        res.on("close", () => fixture?.streams.delete(res));
        return;
      }
      if (path === `${prefix}/questions`) {
        req.resume();
        const refused = req.method === "POST";
        res.writeHead(refused ? 429 : 200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(refused ? { error: FIXTURE_REFUSAL } : questions));
        return;
      }
      const source = path.startsWith(`${prefix}/answers/`) ? (picture ? `${prefix}/snapshots/${picture}` : null) : `${path}${new URL(req.url ?? "/", "http://fixture.local").search}`;
      if (source === null || req.method !== "GET") {
        res.writeHead(404, { "content-type": "application/json" });
        res.end('{"error":"Not in the fixture"}');
        return;
      }
      void fetch(`${target}${source}`)
        .then(async (response) => {
          const type = response.headers.get("content-type") ?? "application/octet-stream";
          res.writeHead(response.status, { "content-type": type, "cache-control": "no-store" });
          res.end(Buffer.from(await response.arrayBuffer()));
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
    fixture = new FixtureServer(server, `http://127.0.0.1:${port}`);
    return fixture;
  }

  drop(): number {
    const dropped = this.streams.size;
    for (const res of this.streams) res.end();
    this.streams.clear();
    return dropped;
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
    const desktop = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
    const phone = await browser.newContext({ viewport: PHONE, colorScheme: "light", hasTouch: true, isMobile: true });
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
    await page.keyboard.type("k");
    await page.keyboard.press("Space");
    await page.waitForTimeout(600);
    const typed = await page.locator(FIELD).inputValue();
    const afterTyping = await playerState(page);
    expect(typed === "k ", `Typing "k" and a space into the question field left "${typed}" in it`);
    expect(afterTyping.status !== "playing", `Typing "k" and a space into the question field started the show: it is ${afterTyping.status}`);
    await page.locator(FIELD).fill("");

    await page.click('[data-testid="play"]');
    await page.waitForTimeout(1500);
    const playing = await playerState(page);
    expect(playing.status === "playing", `The show did not play before the question was asked: it is ${playing.status}`);
    await page.click(FIELD);
    await page.keyboard.type(WHERE_QUESTION);
    const typedWhilePlaying = await playerState(page);
    const askedAround = typedWhilePlaying.time;
    expect(typedWhilePlaying.status === "playing", `Typing the question into the field changed the show: it is ${typedWhilePlaying.status}`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const paused = await playerState(page);
    const leftInField = await page.locator(FIELD).inputValue();
    expect(paused.status === "paused" || paused.status === "waiting", `Asking did not pause the show: it is ${paused.status}`);
    await page.waitForTimeout(600);
    const later = await playerState(page);
    expect(later.status !== "playing" && Math.abs(later.time - paused.time) < 1, `The show kept moving after the question was asked: ${clockText(paused.time)}, then ${clockText(later.time)}`);
    expect(leftInField === "", `After Enter the question is still in the field: "${short(leftInField)}"`);

    const card = page.locator(NEWEST);
    await card.waitFor({ timeout: 10_000 });
    const questionText = (await card.locator('[data-testid="question-text"]').textContent()) ?? "";
    if (!expect(questionText === WHERE_QUESTION, `The newest question in the list reads "${short(questionText)}", not the one sent with Enter`)) return problems;
    const id = (await card.getAttribute("data-id")) ?? "";
    const askedAt = Number(await card.locator('[data-testid="question-moment"]').getAttribute("data-time"));
    expect(Math.abs(askedAt - askedAround) < 1500, `The question was sent with the moment ${clockText(askedAt)}, but the show was at ${clockText(askedAround)}`);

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

    const links = card.locator('[data-testid="moment-link"]');
    const linkCount = await links.count();
    if (expect(linkCount > 0, `The answer to "${WHERE_QUESTION}" has no moment link: "${short(answer)}"`)) {
      const link = links.first();
      const target = Number(await link.getAttribute("data-time"));
      const now = (await playerState(page)).time;
      if (Math.abs(now - target) < 2000) await seekOnTimeline(page, target < duration / 2 ? duration * 0.95 : duration * 0.05, duration);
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

    const resume = page.locator('[data-testid="ask-resume"]');
    if (expect(await resume.isVisible(), "There is no control to go back to the show while the question is answered")) {
      const label = (await resume.textContent()) ?? "";
      expect(label.includes(clockText(askedAt)), `The control to go back reads "${label}", not the moment ${clockText(askedAt)} the question was asked at`);
      await resume.click();
      await page.waitForTimeout(700);
      const resumed = await playerState(page);
      expect(resumed.status === "playing", `Going back to the show did not play it: it is ${resumed.status}`);
      expect(resumed.time >= askedAt && resumed.time < askedAt + 2500, `Going back to the show went on at ${clockText(resumed.time)}, not from ${clockText(askedAt)}`);
      expect(!(await resume.isVisible()), "The control to go back to the show stays after the show plays again");
      await page.click('[data-testid="play"]');
    }

    await page.reload({ waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await page.click('[data-testid="tab-ask"]');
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
    await page.click('[data-testid="tab-ask"]');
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
    await page.locator(FIELD).fill("One question too many?");
    await page.locator(FIELD).press("Enter");
    const refusal = await page
      .locator('[data-testid="ask-error"]')
      .waitFor({ timeout: 10_000 })
      .then(() => page.locator('[data-testid="ask-error"]').textContent())
      .catch(() => null);
    expect(refusal === FIXTURE_REFUSAL, `When RECAPP refuses a question with 429 the tab says "${short(refusal ?? "nothing")}"`);
    expect((await page.locator(FIELD).inputValue()) === "One question too many?", "A refused question was taken out of the field");
    const dropped = fixture.drop();
    const lost = await page
      .locator('[data-testid="ask"][data-connection="lost"]')
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    expect(dropped > 0 && lost, `When the event stream is closed the tab does not say the connection dropped (${dropped} streams closed)`);
    const back = await page
      .locator('[data-testid="ask"][data-connection="open"]')
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    const listedAgain = await page.locator('[data-testid="question"]').count();
    expect(back && listedAgain === listed.length + 1, `After the event stream came back the tab is ${back ? "open" : "not open"} with ${listedAgain} questions instead of ${listed.length + 1}`);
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
