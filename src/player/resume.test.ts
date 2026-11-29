import assert from "node:assert/strict";
import { test } from "node:test";
import { HEARD_ENOUGH_MS, resumeMoment, timeOfBeat } from "./resume.js";
import { POINT_GAP_MS } from "../presentation.js";
import { sampleShow } from "./testing.js";

test("a beat is found again in another timeline by its place, not by its time", () => {
  const { timeline } = sampleShow();
  const longer = { ...timeline, segments: timeline.segments.map((segment) => ({ ...segment, start: segment.start * 2, end: segment.end * 2 })), points: timeline.points.map((range) => ({ start: range.start * 2, end: range.end * 2 })) };
  const vote = timeline.segments.findIndex((segment) => segment.pointIndex === 1 && segment.beatIndex === 2);
  assert.equal(timeOfBeat(timeline, { pointIndex: 1, beatIndex: 2 }), timeline.segments[vote]?.start);
  assert.equal(timeOfBeat(longer, { pointIndex: 1, beatIndex: 2 }), (timeline.segments[vote]?.start ?? 0) * 2);
  assert.equal(timeOfBeat(timeline, { pointIndex: 2, beatIndex: 9 }), timeline.points[2]?.start, "a beat that is gone falls back to its point");
  assert.equal(timeOfBeat(timeline, { pointIndex: 9, beatIndex: 0 }), 0);
});

const show = sampleShow();
const cue = (text: string) => {
  const found = show.cues.find((candidate) => candidate.text === text);
  if (!found) throw new Error(`No cue "${text}"`);
  return found;
};

test("the show resumes at the start of the sentence that was being said", () => {
  const vote = cue("I will vote for the first idea.");
  assert.equal(resumeMoment(show, vote.start + HEARD_ENOUGH_MS), vote.start);
  assert.equal(resumeMoment(show, vote.end - 1), vote.start);
  const action = cue("Vote");
  assert.equal(resumeMoment(show, action.start + 1100), vote.start, "an action shown for less than a second and a half goes back to the sentence before it");
});

test("a sentence heard for less than a second and a half resumes at the sentence before it, within the same point", () => {
  const moved = cue("It moved up.");
  const action = cue("Vote");
  assert.equal(resumeMoment(show, moved.start + HEARD_ENOUGH_MS - 1), action.start);
  assert.equal(resumeMoment(show, moved.start), action.start);
  const first = cue("I will vote for the first idea.");
  assert.equal(resumeMoment(show, first.start + 300), first.start, "the first sentence of a point does not reach into the point before");
  assert.equal(resumeMoment(show, 200), 0);
});

test("the pause after a point resumes at its last sentence", () => {
  const done = cue("Done.");
  assert.equal(resumeMoment(show, done.end + POINT_GAP_MS / 2), done.start);
});
