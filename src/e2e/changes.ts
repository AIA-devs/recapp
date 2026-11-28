import { microphoneOff, openPanel } from "./panel.js";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from "playwright";
import type { Moment, Question } from "../ask/types.js";
import { PROMPT_MARK } from "../agents/mark.js";
import { CONFIRM_HERE } from "../changes/routes.js";
import { markedProcesses, markOf } from "../changes/processes.js";
import type { ChangeRequest, WorkRun } from "../changes/types.js";
import { momentOf } from "../conversation/moment.js";
import { frameAt, showOf } from "../player/frame.js";
import type { Recap } from "../recap.js";
import { looksEnglish } from "./checks.js";
import { WORK } from "./paths.js";
import { childEnv, runProcess, sleep } from "./processes.js";

const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const ANSWER_TIMEOUT_MS = 4 * 60_000;
const WORK_TIMEOUT_MS = 15 * 60_000;
const RECAP_TIMEOUT_MS = 15 * 60_000;
const CHOOSE_TIMEOUT_MS = 5 * 60_000;
const READY = '[data-testid="player"]:not([data-status="loading"])';
const RESTORE_FILE = join(WORK, "changes-restore.json");
const QUESTION = "Honestly the purple Post idea button doesn't fit the rest of our colours. Could it be green instead?";
const EDITED = "Make the Post idea button green instead of purple: a clear green such as #16a34a, with white text. Leave the other buttons as they are.";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const GREEN_NAME = /\b(?:[a-z]*green|lime|emerald)\b/i;

export interface ChangesCheck {
  base: string;
  home: string;
  recap: Recap;
  cwd: string;
  screensDir: string;
  screenshots: string[];
  newRecap: boolean;
  log(line: string): void;
}

interface FolderState {
  cwd: string;
  status: string;
  head: string;
  branch: string;
  stash: string;
  files: Record<string, string>;
  ignored: Record<string, string>;
}

const ALLOWED_FILES = new Set(["public/styles.css", "public/index.html"]);

function short(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 200 ? `${line.slice(0, 197)}...` : line;
}

function seconds(ms: number): string {
  return `${Math.round(ms / 1000)} s`;
}

async function git(cwd: string, args: string[]): Promise<string> {
  const output = await runProcess("git", args, { cwd, env: childEnv(), timeoutMs: 30_000 });
  if (output.code !== 0) throw new Error(`git ${args.join(" ")} failed in ${cwd}: ${(output.stderr || output.stdout).trim()}`);
  return output.stdout;
}

async function contents(cwd: string, names: string[]): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const name of [...names].sort()) {
    if (name.startsWith("node_modules/")) continue;
    const content = await readFile(join(cwd, name)).catch(() => null);
    if (content) found[name] = content.toString("base64");
  }
  return found;
}

async function folderState(cwd: string): Promise<FolderState> {
  const status = (await git(cwd, ["status", "--porcelain", "--untracked-files=all", "--ignored"])).trim();
  const head = (await git(cwd, ["rev-parse", "HEAD"])).trim();
  const branch = (await git(cwd, ["branch", "--show-current"])).trim();
  const stash = (await git(cwd, ["stash", "list"])).trim();
  const names = (await git(cwd, ["ls-files", "--cached", "--others", "--exclude-standard"])).split("\n").filter(Boolean);
  const ignoredNames = (await git(cwd, ["ls-files", "--others", "--ignored", "--exclude-standard"])).split("\n").filter(Boolean);
  return { cwd, status, head, branch, stash, files: await contents(cwd, names), ignored: await contents(cwd, ignoredNames) };
}

function sameFolder(a: FolderState, b: FolderState): boolean {
  return a.status === b.status && a.head === b.head && a.branch === b.branch && a.stash === b.stash && JSON.stringify(a.files) === JSON.stringify(b.files) && JSON.stringify(a.ignored) === JSON.stringify(b.ignored);
}

function folderDifference(a: FolderState, b: FolderState): string {
  const parts: string[] = [];
  if (a.head !== b.head) parts.push(`HEAD moved from ${a.head.slice(0, 8)} to ${b.head.slice(0, 8)}`);
  if (a.branch !== b.branch) parts.push(`the branch changed from ${a.branch} to ${b.branch}`);
  if (a.stash !== b.stash) parts.push(`the stash changed: ${b.stash || "(empty)"}`);
  const names = (x: Record<string, string>, y: Record<string, string>) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((name) => x[name] !== y[name]);
  const files = names(a.files, b.files);
  const ignored = names(a.ignored, b.ignored);
  if (files.length > 0) parts.push(`files changed: ${files.join(", ")}`);
  if (ignored.length > 0) parts.push(`ignored files changed: ${ignored.join(", ")}`);
  return parts.join("; ") || "nothing";
}

async function restoreFolder(state: FolderState): Promise<string[]> {
  const now = await folderState(state.cwd);
  const touched: string[] = [];
  const kept = { ...state.files, ...state.ignored };
  for (const name of [...Object.keys(now.files), ...Object.keys(now.ignored)]) {
    if (kept[name] === undefined) {
      await rm(join(state.cwd, name), { force: true });
      touched.push(name);
    }
  }
  for (const [name, content] of Object.entries(kept)) {
    if ((now.files[name] ?? now.ignored[name]) === content) continue;
    await mkdir(dirname(join(state.cwd, name)), { recursive: true });
    await writeFile(join(state.cwd, name), Buffer.from(content, "base64"));
    touched.push(name);
  }
  return touched;
}

async function restoreLeftover(log: (line: string) => void): Promise<void> {
  const raw = await readFile(RESTORE_FILE, "utf8").catch(() => null);
  if (raw === null) return;
  const state = JSON.parse(raw) as FolderState;
  const touched = await restoreFolder(state);
  await rm(RESTORE_FILE, { force: true });
  log(`changes: put back ${touched.length} files an interrupted run left changed in ${state.cwd}`);
}

function removedLines(before: FolderState, after: FolderState): { file: string; line: string }[] {
  return addedLines(after, before);
}

function addedLines(before: FolderState, after: FolderState): { file: string; line: string }[] {
  const added: { file: string; line: string }[] = [];
  for (const [file, content] of Object.entries(after.files)) {
    if (before.files[file] === content) continue;
    const old = new Set(Buffer.from(before.files[file] ?? "", "base64").toString("utf8").split("\n"));
    for (const line of Buffer.from(content, "base64").toString("utf8").split("\n")) if (!old.has(line) && line.trim() !== "") added.push({ file, line: line.trim() });
  }
  return added;
}

function greenChannel(red: number, green: number, blue: number): boolean {
  return green > red + 24 && green > blue + 8;
}

export function greenIn(line: string): boolean {
  const code = line.replace(/\/\*.*?\*\//g, "");
  if (GREEN_NAME.test(code)) return true;
  for (const match of code.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const hex = match[1] ?? "";
    const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
    if (greenChannel(parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16))) return true;
  }
  for (const match of code.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi)) {
    if (greenChannel(Number(match[1]), Number(match[2]), Number(match[3]))) return true;
  }
  for (const match of code.matchAll(/hsla?\(\s*(\d+(?:\.\d+)?)/gi)) {
    const hue = Number(match[1]);
    if (hue >= 75 && hue <= 170) return true;
  }
  return false;
}

function boardMoment(recap: Recap): { time: number; at: Moment } {
  const presentation = recap.presentation;
  const timeline = recap.timeline;
  if (!presentation || !timeline) throw new Error("The recap has no show");
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  for (const segment of timeline.segments) {
    if (segment.kind !== "do" || segment.snapshotId === null) continue;
    const time = Math.round(segment.start + (segment.end - segment.start) * 0.95);
    const at = momentOf(show, frameAt(show, time));
    if (at.snapshotId !== null) return { time, at };
  }
  throw new Error("No moment of the show has a snapshot of the product on screen");
}

async function api<T>(base: string, path: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  const response = await fetch(`${base}${path}`, { ...init, signal: AbortSignal.timeout(15_000) });
  const text = await response.text();
  return { status: response.status, body: (text === "" ? null : JSON.parse(text)) as T };
}

async function waitForRecap(base: string, id: string, log: (line: string) => void): Promise<Recap & { status: string }> {
  const deadline = Date.now() + RECAP_TIMEOUT_MS;
  const seen = new Map<string, string>();
  for (;;) {
    const { body: recap } = await api<Recap & { status: string }>(base, `/api/recaps/${id}`);
    for (const stage of recap.stages) {
      const line = `${stage.status}|${stage.note ?? ""}|${stage.error ?? ""}`;
      if (stage.status === "pending" || seen.get(stage.name) === line) continue;
      seen.set(stage.name, line);
      log(`  new recap: ${stage.name.padEnd(9)} ${stage.status}  ${stage.error ?? stage.note ?? ""}`);
    }
    if (recap.status !== "preparing") return recap;
    if (Date.now() > deadline) throw new Error(`The new recap ${id} was not ready within ${RECAP_TIMEOUT_MS / 60_000} minutes`);
    await sleep(2000);
  }
}

async function openTab(page: Page, url: string, tab: string): Promise<void> {
  await page.goto(url, { waitUntil: "load" });
  await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
  await openPanel(page, tab);
}

async function overflows(page: Page): Promise<boolean> {
  return page.locator('[data-testid="review"]').evaluate((dialog) => [...dialog.querySelectorAll<HTMLElement>(".changes-dialog-body, .changes-choice")].some((element) => element.scrollWidth > element.clientWidth + 1));
}

async function inView(locator: Locator): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await locator.page().waitForTimeout(200);
}

export async function checkChanges(check: ChangesCheck): Promise<string[]> {
  const { base, recap, cwd, screensDir, screenshots, log } = check;
  const problems: string[] = [];
  const expect = (ok: boolean, message: string): boolean => {
    if (!ok) problems.push(`Changes: ${message}`);
    return ok;
  };
  const prefix = `/api/recaps/${recap.id}`;
  const url = `${base}/r/${recap.id}`;
  await mkdir(screensDir, { recursive: true });
  await restoreLeftover(log);
  const before = await folderState(cwd);
  await mkdir(WORK, { recursive: true });
  await writeFile(RESTORE_FILE, JSON.stringify(before));

  const shoot = async (page: Page, name: string): Promise<void> => {
    const path = join(screensDir, name);
    await page.screenshot({ path });
    screenshots.push(path);
  };
  const browser: Browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  const contexts: BrowserContext[] = [];
  try {
    const desktop = await microphoneOff(browser.newContext({ viewport: DESKTOP, colorScheme: "light" }));
    const phone = await microphoneOff(browser.newContext({ viewport: PHONE, colorScheme: "light", hasTouch: true, isMobile: true }));
    contexts.push(desktop, phone);
    const page = await desktop.newPage();
    const small = await phone.newPage();
    for (const [target, label] of [
      [page, "desktop"],
      [small, "phone"],
    ] as const) {
      target.on("pageerror", (error) => problems.push(`Changes tab (${label}): page error: ${error.message}`));
      target.on("console", (message) => {
        if (message.type() === "error") problems.push(`Changes tab (${label}): console error: ${message.text()}`);
      });
    }

    const earlier = (await api<ChangeRequest[]>(base, `${prefix}/changes`)).body;
    const { time } = boardMoment(recap);
    const at = `${url}?t=${time}`;
    await openTab(page, at, "ask");
    await page.locator('[data-testid="ask"][data-connection="open"]').waitFor({ timeout: 10_000 });
    await page.click('[data-testid="ask-field"]');
    await page.keyboard.type(QUESTION);
    await page.keyboard.press("Enter");
    const card = page.locator('[data-testid="question"]', { has: page.locator('[data-testid="question-text"]', { hasText: QUESTION }) }).last();
    await card.waitFor({ timeout: 10_000 });
    const questionId = (await card.getAttribute("data-id")) ?? "";
    const asked = Date.now();
    await page.locator(`[data-testid="question"][data-id="${questionId}"]:is([data-status="done"], [data-status="failed"])`).waitFor({ timeout: ANSWER_TIMEOUT_MS });
    const question = (await api<Question[]>(base, `${prefix}/questions`)).body.find((candidate) => candidate.id === questionId);
    log(`changes: "${QUESTION}" ${question?.status ?? "missing"} in ${seconds(Date.now() - asked)}: ${short(question?.answer ?? "")}`);
    if (!question || question.status !== "done") {
      problems.push(`Changes: the question asking for a green button was not answered: ${question?.error ?? "no reason"}`);
      return problems;
    }
    expect(/\bnot(?:ed|e)\b|\brecord|\blist\b|\bchanges tab\b/i.test(question.answer), `the answer does not say the change was noted: "${short(question.answer)}"`);
    expect(looksEnglish(question.answer), `the answer to the English question is not in English: "${short(question.answer)}"`);

    const listed = (await api<ChangeRequest[]>(base, `${prefix}/changes`)).body;
    const added = listed.filter((change) => !earlier.some((old) => old.id === change.id));
    if (!expect(added.length === 1, `asking for a green button noted ${added.length} change requests instead of one: ${JSON.stringify(added.map((change) => change.text))}`)) return problems;
    const noted = added[0] as ChangeRequest;
    log(`changes: noted "${short(noted.text)}" at ${Math.floor(noted.at.time / 1000)} s, picture ${noted.picture ?? "none"}`);
    expect(noted.status === "noted" && noted.questionId === questionId, `the change request is ${noted.status} and from question ${noted.questionId}, not noted from ${questionId}`);
    expect(/green/i.test(noted.text), `the change request does not say green: "${short(noted.text)}"`);
    expect(JSON.stringify(noted.at) === JSON.stringify(question.at), `the change request carries the moment ${JSON.stringify(noted.at)}, not the question's ${JSON.stringify(question.at)}`);
    if (expect(noted.picture !== null, "the change request has no picture of the page")) {
      const picture = await fetch(`${base}${prefix}/answers/${noted.picture}`);
      const bytes = Buffer.from(await picture.arrayBuffer());
      expect(picture.status === 200 && bytes.subarray(0, 4).equals(PNG), `the picture of the change request answered ${picture.status} with ${bytes.length} bytes that are not a PNG`);
    }
    const untouched = await folderState(cwd);
    expect(sameFolder(before, untouched), `the project changed before the change was confirmed: ${folderDifference(before, untouched)}`);
    log(`changes: git status of ${cwd} is the same as before the request${before.status ? `:\n${before.status.replace(/^/gm, "  ")}` : ", clean"}`);

    const key = (await readFile(join(check.home, "viewer-key"), "utf8")).trim();
    const forwarded = await api<{ error?: string }>(base, `${prefix}/changes/send`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9", authorization: `Bearer ${key}` },
      body: JSON.stringify({ ids: [noted.id] }),
    });
    expect(forwarded.status === 403 && forwarded.body.error === CONFIRM_HERE, `confirming through a forwarded request with the viewer key answered ${forwarded.status} "${forwarded.body.error ?? ""}" instead of 403 "${CONFIRM_HERE}"`);
    const stillNoted = (await api<ChangeRequest[]>(base, `${prefix}/changes`)).body.find((change) => change.id === noted.id);
    expect(stillNoted?.status === "noted", `after the forwarded confirmation the request is ${stillNoted?.status}`);
    log(`changes: confirming from a forwarded request with the viewer key answered ${forwarded.status}: ${short(forwarded.body.error ?? "")}`);

    await openPanel(page, "changes");
    const item = page.locator(`[data-testid="change"][data-id="${noted.id}"]`);
    await item.waitFor({ timeout: 10_000 });
    const count = (await page.locator('[data-testid="changes-count"]').textContent().catch(() => null)) ?? "";
    expect(count === String(listed.filter((change) => change.status === "noted").length), `the tab label shows "${count}" waiting`);
    const pictureShown = await item
      .locator('[data-testid="change-picture"]')
      .evaluate((image) => new Promise<boolean>((resolve) => {
        const element = image as HTMLImageElement;
        if (element.complete) resolve(element.naturalWidth > 0);
        else {
          element.addEventListener("load", () => resolve(true), { once: true });
          element.addEventListener("error", () => resolve(false), { once: true });
        }
      }))
      .catch(() => false);
    expect(pictureShown, "the picture of the change request does not show in the tab");
    await inView(item);
    await shoot(page, "changes-01-noted.png");
    await openTab(small, at, "changes");
    const smallItem = small.locator(`[data-testid="change"][data-id="${noted.id}"]`);
    await smallItem.waitFor({ timeout: 10_000 });
    await inView(smallItem);
    await shoot(small, "changes-01-noted-phone.png");
    const fits = await small.evaluate(() => document.documentElement.scrollWidth);
    expect(fits <= PHONE.width, `at ${PHONE.width} px wide the page scrolls sideways to ${fits} px`);

    const moment = item.locator('[data-testid="change-moment"]');
    const target = Number(await moment.getAttribute("data-time"));
    await moment.click();
    await page.waitForTimeout(400);
    const landed = Number(await page.locator('[data-testid="player"]').getAttribute("data-time"));
    expect(Math.abs(landed - target) < 300, `clicking the moment of the change request left the player at ${landed} ms, not ${target}`);
    const backs = page.locator('[data-testid="back-to-show"]:visible');
    const backCount = await backs.count();
    if (expect(backCount === 1, `after a card's moment, ${backCount} "Back to the show" controls are on screen instead of one`)) {
      const inControls = (await page.locator('.controls [data-testid="back-to-show"]:visible').count()) === 1;
      log(`changes: one "Back to the show" control is on screen, ${inControls ? "beside the player's controls" : "in the live frame"}`);
      await shoot(page, "changes-06-back-to-show.png");
      await backs.click();
      await page.locator('[data-testid="player"][data-status="playing"]').waitFor({ timeout: 10_000 }).catch(() => {});
      const resumed = await page.locator('[data-testid="player"]').getAttribute("data-status");
      expect(resumed === "playing", `"Back to the show" after a change's moment left the show ${resumed}`);
      if (resumed === "playing") await page.click('[data-testid="play"]');
    }

    await item.locator('[data-testid="change-edit"]').click();
    await item.locator('[data-testid="change-field"]').fill(EDITED);
    await item.locator('[data-testid="change-save"]').click();
    await item.locator('[data-testid="change-text"]').waitFor({ timeout: 10_000 });
    const shownText = (await item.locator('[data-testid="change-text"]').textContent()) ?? "";
    const stored = (await api<ChangeRequest[]>(base, `${prefix}/changes`)).body.find((change) => change.id === noted.id);
    expect(shownText === EDITED && stored?.text === EDITED, `after editing, the tab shows "${short(shownText)}" and RECAPP keeps "${short(stored?.text ?? "")}"`);

    await page.click('[data-testid="change-add-open"]');
    await page.locator('[data-testid="change-add-field"]').fill("Make the page title a little bigger");
    await page.locator('[data-testid="change-add-field"]').press("Enter");
    const byHand = page.locator('[data-testid="change"]', { hasText: "Make the page title a little bigger" });
    const addedByHand = await byHand
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (expect(addedByHand, "a change added by hand did not appear in the tab")) {
      expect((await byHand.getAttribute("data-status")) === "noted", "a change added by hand is not noted");
      await byHand.locator('[data-testid="change-remove"]').click();
      const gone = await byHand
        .waitFor({ state: "detached", timeout: 10_000 })
        .then(() => true)
        .catch(() => false);
      const kept = (await api<ChangeRequest[]>(base, `${prefix}/changes`)).body.filter((change) => change.status === "noted");
      expect(gone && kept.length === 1 && kept[0]?.id === noted.id, `removing the change added by hand left ${kept.length} noted requests`);
    }
    expect(sameFolder(before, await folderState(cwd)), "the project changed while change requests were added and removed");

    await page.click('[data-testid="changes-review"]');
    const dialog = page.locator('[data-testid="review"]');
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.locator('[data-testid="review-prompt"]').waitFor({ state: "attached", timeout: CHOOSE_TIMEOUT_MS });
    const messages = await dialog.locator('[data-testid="review-message"]').count();
    expect(messages === 1, `the confirmation shows ${messages} messages for one change instead of one`);
    const chosenAgent = (await dialog.locator('[data-testid="review-agent"]').first().textContent()) ?? "";
    log(`changes: the copy chose "${short(chosenAgent)}" for the change: ${short((await dialog.locator('[data-testid="review-reason"]').first().textContent().catch(() => "")) ?? "")}`);
    await dialog.locator('[data-testid="review-message"] summary').first().click();
    const prompt = (await dialog.locator('[data-testid="review-prompt"]').textContent()) ?? "";
    const settings = (await api<{ mode: string; summary: string }>(base, `${prefix}/changes/permissions`)).body;
    const shownMode = (await dialog.locator('[data-testid="review-mode"]').getAttribute("data-mode")) ?? "";
    const modeText = (await dialog.locator('[data-testid="review-mode"]').textContent()) ?? "";
    log(`changes: the confirmation names the mode ${shownMode}: ${short(modeText)}`);
    expect((settings.mode === "auto" || settings.mode === "acceptEdits") && shownMode === settings.mode && modeText.includes(settings.summary), `the confirmation names the mode "${shownMode}" while RECAPP chose "${settings.mode}"`);
    expect(prompt.startsWith(PROMPT_MARK), "the confirmation does not show RECAPP's mark that starts what the agent receives");
    expect(prompt.includes(`<request number="1">\n${EDITED}\n</request>`), `the confirmation does not show the edited request as it goes to the agent: "${short(prompt)}"`);
    expect(!/<request number="2">/.test(prompt), "the confirmation lists more than the one request");
    expect(!(await overflows(page)), "the confirmation is wider than its dialog at 1440 px");
    await shoot(page, "changes-02-confirm.png");
    await small.click('[data-testid="changes-review"]');
    await small.locator('[data-testid="review"]').waitFor({ state: "visible", timeout: 5000 });
    await small.locator('[data-testid="review-prompt"]').waitFor({ state: "attached", timeout: CHOOSE_TIMEOUT_MS });
    await small.waitForTimeout(200);
    expect(!(await overflows(small)), `the confirmation is wider than its dialog at ${PHONE.width} px`);
    await shoot(small, "changes-02-confirm-phone.png");
    const dialogFits = await small.locator('[data-testid="review"]').boundingBox();
    expect(dialogFits !== null && dialogFits.x >= 0 && dialogFits.x + dialogFits.width <= PHONE.width && dialogFits.y >= 0 && dialogFits.y + dialogFits.height <= PHONE.height, `the confirmation does not fit a ${PHONE.width}x${PHONE.height} screen: ${JSON.stringify(dialogFits)}`);
    await small.click('[data-testid="review-cancel"]');
    expect(sameFolder(before, await folderState(cwd)), "the project changed while the confirmation was open");

    const sent = Date.now();
    await dialog.locator('[data-testid="review-send"]').click();
    await dialog.waitFor({ state: "hidden", timeout: 10_000 });
    const workText = page.locator('[data-testid="work"][data-phase="working"] [data-testid="work-text"]');
    const streamed = await workText
      .waitFor({ timeout: WORK_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    if (streamed) {
      const firstText = Date.now();
      log(`changes: the first words of the report arrived ${seconds(firstText - sent)} after the confirmation`);
      await inView(page.locator('[data-testid="work"]'));
      await shoot(page, "changes-03-working.png");
      const smallWork = small.locator('[data-testid="work"]');
      await smallWork.waitFor({ timeout: 10_000 }).catch(() => {});
      await inView(smallWork).catch(() => {});
      await shoot(small, "changes-03-working-phone.png");
      const busy = await page.locator('[data-testid="changes-working"]').isVisible();
      expect(busy, "while the agent works, the tab does not say it is working");
    } else {
      expect(false, "no report of the work appeared in the tab while the agent was working");
    }

    await page.locator(`[data-testid="change"][data-id="${noted.id}"]:is([data-status="done"], [data-status="failed"])`).waitFor({ timeout: WORK_TIMEOUT_MS });
    await page.locator('[data-testid="work"][data-phase="finished"]').waitFor({ timeout: 30_000 });
    const tookMs = Date.now() - sent;
    const record = JSON.parse(await readFile(join(check.home, "recaps", recap.id, "changes.json"), "utf8")) as { runs: WorkRun[] };
    const ran = record.runs[record.runs.length - 1];
    expect(ran?.mode === shownMode, `the agent ran in ${ran?.mode} mode while the confirmation showed ${shownMode}`);
    expect(ran?.prompt === prompt, "what the agent received is not the text the confirmation showed");
    const leftOver = ran ? markedProcesses(markOf(recap.id, ran.id)) : [];
    expect(leftOver.length === 0, `${leftOver.length} processes still carry the mark of the work: ${leftOver.map((found) => found.pid).join(", ")}`);
    log(`changes: the agent ran in ${ran?.mode} mode with exactly the text the confirmation showed, and no process carries its mark`);
    const final = (await api<ChangeRequest[]>(base, `${prefix}/changes`)).body.find((change) => change.id === noted.id);
    const report = ((await page.locator('[data-testid="work-text"]').textContent().catch(() => "")) ?? "").trim();
    const summary = ((await page.locator('[data-testid="work-summary"]').textContent().catch(() => "")) ?? "").trim();
    log(`changes: carrying out the change took ${seconds(tookMs)}, the request is ${final?.status}: ${short(final?.result ?? "")}`);
    log(`  report: ${short(report)}`);
    log(`  summary: ${short(summary)}`);
    expect(final?.status === "done", `the change request ended as ${final?.status}: ${final?.result ?? "no result"}`);
    expect((final?.result ?? "").trim() !== "", "the finished change request has no result");
    expect(report !== "", "the tab shows no report of the work");
    expect(looksEnglish(report), `the report of the work on an English request is not in English: "${short(report)}"`);
    expect(looksEnglish(final?.result ?? ""), `the result of an English request is not in English: "${short(final?.result ?? "")}"`);
    const finished = page.locator(`[data-testid="change"][data-id="${noted.id}"]`);
    expect((await finished.locator('[data-testid="change-result"]').textContent().catch(() => null)) === final?.result, "the tab does not show the result of the finished change request");
    await inView(finished);
    await shoot(page, "changes-04-done.png");
    const smallDone = small.locator(`[data-testid="change"][data-id="${noted.id}"][data-status="done"]`);
    await smallDone.waitFor({ timeout: 15_000 }).catch(() => {});
    await inView(smallDone).catch(() => {});
    await shoot(small, "changes-04-done-phone.png");

    const after = await folderState(cwd);
    const lines = addedLines(before, after);
    const changedFiles = [...new Set(lines.map((line) => line.file))];
    log(`changes: git status of ${cwd} after the work:\n${after.status.replace(/^/gm, "  ")}`);
    log(`changes: lines the agent added:\n${lines.map((line) => `  ${line.file}: ${line.line}`).join("\n") || "  none"}`);
    const removed = removedLines(before, after);
    const outside = [...new Set([...Object.keys(before.files), ...Object.keys(after.files)])].filter((name) => before.files[name] !== after.files[name] && !ALLOWED_FILES.has(name));
    log(`changes: lines the agent removed:\n${removed.map((line) => `  ${line.file}: ${line.line}`).join("\n") || "  none"}`);
    expect(!sameFolder(before, after), "the project did not change after the confirmation");
    expect(before.head === after.head && before.branch === after.branch && before.stash === after.stash, `the work touched git: ${folderDifference(before, after)}`);
    expect(JSON.stringify(before.ignored) === JSON.stringify(after.ignored), `the work changed the product's data or other ignored files: ${folderDifference({ ...before, files: {} }, { ...after, files: {} })}`);
    expect(outside.length === 0, `the work changed files other than the page and its styles: ${outside.join(", ")}`);
    expect(removed.length <= 3, `the work removed ${removed.length} lines, more than a colour change needs`);
    expect(lines.some((line) => /\.(css|html|js)$/.test(line.file) && greenIn(line.line)), `no line the agent added sets a green colour (changed: ${changedFiles.join(", ") || "nothing"})`);
    const diff = await git(cwd, ["diff", "--stat"]);
    log(`changes: git diff --stat:\n${diff.trimEnd().replace(/^/gm, "  ")}`);

    if (check.newRecap) {
      await page.locator('[data-testid="new-recap"]').click();
      const link = page.locator('[data-testid="new-recap-link"]');
      await link.waitFor({ timeout: 30_000 });
      const newId = (await link.getAttribute("data-id")) ?? "";
      const href = (await link.getAttribute("href")) ?? "";
      expect(href === `/r/${newId}`, `the tab links to "${href}" instead of the new recap`);
      const again = await api<{ id?: string }>(base, `${prefix}/changes/recap`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      expect(again.status === 200 && again.body.id === newId, `asking again for the recap of the changes answered ${again.status} with ${again.body.id ?? "no id"}`);
      log(`changes: the new recap ${newId} is being prepared`);
      const startedAt = Date.now();
      const made = await waitForRecap(base, newId, log);
      log(`changes: the new recap is ${made.status} after ${seconds(Date.now() - startedAt)}: ${made.presentation?.points.length ?? 0} points, ${made.snapshots.length} snapshots, "${made.brief?.title ?? ""}"`);
      expect(made.status === "ready", `the new recap is ${made.status}: ${made.stages.find((stage) => stage.status === "failed")?.error ?? ""}`);
      expect(made.snapshots.length > 0, "the new recap has no snapshots");
      log(`changes: the new recap counts as asked: ${made.requests.map((request) => `"${short(request.text)}"`).join(", ")}`);
      expect(made.requests.length === 1 && made.requests[0]?.text === EDITED, `the new recap does not take the confirmed request as the one thing asked: ${made.requests.length} requests`);
      expect(made.scope?.kind === "changes" && made.scope.from === recap.id, "the new recap is not scoped to the changes");
      const worker = final?.agent?.id ?? null;
      expect(worker !== null && made.session.sessionId === worker, `the new recap is of session ${made.session.sessionId}, not of the agent that did the work, ${worker ?? "unknown"}`);
      const told = JSON.stringify([made.brief, made.presentation]);
      if (!/green/i.test(told)) log("changes: warning: the new recap does not mention the green button");
      const greenPoint = Math.max(0, made.presentation?.points.findIndex((point) => /green/i.test(point.title)) ?? 0);
      const shown = made.timeline?.segments.find((segment) => segment.pointIndex === greenPoint && segment.snapshotId !== null) ?? made.timeline?.segments.find((segment) => segment.snapshotId !== null);
      const showAt = shown ? Math.round(shown.start + (shown.end - shown.start) * 0.95) : 0;
      await openTab(page, `${base}/r/${newId}?t=${showAt}`, "changes");
      await page.waitForTimeout(500);
      await shoot(page, "changes-05-new-recap.png");
    }
  } catch (error) {
    problems.push(`Changes: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    for (const context of contexts) await context.close().catch(() => {});
    await browser.close().catch(() => {});
    const touched = await restoreFolder(before).catch((error: unknown) => {
      problems.push(`Changes: could not put the demo thread's folder back: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    });
    if (touched) {
      await rm(RESTORE_FILE, { force: true });
      log(`changes: put the demo thread's folder back as it was (${touched.length} files)`);
    }
  }
  return problems;
}
