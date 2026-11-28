import assert from "node:assert/strict";
import { test } from "node:test";
import { goOnAction, isGoOn, normalCommand } from "./goOn.js";

const COMMANDS = [
  "Continue",
  "continue.",
  "Okay, let's continue.",
  "OK let’s continue",
  "Alright, go on.",
  "Go on",
  "Keep going",
  "Keep going, please.",
  "Carry on",
  "Move on",
  "Let's move on.",
  "Back to the show",
  "Okay, back to the show.",
  "Go back to the show",
  "Let's get back to the main story.",
  "Resume",
  "Resume the show",
  "Please continue",
  "Thanks, continue",
  "Got it, carry on.",
  "Yeah, go on with the story.",
  "Continue with the walkthrough",
  "On with the show!",
  "Okay. Let's continue. Thank you.",
  "You can continue",
  "Play the show",
];

const QUESTIONS = [
  "How does it continue after a failed send?",
  "how does it continue after a failed send",
  "Continue explaining the database",
  "Let's continue with the payments service",
  "Why did you move on to the queue?",
  "What happens if I go back?",
  "Go on, what happens then",
  "Don't continue",
  "Can it resume a failed upload",
  "Continue?",
  "Okay",
  "Thanks",
  "Go back",
  "Play",
  "Back",
  "Next",
  "Keep going with the payments service and then show me the failed retries",
  "So the worker keeps going after a crash",
  "Okay, let's continue with the part about retries in the mailer",
  "",
];

test("a few words that ask the show to go on are a command", () => {
  for (const text of COMMANDS) assert.equal(isGoOn(text), true, text);
});

test("a question that happens to contain such a word goes to the copy", () => {
  for (const text of QUESTIONS) assert.equal(isGoOn(text), false, text);
});

test("the words are compared without case, apostrophes or punctuation", () => {
  assert.equal(normalCommand("  Okay,   Let’s CONTINUE! "), "okay lets continue");
});

test("going on returns to the moment the show was left, or plays a paused show", () => {
  assert.equal(goOnAction(42_000, "paused"), "back");
  assert.equal(goOnAction(42_000, "playing"), "back");
  assert.equal(goOnAction(null, "paused"), "play");
  assert.equal(goOnAction(null, "playing"), "none");
  assert.equal(goOnAction(null, "ended"), "none");
  assert.equal(goOnAction(null, "loading"), "none");
});
