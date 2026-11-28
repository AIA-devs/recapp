import { type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { freePort, planLaunch, runReset, startApp } from "../app.js";
import { buildTimeline, type Beat, type Presentation, type Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { Recorder } from "../recorder.js";
import { CLI, E2E_RUNS, ROOT } from "./paths.js";
import { childEnv, RUN_ID, sleep, spawnOwned, signalGroup, stopOwnedProcesses } from "./processes.js";

const DESKTOP = { width: 1440, height: 820 };
const READY_LIMIT_MS = 45_000;
const CONTROL_LIMIT_MS = 40_000;
const START_LIMIT_MS = 20_000;
const SURFACE = '[data-testid="live-surface"]';
const FRAME = '[data-testid="live-embed"]';

interface Demo {
  name: string;
  folder: string;
  show: string;
  select: { label: string } | null;
  field: { label: string; text: string } | null;
}

const DEMOS: Demo[] = [
  { name: "landing", folder: "demo/built/landing", show: "demo/built/landing.show.json", select: { label: "Kind of cleaning" }, field: { label: "Comment", text: "Typed by hand" } },
  { name: "idea-board", folder: "demo/built/idea-board", show: "demo/built/idea-board.show.json", select: null, field: { label: "Your idea", text: "Typed by hand" } },
];

interface Built {
  demo: Demo;
  recap: Recap;
}

interface Seen {
  embed: string | null;
  shown: boolean;
  framed: boolean;
  waiting: boolean;
  ended: string | null;
  mode: string | null;
  iframe: boolean;
  pill: string;
  pillTitle: string;
  frames: number;
  player: string | null;
  time: number;
  cursor: boolean;
}

export interface EmbeddedOptions {
  runDir: string;
  screensDir: string;
  screenshots: string[];
  log: (line: string) => void;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function buildRecap(demo: Demo, home: string, log: (line: string) => void): Promise<Recap> {
  const cwd = join(home, "products", demo.name);
  await mkdir(join(home, "products"), { recursive: true });
  await cp(join(ROOT, demo.folder), cwd, { recursive: true });
  const shown = JSON.parse(await readFile(join(ROOT, demo.show), "utf8")) as { beats: Beat[] };
  const beats: Beat[] = [];
  for (const [index, beat] of shown.beats.entries()) {
    beats.push({ kind: "say", text: `Step ${index + 1}: ${beat.text}.`, action: "", find: "", role: "", query: "", value: "" });
    beats.push({ ...beat, kind: "do" });
  }
  const presentation: Presentation = { points: [{ title: `Using the ${demo.name}`, relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats }] };
  const id = randomBytes(4).toString("hex");
  const dir = join(home, "recaps", id);
  await mkdir(dir, { recursive: true });
  const port = await freePort();
  const run = { kind: "web_app" as const, install: "", start: "node server.js", url: `http://localhost:${port}`, portEnv: "PORT", reset: "node reset.js", notes: "" };
  await runReset(run.reset, cwd, join(dir, "app.log"));
  const app = await startApp(planLaunch(run, port), cwd, join(dir, "app.log"));
  const snapshots: Snapshot[] = [];
  const failures: Recap["failures"] = [];
  const recorder = await Recorder.open(join(dir, "snapshots"), app.url, [run.url]);
  try {
    for (const [beatIndex, beat] of beats.entries()) {
      if (beat.kind !== "do") continue;
      try {
        snapshots.push(await recorder.run(0, beatIndex, beat, app.url));
      } catch (error) {
        failures.push({ pointIndex: 0, beatIndex, message: message(error) });
      }
    }
  } finally {
    await recorder.close();
    await app.stop();
  }
  await runReset(run.reset, cwd, join(dir, "app.log"));
  const now = new Date().toISOString();
  const recap: Recap = {
    id,
    createdAt: now,
    session: { agent: "claude-code", sessionId: `e2e-embedded-${demo.name}`, cwd },
    options: { model: null, language: null, reset: true },
    stages: ["brief", "script", "visuals", "app", "snapshots", "narration"].map((name) => ({ name, status: "done", note: null, error: null, startedAt: now, finishedAt: now })) as Recap["stages"],
    requests: [],
    brief: { title: `The ${demo.name} demo`, summary: "", items: [], decisions: [], run, demo: [], questions: [], risks: [] },
    copyId: null,
    presentation,
    product: { command: run.start, url: run.url, portEnv: run.portEnv, port, ownerChecked: true },
    snapshots,
    failures,
    timeline: buildTimeline(presentation, snapshots, failures),
  };
  await writeFile(join(dir, "recap.json"), JSON.stringify(recap, null, 2));
  log(`embedded: recorded the ${demo.name} show, ${snapshots.length} snapshots${failures.length > 0 ? `, ${failures.length} steps failed` : ""}`);
  return recap;
}

class Recapp {
  private constructor(
    readonly port: number,
    readonly child: ChildProcess,
  ) {}

  static async start(home: string, logPath: string, extra: Record<string, string> = {}, onPort: number | null = null): Promise<Recapp> {
    const port = onPort ?? (await freePort());
    const output = openSync(logPath, "a");
    let child: ChildProcess;
    try {
      child = spawnOwned(process.execPath, [CLI, "serve"], { cwd: home, env: childEnv({ RECAPP_HOME: home, RECAPP_PORT: String(port), RECAPP_HOST: "127.0.0.1", RECAPP_VOICE: "off", ...extra }), stdio: ["ignore", output, output] });
    } finally {
      closeSync(output);
    }
    const deadline = Date.now() + START_LIMIT_MS;
    while (Date.now() < deadline) {
      const health = await fetch(`http://127.0.0.1:${port}/api/health`)
        .then((response) => response.json() as Promise<{ pid?: number }>)
        .catch(() => null);
      if (health?.pid === child.pid) return new Recapp(port, child);
      await sleep(200);
    }
    signalGroup(child.pid, "SIGTERM");
    throw new Error(`RECAPP did not answer on port ${port} within ${START_LIMIT_MS / 1000} s`);
  }

  url(path: string): string {
    return `http://127.0.0.1:${this.port}${path}`;
  }

  async stop(): Promise<void> {
    if (this.child.exitCode !== null) return;
    const exited = new Promise<void>((resolve) => this.child.once("exit", () => resolve()));
    signalGroup(this.child.pid, "SIGTERM");
    await Promise.race([exited, sleep(10_000)]);
    if (this.child.exitCode === null) signalGroup(this.child.pid, "SIGKILL");
  }
}

function look(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const surface = document.querySelector<HTMLElement>('[data-testid="live-surface"]');
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const pill = document.querySelector<HTMLElement>('[data-testid="live-pill"]');
    return {
      embed: surface?.dataset.embed ?? null,
      shown: surface?.dataset.shown === "frame",
      framed: surface?.dataset.framed === "true",
      waiting: surface?.dataset.embedWaiting === "true",
      ended: document.querySelector('[data-testid="live-embed-ended"] span')?.textContent ?? null,
      mode: surface?.dataset.mode ?? null,
      iframe: document.querySelector('[data-testid="live-embed"]') !== null,
      pill: pill?.textContent ?? "",
      pillTitle: pill?.getAttribute("title") ?? "",
      frames: Number(document.querySelector<HTMLElement>('[data-testid="live-frame"]')?.dataset.frames ?? "0"),
      player: player?.dataset.status ?? null,
      time: Number(player?.dataset.time ?? "0"),
      cursor: document.querySelector('[data-testid="live-drawn-cursor"]') !== null,
    };
  });
}

async function until(page: Page, limitMs: number, done: (seen: Seen) => boolean): Promise<Seen | null> {
  const deadline = Date.now() + limitMs;
  while (Date.now() < deadline) {
    const seen = await look(page);
    if (done(seen)) return seen;
    await sleep(60);
  }
  return null;
}

async function seek(page: Page, time: number, duration: number): Promise<void> {
  const box = await page.locator('[data-testid="timeline"]').boundingBox();
  if (!box) throw new Error("The timeline is not on the page");
  await page.mouse.click(box.x + box.width * Math.min(0.999, time / duration), box.y + box.height / 2);
}

async function clickStage(page: Page, share = 0.3): Promise<void> {
  const box = await page.locator(SURFACE).boundingBox();
  if (!box) throw new Error("The stage is not on the page");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * share);
}

function doSegments(recap: Recap): { start: number; end: number }[] {
  return (recap.timeline?.segments ?? []).filter((segment) => segment.kind === "do").map((segment) => ({ start: segment.start, end: segment.end }));
}

async function pause(page: Page): Promise<void> {
  if ((await look(page)).player === "playing") await page.click('[data-testid="play"]');
}

async function checkDemo(browser: Browser, recapp: Recapp, built: Built, options: EmbeddedOptions, problems: string[]): Promise<void> {
  const { demo, recap } = built;
  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(`${demo.name}: ${problem}`);
    return ok;
  };
  const log = (line: string) => options.log(`embedded ${demo.name}: ${line}`);
  const duration = recap.timeline?.duration ?? 0;
  const acting = doSegments(recap);
  const pageUrl = recapp.url(`/r/${recap.id}`);
  const shoot = async (page: Page, name: string): Promise<void> => {
    const path = join(options.screensDir, `embedded-${demo.name}-${name}.png`);
    await page.screenshot({ path });
    options.screenshots.push(path);
  };

  const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    const opened = Date.now();
    await page.goto(pageUrl, { waitUntil: "load" });
    const ready = await until(page, READY_LIMIT_MS, (seen) => seen.shown);
    if (!expect(ready !== null, `the real page did not come on the stage within ${READY_LIMIT_MS / 1000} s of opening the recap: ${JSON.stringify(await look(page))}`)) return;
    log(`the real page is on the stage ${Date.now() - opened} ms after opening, without a click`);

    await page.click('[data-testid="play"]');
    let left = 0;
    let cursorSeen = false;
    let failedStep = "";
    const last = acting[acting.length - 1];
    const end = (last?.end ?? duration) + 1500;
    const deadline = Date.now() + duration + 30_000;
    while (Date.now() < deadline) {
      const seen = await look(page);
      if (seen.time >= end || seen.player === "ended") break;
      if (/did not work/.test(seen.pill)) failedStep = seen.pillTitle;
      if (!seen.shown && seen.player === "playing") left++;
      if (seen.cursor && acting.some((segment) => seen.time >= segment.start && seen.time < segment.end)) cursorSeen = true;
      await sleep(80);
    }
    expect(failedStep === "", `a step of the show did not work on the real page: ${failedStep}`);
    expect(left <= 3, `while the show played the stage left the real page for the recording ${left} times`);
    expect(cursorSeen, "no drawn cursor was seen over the real page while the show acted");
    await shoot(page, "played");
    log(`the show played on the real page to its end${cursorSeen ? " with the drawn cursor" : ""}`);

    const target = acting[Math.max(0, acting.length - 3)];
    await seek(page, (target?.start ?? 0) - 400, duration);
    await pause(page);
    const again = await until(page, READY_LIMIT_MS, (seen) => seen.shown);
    expect(again !== null, "after seeking back the real page did not come back in step");
    if (demo.select || demo.field) {
      const frame = page.frameLocator(FRAME);
      const label = demo.select?.label ?? demo.field?.label ?? "";
      const control = frame.getByLabel(label).first();
      await control.scrollIntoViewIfNeeded().catch(() => undefined);
      await sleep(200);
      const box = await control.boundingBox().catch(() => null);
      if (expect(box !== null, `the field "${label}" is not on the real page to try it by hand`) && box) {
        await page.mouse.click(box.x + Math.min(40, box.width / 2), box.y + box.height / 2);
        const taken = await until(page, 2000, (seen) => seen.framed);
        if (!expect(taken !== null && taken.player !== "playing", `a click into the real page did not give it to the viewer and pause the show: ${JSON.stringify(await look(page))}`)) return;
        if (demo.select) {
          const before = await control.inputValue();
          const index = await control.evaluate((select) => (select as unknown as { selectedIndex: number }).selectedIndex);
          await page.keyboard.press(index > 0 ? "ArrowUp" : "ArrowDown");
          await page.keyboard.press("Enter");
          await sleep(200);
          const after = await control.inputValue();
          expect(after !== before, `the native list "${label}" did not change by hand: it still holds "${after}"`);
          log(`a click gave the real page to the viewer, and the native list went from "${before}" to "${after}"`);
        } else if (demo.field) {
          await page.keyboard.type(demo.field.text);
          const typed = await control.inputValue();
          expect(typed.includes(demo.field.text), `typing by hand into "${label}" left "${typed}"`);
          log(`a click gave the real page to the viewer, and typing by hand reached "${label}"`);
        }
        await shoot(page, "by-hand");
        await page.click('[data-testid="back-to-show"]');
        const back = await until(page, 2000, (seen) => !seen.framed && seen.player === "playing");
        expect(back !== null, `"Back to the show" did not go back to the show: ${JSON.stringify(await look(page))}`);
        const inStep = await until(page, READY_LIMIT_MS, (seen) => seen.shown);
        expect(inStep !== null, "after the viewer changed the real page and went back, it did not come back in step with the show");
        log("Back went to the show, and the real page came back in step");
      }
    }

    await page.click('[data-testid="play"]').catch(() => undefined);
    const lateAt = acting[acting.length - 2]?.end ?? duration / 2;
    await seek(page, lateAt + 300, duration);
    await until(page, READY_LIMIT_MS, (seen) => seen.shown);
    await seek(page, (acting[1]?.start ?? 0) - 300, duration);
    const sought = Date.now();
    await clickStage(page);
    const handed = await until(page, CONTROL_LIMIT_MS, (seen) => seen.framed || seen.ended !== null);
    expect(handed?.framed === true, `after seeking back, so the product restarted under the frame, a click did not give the real page within ${CONTROL_LIMIT_MS / 1000} s: ${JSON.stringify(await look(page))}`);
    if (handed?.framed) log(`a seek back restarted the product under the frame, and a click at once gave the real page in ${Date.now() - sought} ms`);
    await page.click('[data-testid="back-to-show"]').catch(() => undefined);
  } finally {
    await context.close();
  }

  await fetch(recapp.url(`/api/recaps/${recap.id}/live/sleep`), { method: "POST" }).catch(() => null);
  const early = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
  try {
    const fresh = await early.newPage();
    await fresh.goto(`${pageUrl}?t=${Math.round((acting[2]?.start ?? 0) - 500)}`, { waitUntil: "load" });
    await fresh.waitForSelector(SURFACE, { timeout: 20_000 });
    const clicked = Date.now();
    await clickStage(fresh);
    const waited = await look(fresh);
    const handed = await until(fresh, CONTROL_LIMIT_MS + 20_000, (seen) => seen.framed || seen.ended !== null);
    expect(handed?.framed === true, `a click right after the page opened, on a sleeping live page, did not give the real page: ${JSON.stringify(await look(fresh))}`);
    if (handed?.framed) log(`a click right after opening ${waited.waiting ? "waited with the banner and " : ""}gave the real page in ${Date.now() - clicked} ms`);
  } finally {
    await early.close();
  }

  const broken = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
  try {
    const status = (await (await fetch(recapp.url(`/api/recaps/${recap.id}/live`))).json()) as { embed?: { port: number } };
    const port = status.embed?.port;
    if (expect(port !== undefined, `the live status has no frame address: ${JSON.stringify(status)}`) && port !== undefined) {
      const failing = await broken.newPage();
      await failing.route(`http://127.0.0.1:${port}/**`, (route) => route.fulfill({ status: 502, contentType: "text/plain", body: "The product did not answer" }));
      await failing.goto(pageUrl, { waitUntil: "load" });
      await failing.waitForSelector(SURFACE, { timeout: 20_000 });
      await sleep(300);
      await clickStage(failing);
      const ended = await until(failing, CONTROL_LIMIT_MS, (seen) => seen.ended !== null);
      expect(ended !== null && /without RECAPP's driver/.test(ended.ended ?? ""), `with the product's address answering 502 the wait did not end with the reason: ${JSON.stringify(await look(failing))}`);
      expect(ended !== null && /cannot be shown live/.test(ended.pill), `with the product's address answering 502 the stage does not say it shows the recording: ${ended?.pill}`);
      await shoot(failing, "fallback");
      await clickStage(failing, 0.5);
      const retried = await until(failing, CONTROL_LIMIT_MS, (seen) => /open it the other way/.test(seen.ended ?? ""));
      expect(retried !== null, `a click on the failed frame did not try it again and then offer the other way: ${JSON.stringify(await look(failing))}`);
      await clickStage(failing, 0.5);
      const streamed = await until(failing, CONTROL_LIMIT_MS + 60_000, (seen) => seen.mode === "live" && seen.frames > 0);
      expect(streamed !== null, `after the frame failed again, a click did not open the live page the other way: ${JSON.stringify(await look(failing))}`);
      if (ended && retried && streamed) log("with the product's address answering 502 the wait ended with the reason and Back, a click tried the frame again, and the next click opened the live page the other way");
    }
  } finally {
    await broken.close();
  }

  expect(errors.length === 0, `the recap page threw: ${errors.slice(0, 3).join(" | ")}`);
}

async function checkRestart(browser: Browser, home: string, runDir: string, built: Built, options: EmbeddedOptions): Promise<string[]> {
  const problems: string[] = [];
  const { recap, demo } = built;
  let recapp = await Recapp.start(home, join(runDir, "recapp-restart-1.log"));
  const port = recapp.port;
  let starts = 1;
  const restart = async (): Promise<void> => {
    await recapp.stop();
    await sleep(1500);
    recapp = await Recapp.start(home, join(runDir, `recapp-restart-${++starts}.log`), {}, port);
  };
  try {
    for (const playing of [false, true]) {
      const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
      try {
        const page = await context.newPage();
        await page.goto(recapp.url(`/r/${recap.id}?t=${Math.round((doSegments(recap)[2]?.start ?? 0) - 500)}`), { waitUntil: "load" });
        const ready = await until(page, READY_LIMIT_MS, (seen) => seen.shown);
        if (!ready) {
          problems.push(`before the restart the real page did not come on the stage: ${JSON.stringify(await look(page))}`);
          continue;
        }
        const before = await page.locator(FRAME).getAttribute("src");
        if (playing) await page.click('[data-testid="play"]');
        await restart();
        const back = Date.now();
        if (playing) {
          const shown = await until(page, READY_LIMIT_MS, (seen) => seen.shown);
          if (!shown) {
            problems.push(`after RECAPP was stopped and started under the page with the show playing, the real page did not come back: ${JSON.stringify(await look(page))}`);
            continue;
          }
          options.log(`embedded ${demo.name}: RECAPP was stopped and started under the playing show, and the real page was back ${Date.now() - back} ms later`);
        } else {
          await sleep(1000);
        }
        const clicked = Date.now();
        await clickStage(page);
        const taken = await until(page, CONTROL_LIMIT_MS, (seen) => seen.framed || seen.ended !== null);
        const after = await page.locator(FRAME).getAttribute("src");
        if (taken?.framed !== true) problems.push(`after RECAPP was stopped and started under the page${playing ? " with the show playing" : ""}, a click did not give the real page: ${JSON.stringify(await look(page))}`);
        else options.log(`embedded ${demo.name}: after a restart of RECAPP${playing ? " under the playing show" : ""} a click gave the real page in ${Date.now() - clicked} ms, the frame moved from ${before} to ${after}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await recapp.stop();
  }
  return problems.map((problem) => `${demo.name}: ${problem}`);
}

async function checkSwitchedOff(browser: Browser, recapp: Recapp, built: Built, options: EmbeddedOptions): Promise<string[]> {
  const problems: string[] = [];
  const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
  try {
    const page = await context.newPage();
    await page.goto(recapp.url(`/r/${built.recap.id}`), { waitUntil: "load" });
    await page.waitForSelector(SURFACE, { timeout: 20_000 });
    const settled = await until(page, READY_LIMIT_MS, (seen) => /Live ready/.test(seen.pill));
    const seen = settled ?? (await look(page));
    if (seen.iframe) problems.push("with embedding switched off the stage still has a frame element");
    if (/Recording|cannot be shown/.test(seen.pill)) problems.push(`with embedding switched off the stage still speaks of embedding: "${seen.pill}"`);
    await clickStage(page, 0.5);
    const streamed = await until(page, READY_LIMIT_MS + 60_000, (state) => state.mode === "live" && state.frames > 0);
    if (!streamed) problems.push(`with embedding switched off a click did not open the live page: ${JSON.stringify(await look(page))}`);
    if (problems.length === 0) options.log("embedded: with embedding switched off there is no frame and no note, and a click opens the live page the other way");
  } finally {
    await context.close();
  }
  return problems.map((problem) => `${built.demo.name}: ${problem}`);
}

export async function checkEmbeddedStage(options: EmbeddedOptions): Promise<string[]> {
  const home = join(options.runDir, "embedded-home");
  await mkdir(options.screensDir, { recursive: true });
  const problems: string[] = [];
  const built: Built[] = [];
  for (const demo of DEMOS) {
    try {
      built.push({ demo, recap: await buildRecap(demo, home, options.log) });
    } catch (error) {
      problems.push(`${demo.name}: the show could not be recorded: ${message(error)}`);
    }
  }
  if (built.length === 0) return problems;
  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  try {
    let recapp = await Recapp.start(home, join(options.runDir, "recapp-embedded.log"));
    try {
      for (const one of built) await checkDemo(browser, recapp, one, options, problems).catch((error: unknown) => problems.push(`${one.demo.name}: ${message(error)}`));
    } finally {
      await recapp.stop();
    }
    const first = built[0];
    if (first) {
      problems.push(...(await checkRestart(browser, home, options.runDir, first, options).catch((error: unknown) => [`${first.demo.name}: ${message(error)}`])));
      recapp = await Recapp.start(home, join(options.runDir, "recapp-embedded-off.log"), { RECAPP_EMBED: "off" });
      try {
        problems.push(...(await checkSwitchedOff(browser, recapp, first, options).catch((error: unknown) => [`${first.demo.name}: ${message(error)}`])));
      } finally {
        await recapp.stop();
      }
    }
  } finally {
    await browser.close();
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const runDir = join(E2E_RUNS, `embedded-${RUN_ID}`);
  const screensDir = join(runDir, "screens");
  await mkdir(runDir, { recursive: true });
  const screenshots: string[] = [];
  const started = Date.now();
  const problems = await checkEmbeddedStage({ runDir, screensDir, screenshots, log: (line) => console.log(`${Math.round((Date.now() - started) / 1000)}s ${line}`) }).catch((error: unknown) => [message(error)]);
  for (const found of await stopOwnedProcesses()) problems.push(`A process this run started was still running at the end: ${found.pid} ${found.command}`);
  console.log(problems.length === 0 ? `EMBEDDED STAGE E2E PASSED in ${Math.round((Date.now() - started) / 1000)} s (${runDir})` : `EMBEDDED STAGE E2E FAILED:\n${problems.map((problem) => `- ${problem}`).join("\n")}\n(${runDir})`);
  process.exitCode = problems.length === 0 ? 0 : 1;
}
