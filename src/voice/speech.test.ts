import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_SPOKEN_CHARS, momentInWords, numberInWords, speakable, SpeechCutter, spokenLimit } from "./speech.js";

const DURATION = 120_000;

test("formatting marks are not read out", () => {
  assert.equal(speakable("## Why\n\n**Voting** works with a _cookie_, and `store.js` keeps ~~nothing~~ the votes."), "Why Voting works with a cookie, and store.js keeps nothing the votes.");
  assert.equal(speakable("- first thing\n- second thing\n1. third thing\n> quoted"), "first thing second thing third thing quoted");
  assert.equal(speakable("See [the board](http://localhost:4870/) and https://example.com/a?b=1."), "See the board and.");
  assert.equal(speakable("a snake_case_name and 2 * 3 stay"), "a snake_case_name and 2 * 3 stay");
});

test("code blocks are not read out", () => {
  assert.equal(speakable("It adds a route:\n```js\napp.post('/vote', handler);\n```\nThat is all."), "It adds a route: That is all.");
  assert.equal(speakable("Unfinished:\n```js\nconst a = 1;"), "Unfinished:");
});

test("a moment of the show is said in words, so no sentence is left broken", () => {
  assert.equal(speakable("You can see it at 0:42 of the show.", DURATION), "You can see it at forty-two seconds of the show.");
  assert.equal(speakable("The vote is taken back (1:05).", DURATION), "The vote is taken back (one minute and five seconds).");
  assert.equal(speakable("The first real change is at 0:29, and I've moved the player to 0:27 so you can watch it.", DURATION), "The first real change is at twenty-nine seconds, and I've moved the player to twenty-seven seconds so you can watch it.");
  assert.equal(speakable("It starts at 0:00 and the vote comes at 2:00.", DURATION), "It starts at the very start and the vote comes at two minutes.");
  assert.equal(speakable("The server started at 10:30 am.", DURATION), "The server started at 10:30 am.");
  assert.equal(speakable("It is not a moment: 7:15 is past the end.", DURATION), "It is not a moment: 7:15 is past the end.");
});

test("in a language RECAPP has no number words for, the moment goes with the word that leads to it", () => {
  assert.equal(speakable("Это видно в 0:42, а потом в 1:05.", DURATION), "Это видно, а потом.");
});

test("numbers and moments in words", () => {
  assert.deepEqual([0, 1, 13, 20, 21, 59, 100, 115, 999].map(numberInWords), ["zero", "one", "thirteen", "twenty", "twenty-one", "fifty-nine", "one hundred", "one hundred and fifteen", "nine hundred and ninety-nine"]);
  assert.equal(momentInWords("0:01"), "one second");
  assert.equal(momentInWords("1:00"), "one minute");
  assert.equal(momentInWords("12:34"), "twelve minutes and thirty-four seconds");
  assert.equal(momentInWords("1:02:03"), "one hour two minutes and three seconds");
  assert.equal(momentInWords("0:00"), "the very start");
  assert.equal(momentInWords("soon"), null);
});

test("a moment at the end of a sentence still ends the sentence", () => {
  const cutter = new SpeechCutter({ duration: DURATION });
  const parts = [...cutter.push("The first vote is cast at 0:29. Then the counter drops to two at 0:31. "), ...cutter.end()];
  assert.deepEqual(parts, ["The first vote is cast at twenty-nine seconds.", "Then the counter drops to two at thirty-one seconds."]);
});

test("sentences come out one after another as the answer streams", () => {
  const cutter = new SpeechCutter({ duration: DURATION });
  assert.deepEqual(cutter.push("Each visitor has three "), []);
  assert.deepEqual(cutter.push("votes, one per idea. The server "), ["Each visitor has three votes, one per idea."]);
  assert.deepEqual(cutter.push("keeps them in a file"), []);
  assert.deepEqual(cutter.end(), ["The server keeps them in a file"]);
});

test("short pieces and abbreviations do not make their own sentence", () => {
  const cutter = new SpeechCutter();
  const parts = [...cutter.push("Yes. It works for small things, e.g. a cookie or a header. No! "), ...cutter.end()];
  assert.deepEqual(parts, ["Yes. It works for small things, e.g. a cookie or a header.", "No!"]);
});

test("a line break ends a sentence and list marks are left out", () => {
  const cutter = new SpeechCutter();
  const parts = [...cutter.push("Two things changed:\n\n1. The vote button toggles now\n2. The count is kept on the server\n"), ...cutter.end()];
  assert.deepEqual(parts, ["Two things changed: The vote button toggles now", "The count is kept on the server"]);
});

test("a code block that arrives in pieces is skipped and what is around it is spoken", () => {
  const cutter = new SpeechCutter();
  const parts: string[] = [];
  for (const delta of ["The handler is short and simple:\n``", "`js\napp.post('/vote', (req, res) => res.end());\n", "```\nIt answers with the new count. ", "Done."]) parts.push(...cutter.push(delta));
  parts.push(...cutter.end());
  assert.deepEqual(parts, ["The handler is short and simple:", "It answers with the new count.", "Done."]);
});

test("an unfinished code block at the end is never spoken", () => {
  const cutter = new SpeechCutter();
  const parts = [...cutter.push("Here is the whole file for you:\n```js\nconst a = 1;\n"), ...cutter.end()];
  assert.deepEqual(parts, ["Here is the whole file for you:"]);
});

test("at most 1,500 characters of an answer are spoken", () => {
  const cutter = new SpeechCutter();
  const sentence = "This sentence is exactly fifty characters long ok. ";
  const parts: string[] = [];
  for (let index = 0; index < 60; index++) parts.push(...cutter.push(sentence));
  parts.push(...cutter.end());
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  assert.equal(MAX_SPOKEN_CHARS, 1500);
  assert.ok(total <= 1500, `spoke ${total} characters`);
  assert.ok(total > 1400, `spoke only ${total} characters`);
  assert.equal(cutter.exhausted, true);
  assert.equal(cutter.characters, total);
  assert.deepEqual(cutter.push("More. And more of it here."), []);
});

test("the limit cuts the last part at a word", () => {
  const cutter = new SpeechCutter({ limit: 40 });
  const parts = [...cutter.push("One short sentence comes first here. Then a second one that will not fit. "), ...cutter.end()];
  assert.deepEqual(parts, ["One short sentence comes first here.", "Then"]);
  assert.ok(parts.join("").length <= 40);
});

test("text without any sentence end is still cut into parts", () => {
  const cutter = new SpeechCutter();
  const parts = cutter.push(`${"word ".repeat(120)}`);
  assert.ok(parts.length >= 1);
  assert.ok(parts.every((part) => part.length <= 400));
});

test("the limit of spoken characters can only be lowered", () => {
  assert.equal(spokenLimit({}), 1500);
  assert.equal(spokenLimit({ RECAPP_VOICE_ANSWER_CHARS: "150" }), 150);
  assert.equal(spokenLimit({ RECAPP_VOICE_ANSWER_CHARS: " 200 " }), 200);
  for (const value of ["0", "-5", "5000", "many", "1.5", ""]) assert.equal(spokenLimit({ RECAPP_VOICE_ANSWER_CHARS: value }), 1500, value);
});
