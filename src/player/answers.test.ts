import assert from "node:assert/strict";
import { test } from "node:test";
import type { Point } from "../presentation.js";
import { answersOf, askedQuestion, dockMode, matchAnswer } from "./answers.js";
import { FrameClock } from "./clock.js";
import { PlayerController } from "./controller.js";
import { outroAt, outroOf, signOf } from "./outro.js";
import { showOf } from "./frame.js";
import { say, TestFrames, timelineOf } from "./testing.js";
import { marksOf, nextPointTime, playablePoints, timeFromQuery } from "./timeline.js";

function point(title: string, beats: Point["beats"], extra: Partial<Point> = {}): Point {
  return { title, relatesTo: [], beats, visual: { kind: "none", source: "", caption: "" }, ...extra };
}

const points: Point[] = [
  point("Show", [say("Hello there."), { ...say("Ask me anything."), chips: true }]),
  point("End", [{ ...say("That's recapp."), outro: true }]),
  point("Is this a video?", [say("No, it is the real app.")], { ask: "Is this a video?", also: ["is it real"], then: "wait" }),
  point("How do I get it?", [say("Install it from GitHub.")], { ask: "How do I get it?", then: "install" }),
];
const timeline = timelineOf(points);
const [, end, video, install] = timeline.points;
if (!end || !video || !install) throw new Error("The sample needs four points");

function setup() {
  const frames = new TestFrames();
  const player = new PlayerController(timeline, new FrameClock(frames));
  return { frames, player };
}

test("the timeline marks where the show ends and the answers begin", () => {
  assert.equal(timeline.main, end.end);
  assert.equal(video.start, end.end);
  assert.ok(timeline.duration > end.end);
  assert.deepEqual(playablePoints(timeline), [0, 1]);
  assert.equal(nextPointTime(timeline, end.start), null);
  assert.equal(timeFromQuery(`?t=${timeline.duration}`, timeline), end.end);
  assert.ok(marksOf(timeline, points).chapters.every((chapter) => chapter.end <= end.end));
});

test("playing the show stops where the show ends, not at the answers", () => {
  const { player, frames } = setup();
  player.seek(end.end - 100);
  player.play();
  frames.advance(400);
  assert.deepEqual(player.getState(), { time: end.end, status: "ended" });
});

test("an answer plays and then goes back to where the show was, playing on", () => {
  const { player, frames } = setup();
  player.seek(500);
  player.answer(3);
  assert.equal(player.getState().answering, 3);
  assert.equal(player.getState().time, install.start);
  const finished: number[] = [];
  player.onAnswered((pointIndex) => finished.push(pointIndex));
  frames.advance(install.end - install.start);
  assert.deepEqual(player.getState(), { time: 500, status: "playing" });
  assert.deepEqual(finished, [3]);
});

test("an answer asked at the end goes back to the end", () => {
  const { player, frames } = setup();
  player.seek(end.end);
  assert.equal(player.getState().status, "ended");
  player.answer(3);
  frames.advance(install.end - install.start + 50);
  assert.deepEqual(player.getState(), { time: end.end, status: "ended" });
});

test("an answer that waits holds its last moment until play is pressed", () => {
  const { player, frames } = setup();
  player.seek(500);
  player.answer(2, { wait: true });
  frames.advance(video.end - video.start + 50);
  assert.deepEqual(player.getState(), { time: video.end - 1, status: "paused", answering: 2, held: true });
  player.play();
  assert.equal(player.getState().time, 500);
  assert.equal(player.getState().answering, undefined);
  assert.equal(player.getState().status, "playing");
});

test("seeking inside an answer keeps it, seeking outside leaves it", () => {
  const { player } = setup();
  player.answer(2);
  player.seek(video.start + 100);
  assert.equal(player.getState().answering, 2);
  player.seek(200);
  assert.deepEqual(player.getState(), { time: 200, status: "playing" });
});

test("leaving an answer goes back to the show", () => {
  const { player } = setup();
  player.seek(700);
  player.answer(2, { wait: true });
  player.leaveAnswer(true);
  assert.deepEqual(player.getState(), { time: 700, status: "playing" });
});

test("only an answer point can be answered", () => {
  const { player } = setup();
  player.answer(0);
  assert.equal(player.getState().answering, undefined);
});

test("an outro that ends on the name shows its words first and the logo when the name is said", () => {
  const show = showOf({ presentation: { points }, timeline, snapshots: [], failures: [] });
  const outro = outroOf(show);
  assert.ok(outro);
  const [line] = outro.lines;
  const named = line?.tokens[1]?.at ?? 0;
  assert.deepEqual(signOf(outro, outro.start), { lead: "That\u2019s", named: false });
  assert.deepEqual(signOf(outro, named), { lead: "That\u2019s", named: true });
  assert.deepEqual(outroAt(outro, outro.end).sign, { lead: "That\u2019s", named: true });
  assert.equal(signOf({ ...outro, mic: true }, named), null, "an outro that invites questions keeps its sentence");
  assert.equal(signOf({ ...outro, lines: [...outro.lines, ...outro.lines] }, named), null);
  const [first] = outro.lines;
  assert.ok(first);
  assert.equal(signOf({ ...outro, lines: [{ ...first, tokens: [...first.tokens].reverse() }] }, outro.end), null, "a sentence that does not end on the name is typed as before");
});

test("the outro belongs to the show and is gone during an answer", () => {
  const show = showOf({ presentation: { points }, timeline, snapshots: [], failures: [] });
  const outro = outroOf(show);
  assert.ok(outro);
  assert.equal(outro.end, end.end);
  assert.equal(outroAt(outro, end.end).ended, true);
  assert.equal(outroAt(outro, video.start + 10).shown, false);
});

test("answers come from the points that ask, and questions asked for the viewer become chapters", () => {
  const asked: Point[] = [point("What", [{ ...say("So what is this?"), asked: true }, say("It is recapp.")]), point("Late", [say("Here."), { ...say("Why?"), asked: true }]), point("Same", [{ ...say("Is this a video?"), asked: true }]), ...points];
  assert.deepEqual(
    answersOf(asked).map((answer) => [answer.pointIndex, answer.ask, answer.then, answer.chapter === true]),
    [
      [0, "So what is this?", "back", true],
      [5, "Is this a video?", "wait", false],
      [6, "How do I get it?", "install", false],
    ],
  );
  assert.equal(askedQuestion(asked, 0, 0), "So what is this?");
  assert.equal(askedQuestion(asked, 0, 1), null);
});

test("a typed or spoken question matches a prepared answer by its words", () => {
  const answers = answersOf(points);
  assert.equal(matchAnswer("is this a video", answers)?.pointIndex, 2);
  assert.equal(matchAnswer("  Is it REAL?! ", answers)?.pointIndex, 2);
  assert.equal(matchAnswer("How do I get it", answers)?.pointIndex, 3);
  assert.equal(matchAnswer("is this a video made with AI tools", answers), null);
  const keyed = [{ pointIndex: 5, ask: "Is this a video?", also: ["is it real", "recording"], then: "back" as const }];
  assert.equal(matchAnswer("Wait, is what I'm watching just a recording?", keyed)?.pointIndex, 5);
  assert.equal(matchAnswer("is it really that simple", keyed), null);
  assert.equal(matchAnswer("", answers), null);
});

test("the chips show at their moments, on pause and while answering", () => {
  const playing = { time: 10, status: "playing" as const };
  assert.equal(dockMode({ state: playing, fresh: false, chips: false, away: false }), "hidden");
  assert.equal(dockMode({ state: playing, fresh: false, chips: true, away: false }), "offer");
  assert.equal(dockMode({ state: { time: 10, status: "paused" }, fresh: false, chips: false, away: false }), "offer");
  assert.equal(dockMode({ state: { time: 10, status: "paused" }, fresh: true, chips: false, away: false }), "hidden");
  assert.equal(dockMode({ state: { time: 10, status: "paused" }, fresh: false, chips: false, away: true }), "hidden");
  assert.equal(dockMode({ state: { time: 10, status: "ended" }, fresh: false, chips: false, away: false }), "hidden");
  assert.equal(dockMode({ state: { ...playing, answering: 2 }, fresh: false, chips: false, away: true }), "answering");
  assert.equal(dockMode({ state: { time: 10, status: "paused", answering: 2, held: true }, fresh: false, chips: false, away: false }), "held");
});
