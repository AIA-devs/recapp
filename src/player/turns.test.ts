import assert from "node:assert/strict";
import { test } from "node:test";
import { beatLength, buildTimeline, type Beat, type Point, type Turn } from "../presentation.js";
import { beatOf, TourError } from "../tour/show.js";
import { handsFrom, questionMatches, turnFrom, turnTexts } from "../turns.js";
import { forgottenTurns, placeMatches, resumeAfterTurn, turnAt, turnStillOpen, turnWindows, waitLeft } from "./turns.js";

const TURN: Turn = { expect: "page", hint: "Click any ticket", wait: 8000, reacts: "You opened it yourself.", skip: 1, place: "/tickets/" };

function said(text: string, turn?: Turn): Beat {
  return { kind: "say", text, action: "", find: "", role: "", query: "", value: "", ...(turn ? { turn } : {}) };
}

function done(text: string): Beat {
  return { kind: "do", text, action: "click", find: "text", role: "", query: text, value: "" };
}

const points: Point[] = [
  { title: "One", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [said("Here's your inbox."), said("Click any ticket.", TURN), done("I'll open one for you."), said("She was charged twice.")] },
  { title: "Two", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [said("That's recapp.")] },
];
const timeline = buildTimeline({ points }, [], []);
const windows = turnWindows(timeline, points);

test("a turn waits after its line and goes on past the beats it would do itself", () => {
  const [window] = windows;
  assert.ok(window);
  const segment = timeline.segments[1];
  assert.equal(window.start, segment?.start);
  assert.equal(window.end, segment?.end);
  assert.equal(window.end - window.waitFrom, TURN.wait);
  assert.equal(window.resume, timeline.segments[3]?.start, "the click the show would do itself is skipped");
  assert.equal(beatLength(points[0] as Point, said("Click any ticket.", TURN)) - beatLength(points[0] as Point, said("Click any ticket.")), TURN.wait);
});

test("the turn on screen, the time left and the moment the show goes on from", () => {
  const [window] = windows;
  assert.ok(window);
  assert.equal(turnAt(windows, window.start - 1), null);
  assert.equal(turnAt(windows, window.waitFrom)?.key, window.key);
  assert.equal(turnAt(windows, window.end), null);
  assert.equal(waitLeft(window, window.waitFrom - 500), 1);
  assert.equal(waitLeft(window, window.waitFrom + TURN.wait / 2), 0.5);
  assert.equal(resumeAfterTurn(windows, new Set(), window.waitFrom), null, "a turn the viewer did not take resumes as usual");
  assert.equal(resumeAfterTurn(windows, new Set([window.key]), window.waitFrom), window.resume);
  assert.equal(resumeAfterTurn(windows, new Set([window.key]), window.end + 10), window.resume, "the beat the viewer already did is not played again");
  assert.deepEqual(forgottenTurns(windows, new Set([window.key]), window.start - 1), [window.key], "seeking back before a turn hands it to the viewer again");
});

test("a turn that skips two beats stays open only through the first of them", () => {
  const turn: Turn = { ...TURN, expect: "change", skip: 2 };
  const beats = [said("Want something changed?", turn), said("Listen to Maya."), said("You can do what Maya just did."), said("And on.")];
  const shown: Point[] = [{ title: "One", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats }];
  const line = buildTimeline({ points: shown }, [], []);
  const [window] = turnWindows(line, shown);
  assert.ok(window);
  assert.equal(window.resume, line.segments[3]?.start, "a viewer who took the turn skips both beats");
  assert.equal(window.lateUntil, line.segments[2]?.start);
  assert.equal(turnStillOpen([window], (line.segments[1]?.start ?? 0) + 10)?.key, window.key, "the turn can still be taken while the first skipped beat plays");
  assert.equal(turnStillOpen([window], (line.segments[2]?.start ?? 0) + 10), null, "the second skipped beat is no longer the turn");
  const [one] = windows;
  assert.equal(one?.lateUntil, one?.resume, "a turn that skips one beat stays open through it");
});

test("a turn on the page counts only a place it names", () => {
  assert.equal(placeMatches(TURN, "/tickets/1041?x=1"), true);
  assert.equal(placeMatches(TURN, "/"), false);
  assert.equal(placeMatches(TURN, null), false);
  assert.equal(placeMatches({}, "/"), true);
});

test("show.json hands a turn only to a say beat, and checks it", () => {
  const beat = beatOf({ say: "Click any ticket.", turn: { expect: "page", hint: "Click", wait: 9000, reacts: "Yes.", skip: 1 } }, "beat");
  assert.equal(beat.turn?.wait, 9000);
  assert.throws(() => beatOf({ say: "Click.", turn: { expect: "dance", hint: "x", wait: 1, reacts: "y" } }, "beat"), TourError);
  assert.throws(() => beatOf({ goto: "/", text: "Here.", turn: TURN }, "beat"), TourError);
  assert.equal(turnFrom({ expect: "ask", hint: "Ask", wait: -1, reacts: "Yes." }), null);
  assert.deepEqual(handsFrom({ signs: true, checklist: ["page", "ask", "page"] }), { signs: true, checklist: ["page", "ask"] });
  assert.deepEqual(turnTexts({ points, hands: { tried: { ask: "Good question." } } }), ["You opened it yourself.", "Good question."]);
});

test("a typed question gets the recorded answer only when it is about the suggested one", () => {
  const words = ["top", "overdue", "wait"];
  assert.equal(questionMatches("What does overdue mean here?", words), true);
  assert.equal(questionMatches("Why is she waiting?", words), true);
  assert.equal(questionMatches("How long did this take to build?", words), false);
  assert.equal(questionMatches("Anything at all", undefined), true);
  assert.deepEqual(turnTexts({ points: [], hands: { offline: "This page cannot answer that." } }), ["This page cannot answer that."]);
});

test("a beat can ring elements of the live app, and a turn that does its own example needs one to type", () => {
  assert.equal(beatOf({ say: "Look at the top row.", mark: "a.ticket-row" }, "beat").mark, "a.ticket-row");
  assert.equal(beatOf({ hover: { css: ".overdue-badge" }, text: "Look.", mark: ".overdue-badge" }, "beat").mark, ".overdue-badge");
  assert.equal(turnFrom({ expect: "change", hint: "Change", wait: 6000, reacts: "Noted.", auto: true })?.auto, undefined);
  assert.equal(turnFrom({ expect: "change", hint: "Change", wait: 6000, reacts: "Noted.", auto: true, question: "Make it orange" })?.auto, true);
});
