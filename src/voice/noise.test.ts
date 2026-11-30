import assert from "node:assert/strict";
import { test } from "node:test";
import { noiseLike } from "./noise.js";

test("filler sounds, sound tags and bare punctuation are noise, not a question", () => {
  for (const text of ["", "   ", "...", "Hmm.", "Hmmm...", "Um, uh.", "Uh-huh.", "Mm-hmm.", "Oh.", "Ah!", "Erm", "Huh?", "Haha.", "(music)", "[applause]", "*laughs*", "(sighs) hmm", "♪", "Эм...", "Угу.", "Хм"]) {
    assert.equal(noiseLike(text), true, `"${text}" is not taken for noise`);
  }
});

test("anything with a real word in it is left to be asked", () => {
  for (const text of ["Why?", "Stop.", "What?", "Oh, what does this button do?", "Hmm, why three votes?", "I, I know what it's like.", "Skywalker, have you lost your mind?", "OK", "Почему?", "これは何ですか", "(music) what is this"]) {
    assert.equal(noiseLike(text), false, `"${text}" is taken for noise`);
  }
});
