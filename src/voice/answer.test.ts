import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { SpokenPart } from "../ask/types.js";
import { AnswerSpeech, type Speak } from "./answer.js";
import { fakeVoice } from "./fake.js";

const homes: string[] = [];
after(() => Promise.all(homes.map((home) => rm(home, { recursive: true, force: true }))));

async function home(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-speech-"));
  homes.push(dir);
  return dir;
}

test("sentences are spoken through the cache and handed over in order", async () => {
  const parts: { part: SpokenPart; index: number }[] = [];
  const speech = new AnswerSpeech({ provider: fakeVoice({}), signal: new AbortController().signal, home: await home(), onPart: (part, index) => parts.push({ part, index }) });
  speech.push("Each visitor has three votes. ");
  speech.push("They are kept in **a file**, see 0:07.");
  await speech.end();
  assert.deepEqual(
    parts.map(({ part, index }) => [index, part.text]),
    [
      [0, "Each visitor has three votes."],
      [1, "They are kept in a file, see 0:07."],
    ],
  );
  for (const { part } of parts) {
    assert.match(part.file, /^[a-f0-9]{64}\.wav$/);
    assert.ok(part.durationMs > 0);
  }
  assert.equal(speech.characters, parts.reduce((sum, { part }) => sum + part.text.length, 0));
});

test("a slow first sentence does not let the second overtake it", async () => {
  const order: string[] = [];
  const speak: Speak = async (_provider, text) => {
    await new Promise((resolve) => setTimeout(resolve, text.startsWith("The first") ? 60 : 5));
    return { hash: "0".repeat(64), file: `${text.length}.wav`, format: "wav", durationMs: 100, characters: text.length, cached: false };
  };
  const speech = new AnswerSpeech({ provider: fakeVoice({}), signal: new AbortController().signal, speak, onPart: (part) => order.push(part.text) });
  speech.push("The first sentence is slow to make. The second sentence is quick to make. ");
  await speech.end();
  assert.deepEqual(order, ["The first sentence is slow to make.", "The second sentence is quick to make."]);
});

test("a failure of the voice is reported once and the rest goes on", async () => {
  const failures: unknown[] = [];
  const texts: string[] = [];
  let calls = 0;
  const speak: Speak = async (_provider, text) => {
    calls += 1;
    if (calls === 1) throw new Error("ElevenLabs refused to speak: 401");
    return { hash: "0".repeat(64), file: "a.wav", format: "wav", durationMs: 100, characters: text.length, cached: false };
  };
  const speech = new AnswerSpeech({ provider: fakeVoice({}), signal: new AbortController().signal, speak, onPart: (part) => texts.push(part.text), onFailure: (error) => failures.push(error) });
  speech.push("The first sentence cannot be spoken. The second sentence can be spoken. ");
  await speech.end();
  assert.equal(failures.length, 1);
  assert.deepEqual(texts, ["The second sentence can be spoken."]);
});

test("a stopped answer says nothing more", async () => {
  const stop = new AbortController();
  const texts: string[] = [];
  const speech = new AnswerSpeech({ provider: fakeVoice({}), signal: stop.signal, home: await home(), onPart: (part) => texts.push(part.text) });
  speech.push("The first sentence is spoken as usual. ");
  await new Promise((resolve) => setTimeout(resolve, 50));
  stop.abort();
  speech.push("The second sentence comes after the stop. ");
  await speech.end();
  assert.deepEqual(texts, ["The first sentence is spoken as usual."]);
});
