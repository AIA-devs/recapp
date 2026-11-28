import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { ASLEEP } from "../live/status.js";
import { linesToSay } from "../pipeline/narration.js";
import { POINT_GAP_MS, showLength, SPOKEN_PAD_MS, type Timeline } from "../presentation.js";
import { clipAt, clipsOf, DRIFT_MS, type ClipMark } from "../player/narration.js";
import { showOf, spokenWordsAt } from "../player/frame.js";
import { actionLength } from "../player/pace.js";
import { segmentIndexAt } from "../player/timeline.js";
import { HEARD_ENOUGH_MS, resumeMoment } from "../player/resume.js";
import type { Recap } from "../recap.js";
import { CACHE_FOLDER } from "../voice/cache.js";
import { VOICES } from "../voice/voices.js";
import { seek } from "./player.js";
import { runProcess } from "./processes.js";
import { CLI, ROOT } from "./paths.js";

const DESKTOP = { width: 1440, height: 820 };
const PHONE = { width: 390, height: 844 };
const READY = '[data-testid="player"]:not([data-status="loading"])';
const PLAY_PAUSE = '[data-testid="play"]';
const SAMPLES = 3;
const SETTLE_AFTER_MS = 900;
const SAMPLE_EVERY_MS = 250;
const SAY_MIN_MS = 1500;
const SAY_PAD_MS = 400;
const SAY_MS_PER_CHAR = 62;

export interface NarrationContext {
  base: string;
  home: string;
  env: NodeJS.ProcessEnv;
  recap: Recap;
  screensDir: string;
  screenshots: string[];
  log: (line: string) => void;
}

export function narrationProblems(recap: Recap): string[] {
  const problems: string[] = [];
  const { presentation, timeline, narration } = recap;
  if (!presentation || !timeline) return ["There is no show to narrate"];
  if (!narration) return [`The recap has no narration: ${recap.stages.find((stage) => stage.name === "narration")?.note ?? "the narration stage did not run"}`];
  const { lines } = linesToSay(presentation);
  for (const line of lines) {
    const clip = narration.clips.find((candidate) => candidate.pointIndex === line.pointIndex && candidate.beatIndex === line.beatIndex);
    if (!clip) problems.push(`The beat ${line.pointIndex + 1}.${line.beatIndex + 1} has no recording`);
  }
  presentation.points.forEach((point, pointIndex) =>
    point.beats.forEach((beat, beatIndex) => {
      if (beat.text.trim() !== "" && !lines.some((line) => line.pointIndex === pointIndex && line.beatIndex === beatIndex)) {
        problems.push(`The ${beat.kind} beat ${pointIndex + 1}.${beatIndex + 1} is not spoken`);
      }
    }),
  );
  let expected = 0;
  const withBeats = presentation.points.flatMap((point, index) => (point.beats.length > 0 ? [index] : []));
  for (const pointIndex of withBeats) {
    const point = presentation.points[pointIndex];
    if (!point) continue;
    point.beats.forEach((beat, beatIndex) => {
      const clip = narration.clips.find((candidate) => candidate.pointIndex === pointIndex && candidate.beatIndex === beatIndex);
      const segment = timeline.segments.find((candidate) => candidate.pointIndex === pointIndex && candidate.beatIndex === beatIndex);
      const length =
        beat.kind === "do"
          ? actionLength(beat, clip ?? null, segment?.scrolls ?? null)
          : beat.kind === "show"
            ? showLength(point, beat, clip ?? null)
            : clip
              ? Math.ceil(clip.durationMs) + SPOKEN_PAD_MS
              : Math.max(SAY_MIN_MS, beat.text.length * SAY_MS_PER_CHAR + SAY_PAD_MS);
      if (!segment) problems.push(`Beat ${pointIndex + 1}.${beatIndex + 1} has no segment`);
      else {
        if (segment.end - segment.start !== length) problems.push(`Beat ${pointIndex + 1}.${beatIndex + 1} lasts ${segment.end - segment.start} ms instead of ${length} ms`);
        if ((segment.clip?.file ?? null) !== (clip?.file ?? null)) problems.push(`Beat ${pointIndex + 1}.${beatIndex + 1} carries ${segment.clip?.file ?? "no recording"} instead of ${clip?.file ?? "none"}`);
      }
      expected += length;
    });
    if (pointIndex !== withBeats[withBeats.length - 1]) expected += POINT_GAP_MS;
  }
  if (timeline.duration !== expected) problems.push(`The show lasts ${timeline.duration} ms, but its beats and pauses add up to ${expected} ms`);
  return problems;
}

async function recordingsKept(home: string): Promise<number> {
  const files = await readdir(join(home, CACHE_FOLDER)).catch(() => []);
  return files.filter((file) => file.endsWith(".json")).length;
}

async function fetchRecap(base: string, id: string): Promise<Recap> {
  const response = await fetch(`${base}/api/recaps/${id}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`RECAPP answered ${response.status} for recap ${id}`);
  return (await response.json()) as Recap;
}

interface Heard {
  time: number;
  status: string;
  audio: number | null;
  playingCount: number;
}

async function hear(page: Page): Promise<Heard> {
  return page.evaluate(() => {
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const playing = [...document.querySelectorAll<HTMLAudioElement>('[data-testid="narration"] audio')].filter((audio) => !audio.paused && !audio.ended);
    const audio = playing[0];
    return {
      time: Number(player?.dataset.time ?? "NaN"),
      status: player?.dataset.status ?? "",
      audio: audio ? Number(audio.dataset.start ?? "NaN") + audio.currentTime * 1000 : null,
      playingCount: playing.length,
    };
  });
}

async function waitInsideClip(page: Page, clips: ClipMark[], settleMs: number, timeoutMs = 12_000): Promise<boolean> {
  await page.waitForTimeout(SETTLE_AFTER_MS);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const heard = await hear(page);
    const inside = clipAt(clips, heard.time);
    if (heard.status === "playing" && inside && inside.offset >= settleMs && inside.clip.durationMs - inside.offset > SAMPLES * SAMPLE_EVERY_MS + 200) return true;
    await page.waitForTimeout(60);
  }
  return false;
}

function firstClipAfter(clips: ClipMark[], time: number, room: number): ClipMark | undefined {
  return clips.find((clip) => clip.start >= time && clip.durationMs > room);
}

export async function checkNarration(context: NarrationContext): Promise<string[]> {
  const { base, home, recap, screensDir, screenshots, log } = context;
  const problems = narrationProblems(recap);
  const timeline = recap.timeline;
  if (problems.length > 0 || !timeline || !recap.narration) return problems;
  const clips = clipsOf(timeline);
  log(`narration: ${recap.narration.clips.length} recordings, ${recap.narration.characters} characters, ${Math.round(timeline.duration / 1000)} s of show`);

  const first = recap.narration.clips[0];
  if (first) {
    const served = await fetch(`${base}/api/recaps/${recap.id}/voice/${first.file}`);
    if (served.status !== 200 || !(served.headers.get("content-type") ?? "").startsWith("audio/")) problems.push(`The first recording is served as ${served.status} ${served.headers.get("content-type")}`);
    const stranger = await fetch(`${base}/api/recaps/${recap.id}/voice/${"0".repeat(64)}.wav`);
    if (stranger.status !== 404) problems.push(`A recording the recap does not name is answered with ${stranger.status} instead of 404`);
  }

  const keptBefore = await recordingsKept(home);
  const again = await runProcess(process.execPath, [CLI, "narrate", recap.id], { cwd: ROOT, env: context.env, timeoutMs: 60_000 });
  const allCached = new RegExp(`^${recap.narration.clips.length} recordings?, ${recap.narration.clips.length} from the cache`);
  if (again.code !== 0 || !allCached.test(again.stdout.trim())) problems.push(`recapp narrate on the same show did not take every recording from the cache: ${(again.stdout || again.stderr).trim()}`);
  if ((await recordingsKept(home)) !== keptBefore) problems.push("Narrating the same show again made new recordings");
  const renarrated = await fetchRecap(base, recap.id);
  if (JSON.stringify(renarrated.timeline) !== JSON.stringify(timeline)) problems.push("Narrating the same show again changed its timeline");
  log(`narration: recapp narrate on the same show: ${again.stdout.trim().split("\n")[0]}`);

  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "light" });
    await context.route(/\/live(\/wake)?$/, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(ASLEEP) }));
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.push(`Page error: ${error.message}`));
    await page.goto(`${base}/r/${recap.id}`, { waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 30_000 });
    const loaded = await page.evaluate(() => document.querySelectorAll('[data-testid="narration"] audio').length);
    const files = new Set(clips.map((clip) => clip.file)).size;
    if (loaded !== files) problems.push(`The page loaded ${loaded} recordings for ${files} files`);
    const controls = await page.evaluate(() => ({ mute: document.querySelector('[data-testid="mute"]') !== null, volume: document.querySelector('[data-testid="volume"]') !== null }));
    if (!controls.mute || !controls.volume) problems.push(`The sound controls are not all there: ${JSON.stringify(controls)}`);
    const desktopShot = join(screensDir, "sound-desktop.png");
    await page.screenshot({ path: desktopShot });
    screenshots.push(desktopShot);

    const measure = async (what: string): Promise<void> => {
      if (!(await waitInsideClip(page, clips, 300))) {
        const seen = await hear(page);
        problems.push(`After ${what} the show did not play inside a recording: ${seen.status} at ${seen.time} ms`);
        return;
      }
      let worst = 0;
      for (let sample = 0; sample < SAMPLES; sample++) {
        const heard = await hear(page);
        if (heard.audio === null) {
          problems.push(`After ${what} no recording plays at ${heard.time} ms, inside a spoken beat`);
          return;
        }
        if (heard.playingCount > 1) problems.push(`After ${what} ${heard.playingCount} recordings play at once`);
        worst = Math.max(worst, Math.abs(heard.audio - heard.time));
        await page.waitForTimeout(SAMPLE_EVERY_MS);
      }
      if (worst > DRIFT_MS) problems.push(`After ${what} the sound is ${Math.round(worst)} ms away from the show's clock`);
      log(`narration: after ${what} the sound is within ${Math.round(worst)} ms of the clock`);
    };
    const silent = async (what: string): Promise<void> => {
      await page.waitForTimeout(300);
      const heard = await hear(page);
      if (heard.playingCount > 0) problems.push(`${what}, ${heard.playingCount} recordings still play`);
    };

    await page.keyboard.press("Space");
    await measure("play");
    await page.keyboard.press("Space");
    await silent("While the show is paused");

    const now = (await hear(page)).time;
    const back = firstClipAfter(clips, 0, 2500) ?? clips[0];
    if (back) {
      await seek(page, back.start + 200, timeline.duration);
      await page.keyboard.press("Space");
      await measure(`a seek back to ${Math.round(back.start)} ms`);
    }
    const ahead = firstClipAfter(clips, Math.max(now, timeline.duration / 2), 2500) ?? clips[clips.length - 1];
    if (ahead) {
      await seek(page, ahead.start + 200, timeline.duration);
      await measure(`a seek forward to ${Math.round(ahead.start)} ms`);
    }
    const current = segmentIndexAt(timeline, (await hear(page)).time);
    const pointNow = timeline.segments[current]?.pointIndex ?? 0;
    if (timeline.points.slice(pointNow + 1).some((range) => range.end > range.start)) {
      await page.click('[data-testid="next-point"]');
      await measure("a change to the next point");
    } else {
      await page.click('[data-testid="previous-point"]');
      if ((await hear(page)).status !== "playing") await page.click(PLAY_PAUSE);
      await measure("a change to another point");
    }
    if ((await hear(page)).status === "playing") await page.keyboard.press("Space");
    await silent("After the last pause");

    problems.push(...(await checkWords(page, recap, timeline, log)));
    problems.push(...(await checkResume(page, recap, timeline, log)));
    problems.push(...(await switchVoice(page, base, home, recap, timeline, log)));

    const phone = await browser.newContext({ viewport: PHONE, colorScheme: "light", hasTouch: true, isMobile: true });
    await phone.route(/\/live(\/wake)?$/, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(ASLEEP) }));
    const small = await phone.newPage();
    await small.goto(`${base}/r/${recap.id}`, { waitUntil: "load" });
    await small.locator(READY).waitFor({ state: "visible", timeout: 30_000 });
    await small.locator('[data-testid="mute"]').scrollIntoViewIfNeeded();
    const fit = await small.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect() ?? null;
      return { width: document.documentElement.scrollWidth, mute: box('[data-testid="mute"]') };
    });
    if (fit.width > PHONE.width) problems.push(`With the sound control the phone page scrolls sideways to ${fit.width} px`);
    if (!fit.mute || fit.mute.right > PHONE.width || fit.mute.left < 0) problems.push(`On the phone the speaker control is not inside the screen: ${JSON.stringify(fit.mute)}`);
    const phoneShot = join(screensDir, "sound-phone.png");
    await small.screenshot({ path: phoneShot });
    screenshots.push(phoneShot);
    await phone.close();
  } finally {
    await browser.close();
  }
  return problems;
}

async function readCaption(page: Page): Promise<{ time: number; text: string; words: number | null; total: number; shown: string }> {
  return page.evaluate(() => {
    const caption = document.querySelector<HTMLElement>('[data-testid="caption"]');
    const player = document.querySelector<HTMLElement>('[data-testid="player"]');
    const words = [...(caption?.querySelectorAll<HTMLElement>(".caption-word") ?? [])];
    return {
      time: Number(player?.dataset.time ?? "NaN"),
      text: (caption?.textContent ?? "").replace(/\s+/g, " ").trim(),
      words: caption?.dataset.words === undefined ? null : Number(caption.dataset.words),
      total: words.length,
      shown: words.filter((word) => word.dataset.pending === undefined).map((word) => (word.textContent ?? "").trim()).join(" "),
    };
  });
}

async function checkWords(page: Page, recap: Recap, timeline: Timeline, log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const presentation = recap.presentation;
  if (!presentation) return problems;
  for (const clip of recap.narration?.clips ?? []) {
    const words = clip.words ?? [];
    const name = `The recording of beat ${clip.pointIndex + 1}.${clip.beatIndex + 1}`;
    if (words.length === 0) problems.push(`${name} carries no words`);
    if (words.some((word, index) => word.startMs > word.endMs || word.endMs > clip.durationMs + 1 || (index > 0 && word.startMs < (words[index - 1]?.startMs ?? 0)))) problems.push(`${name} has words out of order or past its end`);
  }
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  const cue = show.cues.find((candidate) => candidate.words && candidate.words.length >= 6 && candidate.end - candidate.start > 2500);
  if (!cue) return [...problems, "No sentence of the narration has six words or more, so the words were not watched appearing"];
  await seek(page, cue.start, timeline.duration);
  if ((await hear(page)).status !== "playing") await page.keyboard.press("Space");
  const seen: { time: number; words: number | null; total: number; shown: string; text: string }[] = [];
  const until = Date.now() + Math.min(4000, cue.end - cue.start);
  while (Date.now() < until) {
    seen.push(await readCaption(page));
    await page.waitForTimeout(200);
  }
  await page.keyboard.press("Space");
  const counts = seen.flatMap((sample) => (sample.text === cue.text && sample.words !== null ? [sample.words] : []));
  if (counts.length < 3) problems.push(`While "${cue.text}" was said the caption did not show it word by word: ${JSON.stringify(seen.slice(0, 3))}`);
  else {
    if (counts.some((count, index) => index > 0 && count < (counts[index - 1] ?? 0))) problems.push(`The words of "${cue.text}" went back while it was said: ${counts.join(", ")}`);
    if ((counts[0] ?? 0) >= (cue.words?.length ?? 0)) problems.push(`"${cue.text}" was shown whole from its start instead of word by word`);
    if ((counts[counts.length - 1] ?? 0) <= (counts[0] ?? 0)) problems.push(`No new word of "${cue.text}" appeared while it was said: ${counts.join(", ")}`);
    for (const sample of seen) {
      if (sample.text !== cue.text || sample.words === null) continue;
      const expected = spokenWordsAt(cue, sample.time);
      if (expected !== null && Math.abs(sample.words - expected) > 1) problems.push(`At ${sample.time} ms the caption shows ${sample.words} words of "${cue.text}" instead of ${expected}`);
    }
  }
  log(`narration: "${cue.text.slice(0, 40)}…" appeared word by word: ${counts.join(", ")} of ${cue.words?.length ?? 0}`);
  return problems;
}

async function checkResume(page: Page, recap: Recap, timeline: Timeline, log: (line: string) => void): Promise<string[]> {
  const presentation = recap.presentation;
  if (!presentation) return [];
  const show = showOf({ presentation, timeline, snapshots: recap.snapshots, failures: recap.failures });
  const cue = show.cues.find((candidate) => !candidate.acting && candidate.end - candidate.start > HEARD_ENOUGH_MS + 1500 && show.timeline.segments[candidate.segmentIndex]?.kind === "say");
  if (!cue) return ["No sentence lasts long enough to leave the show in the middle of it"];
  const leaveAt = cue.start + HEARD_ENOUGH_MS + 400;
  await seek(page, cue.start, timeline.duration);
  if ((await hear(page)).status !== "playing") await page.keyboard.press("Space");
  const reached = await page
    .waitForFunction((at) => Number(document.querySelector<HTMLElement>('[data-testid="player"]')?.dataset.time ?? "0") >= at, leaveAt, { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (!reached) return [`The show did not play to ${leaveAt} ms to be left there`];
  const stage = await page.locator('[data-testid="stage"]').boundingBox();
  if (!stage) return ["The stage is not on screen"];
  await page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height / 2);
  const left = await hear(page);
  const back = await page
    .locator('[data-testid="back-to-show"]')
    .first()
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!back) return [`Touching the page at ${left.time} ms gave no way back to the show, so resuming was not checked (the live page belongs to S4b)`];
  await page.locator('[data-testid="back-to-show"]').first().click();
  const resumed = await hear(page);
  const expected = resumeMoment(show, left.time);
  const problems: string[] = [];
  if (expected !== cue.start) problems.push(`Left ${left.time - cue.start} ms into "${cue.text}", the show should resume at its start ${cue.start} ms, the rule gives ${expected} ms`);
  if (resumed.time < cue.start - 50 || resumed.time > cue.start + 600) problems.push(`Left at ${left.time} ms, ${left.time - cue.start} ms into "${cue.text}", the show resumed at ${resumed.time} ms instead of the start of that sentence at ${cue.start} ms`);
  if (resumed.status !== "playing") problems.push(`Back to the show left the player ${resumed.status}`);
  log(`narration: left ${Math.round(left.time - cue.start)} ms into a sentence at ${Math.round(left.time)} ms, the show went on from ${Math.round(resumed.time)} ms, the sentence starts at ${Math.round(cue.start)} ms`);
  await page.keyboard.press("Space");
  return problems;
}

async function choose(base: string, voiceId: string): Promise<string> {
  const put = await fetch(`${base}/api/voice`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ voiceId }) });
  if (!put.ok) return `PUT /api/voice answered ${put.status}`;
  return "";
}

async function switchVoice(page: Page, base: string, home: string, recap: Recap, timeline: Timeline, log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  const from = VOICES.find((voice) => voice.id === recap.narration?.voiceId);
  const to = VOICES.find((voice) => voice.id !== recap.narration?.voiceId);
  if (!from || !to) return [`The recap is narrated in ${recap.narration?.voiceId}, which is not one of the offered voices`];
  const original = recap.narration?.clips ?? [];
  const offered = (await (await fetch(`${base}/api/voice`)).json()) as { provider: string | null; voiceId: string; voices: { id: string }[] };
  if (offered.provider !== "fake" || offered.voiceId !== from.id || offered.voices.length !== VOICES.length) problems.push(`GET /api/voice answered ${JSON.stringify(offered)}`);
  const refused = await fetch(`${base}/api/voice`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ voiceId: "not-offered" }) });
  if (refused.status !== 400) problems.push(`PUT /api/voice with a voice that is not offered answered ${refused.status} instead of 400`);

  const narrateIn = async (voiceId: string): Promise<{ recap: Recap; took: number } | null> => {
    const started = Date.now();
    const chosen = await choose(base, voiceId);
    if (chosen) {
      problems.push(chosen);
      return null;
    }
    const response = await fetch(`${base}/api/recaps/${recap.id}/narration`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    if (!response.ok) {
      problems.push(`Narrating in ${voiceId} answered ${response.status}: ${await response.text()}`);
      return null;
    }
    return { recap: await fetchRecap(base, recap.id), took: Date.now() - started };
  };

  const keptBefore = await recordingsKept(home);
  const other = await narrateIn(to.id);
  if (other) {
    const made = other.recap;
    const files = made.narration?.clips.map((clip) => clip.file) ?? [];
    if (made.narration?.voiceId !== to.id) problems.push(`After choosing ${to.name} the narration is in ${made.narration?.voiceId}`);
    if (files.some((file) => original.some((clip) => clip.file === file))) problems.push(`After choosing ${to.name} some recordings are the old ones`);
    if (!made.timeline || made.timeline.duration === timeline.duration) problems.push(`After choosing ${to.name} the timeline was not rebuilt: it still lasts ${made.timeline?.duration} ms`);
    problems.push(...narrationProblems(made).map((line) => `In ${to.name}: ${line}`));
    await page.reload({ waitUntil: "load" });
    await page.locator(READY).waitFor({ state: "visible", timeout: 30_000 });
    const loaded = await page.evaluate(() => [...document.querySelectorAll<HTMLAudioElement>('[data-testid="narration"] audio')].map((audio) => audio.dataset.file ?? ""));
    if (loaded.length === 0 || loaded.some((file) => !files.includes(file))) problems.push(`After choosing ${to.name} the page loaded other recordings than the recap names`);
    log(`narration: ${to.name} in ${(other.took / 1000).toFixed(1)} s, ${(await recordingsKept(home)) - keptBefore} new recordings, ${Math.round((made.timeline?.duration ?? 0) / 1000)} s of show`);
  }

  const keptMiddle = await recordingsKept(home);
  const back = await narrateIn(from.id);
  if (back) {
    if ((await recordingsKept(home)) !== keptMiddle) problems.push(`Going back to ${from.name} made ${(await recordingsKept(home)) - keptMiddle} new recordings instead of none`);
    if (JSON.stringify(back.recap.narration?.clips) !== JSON.stringify(original)) problems.push(`Going back to ${from.name} did not bring the first recordings back`);
    if (JSON.stringify(back.recap.timeline) !== JSON.stringify(timeline)) problems.push(`Going back to ${from.name} did not bring the first timeline back`);
    log(`narration: back to ${from.name} in ${(back.took / 1000).toFixed(1)} s with no new recordings`);
  }
  return problems;
}
