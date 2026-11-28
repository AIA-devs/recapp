import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import type { Recap } from "../recap.js";
import { fakeVoice } from "./fake.js";
import { insideLine, pickedLine } from "./guide.js";
import { guideTexts, keptOwnLines, ownTexts, recordAllOwnLines } from "./own.js";
import { THINKING_LINES } from "./thinking.js";
import type { VoiceProvider } from "./types.js";

const roots: string[] = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

function drawn(narrated = true): Recap {
  const recap = sampleRecap();
  const point = recap.presentation?.points[1];
  assert.ok(point);
  point.scene = {
    visual: {
      template: "flow",
      data: { nodes: [{ id: "board", label: "Idea board" }, { id: "api", label: "Votes API → Store", inside: { nodes: [{ id: "limit", label: "Rate limit" }], edges: [{ from: "limit", to: "limit", label: "retry" }] } }], edges: [{ id: "vote", from: "board", to: "api" }], groups: [{ id: "server", label: "Server" }] },
      steps: [{}],
    },
    stepMs: [800],
  };
  if (narrated) recap.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
  return recap;
}

test("the lines about a visual are one for every object the viewer can pick and one for every node they can go into, at every level", () => {
  assert.deepEqual(guideTexts(drawn().presentation), [
    pickedLine("Idea board"),
    insideLine("Votes API to Store"),
    pickedLine("Rate limit"),
    pickedLine("retry"),
    pickedLine("Idea board to Votes API to Store"),
    pickedLine("Server"),
  ]);
  assert.deepEqual(guideTexts(sampleRecap().presentation), []);
  assert.deepEqual(ownTexts(drawn()).slice(0, THINKING_LINES.length), [...THINKING_LINES]);
});

test("the agent's own lines are made once in the narration's voice and kept, and none without a narration or in another voice", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-own-"));
  roots.push(home);
  const said: string[] = [];
  const counting: VoiceProvider = {
    ...fakeVoice({}, "river"),
    async speak(text, options) {
      said.push(text);
      return fakeVoice({}, "river").speak(text, options);
    },
  };
  const recap = drawn();
  const first = await recordAllOwnLines(recap, counting, { home });
  const texts = ownTexts(recap);
  assert.equal(first.made, texts.length + 4);
  assert.equal(said.length, texts.length + 4);
  assert.equal(first.characters, said.reduce((sum, text) => sum + text.length, 0));
  assert.ok(keptOwnLines(recap, texts).every((line) => line !== null));
  assert.equal(recap.bridge?.lines.length, 4);
  assert.deepEqual(await recordAllOwnLines(recap, counting, { home }), { made: 0, characters: 0 });
  assert.equal(said.length, texts.length + 4);

  const silent = drawn(false);
  assert.deepEqual(await recordAllOwnLines(silent, counting, { home }), { made: 0, characters: 0 });
  const other = drawn();
  assert.deepEqual(await recordAllOwnLines(other, { ...counting, name: "elevenlabs" }, { home }), { made: 0, characters: 0 });
  assert.equal(said.length, texts.length + 4);
});
