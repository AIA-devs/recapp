import { microphoneOff, openPanel } from "./panel.js";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import type { LiveStatus } from "../live/status.js";
import { frameAt, showOf } from "../player/frame.js";
import { resumeMoment } from "../player/resume.js";
import type { Recap } from "../recap.js";
import { countVotes } from "./live.js";
import { assertRunning, childEnv, runProcess, sleep } from "./processes.js";

const DESKTOP = { width: 1440, height: 820 };
const LIVE_LIMIT_MS = 90_000;
const READY = '[data-testid="player"]:not([data-status="loading"])';
const ANY_BACK = '[data-testid="back-to-show"]';

interface Seen {
  framed: boolean;
  player: string;
  time: number;
}

async function look(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    return {
      framed: document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.framed === "true",
      player: player?.dataset.status ?? "",
      time: Number(player?.dataset.time ?? "NaN"),
    };
  });
}

async function liveStatus(liveUrl: string): Promise<LiveStatus> {
  const response = await fetch(liveUrl, { signal: AbortSignal.timeout(10_000) });
  return (await response.json()) as LiveStatus;
}

async function ideas(origin: string): Promise<string> {
  const response = await fetch(`${origin}/api/ideas`, { signal: AbortSignal.timeout(5000) });
  return response.text();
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
    const commands: string[] = [];
    page.on("websocket", (socket) => {
      if (socket.url().endsWith("/live/frame")) socket.on("framereceived", (frame) => commands.push(String(frame.payload)));
    });
    await page.goto(`${pageUrl}?t=${moment}`, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.shown === "frame", null, { timeout: LIVE_LIMIT_MS });
    log("live ask: the real product is on the stage before the question");
    const status = await liveStatus(liveUrl);
    const product = status.embed ? `http://127.0.0.1:${status.embed.port}` : new URL(recap.product?.url ?? recap.brief?.run.url ?? "").origin;
    const untouched = await ideas(product);
    await openPanel(page, "ask");
    await page.locator('[data-testid="ask"][data-connection="open"]').waitFor({ timeout: 15_000 });
    await page.fill('[data-testid="ask-field"]', ASK_QUESTION);
    const asked = Date.now();
    await page.click('[data-testid="ask-send"]');
    await page.locator(QUESTION).waitFor({ timeout: 10_000 });

    const framed = () => page.evaluate(() => ({ framed: document.querySelector<HTMLElement>('[data-testid="live-surface"]')?.dataset.framed === "true", cursor: document.querySelector('[data-testid="live-copy-cursor"]') !== null }));
    let shown = false;
    let cursor = false;
    for (const deadline = Date.now() + ANSWER_LIMIT_MS; Date.now() < deadline; await sleep(100)) {
      assertRunning();
      const seen = await framed();
      cursor ||= seen.cursor;
      const question = await lastQuestion(page);
      if (seen.framed && cursor) {
        shown = true;
        break;
      }
      if (question.status === "done" || question.status === "failed") {
        shown = seen.framed;
        break;
      }
    }
    if (expect(shown, "The copy acted for this tab's question, but the stage did not give it the real page in the frame")) {
      const live = await look(page);
      log(`live ask: the copy took the real page in the frame ${Math.round((Date.now() - asked) / 1000)} s after the question${cursor ? ", and its cursor moved over it" : ""}`);
      expect(cursor, "The copy acted in the frame, but no cursor of the copy was drawn over it");
      expect(live.player === "paused", `While the copy acted the show is ${live.player} instead of paused`);
      await sleep(800);
      const backs = await page.locator(ANY_BACK).count();
      expect(backs === 1, `With the real page up and the Ask tab open there are ${backs} "Back to the show" controls instead of one`);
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
    const acts = commands.filter((payload) => payload.includes('"command":"act"')).length;
    expect(acts > 0, `The copy's actions did not go to the viewer's frame: ${commands.length} commands came over its connection, none of them an action`);
    expect(touched !== untouched, "The copy's actions did not reach the product: its ideas and votes are as they were before the question");
    if (acts > 0) log(`live ask: ${acts} actions of the copy were done in the viewer's frame`);
    if (touched !== untouched) log(`live ask: the product was touched, its votes went from ${countVotes(JSON.parse(untouched))} to ${countVotes(JSON.parse(touched))}`);
    const lastPicture = page.locator('[data-testid="answer-picture"]').last();
    if ((await lastPicture.count()) > 0) {
      await lastPicture.scrollIntoViewIfNeeded();
      await sleep(400);
      await shoot(page, "02-answer-with-live-picture");
    }

    const seen = await look(page);
    const backs = page.locator(ANY_BACK);
    expect((await backs.count()) === 1, `After the answer there are ${await backs.count()} "Back to the show" controls instead of one`);
    if ((await backs.count()) === 1) {
      await backs.click();
      await sleep(600);
      const resumed = await look(page);
      expect(!resumed.framed && resumed.player === "playing", `"Back to the show" after the answer left the stage ${resumed.framed ? "with the real page in the viewer's hands" : "on the show"} and the show ${resumed.player}`);
      const resumeAt = resumeMoment(show, moment);
      expect(resumed.time >= resumeAt - 50 && resumed.time <= resumeAt + 1500, `The show was first left at ${moment} ms for the question and continued at ${resumed.time} ms instead of from the start of its sentence at ${resumeAt} ms`);
      log(`live ask: back from the ${seen.framed ? "live page" : "answer"} to the show, playing from ${resumed.time} ms, where the question first left it`);
    }
    await context.close();
  } catch (error) {
    problems.push(`The check of the copy acting on the live page stopped: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    await browser.close().catch(() => {});
  }
  return problems;
}
