import assert from "node:assert/strict";
import { test } from "node:test";
import { aboutOf, answerWaits, NO_THINKING, pickLine, THINKING, THINKING_LINES, THINKING_TEXT_MS, thinkingChoices, thinkingStep, type ThinkingEffect, type ThinkingEvent, type ThinkingState } from "./thinking.js";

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

const spoken = (pick = 0, voiced = true, about: "general" | "part" = "general"): ThinkingEvent => ({ type: "asked", spoken: true, lines: COUNT, voiced, about, pick });

test("six to eight short lines, none of them promising a time", () => {
  assert.ok(COUNT >= 6 && COUNT <= 8);
  assert.equal(new Set(THINKING_LINES).size, COUNT);
  for (const line of THINKING_LINES) {
    assert.ok(line.length <= 50 && /[.!]$/.test(line), line);
    assert.doesNotMatch(line, /second|minute|\d|quick|soon|right back/i, line);
  }
});

test("a question about a part of a diagram gets its own lines, any other question the general ones", () => {
  const part = thinkingChoices("part");
  const general = thinkingChoices("general");
  assert.ok(part.length >= 2 && general.length >= 3);
  assert.equal(part.length + general.length, COUNT);
  assert.ok(part.every((index) => THINKING[index]?.about === "part"));
  assert.equal(aboutOf(null), "general");
  assert.equal(aboutOf({}), "general");
  assert.equal(aboutOf({ openPath: [] }), "general");
  assert.equal(aboutOf({ openPath: ["api"] }), "part");
  assert.equal(aboutOf({ selected: { id: "mailer" } }), "part");
  const asked = play(NO_THINKING, spoken(0.99, true, "part"));
  assert.equal(THINKING[asked.state.line ?? -1]?.about, "part");
});

test("a wording is never said twice in a row, and every wording of a set comes up", () => {
  for (const about of ["general", "part"] as const) {
    const choices = thinkingChoices(about);
    const seen = new Set<number>();
    for (const last of [null, ...choices]) {
      for (const pick of [0, 0.2, 0.5, 0.8, 0.999]) {
        const line = pickLine(last, choices, pick);
        assert.notEqual(line, last);
        assert.ok(choices.includes(line));
        seen.add(line);
      }
    }
    assert.equal(seen.size, choices.length);
  }
  assert.equal(pickLine(3, [3], 0.5), 3);
  let state = NO_THINKING;
  for (let turn = 0; turn < 40; turn++) {
    const before = state.last;
    state = thinkingStep({ ...state, mode: "off" }, spoken(Math.random(), true, turn % 3 === 0 ? "part" : "general")).state;
    assert.notEqual(state.last, before);
  }
});

test("a spoken question that was sent gets the line, said in the recap's voice", () => {
  const { state, effects } = play(NO_THINKING, spoken(0));
  assert.equal(state.mode, "voiced");
  assert.deepEqual(effects, [{ type: "play", line: 0, turn: 1 }]);
  assert.equal(answerWaits(state), true);
});

test("a typed question gets no line", () => {
  assert.deepEqual(thinkingStep(NO_THINKING, { type: "asked", spoken: false, lines: COUNT, voiced: true, about: "general", pick: 0 }), { state: NO_THINKING, effects: [] });
});

test("muted or without a recording the line is shown as text for a moment", () => {
  for (const event of [spoken(0, false), { type: "asked", spoken: true, lines: 0, voiced: true, about: "general", pick: 0 } as const]) {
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
  assert.equal(second.effects[0]?.type, "stop");
  assert.equal(second.effects[1]?.type, "play");
  assert.notEqual(second.state.line, 0);
  assert.deepEqual(thinkingStep(second.state, { type: "ended", turn: 1 }).effects, []);
});
