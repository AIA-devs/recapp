import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type Presentation, type Snapshot, type TimelineClip } from "../presentation.js";
import { showOf } from "./frame.js";
import { NO_OUTRO, outroAt, outroOf } from "./outro.js";
import { sampleShow, say, segmentOf } from "./testing.js";

const quiet = { kind: "none", source: "", caption: "" } as const;
const goto: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };

function words(...list: [string, number][]): TimelineClip["words"] {
  return list.map(([text, startMs]) => ({ text, startMs, endMs: startMs + 200 }));
}

function outroShow() {
  const presentation: Presentation = {
    points: [
      { title: "The board", relatesTo: [], beats: [goto, say("Here it is.")], visual: quiet },
      { title: "Bye", relatesTo: [], beats: [say("Want more?"), { ...say("That's recapp."), outro: true }], visual: quiet },
    ],
  };
  const snapshots: Snapshot[] = [{ id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4000/", status: 200, box: null, before: null }];
  const clips: TimelineClip[] = [
    { pointIndex: 0, beatIndex: 1, file: "a.mp3", durationMs: 800 },
    { pointIndex: 1, beatIndex: 0, file: "b.mp3", durationMs: 900 },
    { pointIndex: 1, beatIndex: 1, file: "c.mp3", durationMs: 1000, words: words(["That's", 0], ["recapp.", 300]) },
  ];
  return showOf({ presentation, timeline: buildTimeline(presentation, snapshots, [], clips), snapshots, failures: [] });
}

test("a show with no outro beats has no outro screen", () => {
  const show = sampleShow();
  assert.equal(outroOf(show), null);
  assert.deepEqual(outroAt(outroOf(show), show.timeline.duration), NO_OUTRO);
});

test("the outro covers the screen from its first line to the end and types the words as they are said, recapp marked", () => {
  const show = outroShow();
  const outro = outroOf(show);
  assert.ok(outro);
  const line = segmentOf(show, 1, 1);
  assert.equal(outro.start, line.start);
  assert.equal(outro.end, show.timeline.duration);
  assert.equal(outroAt(outro, segmentOf(show, 1, 0).start).shown, false);
  assert.equal(outroAt(outro, line.start - 1).shown, false);

  const first = outroAt(outro, line.start + 10);
  assert.equal(first.shown, true);
  assert.equal(first.ended, false);
  assert.equal(first.text, "That's");
  assert.deepEqual(first.lines[0]?.rest, [
    { text: " ", mark: false },
    { text: "recapp", mark: true },
    { text: ".", mark: false },
  ]);

  const done = outroAt(outro, line.start + 350);
  assert.equal(done.text, "That's recapp.");
  assert.deepEqual(done.lines[0]?.said, [
    { text: "That's ", mark: false },
    { text: "recapp", mark: true },
    { text: ".", mark: false },
  ]);
  assert.equal(done.lines[0]?.caret, true);

  const ended = outroAt(outro, show.timeline.duration);
  assert.equal(ended.shown, true);
  assert.equal(ended.ended, true);
  assert.equal(ended.text, "That's recapp.");
});

test("only beats marked as the outro in the last point make the outro", () => {
  const show = outroShow();
  const unmarked = { ...show, points: show.points.map((point) => ({ ...point, beats: point.beats.map(({ outro: _outro, ...beat }) => beat) })) };
  assert.equal(outroOf(unmarked), null);
  const early = { ...show, points: [show.points[1], show.points[0]].flatMap((point) => (point ? [point] : [])) };
  assert.equal(outroOf(early), null);
});
