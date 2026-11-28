import assert from "node:assert/strict";
import { test } from "node:test";
import { answerPieces, momentLimit, type AnswerPiece } from "./moments.js";

const SHOW_MS = 95_400;

function moments(text: string, duration = SHOW_MS): [string, number][] {
  return answerPieces(text, duration).flatMap((piece) => (piece.kind === "moment" ? [[piece.text, piece.time] as [string, number]] : []));
}

function joined(pieces: AnswerPiece[]): string {
  return pieces.map((piece) => piece.text).join("");
}

test("turns m:ss moments into links and keeps the text around them", () => {
  assert.deepEqual(answerPieces("Taking a vote back is at 0:42, and the badge at 1:05.", SHOW_MS), [
    { kind: "text", text: "Taking a vote back is at " },
    { kind: "moment", text: "0:42", time: 42_000 },
    { kind: "text", text: ", and the badge at " },
    { kind: "moment", text: "1:05", time: 65_000 },
    { kind: "text", text: "." },
  ]);
});

test("a moment can open or close the text, and text with no moment stays one piece", () => {
  assert.deepEqual(answerPieces("0:07 shows it", SHOW_MS), [
    { kind: "moment", text: "0:07", time: 7000 },
    { kind: "text", text: " shows it" },
  ]);
  assert.deepEqual(answerPieces("See 0:07", SHOW_MS), [
    { kind: "text", text: "See " },
    { kind: "moment", text: "0:07", time: 7000 },
  ]);
  assert.deepEqual(answerPieces("No moments here.", SHOW_MS), [{ kind: "text", text: "No moments here." }]);
  assert.deepEqual(answerPieces("", SHOW_MS), []);
});

test("never drops or changes text", () => {
  const texts = [
    "At 0:42 (and again at 1:30), see http://localhost:4870/r/1:05 or 10.0.0.1:50.",
    "From 0:10-0:25 and 0:30–0:35; 1:05:30 is too late; v1:05 is a name.",
    "Ответ на 0:42, а не в 9:59.",
  ];
  for (const text of texts) assert.equal(joined(answerPieces(text, SHOW_MS)), text);
});

test("moments past the end of the show stay text", () => {
  assert.deepEqual(moments("At 1:35 and 1:36, but not 1:37 or 9:59."), [
    ["1:35", 95_000],
    ["1:36", SHOW_MS],
  ]);
  assert.equal(momentLimit(SHOW_MS), 96_000);
  assert.deepEqual(moments("At 0:00 it starts.", 0), [["0:00", 0]]);
  assert.deepEqual(moments("At 0:01 there is nothing.", 0), []);
});

test("an h:mm:ss time is one time, not a moment and a remainder", () => {
  assert.deepEqual(moments("It ran for 1:05:30 in all."), []);
  assert.deepEqual(answerPieces("It ran for 1:05:30 in all.", SHOW_MS), [{ kind: "text", text: "It ran for 1:05:30 in all." }]);
  assert.deepEqual(moments("It is at 0:01:05 of a long show.", 4_000_000), [["0:01:05", 65_000]]);
  assert.deepEqual(moments("Stop at 1:05:30.", 4_000_000), [["1:05:30", 3_930_000]]);
});

test("a time inside a word, a number or a longer clock is not a moment", () => {
  assert.deepEqual(moments("v1:05 and x0:42y and 0:42s and 1:05pm"), []);
  assert.deepEqual(moments("Version 21:05 is fine, 1234:05 is not a moment"), []);
  assert.deepEqual(moments("1:05.5 and 1:05,5 are decimals"), []);
  assert.deepEqual(moments("1:05:3 is cut short, 1:05:75 is no clock"), []);
  assert.deepEqual(moments("a_0:42 and 0:42_b and @0:42 and #0:42"), []);
});

test("a time inside an address is not a moment", () => {
  assert.deepEqual(moments("Open http://localhost:4870/watch/1:05 to see it"), []);
  assert.deepEqual(moments("It answers at 127.0.0.1:4870 and 10.0.0.5:30"), []);
  assert.deepEqual(moments("See https://example.com/a?t=0:42#0:42 or www.example.com/0:42"), []);
  assert.deepEqual(moments("Paths like /ideas/0:42 or C:\\logs\\0:42 or key=0:42"), []);
  assert.deepEqual(moments("Open http://localhost:4870/ at 0:42."), [["0:42", 42_000]]);
});

test("a moment before a colon is a moment, a colon and digits make it a longer clock", () => {
  assert.deepEqual(moments("0:42: Taking a vote back"), [["0:42", 42_000]]);
  assert.deepEqual(moments("- 0:42: the vote button appears\n- 1:05: the badge moves"), [
    ["0:42", 42_000],
    ["1:05", 65_000],
  ]);
  assert.deepEqual(moments("From 0:10 to 0:25: shows it"), [
    ["0:10", 10_000],
    ["0:25", 25_000],
  ]);
  assert.deepEqual(moments("1:05:3 and 1:05:7x are not moments"), []);
});

test("moments next to punctuation, ranges and quotes are moments", () => {
  assert.deepEqual(moments('From 0:10-0:25, then "0:30", (0:35) and 0:40–0:45.'), [
    ["0:10", 10_000],
    ["0:25", 25_000],
    ["0:30", 30_000],
    ["0:35", 35_000],
    ["0:40", 40_000],
    ["0:45", 45_000],
  ]);
  assert.deepEqual(moments("at 0:42!\nand at 0:50?"), [
    ["0:42", 42_000],
    ["0:50", 50_000],
  ]);
});

test("a full-width colon makes a moment too", () => {
  assert.deepEqual(answerPieces("投票は0：42です", SHOW_MS), [
    { kind: "text", text: "投票は" },
    { kind: "moment", text: "0：42", time: 42_000 },
    { kind: "text", text: "です" },
  ]);
  assert.deepEqual(moments("1：05：30 は長すぎます", 4_000_000), [["1：05：30", 3_930_000]]);
  assert.deepEqual(moments("1:05：30 is one clock"), []);
});

test("a time of day is not a moment of the show, even inside it", () => {
  const long = 20 * 60_000;
  assert.deepEqual(moments("We met at 10:30 am and again at 2:15 p.m.", long), []);
  assert.deepEqual(moments("At 9:45PM, 11:00 o'clock, 11:05 o’clock, 10:30 UTC and 10:40 GMT", long), []);
  assert.deepEqual(moments("会議は午後3:30から、午前 9:15 にも", long), []);
  assert.deepEqual(moments("The vote is at 10:30, and the badge at 12:00.", long), [
    ["10:30", 630_000],
    ["12:00", 720_000],
  ]);
  assert.deepEqual(moments("At 0:42 a message appears.", long), [["0:42", 42_000]]);
  assert.deepEqual(moments("At 0:42 amounts change.", long), [["0:42", 42_000]]);
});

test("works in other languages", () => {
  assert.deepEqual(moments("Это показано на 0:42, а повтор — на 1:05."), [
    ["0:42", 42_000],
    ["1:05", 65_000],
  ]);
  assert.deepEqual(moments("投票は0:42です"), [["0:42", 42_000]]);
  assert.deepEqual(moments("投票は 0:42 です"), [["0:42", 42_000]]);
});
