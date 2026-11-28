import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRecap } from "../ask/testing.js";
import { BRIDGE_LINES, bridgeKept, bridgeSpoken, bridgeStep, COVER_MS, NO_BRIDGE, SILENT_HOLD_MS, type BridgeEffect, type BridgeEvent, type BridgeState } from "./bridge.js";

function play(state: BridgeState, ...events: BridgeEvent[]): { state: BridgeState; effects: BridgeEffect[] } {
  const effects: BridgeEffect[] = [];
  let current = state;
  for (const event of events) {
    const step = bridgeStep(current, event);
    current = step.state;
    effects.push(...step.effects);
  }
  return { state: current, effects };
}

const back: BridgeEvent = { type: "back", target: 4200, title: "Taking a vote back", lines: BRIDGE_LINES.length };

test("going back covers the stage, changes the picture under the cover, says the line and only then plays", () => {
  const covering = bridgeStep(NO_BRIDGE, back);
  assert.equal(covering.state.phase, "covering");
  assert.equal(covering.state.title, "Taking a vote back");
  assert.deepEqual(covering.effects, [{ type: "silence" }, { type: "coverFor", ms: COVER_MS, turn: 1 }]);
  const speaking = bridgeStep(covering.state, { type: "covered", turn: 1 });
  assert.equal(speaking.state.phase, "speaking");
  assert.deepEqual(speaking.effects, [
    { type: "seek", target: 4200 },
    { type: "say", line: 0, turn: 1 },
  ]);
  const done = bridgeStep(speaking.state, { type: "said", turn: 1 });
  assert.equal(done.state.phase, "idle");
  assert.deepEqual(done.effects, [{ type: "play", target: 4200 }]);
});

test("the lines vary from one return to the next and come round again", () => {
  let state = NO_BRIDGE;
  const said: number[] = [];
  for (let index = 0; index < BRIDGE_LINES.length + 1; index++) {
    const turn = index + 1;
    const step = play(state, back, { type: "covered", turn }, { type: "said", turn });
    state = step.state;
    const say = step.effects.find((effect) => effect.type === "say");
    if (say?.type === "say") said.push(say.line);
  }
  assert.deepEqual(said, [0, 1, 2, 3, 0]);
  assert.ok(BRIDGE_LINES.every((line) => line.length <= 45));
  assert.equal(new Set(BRIDGE_LINES).size, BRIDGE_LINES.length);
  assert.ok(BRIDGE_LINES.length >= 3 && BRIDGE_LINES.every((line) => /\bdemo\b/.test(line) && !/walkthrough|show/.test(line)));
});

test("without a spoken line the stage is still covered for a moment before the show plays", () => {
  const step = play(NO_BRIDGE, { ...back, lines: 0 }, { type: "covered", turn: 1 });
  assert.equal(step.state.line, null);
  assert.deepEqual(step.effects.slice(2), [
    { type: "seek", target: 4200 },
    { type: "holdFor", ms: SILENT_HOLD_MS, turn: 1 },
  ]);
  assert.deepEqual(bridgeStep(step.state, { type: "said", turn: 1 }).effects, [{ type: "play", target: 4200 }]);
});

test("speaking or taking over during the bridge stops the line, drops the cover and plays nothing", () => {
  const covering = bridgeStep(NO_BRIDGE, back).state;
  const early = bridgeStep(covering, { type: "cancel" });
  assert.equal(early.state.phase, "idle");
  assert.deepEqual(early.effects, [{ type: "stopLine" }]);
  assert.deepEqual(bridgeStep(early.state, { type: "covered", turn: 1 }).effects, []);
  const speaking = play(NO_BRIDGE, back, { type: "covered", turn: 1 }).state;
  const stopped = bridgeStep(speaking, { type: "cancel" });
  assert.deepEqual(stopped.effects, [{ type: "stopLine" }]);
  assert.deepEqual(bridgeStep(stopped.state, { type: "said", turn: 1 }).effects, []);
  assert.deepEqual(bridgeStep(NO_BRIDGE, { type: "cancel" }).effects, []);
});

test("a second request to go back while the bridge runs changes nothing, and a late timer of an old bridge is ignored", () => {
  const covering = bridgeStep(NO_BRIDGE, back).state;
  assert.deepEqual(bridgeStep(covering, { ...back, target: 9000 }), { state: covering, effects: [] });
  const again = play(covering, { type: "cancel" }, back).state;
  assert.equal(again.turn, 2);
  assert.deepEqual(bridgeStep(again, { type: "covered", turn: 1 }).effects, []);
  assert.equal(bridgeStep(again, { type: "covered", turn: 2 }).state.phase, "speaking");
});

test("the line is spoken only for an English recap that has a narration", () => {
  const recap = sampleRecap();
  assert.equal(bridgeSpoken(recap), false);
  recap.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
  assert.equal(bridgeSpoken(recap), true);
  recap.options.language = "Russian";
  assert.equal(bridgeSpoken(recap), false);
  recap.options.language = null;
  recap.narration.clips = [];
  assert.equal(bridgeSpoken(recap), false);
});

test("lines kept with the recap are used only for the voice of its narration", () => {
  const recap = sampleRecap();
  recap.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
  const lines = BRIDGE_LINES.map((text, index) => ({ file: `${String(index).repeat(64)}.wav`, durationMs: 1000, text }));
  recap.bridge = { provider: "fake", voiceId: "river", lines };
  assert.equal(bridgeKept(recap), recap.bridge);
  recap.narration.voiceId = "brian";
  assert.equal(bridgeKept(recap), null);
  recap.narration.voiceId = "river";
  recap.bridge = { provider: "fake", voiceId: "river", lines: lines.slice(1) };
  assert.equal(bridgeKept(recap), null);
});

test("going back silences an answer or the thinking line before anything else, with a spoken line or without one", () => {
  for (const lines of [BRIDGE_LINES.length, 0]) {
    const effects: BridgeEffect[] = bridgeStep(NO_BRIDGE, { ...back, lines }).effects;
    assert.deepEqual(effects[0], { type: "silence" });
    assert.equal(effects.findIndex((effect: BridgeEffect) => effect.type === "say" || effect.type === "play"), -1);
  }
  const busy = bridgeStep(NO_BRIDGE, back).state;
  assert.deepEqual(bridgeStep(busy, back).effects, []);
});
