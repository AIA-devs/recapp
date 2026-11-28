import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { cachedSpeech, speechHash, spoken } from "./cache.js";
import { fakeVoice } from "./fake.js";
import type { VoiceProvider } from "./types.js";

const homes: string[] = [];

after(async () => {
  await Promise.all(homes.map((home) => rm(home, { recursive: true, force: true })));
});

async function home(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-voice-"));
  homes.push(dir);
  return dir;
}

function counting(): VoiceProvider & { calls: number } {
  const voice = fakeVoice({});
  const counted = {
    ...voice,
    calls: 0,
    async speak(text: string) {
      counted.calls += 1;
      return voice.speak(text);
    },
  };
  return counted;
}

test("a sentence is spoken once and read from the cache after that", async () => {
  const dir = await home();
  const voice = counting();
  const first = await spoken(voice, "Three votes each.", { home: dir });
  const second = await spoken(voice, "Three votes each.", { home: dir });
  assert.equal(voice.calls, 1);
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(second.file, first.file);
  assert.equal(second.durationMs, first.durationMs);
  assert.equal(first.characters, "Three votes each.".length);
  const kept = await cachedSpeech(first.file, dir);
  assert.equal(kept?.durationMs, first.durationMs);
  assert.equal((await readFile(kept?.path ?? "")).toString("latin1", 0, 4), "RIFF");
});

test("two requests for the same sentence at once make one call", async () => {
  const dir = await home();
  const voice = counting();
  const [a, b] = await Promise.all([spoken(voice, "At the same time.", { home: dir }), spoken(voice, "At the same time.", { home: dir })]);
  assert.equal(voice.calls, 1);
  assert.equal(a.file, b.file);
});

test("another text, voice, model or language is another recording", async () => {
  const voice = fakeVoice({});
  const base = speechHash(voice, "Hello");
  assert.notEqual(speechHash(voice, "Hello."), base);
  assert.notEqual(speechHash({ ...voice, voiceId: "other" }, "Hello"), base);
  assert.notEqual(speechHash({ ...voice, model: "other" }, "Hello"), base);
  assert.notEqual(speechHash(voice, "Hello", "ru"), base);
  assert.equal(speechHash(voice, "Hello", null), base);
});

test("only a recording that was made here is served", async () => {
  const dir = await home();
  const made = await spoken(fakeVoice({}), "Real.", { home: dir });
  assert.equal(await cachedSpeech("../elevenlabs.key", dir), null);
  assert.equal(await cachedSpeech(`${"a".repeat(64)}.wav`, dir), null);
  assert.equal(await cachedSpeech(made.file.replace(".wav", ".mp3"), dir), null);
  assert.equal(await cachedSpeech(`${made.hash}.json`, dir), null);
});

test("a failed call leaves nothing behind and can be tried again", async () => {
  const dir = await home();
  const voice = fakeVoice({});
  let fail = true;
  const flaky: VoiceProvider = {
    ...voice,
    async speak(text) {
      if (fail) throw new Error("no voice today");
      return voice.speak(text);
    },
  };
  await assert.rejects(spoken(flaky, "Again.", { home: dir }), /no voice today/);
  fail = false;
  assert.equal((await spoken(flaky, "Again.", { home: dir })).cached, false);
});

test("the words and their times are kept with a recording, and a recording kept without them is made again once", async () => {
  const dir = await home();
  const voice = counting();
  const first = await spoken(voice, "Three votes each.", { home: dir });
  assert.deepEqual(
    (first.words ?? []).map((word) => word.text),
    ["Three", "votes", "each."],
  );
  assert.equal(first.words?.[0]?.startMs, 0);
  assert.equal(first.words?.[2]?.endMs, first.durationMs);
  const again = await spoken(voice, "Three votes each.", { home: dir });
  assert.deepEqual(again.words, first.words);
  const record = join(dir, "voice", `${first.hash}.json`);
  const { words: _dropped, ...older } = JSON.parse(await readFile(record, "utf8")) as Record<string, unknown>;
  await writeFile(record, JSON.stringify(older));
  assert.ok(await cachedSpeech(first.file, dir), "a recording kept without words is still served");
  const remade = await spoken(voice, "Three votes each.", { home: dir });
  assert.equal(voice.calls, 2);
  assert.equal(remade.cached, false);
  assert.deepEqual(remade.words, first.words);
  assert.equal((await spoken(voice, "Three votes each.", { home: dir })).cached, true);
  assert.equal(voice.calls, 2);
});

test("a voice that gives no words gets them spread over its recording", async () => {
  const dir = await home();
  const voice = fakeVoice({});
  const silent: VoiceProvider = {
    ...voice,
    async speak(text) {
      const made = await voice.speak(text);
      return { audio: made.audio, format: made.format, durationMs: made.durationMs };
    },
  };
  const made = await spoken(silent, "One two", { home: dir });
  assert.deepEqual(made.words, [
    { text: "One", startMs: 0, endMs: Math.round(made.durationMs / 2) },
    { text: "two", startMs: Math.round(made.durationMs / 2), endMs: made.durationMs },
  ]);
});

test("a recording kept with the length its frames add up to is given the length that is heard", async () => {
  const dir = await home();
  const size = Math.floor((144 * 128000) / 44100);
  const audio = Buffer.alloc(75 * size);
  for (let index = 0; index < 75; index += 1) audio.set([0xff, 0xfb, 0x90, 0x00], index * size);
  audio.write("Info", 36, "latin1");
  audio.writeUInt32BE(0x0f, 40);
  audio.write("Lavf", 156, "latin1");
  audio.set([0x24, 0x02, 0xc0], 156 + 21);
  const voice: VoiceProvider = {
    ...fakeVoice({}),
    async speak() {
      return { audio, format: "mp3", durationMs: 1959, words: [{ text: "Hello", startMs: 0, endMs: 1904 }] };
    },
  };
  assert.equal((await spoken(voice, "Hello", { home: dir })).durationMs, 1959);
  assert.equal((await spoken(voice, "Hello", { home: dir })).durationMs, 1904);
});
