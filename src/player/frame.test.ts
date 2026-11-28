import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Presentation } from "../presentation.js";
import { frameAt, imageFiles, otherLayout, showOf, shownLayout, StageChoices, stageSwitchTo } from "./frame.js";
import { at, DIAGRAM, NAME_BOX, sampleShow, sampleSource, say, segmentOf, VOTE_BOX } from "./testing.js";
import { SWAP_AT } from "./timeline.js";

const show = sampleShow();
const voteCenter = { x: VOTE_BOX.x + VOTE_BOX.width / 2, y: VOTE_BOX.y + VOTE_BOX.height / 2 };
const nameCenter = { x: NAME_BOX.x + NAME_BOX.width / 2, y: NAME_BOX.y + NAME_BOX.height / 2 };

test("before the first page opens there is a title card and nothing to point at", () => {
  const frame = frameAt(show, 0);
  assert.equal(frame.segmentIndex, 0);
  assert.equal(frame.pointIndex, 0);
  assert.equal(frame.picture, null);
  assert.equal(frame.title, "Open the board");
  assert.equal(frame.address, "");
  assert.equal(frame.cursor, null);
  assert.equal(frame.target, null);
  assert.equal(frame.ring, null);
  assert.equal(frame.caption, "Open the board");
  assert.equal(frame.acting, true);
});

test("an action without a target keeps the page before it until the swap, then shows the page after it", () => {
  const goto = segmentOf(show, 0, 0);
  assert.equal(frameAt(show, at(goto, SWAP_AT - 0.01)).picture, null);
  const opened = frameAt(show, at(goto, SWAP_AT));
  assert.deepEqual(opened.picture, { snapshotId: 0, file: "0000.png", url: "http://localhost:4000/", before: false });
  assert.equal(opened.address, "http://localhost:4000/");
});

test("an action with a target shows the frame taken just before it while the cursor moves", () => {
  const click = segmentOf(show, 1, 1);
  const moving = frameAt(show, at(click, 0.3));
  assert.deepEqual(moving.picture, { snapshotId: 1, file: "0001-before.png", url: "http://localhost:4000/#ideas", before: true });
  assert.equal(moving.address, "http://localhost:4000/#ideas");
  assert.deepEqual(moving.target, VOTE_BOX);
  const pressed = frameAt(show, at(click, SWAP_AT - 0.01));
  assert.equal(pressed.picture?.file, "0001-before.png");
  const after = frameAt(show, at(click, SWAP_AT));
  assert.deepEqual(after.picture, { snapshotId: 1, file: "0001.png", url: "http://localhost:4000/", before: false });
  assert.equal(after.target, null);
});

test("an action recorded without a before-frame shows the previous page while the cursor moves", () => {
  const old = sampleShow({ noBefore: true });
  const click = segmentOf(old, 1, 1);
  assert.deepEqual(frameAt(old, at(click, 0.3)).picture, { snapshotId: 0, file: "0000.png", url: "http://localhost:4000/", before: false });
  assert.equal(frameAt(old, at(click, 0.8)).picture?.file, "0001.png");
});

test("an action that failed has no before-frame and shows the last page", () => {
  const failed = sampleShow({ failFill: true });
  const fill = segmentOf(failed, 1, 3);
  assert.equal(frameAt(failed, at(fill, 0.3)).picture?.file, "0001.png");
});

test("old recaps whose snapshots have no before field still play", () => {
  const source = sampleSource();
  const snapshots = source.snapshots.map(({ before: _before, ...rest }) => rest) as unknown as typeof source.snapshots;
  const old = showOf({ ...source, snapshots });
  const click = segmentOf(old, 1, 1);
  assert.equal(frameAt(old, at(click, 0.3)).picture?.file, "0000.png");
});

test("lists every image the player has to load, before-frames first", () => {
  assert.deepEqual(imageFiles(sampleSource().snapshots), ["0000.png", "0001-before.png", "0001.png", "0002-before.png", "0002.png"]);
});

test("narration shows the latest page with its caption", () => {
  const said = segmentOf(show, 0, 1);
  const frame = frameAt(show, at(said, 0.5));
  assert.equal(frame.picture?.snapshotId, 0);
  assert.equal(frame.caption, "Here is the board.");
  assert.equal(frame.acting, false);
  assert.equal(frame.cursor, null);
});

test("the cursor travels from the middle of the page to the first target and eases in", () => {
  const click = segmentOf(show, 1, 1);
  const start = frameAt(show, click.start);
  assert.deepEqual(start.cursor, { x: 640, y: 400 });
  const early = frameAt(show, at(click, 0.1));
  const middle = frameAt(show, at(click, 0.3));
  assert.ok(early.cursor && middle.cursor);
  const earlyShare = (640 - early.cursor.x) / (640 - voteCenter.x);
  const middleShare = (640 - middle.cursor.x) / (640 - voteCenter.x);
  assert.ok(earlyShare > 0 && earlyShare < 0.1, `early share ${earlyShare}`);
  assert.ok(Math.abs(middleShare - 0.5) < 1e-9, `middle share ${middleShare}`);
  assert.deepEqual(frameAt(show, at(click, 0.6)).cursor, voteCenter);
});

test("the target is outlined until the page changes", () => {
  const click = segmentOf(show, 1, 1);
  assert.deepEqual(frameAt(show, at(click, 0.1)).target, VOTE_BOX);
  assert.deepEqual(frameAt(show, at(click, SWAP_AT - 0.01)).target, VOTE_BOX);
  assert.equal(frameAt(show, at(click, SWAP_AT)).target, null);
});

test("a click shows a ring that grows and fades while the cursor stays on the target", () => {
  const click = segmentOf(show, 1, 1);
  assert.equal(frameAt(show, at(click, 0.59)).ring, null);
  const first = frameAt(show, at(click, 0.6)).ring;
  const later = frameAt(show, at(click, 0.85)).ring;
  assert.ok(first && later);
  assert.deepEqual({ x: first.x, y: first.y }, voteCenter);
  assert.ok(Math.abs(first.scale - 0.4) < 1e-9);
  assert.ok(Math.abs(first.opacity - 1) < 1e-9);
  assert.ok(later.scale > first.scale && later.opacity < first.opacity);
  assert.equal(frameAt(show, at(click, 0.9)).ring, null);
});

test("after a click the cursor rests on what was clicked, and moves on from there", () => {
  const said = segmentOf(show, 1, 2);
  assert.deepEqual(frameAt(show, at(said, 0.5)).cursor, voteCenter);
  const fill = segmentOf(show, 1, 3);
  assert.deepEqual(frameAt(show, fill.start).cursor, voteCenter);
  assert.deepEqual(frameAt(show, at(fill, 0.7)).cursor, nameCenter);
  assert.equal(frameAt(show, at(fill, 0.7)).ring, null);
});

test("a step that could not be shown says so and keeps the last page", () => {
  const failed = sampleShow({ failFill: true });
  const fill = segmentOf(failed, 1, 3);
  const frame = frameAt(failed, at(fill, 0.8));
  assert.equal(frame.failure, "No textbox named Type a name");
  assert.equal(frame.picture?.snapshotId, 1);
  assert.equal(frame.target, null);
  assert.deepEqual(frame.cursor, voteCenter);
  assert.equal(frameAt(failed, segmentOf(failed, 1, 4).start).failure, null);
});

test("a diagram in a point with nothing to click takes the whole stage, even after the product was on screen", () => {
  const point = segmentOf(show, 2, 0);
  const frame = frameAt(show, at(point, 0.5));
  assert.equal(frame.layout, "diagram");
  assert.deepEqual(frame.diagram, { pointIndex: 2, source: DIAGRAM, caption: "One vote" });
  assert.equal(frameAt(show, 0).layout, "browser");
  assert.equal(frameAt(show, 0).diagram, null);
});

test("the live page in use takes the stage, and a stage chosen by the viewer holds while the show stays paused at that moment", () => {
  const still = { pageInUse: false, chosen: null, time: 1000, playing: false };
  assert.equal(shownLayout("diagram", still), "diagram");
  assert.equal(shownLayout("diagram", { ...still, pageInUse: true }), "browser");
  assert.equal(shownLayout("browser", { ...still, pageInUse: true }), "browser");
  const chosen = { layout: "browser" as const, at: 1000 };
  assert.equal(shownLayout("diagram", { ...still, chosen }), "browser");
  assert.equal(shownLayout("diagram", { ...still, chosen, playing: true }), "diagram");
  assert.equal(shownLayout("diagram", { ...still, chosen, time: 1200 }), "diagram");
  assert.equal(shownLayout("browser", { ...still, chosen: { layout: "diagram", at: 1000 } }), "diagram");
  assert.equal(shownLayout("browser", { ...still, pageInUse: true, chosen: { layout: "diagram", at: 1000 } }), "diagram", "the viewer may look at the diagram while the page they used stays as they left it");
  assert.equal(shownLayout("diagram", { ...still, pageInUse: true, chosen: { layout: "diagram", at: 1000 }, playing: true }), "browser");
  assert.equal(otherLayout("browser"), "diagram");
  assert.equal(otherLayout("diagram"), "browser");
});

test("the button that swaps the page and the diagram is there in every state of a point that has both, also while the page is in use", () => {
  const still = { pageInUse: false, chosen: null, time: 1000, playing: false };
  assert.equal(stageSwitchTo(true, "diagram", still), "browser");
  assert.equal(stageSwitchTo(true, "diagram", { ...still, chosen: { layout: "browser", at: 1000 } }), "diagram");
  assert.equal(stageSwitchTo(true, "browser", still), "diagram");
  assert.equal(stageSwitchTo(true, "diagram", { ...still, pageInUse: true }), "diagram", "after typing or clicking in the page the button still leads to the diagram");
  assert.equal(stageSwitchTo(true, "diagram", { ...still, pageInUse: true, chosen: { layout: "diagram", at: 1000 } }), "browser", "and from the diagram back to the page the viewer used");
  assert.equal(stageSwitchTo(true, "browser", { ...still, pageInUse: true }), "diagram", "also when the viewer took the page on a beat of the browser");
  assert.equal(stageSwitchTo(false, "diagram", still), null);
  assert.equal(stageSwitchTo(false, "browser", { ...still, pageInUse: true }), null);
});

test("the stage chosen by the viewer is shared and tells who listens when it changes", () => {
  const choices = new StageChoices();
  let heard = 0;
  const stop = choices.subscribe(() => heard++);
  assert.equal(choices.get(), null);
  const chosen = { layout: "browser" as const, at: 1000 };
  choices.set(chosen);
  choices.set(chosen);
  assert.equal(choices.get(), chosen);
  assert.equal(heard, 1);
  stop();
  choices.set(null);
  assert.equal(heard, 1);
});

test("a diagram takes the whole stage when there is no page to show", () => {
  const presentation: Presentation = {
    points: [
      { title: "Idea", relatesTo: [], beats: [say("How it fits")], visual: { kind: "mermaid", source: DIAGRAM, caption: "" } },
      { title: "Blank", relatesTo: [], beats: [say("Nothing")], visual: { kind: "mermaid", source: "  ", caption: "" } },
    ],
  };
  const only = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  assert.equal(frameAt(only, 10).layout, "diagram");
  assert.equal(frameAt(only, only.timeline.duration).diagram, null);
  assert.equal(frameAt(only, only.timeline.duration).layout, "browser");
});

test("a show with no snapshots plays as title cards", () => {
  const presentation: Presentation = { points: [{ title: "Talk", relatesTo: [], beats: [say("One."), say("Two.")], visual: { kind: "none", source: "", caption: "" } }] };
  const talk = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  for (const time of [0, 1500, talk.timeline.duration]) {
    const frame = frameAt(talk, time);
    assert.equal(frame.picture, null);
    assert.equal(frame.cursor, null);
    assert.equal(frame.title, "Talk");
  }
});

test("long narration is shown one sentence at a time, in step with the time", () => {
  const text = "First comes a short one. Then a much longer second sentence follows it here. Done.";
  const presentation: Presentation = { points: [{ title: "Talk", relatesTo: [], beats: [say(text)], visual: { kind: "none", source: "", caption: "" } }] };
  const talk = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  const segment = segmentOf(talk, 0, 0);
  assert.equal(talk.cues.length, 3);
  assert.equal(frameAt(talk, segment.start).caption, "First comes a short one.");
  assert.equal(frameAt(talk, at(segment, 0.5)).caption, "Then a much longer second sentence follows it here.");
  assert.equal(frameAt(talk, segment.end - 1).caption, "Done.");
  assert.equal(frameAt(talk, segment.end - 1).cueIndex, 2);
});

test("cues from another source, such as real audio, replace the estimate", () => {
  const presentation: Presentation = { points: [{ title: "Talk", relatesTo: [], beats: [say("Alpha. Beta.")], visual: { kind: "none", source: "", caption: "" } }] };
  const timeline = buildTimeline(presentation, [], []);
  const talk = showOf({ presentation, timeline, snapshots: [], failures: [] }, (_text, start, end) => [
    { text: "Alpha.", start, end: start + 100 },
    { text: "Beta.", start: start + 100, end },
  ]);
  assert.equal(frameAt(talk, 50).caption, "Alpha.");
  assert.equal(frameAt(talk, 100).caption, "Beta.");
});

test("a cue source that returns nothing falls back to the whole beat", () => {
  const presentation: Presentation = { points: [{ title: "Talk", relatesTo: [], beats: [say("Alpha. Beta.")], visual: { kind: "none", source: "", caption: "" } }] };
  const talk = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] }, () => []);
  assert.equal(frameAt(talk, 10).caption, "Alpha. Beta.");
});

test("times past the end show the last beat", () => {
  const frame = frameAt(show, show.timeline.duration + 5000);
  assert.equal(frame.segmentIndex, show.timeline.segments.length - 1);
  assert.equal(frame.progress, 1);
});
