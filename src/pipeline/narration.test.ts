import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { buildTimeline, POINT_GAP_MS, SPOKEN_PAD_MS, type Beat, type Presentation } from "../presentation.js";
import type { Recap } from "../recap.js";
import { fakeVoice } from "../voice/fake.js";
import type { SpeakOptions, VoiceProvider } from "../voice/types.js";
import { addNarration, languageCode, linesToSay, MAX_NARRATION_CHARACTERS, narrate, narrationNote, spokenText } from "./narration.js";

const homes: string[] = [];

after(async () => {
  await Promise.all(homes.map((home) => rm(home, { recursive: true, force: true })));
});

async function home(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-narration-"));
  homes.push(dir);
  return dir;
}

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const act = (text: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query: text, value: "" });
const none = { kind: "none", source: "", caption: "" } as const;

const presentation: Presentation = {
  points: [
    { title: "One", relatesTo: [1], beats: [say("Here is the **board**."), act("Vote"), say("It moved `up`.")], visual: none },
    { title: "Two", relatesTo: [1], beats: [act("Save"), say("Saved in _ideas_json_.")], visual: none },
  ],
};

function counting(fail = false): VoiceProvider & { calls: { text: string; language: string | null }[] } {
  const voice = fakeVoice({});
  const counted = {
    ...voice,
    calls: [] as { text: string; language: string | null }[],
    async speak(text: string, options: SpeakOptions = {}) {
      counted.calls.push({ text, language: options.language ?? null });
      if (fail) throw new Error("ElevenLabs refused to speak: 401 invalid");
      return voice.speak(text);
    },
  };
  return counted;
}

function recapOf(language: string | null = null): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-28T07:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: tmpdir() },
    options: { model: null, language, reset: false },
    stages: [],
    requests: [],
    brief: null,
    copyId: null,
    presentation: structuredClone(presentation),
    product: null,
    snapshots: [],
    failures: [],
    timeline: buildTimeline(presentation, [], []),
  };
}

test("what is spoken is the caption without formatting marks", () => {
  assert.equal(spokenText("Here is the **board** with `votes`."), "Here is the board with votes.");
  assert.equal(spokenText("Saved in _ideas_json_ and __bold__."), "Saved in ideas json and bold.");
  assert.equal(spokenText("  `*_`  "), "");
  assert.equal(spokenText("Мы сохранили *идеи*."), "Мы сохранили идеи.");
});

test("a language is passed on only as a two-letter code", () => {
  assert.equal(languageCode(null), null);
  assert.equal(languageCode(""), null);
  assert.equal(languageCode("ru"), "ru");
  assert.equal(languageCode("EN-us"), "en");
  assert.equal(languageCode("Russian"), "ru");
  assert.equal(languageCode("русский"), "ru");
  assert.equal(languageCode("the person's language"), null);
  assert.equal(languageCode("Klingon"), null);
});

test("only say beats are spoken, and nothing beyond the limit", () => {
  const all = linesToSay(presentation);
  assert.deepEqual(
    all.lines.map((line) => [line.pointIndex, line.beatIndex, line.text]),
    [
      [0, 0, "Here is the board."],
      [0, 2, "It moved up."],
      [1, 1, "Saved in ideas json."],
    ],
  );
  assert.equal(all.characters, "Here is the board.It moved up.Saved in ideas json.".length);
  assert.equal(all.beyond, 0);
  const limited = linesToSay(presentation, 31);
  assert.equal(limited.lines.length, 2);
  assert.equal(limited.beyond, 1);
  assert.equal(MAX_NARRATION_CHARACTERS, 12_000);
  const long: Presentation = { points: [{ title: "Long", relatesTo: [], beats: [say("x".repeat(7000)), say("y".repeat(7000)), say("z")], visual: none }] };
  const cut = linesToSay(long);
  assert.equal(cut.lines.length, 1);
  assert.equal(cut.beyond, 2, "what comes after the limit plays without voice, even when it would fit");
});

test("every say beat gets a recording, and a second time they all come from the cache", async () => {
  const dir = await home();
  const voice = counting();
  const first = await narrate(presentation, "Russian", voice, { home: dir });
  assert.equal(voice.calls.length, 3);
  assert.ok(voice.calls.every((call) => call.language === "ru"));
  assert.deepEqual(
    first.narration.clips.map((clip) => [clip.pointIndex, clip.beatIndex]),
    [
      [0, 0],
      [0, 2],
      [1, 1],
    ],
  );
  assert.ok(first.narration.clips.every((clip) => /^[a-f0-9]{64}\.wav$/.test(clip.file) && clip.durationMs > 0));
  assert.equal(first.cached, 0);
  assert.equal(first.narration.provider, "fake");
  const second = await narrate(presentation, "Russian", voice, { home: dir });
  assert.equal(voice.calls.length, 3, "the same show prepared again makes no new recording");
  assert.equal(second.cached, 3);
  assert.deepEqual(second.narration.clips, first.narration.clips);
  assert.equal(narrationNote(second), `3 recordings, 3 from the cache, ${first.narration.characters} characters spoken`);
});

test("the timeline of a narrated recap follows the real lengths", async () => {
  const dir = await home();
  const recap = recapOf("en");
  const note = await addNarration(recap, { provider: counting(), home: dir });
  assert.match(note, /^3 recordings, 0 from the cache, \d+ characters spoken$/);
  const clips = recap.narration?.clips ?? [];
  assert.equal(clips.length, 3);
  const segments = recap.timeline?.segments ?? [];
  const spokenSegments = segments.filter((segment) => segment.kind === "say");
  spokenSegments.forEach((segment, index) => {
    const clip = clips[index];
    assert.ok(clip);
    assert.deepEqual(segment.clip, { file: clip.file, durationMs: clip.durationMs, words: clip.words });
    assert.ok((clip.words?.length ?? 0) > 0, "every recording carries its words");
    assert.equal(segment.end - segment.start, Math.ceil(clip.durationMs) + SPOKEN_PAD_MS);
  });
  const total = segments.reduce((sum, segment) => sum + segment.end - segment.start, 0) + POINT_GAP_MS;
  assert.equal(recap.timeline?.duration, total);
});

test("without a voice, or when it fails, the show keeps its timing and the note says why", async () => {
  const dir = await home();
  const silent = recapOf();
  const before = structuredClone(silent.timeline);
  assert.match(await addNarration(silent, { provider: null, home: dir }), /No voice is set up/);
  assert.equal(silent.narration, null);
  assert.deepEqual(silent.timeline, before);

  const failing = recapOf();
  const note = await addNarration(failing, { provider: counting(true), home: dir });
  assert.match(note, /could not be spoken.*401 invalid/);
  assert.equal(failing.narration, null);
  assert.deepEqual(failing.timeline, before);
});

test("a narration that is redone and fails keeps the one that was there", async () => {
  const dir = await home();
  const recap = recapOf();
  await addNarration(recap, { provider: counting(), home: dir });
  const kept = structuredClone({ narration: recap.narration, timeline: recap.timeline });
  await addNarration(recap, { provider: counting(true), home: join(dir, "elsewhere") });
  assert.deepEqual({ narration: recap.narration, timeline: recap.timeline }, kept);
});
