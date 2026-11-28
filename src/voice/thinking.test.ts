import assert from "node:assert/strict";
import { test } from "node:test";
import { answerWaits, NO_THINKING, pickLine, THINKING_LINES, THINKING_TEXT_MS, thinkingStep, type ThinkingEffect, type ThinkingEvent, type ThinkingState } from "./thinking.js";

const COUNT = THINKING_LINES.length;

function play(state: ThinkingState, ...events: ThinkingEvent[]): { state: ThinkingState; effects: ThinkingEffect[] } {
  const effects: ThinkingEffect[] = [];
  let current = state;
  for (const event of events) {
    const step = thinkingStep(current, event);
    current = step.state;
    effects.push(...step.effects);
  }
  return { state: current, effects };
}

const spoken = (pick = 0, voiced = true): ThinkingEvent => ({ type: "asked", spoken: true, lines: COUNT, voiced, pick });

test("the lines are short and say that the answer is coming", () => {
  assert.ok(COUNT >= 3);
  for (const line of THINKING_LINES) assert.ok(line.length <= 45 && /[.!]$/.test(line), line);
});

test("a wording is never said twice in a row, and every wording comes up", () => {
  const seen = new Set<number>();
  for (let last = 0; last < COUNT; last++) {
    for (const pick of [0, 0.2, 0.5, 0.8, 0.999]) {
      const line = pickLine(last, COUNT, pick);
      assert.notEqual(line, last);
      assert.ok(line >= 0 && line < COUNT);
      seen.add(line);
    }
  }
  assert.equal(seen.size, COUNT);
  assert.equal(pickLine(null, COUNT, 0.999), COUNT - 1);
  assert.equal(pickLine(3, 1, 0.5), 0);
});

test("a spoken question that was sent gets the line, said in the recap's voice", () => {
  const { state, effects } = play(NO_THINKING, spoken(0));
  assert.equal(state.mode, "voiced");
  assert.deepEqual(effects, [{ type: "play", line: 0, turn: 1 }]);
  assert.equal(answerWaits(state), true);
});

test("a typed question gets no line", () => {
  assert.deepEqual(thinkingStep(NO_THINKING, { type: "asked", spoken: false, lines: COUNT, voiced: true, pick: 0 }), { state: NO_THINKING, effects: [] });
});

test("muted or without a recording the line is shown as text for a moment", () => {
  for (const event of [spoken(0, false), { type: "asked", spoken: true, lines: 0, voiced: true, pick: 0 } as const]) {
    const { state, effects } = play(NO_THINKING, event);
    assert.equal(state.mode, "text");
    assert.deepEqual(effects, [{ type: "show", line: 0, turn: 1, ms: THINKING_TEXT_MS }]);
    assert.equal(answerWaits(state), false);
  }
});

test("an answer ready while the line sounds waits until the line has finished, then follows", () => {
  const sounding = play(NO_THINKING, spoken(0));
  const early = thinkingStep(sounding.state, { type: "answer" });
  assert.deepEqual(early.effects, []);
  assert.equal(answerWaits(early.state), true);
  const ended = thinkingStep(early.state, { type: "ended", turn: 1 });
  assert.deepEqual(ended.effects, [{ type: "hide" }, { type: "answer" }]);
  assert.equal(answerWaits(ended.state), false);
});

test("an answer ready while the line is only shown replaces it at once", () => {
  const shown = play(NO_THINKING, spoken(0, false));
  const answer = thinkingStep(shown.state, { type: "answer" });
  assert.deepEqual(answer.effects, [{ type: "hide" }]);
  assert.equal(answer.state.mode, "off");
  assert.deepEqual(thinkingStep(answer.state, { type: "ended", turn: 1 }).effects, []);
});

test("the viewer speaking stops the line, and its end is then ignored", () => {
  const sounding = play(NO_THINKING, spoken(0));
  const stopped = thinkingStep(sounding.state, { type: "interrupted" });
  assert.deepEqual(stopped.effects, [{ type: "stop" }]);
  assert.equal(answerWaits(stopped.state), false);
  assert.deepEqual(thinkingStep(stopped.state, { type: "ended", turn: 1 }).effects, []);
  assert.deepEqual(thinkingStep(NO_THINKING, { type: "interrupted" }).effects, []);
});

test("the next question gets another wording and the end of the old line is ignored", () => {
  const first = play(NO_THINKING, spoken(0));
  const second = thinkingStep(first.state, spoken(0));
  assert.deepEqual(second.effects, [{ type: "stop" }, { type: "play", line: 1, turn: 2 }]);
  assert.deepEqual(thinkingStep(second.state, { type: "ended", turn: 1 }).effects, []);
});
