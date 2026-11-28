import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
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
