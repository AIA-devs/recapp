import assert from "node:assert/strict";
import { test } from "node:test";
import { FAKE_TRANSCRIPT, fakeDurationMs, fakeVoice, toneWav, wavDurationMs } from "./fake.js";

test("the fake voice speaks for a time that follows the length of the text", async () => {
  const voice = fakeVoice({});
  const short = await voice.speak("Hi.");
  const long = await voice.speak("A much longer sentence that takes more time to say.");
  assert.equal(short.format, "wav");
  assert.equal(short.durationMs, fakeDurationMs("Hi."));
  assert.ok(long.durationMs > short.durationMs);
  assert.equal(wavDurationMs(long.audio), long.durationMs);
  assert.equal(long.audio.toString("latin1", 0, 4), "RIFF");
});

test("a tone file says how long it is", () => {
  assert.equal(wavDurationMs(toneWav(1500)), 1500);
  assert.equal(wavDurationMs(Buffer.from("nothing")), 0);
});

test("the fake voice hears a fixed sentence, or the one it is given", async () => {
  assert.deepEqual(await fakeVoice({}).transcribe(Buffer.alloc(4), { mimeType: "audio/wav" }), { text: FAKE_TRANSCRIPT, language: "en" });
  assert.equal((await fakeVoice({ RECAPP_FAKE_TRANSCRIPT: " Why three votes? " }).transcribe(Buffer.alloc(4), { mimeType: "audio/wav" })).text, "Why three votes?");
});
