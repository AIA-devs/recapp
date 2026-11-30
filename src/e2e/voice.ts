import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { SseReader } from "../ask/events.js";
import type { Question, SpeechEvent } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { FAKE_TRANSCRIPT } from "../voice/fake.js";
import { MAX_RECORDING_BYTES, TRANSCRIPTIONS_PER_MINUTE } from "../voice/routes.js";
import { BRIDGE_LINES, BRIDGE_TITLE } from "../voice/bridge.js";
import { ACTIVITY_LABELS, micProblem, NOT_CAUGHT } from "../voice/view.js";
import { closePanel, openPanel } from "./panel.js";

const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const RATE = 48_000;
const LEAD_MS = 9000;
const SPEECH_MS = 1700;
const ANSWER_TIMEOUT_MS = 4 * 60_000;
const VIEW = '[data-testid="voice-view"]';
const TEXT = '[data-testid="voice-text"]';
const PANEL = '[data-testid="side-panel"]';
const CHANGE_REQUEST = "Please write down a change request: make the vote buttons green.";
const PLAYER = '[data-testid="player"]';
const READY = '[data-testid="player"]:not([data-status="loading"])';
const MIC = '[data-testid="voice-mic"]';
const STORAGE_KEY = "recapp.voice";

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

function joinedWav(...parts: Buffer[]): Buffer {
  const data = Buffer.concat(parts.map((part) => part.subarray(44)));
  const head = Buffer.from(parts[0]?.subarray(0, 44) ?? Buffer.alloc(44));
  head.writeUInt32LE(36 + data.length, 4);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

interface ViewState {
  phase: string;
  mic: string;
  turn: number;
  question: string;
  spoken: number;
  guard: string;
  level: number;
  badge: string;
  look: string;
  sign: string;
  signLook: string;
  kind: string;
  text: string;
  words: number;
  pending: number;
  texts: number;
  captions: number;
}

async function viewState(page: Page): Promise<ViewState> {
  return page.evaluate(() => {
    const view = document.querySelector<HTMLElement>('[data-testid="voice-view"]');
    const texts = document.querySelectorAll<HTMLElement>('[data-testid="voice-text"]');
    const text = texts[0];
    const words = text ? [...text.querySelectorAll<HTMLElement>(".caption-word")] : [];
    return {
      phase: view?.dataset.phase ?? "",
      mic: view?.dataset.mic ?? "",
      turn: Number(view?.dataset.turn ?? "0"),
      question: view?.dataset.question ?? "",
      spoken: Number(view?.dataset.spoken ?? "0"),
      guard: view?.dataset.guard ?? "",
      level: Number(view?.dataset.level ?? "0"),
      badge: view?.querySelector<HTMLElement>('[data-testid="voice-status"]')?.innerText.trim() ?? "",
      look: view?.dataset.look ?? "",
      sign: view?.querySelector<HTMLElement>('[data-testid="mic-sign"]')?.innerText.trim() ?? "",
      signLook: view?.dataset.sign ?? "",
      kind: text?.dataset.kind ?? "",
      text: text?.querySelector<HTMLElement>(".caption-words")?.innerText.replace(/\s+/g, " ").trim() ?? text?.innerText.replace(/\s+/g, " ").trim() ?? "",
      words: words.length,
      pending: words.filter((word) => word.dataset.pending !== undefined).length,
      texts: texts.length,
      captions: document.querySelectorAll('[data-testid="caption"]').length,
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

interface Heard {
  event: string;
  data: Record<string, unknown>;
  at: number;
}

interface Listened {
  events: Heard[];
  speech(): SpeechEvent[];
  close(): void;
}

async function listen(base: string, recapId: string): Promise<Listened> {
  const controller = new AbortController();
  const response = await fetch(`${base}/api/recaps/${recapId}/events`, { signal: controller.signal });
  const events: Heard[] = [];
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  const sse = new SseReader();
  void (async () => {
    try {
      for (;;) {
        const chunk = await reader?.read();
        if (!chunk || chunk.done) return;
        for (const frame of sse.push(chunk.value)) {
          if (frame.event === "speech" || frame.event === "player" || frame.event === "activity" || frame.event === "change") events.push({ event: frame.event, data: JSON.parse(frame.data) as Record<string, unknown>, at: Date.now() });
        }
      }
    } catch {
      return;
    }
  })();
  return { events, speech: () => events.filter((heard) => heard.event === "speech").map((heard) => heard.data as unknown as SpeechEvent), close: () => controller.abort() };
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
  await mkdir(screensDir, { recursive: true });
  await writeFile(once, speechLike(LEAD_MS, SPEECH_MS, 1000));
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

  const open = async (recording: string, viewport: { width: number; height: number }, where: string, phone = false): Promise<Page> => {
    const browser = await launch(recording);
    browsers.push(browser);
    const context = await browser.newContext({ viewport, colorScheme: "light", hasTouch: phone, isMobile: phone });
    contexts.push(context);
    const page = await context.newPage();
    watch(page, where);
    return page;
  };

  const ready = async (page: Page, where: string): Promise<boolean> => {
    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    const listening = await until(
      () => viewState(page),
      (state) => state.mic === "ready",
      8000,
    );
    return expect(listening !== null, `(${where}) the microphone did not open: ${JSON.stringify(await viewState(page))}`);
  };

  const conversation = async (viewport: { width: number; height: number }, where: "desktop" | "phone"): Promise<void> => {
    const phone = where === "phone";
    const page = await open(once, viewport, where, phone);
    const suffix = phone ? "-phone" : "";
    const before = (await questionsOf(base, recap.id)).length;
    const heard = stream.events.length;
    let transcriptions = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/voice/transcribe")) transcriptions++;
    });

    if (!(await ready(page, where))) return;
    expect(!(await page.locator(PANEL).isVisible()), `(${where}) the side panel is open when the page opens`);
    const start = await viewState(page);
    expect(start.badge === "Idle", `(${where}) the agent of a paused show says "${start.badge}" instead of Idle, repeating the microphone's word`);
    expect(start.sign === "Listening" && start.signLook === "listening", `(${where}) the open microphone is labelled "${start.sign}" (${start.signLook}) instead of Listening`);
    expect((await page.locator('[data-testid="voice-mic"]').count()) === 1, `(${where}) there is not exactly one microphone on the page`);
    expect(await page.locator('.controls [data-testid="voice-mic"]').isVisible(), `(${where}) the microphone is not in the player bar`);
    expect(await page.locator('[data-testid="window"] [data-testid="panel-toggle"]').isVisible(), `(${where}) the window's bar has no button for the panel`);
    const frame = () => page.locator('[data-testid="window"]').boundingBox();
    const framed = await frame();
    const bar = await page.locator(".controls").boundingBox();
    expect(framed !== null && bar !== null && Math.abs(framed.x - bar.x) < 2 && Math.abs(framed.width - bar.width) < 2 && bar.y >= framed.y + framed.height, `(${where}) the player bar does not stand under the window at its width: ${JSON.stringify(bar)} under ${JSON.stringify(framed)}`);
    expect((await page.locator('[data-testid="point"][aria-current="step"]').count()) === 1, `(${where}) the timeline does not mark the current point`);
    await page.locator('[data-testid="play"]').click();
    await page.locator(`${PLAYER}[data-status="playing"]`).waitFor({ timeout: 5000 });
    await page.waitForTimeout(1200);
    const showing = await viewState(page);
    expect(showing.texts === 0, `(${where}) the conversation shows in the subtitles line while the show just plays`);
    expect(showing.badge === "Speaking" && showing.sign === "Listening", `(${where}) while the show plays the agent says "${showing.badge}" and the microphone "${showing.sign}": nothing shows that the microphone listens`);
    await shoot(page, `voice-01-playing${suffix}.png`);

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
    expect(hearing?.state.badge === "Hearing you", `(${where}) while hearing the microphone says "${hearing?.state.badge}"`);
    expect(hearing?.state.kind === "hearing" && hearing.state.captions === 0, `(${where}) while the viewer speaks the subtitles line shows ${hearing?.state.kind} "${hearing?.state.text}" and ${hearing?.state.captions} captions`);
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
    expect(said?.kind === "said" && said.text === FAKE_TRANSCRIPT, `(${where}) after speaking the subtitles line shows ${said?.kind} "${said?.text}" instead of the transcript`);
    expect((await page.locator(`${TEXT} .caption-who`).count()) === 1, `(${where}) the transcript is not marked as the viewer's`);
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
    let wordByWord = false;
    let most = 0;
    const sample = async (): Promise<ViewState> => {
      const state = await viewState(page);
      if (state.phase === "answering" && state.guard === "raised") raised = true;
      if (state.kind === "answer" && state.words > 2 && state.pending > 0 && state.pending < state.words) wordByWord = true;
      most = Math.max(most, state.texts + state.captions);
      return state;
    };
    const answered = await until(sample, (state) => state.kind === "answer", ANSWER_TIMEOUT_MS, 40);
    if (!expect(answered !== null, `(${where}) no answer showed in the subtitles line: ${JSON.stringify(await viewState(page))}`)) return;
    expect(!(answered?.text ?? "").includes(FAKE_TRANSCRIPT), `(${where}) the transcript still shows next to the answer`);
    expect((await page.locator(`${TEXT} .caption-who`).count()) === 0, `(${where}) the answer is marked as the viewer's words`);
    await page.waitForTimeout(500);
    await sample();
    await shoot(page, `voice-04-answering${suffix}.png`);

    const done = await until(
      async () => {
        const state = await sample();
        const stored = (await questionsOf(base, recap.id)).find((candidate) => candidate.id === question?.id);
        return { state, stored };
      },
      ({ state, stored }) => (stored?.status === "done" || stored?.status === "failed") && state.phase !== "thinking" && state.phase !== "answering",
      ANSWER_TIMEOUT_MS,
      40,
    );
    if (!expect(done !== null, `(${where}) the spoken answer never finished: ${JSON.stringify(await viewState(page))}`)) return;
    const finishedAt = Date.now();
    const stored = done?.stored;
    expect(stored?.status === "done", `(${where}) the answer failed: ${stored?.error}`);
    const mine = stream.events.slice(heard);
    const parts = mine.filter((event) => event.event === "speech").map((event) => event.data as unknown as SpeechEvent).filter((part) => part.id === question?.id);
    expect(parts.length > 0, `(${where}) no speech event arrived for the answer`);
    expect(
      parts.every((part, index) => part.index === index),
      `(${where}) the speech events arrived out of order: ${parts.map((part) => part.index).join(" ")}`,
    );
    expect(JSON.stringify(stored?.speech ?? []) === JSON.stringify(parts.map(({ file, durationMs, text, words }) => ({ file, durationMs, text, words }))), `(${where}) the speech kept with the question is not what the events carried`);
    expect(
      parts.every((part) => (part.words?.length ?? 0) > 0 && (part.words ?? []).every((word, index, all) => word.endMs <= part.durationMs + 1 && (index === 0 || word.startMs >= (all[index - 1]?.startMs ?? 0)))),
      `(${where}) a part of the speech has no word times, or they are not in order within its length`,
    );
    expect(parts.reduce((sum, part) => sum + part.text.length, 0) <= 1500, `(${where}) more than 1,500 characters of the answer were spoken`);
    expect(!parts.some((part) => /[*`#]|\d:\d\d/.test(part.text)), `(${where}) marks or moments as digits are read out: ${parts.map((part) => part.text).join(" | ")}`);
    expect(done?.state.spoken === parts.length, `(${where}) ${done?.state.spoken} of ${parts.length} parts of the speech were played`);
    expect(raised, `(${where}) the threshold was not raised while the answer was sounding`);
    expect(wordByWord, `(${where}) the answer never showed some of its words as not yet spoken: it did not appear word by word`);
    expect(most <= 1, `(${where}) more than one text showed in the subtitles line at a time`);
    for (const part of parts.slice(0, 2)) {
      const recording = await fetch(`${base}/api/recaps/${recap.id}/voice/${part.file}`);
      expect(recording.status === 200 && recording.headers.get("content-type") === "audio/wav", `(${where}) the recording ${part.file} was answered ${recording.status} ${recording.headers.get("content-type")}`);
    }
    const stranger = await fetch(`${base}/api/recaps/${recap.id}/voice/${"0".repeat(64)}.wav`);
    expect(stranger.status === 404, `(${where}) a recording no question refers to was answered ${stranger.status}`);

    const pointed = mine.some((event) => event.event === "player");
    const moved = pointed || (stored?.actions.length ?? 0) > 0;
    if (moved) {
      await page.waitForTimeout(3500);
      expect((await playerState(page)).status !== "playing", `(${where}) the show went on although the copy ${pointed ? "pointed the viewer at a moment" : "acted on the live page"}`);
      expect(await page.locator('.controls [data-testid="back-to-show"]').isVisible(), `(${where}) there is no control to go back to the show after the copy moved the viewer`);
      log(`voice (${where}): the copy ${pointed ? "pointed at a moment" : "acted on the live page"}, so the show rightly stayed where it was`);
    } else {
      const veil = page.locator('[data-testid="bridge-veil"][data-shown]');
      const covered = await veil
        .waitFor({ state: "attached", timeout: 6000 })
        .then(() => true)
        .catch(() => false);
      const waited = Date.now() - finishedAt;
      expect(covered, `(${where}) no veil covered the stage before the show went on after the answer`);
      expect(waited >= 900 && waited <= 3800, `(${where}) the way back to the show began ${waited} ms after the answer, not about a second and a half`);
      const goingTo = ((await page.locator('[data-testid="bridge-point"]').innerText().catch(() => "")) || "").trim();
      expect((recap.presentation?.points ?? []).some((point) => point.title === goingTo), `(${where}) the veil names "${goingTo}", which is no point of the show`);
      expect(((await page.locator('[data-testid="bridge-veil"]').innerText().catch(() => "")) || "").toLowerCase().includes(BRIDGE_TITLE.toLowerCase()), `(${where}) the veil does not say "${BRIDGE_TITLE}"`);
      let bridgeByWord = false;
      const line = await until(
        async () => {
          const [state, player] = await Promise.all([viewState(page), playerState(page)]);
          if ((BRIDGE_LINES as readonly string[]).includes(state.text) && state.words > 0 && state.pending > 0 && state.pending < state.words) bridgeByWord = true;
          return { state, player };
        },
        ({ state, player }) => player.status === "playing" || ((BRIDGE_LINES as readonly string[]).includes(state.text) && bridgeByWord),
        5000,
        30,
      );
      expect(line !== null && (BRIDGE_LINES as readonly string[]).includes(line.state.text) && line.player.status !== "playing", `(${where}) the narrator's line that leads back was not in the subtitles line while the stage was covered: "${line?.state.text}", the show ${line?.player.status}`);
      expect(bridgeByWord, `(${where}) the line that leads back did not appear word by word`);
      await shoot(page, `voice-10-bridge${suffix}.png`);
      const resumed = await until(
        () => playerState(page),
        (player) => player.status === "playing",
        8000,
        40,
      );
      expect(resumed !== null, `(${where}) the show did not go on after the line that leads back`);
      expect((await veil.count()) === 0, `(${where}) the veil stays over the stage while the show plays`);
      expect((resumed?.time ?? -1) >= 0 && (resumed?.time ?? 0) <= at + 3000 && (resumed?.time ?? 0) >= at - 20_000, `(${where}) the show went on at ${resumed?.time} ms, not from the sentence it was left in at ${at} ms`);
      const cleared = await until(
        () => viewState(page),
        (state) => state.texts === 0 && state.captions === 1,
        3000,
      );
      expect(cleared !== null, `(${where}) the answer stays in the subtitles line after the show goes on`);
    }
    const after = await viewState(page);
    expect(after.turn === 1 && transcriptions === 1 && (await questionsOf(base, recap.id)).length === before + 1, `(${where}) the answer played by the page started another question (turn ${after.turn}, ${transcriptions} recordings sent)`);
    if ((await playerState(page)).status === "playing") await page.locator('[data-testid="play"]').click();

    const second = page.locator('[data-testid="point"]').nth(1);
    const wanted = await second.getAttribute("data-point");
    const track = await page.locator('[data-testid="timeline"]').boundingBox();
    if (track) await page.mouse.click(track.x + 1, track.y + track.height / 2);
    await page.locator('[data-testid="next-point"]').click();
    await page.waitForTimeout(400);
    const jumped = await page.locator(PLAYER).getAttribute("data-point");
    expect(jumped === wanted && (await second.getAttribute("aria-current")) === "step", `(${where}) the button to the next point left the show at point ${jumped}, not at the second point ${wanted}`);
    if ((await playerState(page)).status === "playing") await page.locator('[data-testid="play"]').click();
    await openPanel(page, "ask");
    const unmoved = await frame();
    if (!phone) expect(unmoved !== null && framed !== null && Math.abs(unmoved.width - framed.width) < 2 && Math.abs(unmoved.height - framed.height) < 2, `(${where}) pulling the panel out resized the window: ${JSON.stringify(framed)} became ${JSON.stringify(unmoved)}`);
    expect((await page.locator('[data-testid="voice-mic"]').count()) === 1 && (await page.locator('.controls [data-testid="voice-mic"]').count()) === 1, `(${where}) with the panel out there is not one microphone, in the player bar`);
    const card = page.locator(`[data-testid="question"][data-id="${question?.id}"]`);
    expect((await card.count()) === 1, `(${where}) the history in the panel does not list the spoken question`);
    expect(((await card.locator('[data-testid="question-text"]').innerText().catch(() => "")) || "").trim() === FAKE_TRANSCRIPT, `(${where}) the history does not show the words of the question`);
    expect(((await card.locator('[data-testid="answer"]').innerText().catch(() => "")) || "").trim().length > 0, `(${where}) the history does not show the answer`);
    expect(await page.locator('[data-testid="ask-field"]').isVisible(), `(${where}) the typed question field is not in the history`);
    expect((await page.locator(`${PANEL} [role="switch"], ${PANEL} [data-testid="voice-handsfree"], ${PANEL} [data-testid="voice-mute"]`).count()) === 0, `(${where}) the panel still has a hands-free switch or a mute control`);
    const panel = await page.locator(PANEL).boundingBox();
    if (phone) expect(panel !== null && panel.x <= 0 && panel.y <= 0 && panel.width >= viewport.width && panel.height >= viewport.height, `(${where}) the pulled-out panel does not cover the page: ${JSON.stringify(panel)}`);
    else expect(panel !== null && unmoved !== null && panel.x >= unmoved.x + unmoved.width && panel.width >= 300, `(${where}) the pulled-out panel does not stand in its own column beside the window: ${JSON.stringify(panel)} beside ${JSON.stringify(unmoved)}`);
    await card.scrollIntoViewIfNeeded();
    await shoot(page, `voice-05-panel${suffix}.png`);
    await closePanel(page);
    expect(!(await page.locator(PANEL).isVisible()), `(${where}) the panel does not go back`);
    expect(await page.locator('.controls [data-testid="voice-mic"]').isVisible(), `(${where}) with the panel back the microphone is not where it was`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `(${where}) the page scrolls sideways`);
  };

  const changeRequest = async (): Promise<void> => {
    const page = await open(once, DESKTOP, "change request");
    const heard = stream.events.length;
    const before = (await questionsOf(base, recap.id)).length;
    await page.route(/\/voice\/transcribe$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: CHANGE_REQUEST, language: "en" }) }));
    if (!(await ready(page, "change request"))) return;
    let labelAt: number | null = null;
    let noted: ViewState | null = null;
    const done = await until(
      async () => {
        const state = await viewState(page);
        if (labelAt === null && state.badge === ACTIVITY_LABELS.change) {
          labelAt = Date.now();
          await shoot(page, "voice-08-writing-down.png");
        }
        if (noted === null && state.kind === "note" && state.text.startsWith("Noted: ")) {
          noted = state;
          await shoot(page, "voice-09-noted.png");
        }
        const questions = await questionsOf(base, recap.id);
        return questions.length > before ? questions[questions.length - 1] : undefined;
      },
      (question) => question?.status === "done" || question?.status === "failed",
      LEAD_MS + ANSWER_TIMEOUT_MS,
      40,
    );
    const mine = stream.events.slice(heard);
    const activity = mine.find((event) => event.event === "activity" && event.data.id === done?.id && event.data.kind === "change");
    const change = mine.find((event) => event.event === "change" && event.data.questionId === done?.id && event.data.removed !== true);
    if (!expect(done?.status === "done", `the spoken change request was not answered: ${done?.status ?? "no question"} ${done?.error ?? ""}`)) return;
    if (expect(change !== undefined, `the copy recorded no change for "${CHANGE_REQUEST}": ${done?.answer}`)) {
      expect(activity !== undefined && activity.at <= (change?.at ?? 0), "no activity event said that the copy was writing down the change before the change arrived");
      expect(labelAt !== null && labelAt <= (change?.at ?? 0) + 500, `the microphone did not say "${ACTIVITY_LABELS.change}" while the copy was writing the change down`);
      const seen = noted as ViewState | null;
      expect(seen !== null && seen.texts === 1 && seen.captions === 0, `the recorded change did not show as "Noted: …" in the subtitles line`);
      const removed = await fetch(`${base}/api/recaps/${recap.id}/changes/${String(change?.data.id)}`, { method: "DELETE" });
      expect(removed.ok, `the change request made by this check could not be removed again (${removed.status})`);
    }
  };

  const muting = async (): Promise<void> => {
    const page = await open(once, DESKTOP, "mute");
    const recordings: number[] = [];
    const asked: { text?: unknown; spoken?: unknown }[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/voice/transcribe")) recordings.push(Date.now());
    });
    await page.route(/\/api\/recaps\/[a-f0-9]{8}\/questions$/, async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      asked.push(JSON.parse(route.request().postData() ?? "{}") as { text?: unknown; spoken?: unknown });
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: `f00d0000000${asked.length}` }) });
    });
    await page.addInitScript(
      ([key, old]) => {
        try {
          if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, old);
        } catch {
          return;
        }
      },
      [STORAGE_KEY, JSON.stringify({ handsFree: false, muted: false })] as const,
    );
    const mic = page.locator(MIC);
    const look = async () => {
      const view = page.locator(VIEW);
      return { ...(await viewState(page)), service: await view.getAttribute("data-service"), muted: await view.getAttribute("data-muted"), label: await mic.getAttribute("aria-label"), icon: await mic.locator("[data-icon]").getAttribute("data-icon") };
    };

    if (!(await ready(page, "mute"))) return;
    const initial = await look();
    expect(initial.sign === "Listening" && initial.look === "listening" && initial.muted === "false", `an old stored choice of hands-free off left the microphone at "${initial.sign}" (${initial.look}, muted ${initial.muted}) instead of Listening`);
    expect(initial.label === "Turn the microphone off" && initial.icon === "mic", `the unmuted microphone button is labelled "${initial.label}" with the icon ${initial.icon}`);
    expect((await page.locator(VIEW).getAttribute("data-hands-free")) === null, "the voice view still says whether it is hands-free");
    const kept = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
    expect(kept === JSON.stringify({ muted: false }), `the page keeps ${kept} instead of only whether the microphone is muted`);
    await openPanel(page, "ask");
    expect((await page.locator(`${PANEL} [role="switch"], ${PANEL} [data-testid="voice-handsfree"], ${PANEL} [data-testid="voice-mute"]`).count()) === 0, "the panel still has a hands-free switch or a mute control");
    await closePanel(page);

    const hearing = await until(
      () => viewState(page),
      (state) => state.phase === "hearing",
      LEAD_MS + 8000,
      25,
    );
    if (!expect(hearing !== null, `the unmuted microphone did not hear the speech with nothing held: ${JSON.stringify(await viewState(page))}`)) return;
    const sent = await until(
      async () => asked.length,
      (count) => count === 1,
      15_000,
    );
    expect(sent === 1 && recordings.length === 1 && asked[0]?.text === FAKE_TRANSCRIPT && asked[0]?.spoken === true, `the speech the unmuted microphone heard was asked as ${JSON.stringify(asked)} after ${recordings.length} recordings`);

    await mic.click();
    const muted = await until(look, (state) => state.muted === "true" && state.mic === "starting", 3000);
    expect(muted !== null && muted.label === "Turn the microphone on" && muted.icon === "mic-off", `a click on the microphone did not mute it: ${JSON.stringify(muted ?? (await look()))}`);
    expect(muted !== null && muted.sign === "Muted" && muted.signLook === "muted", `the muted microphone is not labelled Muted under the button: ${JSON.stringify(muted ?? (await look()))}`);
    await shoot(page, "voice-06-muted.png");
    expect((await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)) === JSON.stringify({ muted: true }), "muting the microphone is not kept for the next visit");

    await page.reload({ waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    const reopened = await until(look, (state) => state.service === "ready", 8000);
    expect(reopened !== null && reopened.muted === "true" && reopened.look === "muted" && reopened.badge === "Idle" && reopened.sign === "Muted" && reopened.icon === "mic-off", `after a reload the muted microphone is ${JSON.stringify(reopened ?? (await look()))}`);
    await page.waitForTimeout(LEAD_MS + SPEECH_MS + 2000);
    const silent = await look();
    expect(silent.turn === 0 && silent.phase === "idle" && silent.mic === "starting" && recordings.length === 1, `the muted microphone opened or recorded: ${JSON.stringify(silent)}, ${recordings.length} recordings`);

    await mic.click();
    const unmuted = await until(look, (state) => state.muted === "false" && state.mic === "ready", 8000);
    expect(unmuted !== null && unmuted.label === "Turn the microphone off" && unmuted.icon === "mic" && unmuted.badge === "Idle" && unmuted.sign === "Listening", `a second click on the microphone did not unmute it: ${JSON.stringify(unmuted ?? (await look()))}`);
    expect((await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)) === JSON.stringify({ muted: false }), "unmuting the microphone is not kept for the next visit");
    const again = await until(
      () => viewState(page),
      (state) => state.phase === "hearing",
      LEAD_MS + 8000,
      25,
    );
    expect(again !== null, `the microphone unmuted by a click did not hear the speech: ${JSON.stringify(await viewState(page))}`);
    const second = await until(
      async () => asked.length,
      (count) => count === 2,
      15_000,
    );
    expect(second === 2 && recordings.length === 2 && asked[1]?.text === FAKE_TRANSCRIPT, `the speech heard after unmuting was asked as ${JSON.stringify(asked)} after ${recordings.length} recordings`);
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
      expect(state !== null && state.badge === "No microphone", `(${where}) without a microphone the button says "${(await viewState(page)).badge}"`);
      expect(state !== null && state.sign === "No mic" && state.signLook === "unavailable", `(${where}) a microphone that cannot work is labelled "${state?.sign}" (${state?.signLook}) instead of No mic, apart from the muted look`);
      await shoot(page, `voice-07-no-microphone${where === "phone" ? "-phone" : ""}.png`);
      await page.locator('[data-testid="voice-mic"]').click();
      const popover = page.locator('[data-testid="mic-popover"]');
      const told = await popover
        .waitFor({ state: "visible", timeout: 3000 })
        .then(() => true)
        .catch(() => false);
      expect(told && (await popover.getAttribute("data-reason")) === "insecure" && /not secure/.test(await popover.innerText()), `(${where}) clicking the microphone that cannot work does not open its popover that says why`);
      expect(!(await page.locator(PANEL).isVisible()), `(${where}) clicking the microphone that cannot work opens the panel instead of its popover`);
      await shoot(page, `voice-07-no-microphone-popover${where === "phone" ? "-phone" : ""}.png`);
      await page.keyboard.press("Escape");
      expect(await popover.waitFor({ state: "hidden", timeout: 3000 }).then(() => true).catch(() => false), `(${where}) Escape does not close the microphone's popover`);
      await openPanel(page, "ask");
      const note = await page
        .locator('[data-testid="voice-problem"]')
        .innerText()
        .catch(() => "");
      expect(note.includes(micProblem("insecure")?.title ?? "?"), `(${where}) the panel does not say that the browser gives no microphone: "${note}"`);
      expect(/https/.test(note) && /ssh tunnel/.test(note) && /unsafely-treat-insecure-origin-as-secure/.test(note), `(${where}) the note without a microphone does not name the three ways out: "${note}"`);
      await shoot(page, `voice-07-no-microphone-panel${where === "phone" ? "-phone" : ""}.png`);
      await page.locator('[data-testid="tab-changes"]').click();
      expect(await page.locator('[data-testid="panel-changes"]').isVisible(), `(${where}) the text panels do not work without a microphone`);
      await page.locator('[data-testid="tab-ask"]').click();
      expect(await page.locator('[data-testid="ask-field"]').isEnabled(), `(${where}) the typed question field does not work without a microphone`);
      await closePanel(page);
      await page.locator('[data-testid="play"]').click();
      expect((await page.locator(`${PLAYER}[data-status="playing"]`).count()) === 1, `(${where}) the show does not play without a microphone`);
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
    expect(refused !== null && refused.badge === "No microphone", `a browser that gives no microphone leaves the button at "${(await viewState(page)).badge}"`);
    await page.locator('[data-testid="voice-mic"]').click();
    const reason = await page
      .locator('[data-testid="mic-popover"]')
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => page.locator('[data-testid="mic-popover"]').getAttribute("data-reason"))
      .catch(() => null);
    expect(reason === "denied" || reason === "missing" || reason === "failed", `a click on a refused microphone tried again without saying why it still cannot listen: ${reason}`);
    await page.keyboard.press("Escape");
    await openPanel(page, "ask");
    expect(await page.locator('[data-testid="voice-retry"]').isVisible(), "a refused microphone offers no way to try again in the panel");
  };

  const nothingHeard = async (): Promise<void> => {
    const page = await open(once, DESKTOP, "empty transcript");
    let asked = 0;
    await page.route(/\/voice\/transcribe$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "", language: null }) }));
    await page.route(/\/api\/recaps\/[a-f0-9]{8}\/questions$/, async (route) => {
      if (route.request().method() === "POST") asked++;
      await route.continue();
    });
    await page.goto(url, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 20_000 });
    await page.locator('[data-testid="play"]').click();
    const hearing = await until(
      () => viewState(page),
      (state) => state.phase === "hearing",
      LEAD_MS + 10_000,
      25,
    );
    expect(hearing !== null, "(empty transcript) the speech of the microphone was not heard");
    const stoppedAt = (await playerState(page)).time;
    const told = await until(
      () => viewState(page),
      (state) => state.badge === NOT_CAUGHT,
      15_000,
      25,
    );
    expect(told !== null, `an empty transcript is not said beside the microphone: ${JSON.stringify(await viewState(page))}`);
    const resumed = await until(
      () => playerState(page),
      (player) => player.status === "playing",
      5000,
      25,
    );
    expect(asked === 0, "an empty transcript was asked as a question");
    expect((await page.locator('[data-testid="bridge-veil"][data-shown]').count()) === 0 && !(BRIDGE_LINES as readonly string[]).includes((await viewState(page)).text), "after a false start the stage was covered or the narrator spoke a line, as if there had been an exchange");
    expect(resumed !== null, "after an empty transcript the show did not go on");
    expect(
      resumed !== null && resumed.time >= stoppedAt - 700 && resumed.time <= stoppedAt + 600,
      `after an empty transcript the show went on at ${resumed?.time} ms, not from the moment the sound began, at most 700 ms before it stopped at ${stoppedAt} ms`,
    );
  };

  const overtaken = async (): Promise<void> => {
    const twice = join(runDir, "voice-two-questions.wav");
    await writeFile(twice, joinedWav(speechLike(LEAD_MS, SPEECH_MS, 1500), speechLike(0, SPEECH_MS, 1000)));
    const heardOut = async (where: string, recording: string, replies: { text: string; untilTurn?: number }[]): Promise<string[]> => {
      const page = await open(recording, DESKTOP, where);
      const asked: string[] = [];
      let sent = 0;
      await page.route(/\/voice\/transcribe$/, async (route) => {
        const reply = replies[sent++] ?? { text: "" };
        if (reply.untilTurn !== undefined) {
          const wanted = reply.untilTurn;
          await until(
            () => viewState(page),
            (state) => state.turn >= wanted && state.phase === "hearing",
            LEAD_MS + 8000,
            25,
          );
        }
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: reply.text, language: "en" }) });
      });
      await page.route(/\/api\/recaps\/[a-f0-9]{8}\/questions$/, async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        asked.push(String((JSON.parse(route.request().postData() ?? "{}") as { text?: unknown }).text));
        await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: `f00d000000${String(asked.length).padStart(2, "0")}` }) });
      });
      if (!(await ready(page, where))) return asked;
      await until(
        async () => sent,
        (count) => count >= replies.length,
        LEAD_MS + 3 * SPEECH_MS + 10_000,
        50,
      );
      await page.waitForTimeout(1500);
      return asked;
    };
    const film = await heardOut("overtaken speech", twice, [{ text: "Skywalker, have you lost your mind? He is the Sith Lord.", untilTurn: 2 }, { text: "I, I know what it's like." }]);
    expect(film.length === 1 && film[0] === "I, I know what it's like.", `words that newer speech overtook while they were written down were asked: ${JSON.stringify(film)} instead of only the newest line`);
    const cough = await heardOut("overtaken by noise", twice, [{ text: "What does the reset clear?", untilTurn: 2 }, { text: "Hmm." }]);
    expect(cough.length === 1 && cough[0] === "What does the reset clear?", `a question overtaken by a sound that was only noise was asked as ${JSON.stringify(cough)} instead of on its own`);
    const filler = await heardOut("filler sounds", once, [{ text: "Uh-huh." }]);
    expect(filler.length === 0, `a transcript of filler sounds was asked as ${JSON.stringify(filler)}`);
  };

  const steps: [string, () => Promise<void>][] = [
    ["the conversation at desktop width", () => conversation(DESKTOP, "desktop")],
    ["the conversation at phone width", () => conversation(PHONE, "phone")],
    ["a spoken change request", changeRequest],
    ["muting and unmuting the microphone", muting],
    ["an empty transcript", nothingHeard],
    ["speech overtaken by newer speech, and filler sounds", overtaken],
    ["no microphone", withoutMicrophone],
    ["the routes", () => checkRoutes(base, recap.id, expect)],
  ];
  try {
    for (const [name, step] of steps) {
      try {
        await step();
      } catch (error) {
        problems.push(`Voice: ${name}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
      }
      await Promise.all(contexts.splice(0).map((context) => context.close().catch(() => {})));
      await Promise.all(browsers.splice(0).map((browser) => browser.close().catch(() => {})));
    }
  } finally {
    stream.close();
  }
  log(
    problems.length === 0
      ? "voice: speech pauses the show and becomes a question at its moment, the transcript gives way to the answer word by word in the subtitles line, the speech arrives in order and is played, the show goes on or stays where the copy put the viewer, a change request is announced and noted, the microphone is labelled Listening, Muted or No mic and mutes and unmutes and a muted microphone records nothing, words overtaken by newer speech and filler sounds are not asked, and the routes refuse what they must"
      : "voice: problems found",
  );
  return problems;
}
