import assert from "node:assert/strict";
import { test } from "node:test";
import { fieldKeyAction, MAX_QUESTION_CHARS, questionProblem, type FieldKeyPress } from "./field.js";

function press(key: string, extra: Partial<FieldKeyPress> = {}): FieldKeyPress {
  return { key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, composing: false, ...extra };
}

test("Enter sends the question", () => {
  assert.equal(fieldKeyAction(press("Enter")), "send");
  assert.equal(fieldKeyAction(press("Enter", { ctrlKey: true })), "send");
  assert.equal(fieldKeyAction(press("Enter", { metaKey: true })), "send");
});

test("Shift+Enter and Alt+Enter make a new line", () => {
  assert.equal(fieldKeyAction(press("Enter", { shiftKey: true })), "newline");
  assert.equal(fieldKeyAction(press("Enter", { altKey: true })), "newline");
  assert.equal(fieldKeyAction(press("Enter", { shiftKey: true, ctrlKey: true })), "newline");
});

test("Enter that finishes an input method's composition does not send", () => {
  assert.equal(fieldKeyAction(press("Enter", { composing: true })), "type");
});

test("every other key is typing, including the show's own shortcuts", () => {
  for (const key of ["k", "K", " ", "ArrowLeft", "ArrowRight", "a", "Backspace", "Escape", "Tab"]) {
    assert.equal(fieldKeyAction(press(key)), "type", key);
    assert.equal(fieldKeyAction(press(key, { shiftKey: true })), "type", `Shift+${key}`);
  }
});

test("a question needs text and stays under the limit the server sets", () => {
  assert.equal(questionProblem("Why one vote per idea?"), null);
  assert.equal(questionProblem("   \n  "), "Type a question first.");
  assert.equal(questionProblem(""), "Type a question first.");
  assert.equal(questionProblem(`  ${"a".repeat(MAX_QUESTION_CHARS)}  `), null);
  assert.match(questionProblem("a".repeat(MAX_QUESTION_CHARS + 1)) ?? "", /at most 4000 characters/);
});
