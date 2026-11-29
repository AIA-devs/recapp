import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTION_REST_MS, actionLength } from "./player/pace.js";
import { buildTimeline, POINT_GAP_MS, SHOW_MIN_MS, SPOKEN_PAD_MS, type Beat, type Presentation } from "./presentation.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const act = (text: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query: text, value: "" });
const none = { kind: "none", source: "", caption: "" } as const;

const presentation: Presentation = {
  points: [
    { title: "First", relatesTo: [1], beats: [say("Hello"), act("Open"), say("Now it is open")], visual: none },
    { title: "Second", relatesTo: [1], beats: [act("Save"), act("Close"), say("Done")], visual: none },
  ],
};

test("lays beats end to end, with a pause after every point but the last, and marks where each point starts", () => {
  const timeline = buildTimeline(presentation, [], []);
  assert.equal(timeline.segments.length, 6);
  timeline.segments.forEach((segment, index) => {
    const previous = timeline.segments[index - 1];
    const gap = index === 3 ? POINT_GAP_MS : 0;
    assert.equal(segment.start, previous ? previous.end + gap : 0);
    assert.ok(segment.end > segment.start);
  });
  assert.equal(timeline.points[0]?.start, 0);
  assert.equal(timeline.points[0]?.end, (timeline.segments[2]?.end ?? 0) + POINT_GAP_MS);
  assert.equal(timeline.points[1]?.start, timeline.segments[3]?.start);
  assert.equal(timeline.points[1]?.end, timeline.segments[5]?.end);
  assert.equal(timeline.duration, timeline.segments[5]?.end);
});

test("a show built at a pace is timed in the seconds it plays in, and a turn's wait stays whole", () => {
  const turn = { expect: "page" as const, hint: "Click", wait: 4000, reacts: "Yes.", skip: 0 };
  const said: Beat = { kind: "say", text: "Click any ticket.", action: "", find: "", role: "", query: "", value: "", turn };
  const shown: Presentation = { points: [{ title: "One", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [said] }] };
  const clips = [{ pointIndex: 0, beatIndex: 0, file: `${"a".repeat(64)}.wav`, durationMs: 2000, words: [{ text: "Click", startMs: 500, endMs: 1000 }] }];
  const slow = buildTimeline(shown, [], [], clips);
  const quick = buildTimeline(shown, [], [], clips, 1.25);
  assert.equal(slow.pace, undefined);
  assert.equal(slow.duration, 2000 + SPOKEN_PAD_MS + 4000);
  assert.equal(quick.pace, 1.25);
  assert.equal(quick.duration, 1600 + SPOKEN_PAD_MS / 1.25 + 4000, "the sentence is played faster, the wait is as written");
  assert.deepEqual(quick.segments[0]?.clip, { file: `${"a".repeat(64)}.wav`, durationMs: 1600, words: [{ text: "Click", startMs: 400, endMs: 800 }] });
});

test("a spoken beat lasts its recording and a little more, and carries it", () => {
  const clips = [
    { pointIndex: 0, beatIndex: 0, file: `${"a".repeat(64)}.wav`, durationMs: 1234.4 },
    { pointIndex: 1, beatIndex: 2, file: `${"b".repeat(64)}.wav`, durationMs: 800 },
  ];
  const timeline = buildTimeline(presentation, [], [], clips);
  const lengths = timeline.segments.map((segment) => segment.end - segment.start);
  const plain = buildTimeline(presentation, [], []).segments.map((segment) => segment.end - segment.start);
  assert.deepEqual(lengths, [1235 + SPOKEN_PAD_MS, plain[1], plain[2], plain[3], plain[4], 800 + SPOKEN_PAD_MS]);
  assert.deepEqual(timeline.segments[0]?.clip, { file: `${"a".repeat(64)}.wav`, durationMs: 1234.4 });
  assert.equal(timeline.segments[2]?.clip, undefined);
  assert.equal(timeline.duration, lengths.reduce((sum, length) => sum + (length ?? 0), 0) + POINT_GAP_MS);
});

test("an action takes several seconds without a recording, and lasts at least its recording and a short rest with one", () => {
  const plain = buildTimeline(presentation, [], []);
  const open = plain.segments[1];
  assert.ok(open);
  assert.equal(open.end - open.start, actionLength(act("Open")));
  assert.ok(open.end - open.start >= 3500, "a click is followable, not over in a second");
  assert.equal(open.clip, undefined);
  const short = { pointIndex: 0, beatIndex: 1, file: `${"c".repeat(64)}.wav`, durationMs: 1200 };
  const long = { pointIndex: 1, beatIndex: 0, file: `${"d".repeat(64)}.wav`, durationMs: 6400.2 };
  const told = buildTimeline(presentation, [], [], [short, long]);
  const [, opened, , saved] = told.segments;
  assert.ok(opened && saved);
  assert.equal(opened.end - opened.start, actionLength(act("Open")), "a short sentence leaves the action its own pace");
  assert.deepEqual(opened.clip, { file: short.file, durationMs: 1200 });
  assert.equal(saved.end - saved.start, 6401 + ACTION_REST_MS, "a long sentence is said to its end before the next beat");
  assert.deepEqual(saved.clip, { file: long.file, durationMs: 6400.2 });
});

test("points with no beats get no pause, and nothing follows the last point that has beats", () => {
  const timeline = buildTimeline(
    {
      points: [
        { title: "Empty", relatesTo: [], beats: [], visual: none },
        { title: "One", relatesTo: [], beats: [say("One")], visual: none },
        { title: "Empty too", relatesTo: [], beats: [], visual: none },
        { title: "Two", relatesTo: [], beats: [say("Two")], visual: none },
        { title: "Empty at the end", relatesTo: [], beats: [], visual: none },
      ],
    },
    [],
    [],
  );
  const [one, two] = timeline.segments;
  assert.ok(one && two);
  assert.equal(two.start, one.end + POINT_GAP_MS);
  assert.deepEqual(timeline.points[0], { start: 0, end: 0 });
  assert.deepEqual(timeline.points[2], { start: one.end + POINT_GAP_MS, end: one.end + POINT_GAP_MS });
  assert.equal(timeline.duration, two.end);
  assert.deepEqual(timeline.points[4], { start: two.end, end: two.end });
});

test("keeps showing the latest snapshot until the next one is taken", () => {
  const snapshots = [
    { id: 0, pointIndex: 0, beatIndex: 1, file: "0000.png", url: "http://localhost/", status: 200, box: null, before: null },
    { id: 1, pointIndex: 1, beatIndex: 1, file: "0001.png", url: "http://localhost/", status: 200, box: null, before: null },
  ];
  const failures = [{ pointIndex: 1, beatIndex: 0, message: "not found" }];
  const timeline = buildTimeline(presentation, snapshots, failures);
  assert.deepEqual(
    timeline.segments.map((segment) => segment.snapshotId),
    [null, 0, 0, 0, 1, 1],
  );
  assert.deepEqual(
    timeline.segments.map((segment) => segment.failed),
    [false, false, false, true, false, false],
  );
});

test("gives longer narration more time", () => {
  const timeline = buildTimeline({ points: [{ title: "Only", relatesTo: [], beats: [say("Hi"), say("x".repeat(200))], visual: none }] }, [], []);
  const [short, long] = timeline.segments;
  assert.ok(short && long && long.end - long.start > short.end - short.start);
});

const show = (step: number): Beat => ({ kind: "show", text: `Step ${step}`, action: "", find: "", role: "", query: "", value: "", step });
const scene = { visual: { template: "flow", data: { title: "T", nodes: [] }, steps: [{}, {}, {}] }, stepMs: [3600, 300, 2400] };

test("a show beat lasts at least as long as its step needs at full length", () => {
  const timeline = buildTimeline({ points: [{ title: "Drawn", relatesTo: [], beats: [say("Look"), show(0), show(1), say("So"), show(2)], visual: none, scene }] }, [], []);
  const lengths = timeline.segments.map((segment) => segment.end - segment.start);
  assert.equal(lengths[1], 3600);
  assert.equal(lengths[2], SHOW_MIN_MS);
  assert.equal(lengths[4], 2400);
  assert.deepEqual(
    timeline.segments.map((segment) => segment.kind),
    ["say", "show", "show", "say", "show"],
  );
});

test("an action that scrolls lasts longer by its scrolls, and a failed one carries none", () => {
  const snapshot = { id: 0, pointIndex: 0, beatIndex: 1, file: "0000.png", url: "/", status: 200, box: null, before: null };
  const scroll = { from: 0, aim: 400, landed: 400, result: 600, before: { file: "0000-before-page.png", height: 2000 }, after: { file: "0000-page.png", height: 2000 } };
  const plain = buildTimeline(presentation, [snapshot], []);
  const scrolled = buildTimeline(presentation, [{ ...snapshot, scroll }], []);
  const open = scrolled.segments[1];
  assert.ok(open);
  assert.deepEqual(open.scrolls, { toTarget: 400, toResult: 200 });
  assert.equal(open.end - open.start, actionLength(act("Open"), null, { toTarget: 400, toResult: 200 }));
  assert.ok(open.end - open.start > (plain.segments[1]?.end ?? 0) - (plain.segments[1]?.start ?? 0));
  assert.equal(plain.segments[1]?.scrolls, undefined, "a snapshot without scrolls keeps the old pace");
  const still = buildTimeline(presentation, [{ ...snapshot, scroll: { ...scroll, before: null, after: null } }], []);
  assert.equal(still.segments[1]?.scrolls, undefined, "nothing to show the scroll with: no scroll");
  const failed = buildTimeline(presentation, [{ ...snapshot, scroll }], [{ pointIndex: 0, beatIndex: 1, message: "Gone" }]);
  assert.equal(failed.segments[1]?.scrolls, undefined);
});

test("a told step lasts at least its animation and at least its sentence and a short rest, and carries the recording", () => {
  const points = [{ title: "Drawn", relatesTo: [], beats: [show(0), show(1), show(2), show(1)], visual: none, scene }];
  const file = (letter: string) => `${letter.repeat(64)}.wav`;
  const timeline = buildTimeline({ points }, [], [], [
    { pointIndex: 0, beatIndex: 0, file: file("a"), durationMs: 2000 },
    { pointIndex: 0, beatIndex: 1, file: file("b"), durationMs: 5200.3 },
    { pointIndex: 0, beatIndex: 2, file: file("c"), durationMs: 2100 },
  ]);
  const lengths = timeline.segments.map((segment) => segment.end - segment.start);
  assert.equal(lengths[0], 3600, "a short sentence leaves a long animation its own length");
  assert.equal(lengths[1], 5201 + ACTION_REST_MS, "a long sentence is said to its end while the picture holds");
  assert.equal(lengths[2], 2100 + ACTION_REST_MS);
  assert.equal(lengths[3], SHOW_MIN_MS, "a step without a recording keeps its length");
  assert.deepEqual(timeline.segments[1]?.clip, { file: file("b"), durationMs: 5200.3 });
  assert.equal(timeline.segments[3]?.clip, undefined);
});

test("each segment knows the step of its point's visual, and a point without one has none", () => {
  const timeline = buildTimeline(
    {
      points: [
        { title: "Page", relatesTo: [], beats: [act("Open"), say("Here")], visual: none },
        { title: "Drawn", relatesTo: [], beats: [say("Look"), show(0), say("Then"), show(2), say("Done")], visual: none, scene },
        { title: "Lost", relatesTo: [], beats: [say("Told"), show(1)], visual: none, scene: null },
      ],
    },
    [],
    [],
  );
  assert.deepEqual(
    timeline.segments.map((segment) => segment.visualStep),
    [null, null, -1, 0, 0, 2, 2, null, null],
  );
  assert.equal(timeline.segments[8]?.end ?? 0, timeline.duration);
  assert.equal((timeline.segments[8]?.end ?? 0) - (timeline.segments[8]?.start ?? 0), SHOW_MIN_MS);
});
