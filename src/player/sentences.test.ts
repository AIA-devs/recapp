import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateCues, MAX_CUE_CHARS, splitSentences } from "./sentences.js";

test("splits at full stops, question marks and exclamation marks", () => {
  assert.deepEqual(splitSentences("It works. Does it scale? Yes! Ship it."), ["It works.", "Does it scale?", "Yes!", "Ship it."]);
});

test("keeps abbreviations inside the sentence", () => {
  assert.deepEqual(splitSentences("Ask Dr. Smith about it. Use a flag, e.g. Verbose, and stop."), ["Ask Dr. Smith about it.", "Use a flag, e.g. Verbose, and stop."]);
  assert.deepEqual(splitSentences("Votes are kept per visitor, i.e. per cookie. Next."), ["Votes are kept per visitor, i.e. per cookie.", "Next."]);
  assert.deepEqual(splitSentences("Written by J. R. Tolkien. Read it."), ["Written by J. R. Tolkien.", "Read it."]);
});

test("keeps numbers with dots and a dot before lower case together", () => {
  assert.deepEqual(splitSentences("Version 2.5.1 is out. It costs 3.50 now."), ["Version 2.5.1 is out.", "It costs 3.50 now."]);
  assert.deepEqual(splitSentences("See the config file. then restart."), ["See the config file. then restart."]);
});

test("keeps quotes and brackets with the sentence they close", () => {
  assert.deepEqual(splitSentences('He said "done." Then he left. (It was late.) Fine.'), ['He said "done."', "Then he left.", "(It was late.)", "Fine."]);
});

test("treats an ellipsis as an end only before a new sentence", () => {
  assert.deepEqual(splitSentences("Wait... and then it broke. So... We fixed it."), ["Wait... and then it broke.", "So...", "We fixed it."]);
});

test("text with no sentence end is one sentence", () => {
  assert.deepEqual(splitSentences("Open the idea board"), ["Open the idea board"]);
  assert.deepEqual(splitSentences("  spaced   out \n text  "), ["spaced out text"]);
  assert.deepEqual(splitSentences(""), []);
});

test("splits languages other than English", () => {
  assert.deepEqual(splitSentences("Это доска идей. Т.е. место для предложений. Работает?"), ["Это доска идей.", "Т.е. место для предложений.", "Работает?"]);
  assert.deepEqual(splitSentences("投票できます。理由は簡単です！本当？"), ["投票できます。", "理由は簡単です！", "本当？"]);
  assert.deepEqual(splitSentences("Das geht z.B. so. Fertig."), ["Das geht z.B. so.", "Fertig."]);
});

test("breaks a very long sentence at a clause, and never drops text", () => {
  const long = `${"word ".repeat(30).trim()}, ${"more ".repeat(30).trim()}; ${"end ".repeat(10).trim()}.`;
  const parts = splitSentences(long);
  assert.ok(parts.length > 1);
  assert.ok(parts.every((part) => part.length <= MAX_CUE_CHARS), JSON.stringify(parts.map((part) => part.length)));
  assert.equal(parts.join(" ").replace(/\s+/g, " "), long);
  assert.ok(parts[0]?.endsWith(","));
});

test("breaks a very long sentence with no clause at a space", () => {
  const long = "word ".repeat(80).trim();
  const parts = splitSentences(long, 100);
  assert.ok(parts.length >= 4);
  assert.ok(parts.every((part) => part.length <= 100));
  assert.equal(parts.join(" "), long);
});

test("a single word longer than the limit stays whole", () => {
  const word = "x".repeat(300);
  assert.deepEqual(splitSentences(word, 100), [word]);
});

test("gives each sentence a share of the beat by its length, end to end", () => {
  const cues = estimateCues("Short. A longer sentence here.", 1000, 4000);
  assert.equal(cues.length, 2);
  assert.equal(cues[0]?.start, 1000);
  assert.equal(cues[0]?.end, cues[1]?.start);
  assert.equal(cues[1]?.end, 4000);
  const first = (cues[0]?.end ?? 0) - 1000;
  assert.ok(Math.abs(first - (3000 * 6) / 29) < 1e-9, String(first));
});

test("an empty beat gets one empty cue for its whole length", () => {
  assert.deepEqual(estimateCues("   ", 0, 1200), [{ text: "", start: 0, end: 1200 }]);
});
