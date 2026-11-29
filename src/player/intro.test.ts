import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type Presentation, type Snapshot, type TimelineClip } from "../presentation.js";
import { showOf } from "./frame.js";
import { introAt, introOf, introPieces, NO_INTRO, ROLE_PICK_MS, rolesAt } from "./intro.js";
import { at, sampleShow, say, segmentOf } from "./testing.js";
import { swapTime } from "./timeline.js";

const quiet = { kind: "none", source: "", caption: "" } as const;
const goto: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };
const FULL = "Hi there. I am recapp.\nWatch this.";

function words(...list: [string, number][]): TimelineClip["words"] {
  return list.map(([text, startMs]) => ({ text, startMs, endMs: startMs + 200 }));
}

function introShow(timed = true) {
  const presentation: Presentation = {
    points: [
      { title: "Hello", relatesTo: [], beats: [say("Hi there. I am recapp."), { ...say("Watch this."), muted: true }], visual: quiet, intro: true },
      { title: "The board", relatesTo: [], beats: [goto, say("Here it is.")], visual: quiet },
    ],
  };
  const snapshots: Snapshot[] = [{ id: 0, pointIndex: 1, beatIndex: 0, file: "0000.png", url: "http://localhost:4000/", status: 200, box: null, before: null }];
  const clips: TimelineClip[] = timed
    ? [
        { pointIndex: 0, beatIndex: 0, file: "a.mp3", durationMs: 2000, words: words(["Hi", 100], ["there.", 400], ["I", 900], ["am", 1100], ["recapp.", 1300]) },
        { pointIndex: 0, beatIndex: 1, file: "b.mp3", durationMs: 1000, words: words(["Watch", 0], ["this.", 400]) },
        { pointIndex: 1, beatIndex: 1, file: "c.mp3", durationMs: 800 },
      ]
    : [];
  return showOf({ presentation, timeline: buildTimeline(presentation, snapshots, [], clips), snapshots, failures: [] });
}

const STARTED = { loading: false, started: true };

test("a show whose first point is not an intro has no intro screen", () => {
  const show = sampleShow();
  assert.equal(introOf(show), null);
  assert.deepEqual(introAt(introOf(show), 0, STARTED), NO_INTRO);
});

test("before the show starts, the intro screen counts the loading and then offers Play, with no text", () => {
  const intro = introOf(introShow());
  assert.deepEqual(introAt(intro, 0, { loading: true, started: false }), { shown: true, centre: "loading", typing: false, lines: [], text: "", skipTo: null });
  const waiting = introAt(intro, 0, { loading: false, started: false });
  assert.equal(waiting.centre, "play");
  assert.equal(waiting.typing, false);
  assert.equal(waiting.text, "");
  assert.equal(waiting.skipTo, intro?.next);
});

test("the intro types the words already said, line by line, and keeps the lines said before", () => {
  const show = introShow();
  const intro = introOf(show);
  assert.ok(intro);
  const first = segmentOf(show, 0, 0);
  const second = segmentOf(show, 0, 1);
  const quietStart = introAt(intro, first.start + 50, STARTED);
  assert.equal(quietStart.typing, true);
  assert.equal(quietStart.text, "");
  assert.deepEqual(
    quietStart.lines.map((line) => [line.muted, line.caret, line.said.map((piece) => piece.text).join(""), line.rest.map((piece) => piece.text).join("")]),
    [
      [false, true, "", "Hi there. I am recapp."],
      [true, false, "", "Watch this."],
    ],
  );
  assert.equal(introAt(intro, first.start + 450, STARTED).text, "Hi there.");
  const marked = introAt(intro, first.start + 1350, STARTED);
  assert.equal(marked.text, "Hi there. I am recapp.");
  assert.deepEqual(marked.lines[0]?.said, [
    { text: "Hi there. I am ", mark: false },
    { text: "recapp", mark: true },
    { text: ".", mark: false },
  ]);
  const later = introAt(intro, second.start + 10, STARTED);
  assert.equal(later.text, "Hi there. I am recapp.\nWatch");
  assert.deepEqual(
    later.lines.map((line) => line.caret),
    [false, true],
  );
  assert.deepEqual(later.lines[1]?.rest, [{ text: " this.", mark: false }]);
  assert.equal(introAt(intro, second.end - 1, STARTED).text, FULL);
});

test("the intro stays until the next point has a page on screen, and seeking back brings it again", () => {
  const show = introShow();
  const intro = introOf(show);
  assert.ok(intro);
  const opening = segmentOf(show, 1, 0);
  assert.equal(intro.next, show.timeline.points[1]?.start);
  assert.equal(intro.next, opening.start);
  assert.equal(intro.reveal, swapTime(show.points, opening));
  const holding = introAt(intro, opening.start + 1, STARTED);
  assert.equal(holding.shown, true);
  assert.equal(holding.text, FULL);
  assert.equal(introAt(intro, intro.reveal, STARTED).shown, false);
  assert.equal(introAt(intro, segmentOf(show, 1, 1).start, STARTED).shown, false);
  assert.equal(introAt(intro, 300, STARTED).shown, true);
});

test("without word times the intro types each sentence across the time it is said", () => {
  const show = introShow(false);
  const intro = introOf(show);
  assert.ok(intro);
  const first = segmentOf(show, 0, 0);
  assert.equal(introAt(intro, first.start, STARTED).text, "Hi");
  const middle = introAt(intro, at(first, 0.5), STARTED);
  assert.ok(middle.text.length > 2 && middle.text.length < "Hi there. I am recapp.".length, middle.text);
  const line = middle.lines[0];
  assert.equal(`${line?.said.map((piece) => piece.text).join("")}${line?.rest.map((piece) => piece.text).join("")}`, "Hi there. I am recapp.");
});

test("the name recapp is marked wherever it stands as a word", () => {
  assert.deepEqual(introPieces("So let recapp speak, RECAPP's way, not recapps."), [
    { text: "So let ", mark: false },
    { text: "recapp", mark: true },
    { text: " speak, ", mark: false },
    { text: "RECAPP", mark: true },
    { text: "'s way, not recapps.", mark: false },
  ]);
});

test("an intro with roles offers them for its first seconds, and only the time played fills the show's own role", () => {
  const show = introShow();
  const roles = [{ label: "I build it", demo: "a6326ef1" }, { label: "I run the business", demo: null }];
  const first = show.points[0];
  assert.ok(first);
  first.roles = roles;
  const intro = introOf(show);
  assert.ok(intro);
  assert.equal(rolesAt(intro, 0, { loading: true, started: false }), null);
  assert.deepEqual(rolesAt(intro, 0, { loading: false, started: false }), { roles, share: 0 });
  assert.deepEqual(rolesAt(intro, intro.start + ROLE_PICK_MS / 2, STARTED), { roles, share: 0.5 });
  assert.equal(rolesAt(intro, intro.start + ROLE_PICK_MS, STARTED), null);
  assert.equal(rolesAt(introOf(introShow()), 0, STARTED), null);
});
