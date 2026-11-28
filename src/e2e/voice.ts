import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { SseReader } from "../ask/events.js";
import type { Question, SpeechEvent } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { FAKE_TRANSCRIPT } from "../voice/fake.js";
import { MAX_RECORDING_BYTES, TRANSCRIPTIONS_PER_MINUTE } from "../voice/routes.js";
import { micProblem, NOTHING_HEARD } from "../voice/view.js";

const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const RATE = 48_000;
const LEAD_MS = 9000;
const SPEECH_MS = 1700;
const ANSWER_TIMEOUT_MS = 4 * 60_000;
const VIEW = '[data-testid="voice-view"]';
const PLAYER = '[data-testid="player"]';
const READY = '[data-testid="player"]:not([data-status="loading"])';

export interface VoiceCheck {
  base: string;
  recap: Recap;
  runDir: string;
  screensDir: string;
  screenshots: string[];
  log: (line: string) => void;
}

export function speechLike(leadMs: number, speechMs: number, tailMs: number): Buffer {
  const total = Math.round(((leadMs + speechMs + tailMs) / 1000) * RATE);
  const audio = Buffer.alloc(44 + total * 2);
  audio.write("RIFF", 0, "latin1");
  audio.writeUInt32LE(36 + total * 2, 4);
  audio.write("WAVEfmt ", 8, "latin1");
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(RATE, 24);
  audio.writeUInt32LE(RATE * 2, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36, "latin1");
  audio.writeUInt32LE(total * 2, 40);
  const from = Math.round((leadMs / 1000) * RATE);
  const length = Math.round((speechMs / 1000) * RATE);
  let phase = 0;
  let seed = 7;
  for (let index = 0; index < length; index++) {
    const time = index / RATE;
    const pitch = 130 + 35 * Math.sin(2 * Math.PI * 1.3 * time);
    phase += (2 * Math.PI * pitch) / RATE;
    let voiced = 0;
    for (let harmonic = 1; harmonic <= 18; harmonic++) {
      const frequency = pitch * harmonic;
      const formant = Math.exp(-((frequency - 650) ** 2) / 180_000) + 0.6 * Math.exp(-((frequency - 1500) ** 2) / 300_000) + 0.25 * Math.exp(-((frequency - 2600) ** 2) / 400_000);
      voiced += formant * Math.sin(phase * harmonic);
    }
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const noise = (seed / 0x7fffffff) * 2 - 1;
    const syllable = 0.35 + 0.65 * Math.abs(Math.sin(2 * Math.PI * 2.6 * time));
    const edge = Math.min(1, index / 480, (length - index) / 480);
    const sample = Math.max(-1, Math.min(1, (voiced * 0.3 + noise * 0.05) * syllable * edge));
    audio.writeInt16LE(Math.round(sample * 30_000), 44 + (from + index) * 2);
  }
  return audio;
}

interface ViewState {
  phase: string;
  mic: string;
  turn: number;
  question: string;
  spoken: number;
  guard: string;
  level: number;
  kind: string;
  text: string;
  status: string;
}

async function viewState(page: Page): Promise<ViewState> {
  return page.locator(VIEW).evaluate((element) => {
    const view = element as HTMLElement;
    const text = view.querySelector<HTMLElement>('[data-testid="voice-text"]');
    return {
      phase: view.dataset.phase ?? "",
      mic: view.dataset.mic ?? "",
      turn: Number(view.dataset.turn ?? "0"),
      question: view.dataset.question ?? "",
      spoken: Number(view.dataset.spoken ?? "0"),
      guard: view.dataset.guard ?? "",
      level: Number(view.dataset.level ?? "0"),
      kind: text?.dataset.kind ?? "",
      text: text?.innerText.trim() ?? "",
      status: view.querySelector<HTMLElement>('[data-testid="voice-status"]')?.innerText.trim() ?? "",
    };
  });
}

async function playerState(page: Page): Promise<{ time: number; status: string }> {
  return page.locator(PLAYER).evaluate((element) => ({ time: Number((element as HTMLElement).dataset.time ?? "NaN"), status: (element as HTMLElement).dataset.status ?? "" }));
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, timeoutMs: number, everyMs = 40): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (done(value)) return value;
    if (Date.now() > deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, everyMs));
  }
}

async function launch(recording: string): Promise<Browser> {
  return chromium.launch({
    headless: true,
    handleSIGINT: false,
    handleSIGTERM: false,
    handleSIGHUP: false,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${recording}%noloop`],
  });
}

interface Listened {
  speech: SpeechEvent[];
  close(): void;
}

async function listen(base: string, recapId: string): Promise<Listened> {
  const controller = new AbortController();
  const response = await fetch(`${base}/api/recaps/${recapId}/events`, { signal: controller.signal });
  const speech: SpeechEvent[] = [];
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  const sse = new SseReader();
  void (async () => {
    try {
      for (;;) {
        const chunk = await reader?.read();
        if (!chunk || chunk.done) return;
        for (const frame of sse.push(chunk.value)) if (frame.event === "speech") speech.push(JSON.parse(frame.data) as SpeechEvent);
      }
    } catch {
      return;
    }
  })();
  return { speech, close: () => controller.abort() };
}

async function questionsOf(base: string, recapId: string): Promise<Question[]> {
  return (await (await fetch(`${base}/api/recaps/${recapId}/questions`)).json()) as Question[];
}

async function checkRoutes(base: string, recapId: string, expect: (ok: boolean, message: string) => boolean): Promise<void> {
  const voice = `${base}/api/recaps/${recapId}/voice`;
  const wav = (bytes: number) => new Blob([new Uint8Array(speechLike(0, 200, 0)).subarray(0, 44), new Uint8Array(Math.max(0, bytes - 44))]);
  const send = (body: Blob, type: string, headers: Record<string, string> = {}) => fetch(`${voice}/transcribe`, { method: "POST", headers: { "content-type": type, ...headers }, body });

  const availability = await fetch(voice);
  const said = (await availability.json().catch(() => null)) as { provider?: unknown; speak?: unknown; transcribe?: unknown } | null;
  expect(availability.status === 200 && said?.provider === "fake" && said.speak === true && said.transcribe === true, `GET /voice answered ${availability.status} ${JSON.stringify(said)} instead of the fake voice`);

  const remote = { "x-forwarded-for": "203.0.113.9" };
  const noKeyGet = await fetch(voice, { headers: remote });
  expect(noKeyGet.status === 403, `GET /voice from another machine without the key answered ${noKeyGet.status} instead of 403`);
  const noKey = await send(wav(4000), "audio/wav", remote);
  expect(noKey.status === 403, `A recording from another machine without the key was answered ${noKey.status} instead of 403`);
  const large = await send(wav(MAX_RECORDING_BYTES + 1), "audio/wav");
  expect(large.status === 413, `A recording of 2 MB and one byte was answered ${large.status} instead of 413`);
  const wrong = await send(wav(4000), "audio/mpeg");
  expect(wrong.status === 415, `A recording sent as audio/mpeg was answered ${wrong.status} instead of 415`);

  const statuses: number[] = [];
  for (let index = 0; index < TRANSCRIPTIONS_PER_MINUTE + 1; index++) {
    const response = await send(wav(4000), "audio/wav");
    statuses.push(response.status);
    if (response.status === 200) {
      const body = (await response.json()) as { text?: unknown; language?: unknown };
      expect(body.text === FAKE_TRANSCRIPT && body.language === "en", `A recording was transcribed as ${JSON.stringify(body)}`);
    }
    if (response.status === 429) break;
  }
  const refusedAt = statuses.indexOf(429);
  expect(
    refusedAt !== -1 && statuses.slice(0, refusedAt).every((status) => status === 200) && statuses.filter((status) => status === 200).length <= TRANSCRIPTIONS_PER_MINUTE,
    `Thirteen recordings in a minute were answered ${statuses.join(" ")}: none was refused with 429 after at most twelve`,
  );
}

export async function checkVoice({ base, recap, runDir, screensDir, screenshots, log }: VoiceCheck): Promise<string[]> {
  const problems: string[] = [];
  const expect = (ok: boolean, message: string): boolean => {
    if (!ok) problems.push(`Voice: ${message}`);
    return ok;
  };
  const url = `${base}/r/${recap.id}`;
  const once = join(runDir, "voice-question.wav");
  const long = join(runDir, "voice-talking.wav");
  await mkdir(screensDir, { recursive: true });
  await writeFile(once, speechLike(LEAD_MS, SPEECH_MS, 1000));
  await writeFile(long, speechLike(LEAD_MS, 40_000, 1000));
  const shoot = async (page: Page, name: string) => {
    const path = join(screensDir, name);
    await page.screenshot({ path });
    screenshots.push(path);
  };
  const watch = (page: Page, where: string) => {
    page.on("pageerror", (error) => problems.push(`Voice: page error (${where}): ${error.message}`));
  };
  const browsers: Browser[] = [];
  const contexts: BrowserContext[] = [];
  const stream = await listen(base, recap.id);

  const conversation = async (viewport: { width: number; height: number }, where: "desktop" | "phone"): Promise<void> => {
    const browser = await launch(once);
    browsers.push(browser);
    const context = await browser.newContext({ viewport, colorScheme: "light", hasTouch: where === "phone", isMobile: where === "phone" });
    contexts.push(context);
    const page = await context.newPage();
    watch(page, where);
    const suffix = where === "phone" ? "-phone" : "";
    const before = (await questionsOf(base, recap.id)).length;
    const heard = stream.speech.length;
    let transcriptions = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/voice/transcribe")) transcriptions++;
    });

    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    if (!expect(await page.locator(VIEW).isVisible(), `(${where}) the side panel does not open on the voice view`)) return;
    expect(!(await page.locator('[data-testid="tab-brief"]').isVisible()), `(${where}) the text tabs show next to the voice view`);
    const listening = await until(
      () => viewState(page),
      (state) => state.mic === "ready",
      8000,
    );
    if (!expect(listening !== null, `(${where}) the microphone did not open: ${JSON.stringify(await viewState(page))}`)) return;
    expect(/^Listening/.test(listening?.status ?? ""), `(${where}) the open microphone says "${listening?.status}" instead of listening`);
    await page.locator('[data-testid="play"]').click();
    await page.locator(`${PLAYER}[data-status="playing"]`).waitFor({ timeout: 5000 });
    await page.locator(VIEW).scrollIntoViewIfNeeded();
    await shoot(page, `voice-01-listening${suffix}.png`);

    let lastPlaying = await playerState(page);
    const hearing = await until(
      async () => {
        const [state, player] = await Promise.all([viewState(page), playerState(page)]);
        if (player.status === "playing") lastPlaying = player;
        return { state, player };
      },
      ({ state }) => state.phase === "hearing",
      LEAD_MS + 8000,
      25,
    );
    if (!expect(hearing !== null, `(${where}) the speech of the microphone was not heard: ${JSON.stringify(await viewState(page))}`)) return;
    const paused = await until(
      () => playerState(page),
      (player) => player.status !== "playing",
      500,
      20,
    );
    expect(paused !== null, `(${where}) the show kept playing while the viewer spoke`);
    expect(hearing?.state.status === "Hearing you…", `(${where}) while hearing the line says "${hearing?.state.status}"`);
    expect(hearing?.state.kind === "none", `(${where}) text shows while the viewer is still speaking: "${hearing?.state.text}"`);
    await shoot(page, `voice-02-hearing${suffix}.png`);
    const loud = await page.locator(VIEW).evaluate((element) => Number((element as HTMLElement).style.getPropertyValue("--voice-level") || "0"));
    expect(loud > 0.1, `(${where}) the microphone does not move with the voice (level ${loud})`);

    const said = await until(
      () => viewState(page),
      (state) => state.kind === "said" || state.kind === "answer",
      15_000,
      25,
    );
    if (!expect(said !== null, `(${where}) the transcript never showed: ${JSON.stringify(await viewState(page))}`)) return;
    expect(said?.kind === "said" && said.text.includes(FAKE_TRANSCRIPT), `(${where}) after speaking the view shows ${said?.kind} "${said?.text}" instead of the transcript`);
    await shoot(page, `voice-03-transcript${suffix}.png`);

    const asked = await until(
      () => questionsOf(base, recap.id),
      (questions) => questions.length > before,
      10_000,
      100,
    );
    const question = asked?.[asked.length - 1];
    if (!expect(question !== undefined, `(${where}) the transcript did not become a question`)) return;
    const pausedAt = (await playerState(page)).time;
    expect(question?.text === FAKE_TRANSCRIPT, `(${where}) the question is "${question?.text}"`);
    expect(Array.isArray(question?.speech), `(${where}) the question was not asked as a spoken one`);
    const at = question?.at.time ?? Number.NaN;
    expect(at <= pausedAt + 50 && pausedAt - at <= 700, `(${where}) the question is at ${at} ms, the show paused at ${pausedAt} ms: it should be the moment the speech began, at most 700 ms earlier`);
    expect(at >= lastPlaying.time - 1500, `(${where}) the question is at ${at} ms, long before the show was last seen playing at ${lastPlaying.time} ms`);

    let raised = false;
    const answered = await until(
      async () => {
        const state = await viewState(page);
        if (state.phase === "answering" && state.guard === "raised") raised = true;
        return state;
      },
      (state) => state.kind === "answer",
      ANSWER_TIMEOUT_MS,
      50,
    );
    if (!expect(answered !== null, `(${where}) no answer showed in the voice view: ${JSON.stringify(await viewState(page))}`)) return;
    expect(!(answered?.text ?? "").includes(FAKE_TRANSCRIPT) || (question?.answer ?? "").includes(FAKE_TRANSCRIPT), `(${where}) the transcript still shows next to the answer`);
    expect((await page.locator('[data-testid="voice-text"] p').count()) === 1, `(${where}) the voice view shows more than one text`);
    await shoot(page, `voice-04-answering${suffix}.png`);

    const done = await until(
      async () => {
        const state = await viewState(page);
        if (state.phase === "answering" && state.guard === "raised") raised = true;
        const stored = (await questionsOf(base, recap.id)).find((candidate) => candidate.id === question?.id);
        return { state, stored };
      },
      ({ state, stored }) => (stored?.status === "done" || stored?.status === "failed") && state.phase !== "thinking" && state.phase !== "answering",
      ANSWER_TIMEOUT_MS,
      60,
    );
    if (!expect(done !== null, `(${where}) the spoken answer never finished: ${JSON.stringify(await viewState(page))}`)) return;
    const finishedAt = Date.now();
    const stored = done?.stored;
    expect(stored?.status === "done", `(${where}) the answer failed: ${stored?.error}`);
    const parts = stream.speech.slice(heard).filter((part) => part.id === question?.id);
    expect(parts.length > 0, `(${where}) no speech event arrived for the answer`);
    expect(
      parts.every((part, index) => part.index === index),
      `(${where}) the speech events arrived out of order: ${parts.map((part) => part.index).join(" ")}`,
    );
    expect(JSON.stringify(stored?.speech ?? []) === JSON.stringify(parts.map(({ file, durationMs, text }) => ({ file, durationMs, text }))), `(${where}) the speech kept with the question is not what the events carried`);
    expect(parts.reduce((sum, part) => sum + part.text.length, 0) <= 1500, `(${where}) more than 1,500 characters of the answer were spoken`);
    expect(!parts.some((part) => /[*`#]|\d:\d\d/.test(part.text)), `(${where}) marks or moments are read out: ${parts.map((part) => part.text).join(" | ")}`);
    expect(done?.state.spoken === parts.length, `(${where}) ${done?.state.spoken} of ${parts.length} parts of the speech were played`);
    expect(raised, `(${where}) the threshold was not raised while the answer was sounding`);
    for (const part of parts.slice(0, 2)) {
      const recording = await fetch(`${base}/api/recaps/${recap.id}/voice/${part.file}`);
      expect(recording.status === 200 && recording.headers.get("content-type") === "audio/wav", `(${where}) the recording ${part.file} was answered ${recording.status} ${recording.headers.get("content-type")}`);
    }
    const stranger = await fetch(`${base}/api/recaps/${recap.id}/voice/${"0".repeat(64)}.wav`);
    expect(stranger.status === 404, `(${where}) a recording no question refers to was answered ${stranger.status}`);

    const acted = (stored?.actions.length ?? 0) > 0;
    if (acted) {
      await page.waitForTimeout(3500);
      expect((await playerState(page)).status !== "playing", `(${where}) the show went on although the copy acted on the live page`);
      log(`voice (${where}): the copy acted on the live page, so the show rightly stayed where it was`);
    } else {
      const resumed = await until(
        () => playerState(page),
        (player) => player.status === "playing",
        6000,
        40,
      );
      const waited = Date.now() - finishedAt;
      expect(resumed !== null, `(${where}) the show did not go on after the answer was spoken`);
      expect(waited >= 1200 && waited <= 4500, `(${where}) the show went on ${waited} ms after the answer, not about two seconds`);
      expect((resumed?.time ?? 0) >= at - 100 && (resumed?.time ?? 0) <= at + 3000, `(${where}) the show went on at ${resumed?.time} ms, not from ${at} ms where it was left`);
    }
    const after = await viewState(page);
    expect(after.turn === 1 && transcriptions === 1 && (await questionsOf(base, recap.id)).length === before + 1, `(${where}) the answer played by the page started another question (turn ${after.turn}, ${transcriptions} recordings sent)`);

    await page.locator('[data-testid="voice-open-text"]').click();
    await page.locator('[data-testid="tab-ask"]').click();
    const card = page.locator(`[data-testid="question"][data-id="${question?.id}"]`);
    expect((await card.count()) === 1, `(${where}) the history tab does not list the spoken question`);
    expect(((await card.locator('[data-testid="question-text"]').innerText().catch(() => "")) || "").trim() === FAKE_TRANSCRIPT, `(${where}) the history tab does not show the words of the question`);
    expect(((await card.locator('[data-testid="answer"]').innerText().catch(() => "")) || "").trim().length > 0, `(${where}) the history tab does not show the answer`);
    expect(await page.locator('[data-testid="ask-field"]').isVisible(), `(${where}) the typed question field is not in the history tab`);
    expect(!(await page.locator(VIEW).isVisible()), `(${where}) the voice view stays next to the text panels`);
    await card.scrollIntoViewIfNeeded();
    await shoot(page, `voice-05-text-panels${suffix}.png`);
    await page.locator('[data-testid="voice-open-voice"]').click();
    expect((await page.locator(VIEW).isVisible()) && !(await page.locator('[data-testid="tab-ask"]').isVisible()), `(${where}) the button does not bring the voice view back`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `(${where}) the page scrolls sideways with the voice view`);
    await context.close();
    await browser.close();
  };

  const held = async (): Promise<void> => {
    const browser = await launch(long);
    browsers.push(browser);
    const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
    contexts.push(context);
    const page = await context.newPage();
    watch(page, "hold");
    const recordings: number[] = [];
    const asked: { text?: unknown; spoken?: unknown; at?: { time?: unknown } }[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/voice/transcribe")) recordings.push(Number(request.headers()["content-length"] ?? request.postDataBuffer()?.length ?? 0));
    });
    await page.route(/\/api\/recaps\/[a-f0-9]{8}\/questions$/, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      asked.push(JSON.parse(route.request().postData() ?? "{}") as { text?: unknown });
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: `f00d0000000${asked.length}` }) });
    });
    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    const toggle = page.locator('[data-testid="voice-handsfree"]');
    await toggle.click();
    expect((await toggle.getAttribute("aria-checked")) === "false", "the hands-free switch did not turn off");
    const ready = await until(
      () => viewState(page),
      (state) => state.mic === "ready",
      8000,
    );
    if (!expect(ready !== null, `(hold) the microphone did not open: ${JSON.stringify(await viewState(page))}`)) return;
    expect(/Hold the microphone or the V key/.test(ready?.status ?? ""), `with hands-free off the line says "${ready?.status}"`);
    const sounding = await until(
      () => viewState(page),
      (state) => state.level > 0.02,
      LEAD_MS + 8000,
    );
    if (!expect(sounding !== null, "(hold) the fake microphone never became loud")) return;
    await page.waitForTimeout(2500);
    const idle = await viewState(page);
    expect(idle.turn === 0 && idle.phase === "idle" && recordings.length === 0 && asked.length === 0, `with hands-free off sound was recorded without the control held: ${JSON.stringify(idle)}, ${recordings.length} recordings`);

    const mic = page.locator('[data-testid="voice-mic"]');
    const box = await mic.boundingBox();
    if (!expect(box !== null, "(hold) the microphone button is not visible")) return;
    await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
    await page.mouse.down();
    const hearing = await until(
      () => viewState(page),
      (state) => state.phase === "hearing",
      1500,
      20,
    );
    expect(hearing !== null, "holding the microphone does not start listening");
    await page.waitForTimeout(1200);
    await shoot(page, "voice-06-held.png");
    await page.mouse.up();
    const first = await until(
      () => viewState(page),
      (state) => state.kind === "said",
      10_000,
    );
    expect(first !== null && recordings.length === 1, `releasing the microphone did not send one recording (${recordings.length} sent)`);
    const bytes = recordings[0] ?? 0;
    expect(bytes > 44 + 16_000 * 2 * 0.9 && bytes < 44 + 16_000 * 2 * 2.5, `the recording of a hold of 1.2 s is ${bytes} bytes, not about 1.2 s of 16 kHz mono`);
    const sent = await until(
      async () => asked.length,
      (count) => count === 1,
      5000,
    );
    expect(sent === 1 && asked[0]?.text === FAKE_TRANSCRIPT && asked[0]?.spoken === true, `the held recording was asked as ${JSON.stringify(asked)}`);

    await page.locator("body").click({ position: { x: 5, y: 5 } });
    await page.keyboard.down("v");
    const byKey = await until(
      () => viewState(page),
      (state) => state.phase === "hearing" && state.turn === 2,
      1500,
      20,
    );
    expect(byKey !== null, "holding the V key does not start listening");
    await page.waitForTimeout(900);
    await page.keyboard.up("v");
    const second = await until(
      async () => recordings.length,
      (count) => count === 2,
      5000,
    );
    expect(second === 2, "releasing the V key did not send the recording");
    await page.keyboard.down("v");
    await page.waitForTimeout(80);
    await page.keyboard.up("v");
    await page.waitForTimeout(600);
    expect(recordings.length === 2, "a tap on the V key shorter than 300 ms was sent as a recording");

    const mute = page.locator('[data-testid="voice-mute"]');
    await mute.click();
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.up();
    await page.waitForTimeout(400);
    const muted = await viewState(page);
    expect(recordings.length === 2 && muted.status === "The microphone is muted.", `muted, the microphone still recorded or says "${muted.status}"`);
    await context.close();
    await browser.close();
  };

  const withoutMicrophone = async (): Promise<void> => {
    const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
    browsers.push(browser);
    for (const [viewport, where] of [
      [DESKTOP, "desktop"],
      [PHONE, "phone"],
    ] as const) {
      const context = await browser.newContext({ viewport, colorScheme: "light", hasTouch: where === "phone", isMobile: where === "phone" });
      contexts.push(context);
      await context.addInitScript(() => {
        Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
        Object.defineProperty(Navigator.prototype, "mediaDevices", { value: undefined, configurable: true });
      });
      const page = await context.newPage();
      watch(page, `no microphone, ${where}`);
      await page.goto(url, { waitUntil: "load" });
      await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
      const state = await until(
        () => viewState(page),
        (found) => found.mic === "insecure",
        8000,
      );
      const problem = micProblem("insecure");
      expect(state !== null && state.status === problem?.title, `(${where}) without a microphone the line says "${(await viewState(page)).status}"`);
      const advice = await page
        .locator('[data-testid="voice-problem"]')
        .innerText()
        .catch(() => "");
      expect(/https/.test(advice) && /ssh tunnel/.test(advice) && /unsafely-treat-insecure-origin-as-secure/.test(advice), `(${where}) the note without a microphone does not name the three ways out: "${advice}"`);
      await page.locator(VIEW).scrollIntoViewIfNeeded();
      await shoot(page, `voice-07-no-microphone${where === "phone" ? "-phone" : ""}.png`);
      await page.locator('[data-testid="voice-problem-text"]').click();
      await page.locator('[data-testid="tab-brief"]').click();
      expect(await page.locator('[data-testid="panel-brief"] [data-testid="brief-item"]').first().isVisible(), `(${where}) the text panels do not work without a microphone`);
      await page.locator('[data-testid="tab-ask"]').click();
      expect(await page.locator('[data-testid="ask-field"]').isEnabled(), `(${where}) the typed question field does not work without a microphone`);
      await context.close();
    }
    const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
    contexts.push(context);
    const page = await context.newPage();
    watch(page, "refused microphone");
    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    const refused = await until(
      () => viewState(page),
      (found) => found.mic === "denied" || found.mic === "missing" || found.mic === "failed",
      10_000,
    );
    expect(refused !== null, `a browser that gives no microphone leaves the view at "${(await viewState(page)).status}"`);
    expect(await page.locator('[data-testid="voice-retry"]').isVisible(), "a refused microphone offers no way to try again");
    await context.close();
    await browser.close();
  };

  const nothingHeard = async (): Promise<void> => {
    const browser = await launch(once);
    browsers.push(browser);
    const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
    contexts.push(context);
    const page = await context.newPage();
    watch(page, "empty transcript");
    let asked = 0;
    await page.route(/\/voice\/transcribe$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "", language: null }) }));
    await page.route(/\/api\/recaps\/[a-f0-9]{8}\/questions$/, async (route) => {
      if (route.request().method() === "POST") asked++;
      await route.continue();
    });
    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await page.locator('[data-testid="play"]').click();
    const told = await until(
      () => viewState(page),
      (state) => state.status === NOTHING_HEARD,
      LEAD_MS + 15_000,
    );
    expect(told !== null, `an empty transcript is not said: "${(await viewState(page)).status}"`);
    const resumed = await until(
      () => playerState(page),
      (player) => player.status === "playing",
      5000,
    );
    expect(asked === 0, "an empty transcript was asked as a question");
    expect(resumed !== null, "after an empty transcript the show did not go on");
    await context.close();
    await browser.close();
  };

  try {
    await conversation(DESKTOP, "desktop");
    await conversation(PHONE, "phone");
    await held();
    await nothingHeard();
    await withoutMicrophone();
    await checkRoutes(base, recap.id, expect);
  } catch (error) {
    problems.push(`Voice: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  } finally {
    stream.close();
    await Promise.all(contexts.map((context) => context.close().catch(() => {})));
    await Promise.all(browsers.map((browser) => browser.close().catch(() => {})));
  }
  log(
    problems.length === 0
      ? "voice: speech pauses the show and becomes a question at its moment, the transcript gives way to the answer, the speech arrives in order and is played, the show goes on, held and muted modes record only when they should, and the routes refuse what they must"
      : "voice: problems found",
  );
  return problems;
}
