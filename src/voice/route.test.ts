import assert from "node:assert/strict";
import { test } from "node:test";
import { RECORDING_PATH, refersTo } from "./route.js";

const FILE = `${"a".repeat(64)}.mp3`;
const OTHER = `${"b".repeat(64)}.wav`;
const narration = { provider: "fake", model: "tone", voiceId: "tone", characters: 5, clips: [{ pointIndex: 0, beatIndex: 1, file: FILE, durationMs: 900 }] };

test("a recording belongs to a recap as a narration clip or as the speech of one of its answers", () => {
  assert.equal(refersTo({ narration }, [], FILE), true);
  assert.equal(refersTo({ narration }, [], OTHER), false);
  assert.equal(refersTo({ narration: null }, [{ speech: [{ file: OTHER, durationMs: 400, text: "Yes." }] }], OTHER), true);
  assert.equal(refersTo({}, [{}], FILE), false);
});

test("the path of a recording names a recap and a file of the cache, nothing else", () => {
  assert.deepEqual(RECORDING_PATH.exec(`/api/recaps/1a2b3c4d/voice/${FILE}`)?.slice(1), ["1a2b3c4d", FILE]);
  assert.equal(RECORDING_PATH.exec("/api/recaps/1a2b3c4d/voice/../elevenlabs.key"), null);
  assert.equal(RECORDING_PATH.exec(`/api/recaps/1a2b3c4d/voice/${"a".repeat(64)}.json`), null);
  assert.equal(RECORDING_PATH.exec(`/api/recaps/1a2b3c4d/voice/${"A".repeat(64)}.mp3`), null);
});
