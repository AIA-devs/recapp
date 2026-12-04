import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Presentation } from "../presentation.js";
import { DEVICE_SHARE, frameAt, imageFiles, otherLayout, pictureBoxes, screenBox, showOf, shownLayout, sideBoxes, SIDE_LABEL_SHARE, StageChoices, stageSwitchTo } from "./frame.js";
import { at, DIAGRAM, MENU_BOX, NAME_BOX, paceOf, resizedSource, sampleShow, sampleSource, say, segmentOf, sideSource, VOTE_BOX } from "./testing.js";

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
  assert.equal(frame.ring, null);
  assert.equal(frame.caption, "Open the board");
  assert.equal(frame.acting, true);
});

test("an action without a target keeps the page before it until the swap, then shows the page after it", () => {
  const goto = segmentOf(show, 0, 0);
  const { swapAt } = paceOf(show, goto);
  assert.equal(frameAt(show, goto.start + swapAt - 1).picture, null);
  const opened = frameAt(show, goto.start + swapAt);
  assert.deepEqual(opened.picture, { snapshotId: 0, file: "0000.png", url: "http://localhost:4000/", before: false });
  assert.equal(opened.address, "http://localhost:4000/");
});

test("an action with a target shows the frame taken just before it while the cursor moves", () => {
  const click = segmentOf(show, 1, 1);
  const moving = frameAt(show, at(click, 0.3));
  assert.deepEqual(moving.picture, { snapshotId: 1, file: "0001-before.png", url: "http://localhost:4000/#ideas", before: true });
  assert.equal(moving.address, "http://localhost:4000/#ideas");
  assert.ok(moving.cursor);
  assert.equal("target" in moving, false);
  const { swapAt } = paceOf(show, click);
  const pressed = frameAt(show, click.start + swapAt - 1);
  assert.equal(pressed.picture?.file, "0001-before.png");
  const after = frameAt(show, click.start + swapAt);
  assert.deepEqual(after.picture, { snapshotId: 1, file: "0001.png", url: "http://localhost:4000/", before: false });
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

function scrolledShow() {
  const source = sampleSource();
  const snapshots = source.snapshots.map((snapshot) =>
    snapshot.id === 1 ? { ...snapshot, scroll: { from: 0, aim: 300, landed: 300, result: 500, before: { file: "0001-before-page.png", height: 1600 }, after: { file: "0001-page.png", height: 1700 } } } : snapshot,
  );
  return showOf({ ...source, snapshots, timeline: buildTimeline(source.presentation, snapshots, source.failures) });
}

test("an action whose target is out of the way scrolls the whole page to it before the cursor moves", () => {
  const scrolled = scrolledShow();
  const click = segmentOf(scrolled, 1, 1);
  assert.deepEqual(click.scrolls, { toTarget: 300, toResult: 200 });
  const pace = paceOf(scrolled, click);
  assert.ok(pace.scrollUntil > 0);
  const start = frameAt(scrolled, click.start);
  assert.equal(start.picture?.file, "0001-before-page.png");
  assert.deepEqual(start.picture?.page, { height: 1600, scroll: 0 });
  assert.deepEqual(start.cursor, { x: 640, y: 400 });
  const half = frameAt(scrolled, click.start + pace.scrollUntil / 2);
  assert.equal(half.picture?.page?.scroll, 150);
  assert.deepEqual(half.cursor, { x: 640, y: 400 }, "the cursor waits for the page");
  const there = frameAt(scrolled, click.start + pace.scrollUntil);
  assert.equal(there.picture?.page?.scroll, 300);
  assert.deepEqual(frameAt(scrolled, click.start + pace.moveUntil).cursor, voteCenter);
});

test("after the action the page follows its result and stays there", () => {
  const scrolled = scrolledShow();
  const click = segmentOf(scrolled, 1, 1);
  const pace = paceOf(scrolled, click);
  const swapped = frameAt(scrolled, click.start + pace.swapAt);
  assert.equal(swapped.picture?.file, "0001-page.png");
  assert.equal(swapped.picture?.before, false);
  assert.deepEqual(swapped.picture?.page, { height: 1700, scroll: 300 });
  assert.equal(frameAt(scrolled, click.start + (pace.resultFrom + pace.resultUntil) / 2).picture?.page?.scroll, 400);
  assert.equal(frameAt(scrolled, click.end - 1).picture?.page?.scroll, 500);
  assert.deepEqual(frameAt(scrolled, click.end - 1).cursor, voteCenter, "the pointer stays where it was on the screen");
  const said = frameAt(scrolled, segmentOf(scrolled, 1, 2).start);
  assert.equal(said.picture?.file, "0001.png", "the next beat shows the page as it was left, at the result");
  assert.equal(said.picture?.page, undefined);
  assert.deepEqual(imageFiles([...scrolled.snapshots.values()]), ["0000.png", "0001-before.png", "0001.png", "0001-before-page.png", "0001-page.png", "0002-before.png", "0002.png"]);
});

test("a frame names the pictures of its own action and of the next one, so they can be ready before they are needed", () => {
  const scrolled = scrolledShow();
  assert.deepEqual(frameAt(scrolled, segmentOf(scrolled, 1, 0).start).coming, ["0001-before.png", "0001.png", "0001-before-page.png", "0001-page.png"]);
  assert.deepEqual(frameAt(scrolled, segmentOf(scrolled, 1, 1).start).coming, ["0001-before.png", "0001.png", "0001-before-page.png", "0001-page.png", "0002-before.png", "0002.png"]);
  assert.deepEqual(frameAt(scrolled, segmentOf(scrolled, 2, 0).start).coming, []);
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

test("the cursor waits while the target is outlined, then travels from the middle of the page to it and eases in", () => {
  const click = segmentOf(show, 1, 1);
  const pace = paceOf(show, click);
  assert.deepEqual(frameAt(show, click.start).cursor, { x: 640, y: 400 });
  assert.deepEqual(frameAt(show, click.start + pace.moveFrom).cursor, { x: 640, y: 400 });
  const travel = pace.moveUntil - pace.moveFrom;
  const early = frameAt(show, click.start + pace.moveFrom + travel * 0.1);
  const middle = frameAt(show, click.start + pace.moveFrom + travel / 2);
  assert.ok(early.cursor && middle.cursor);
  const earlyShare = (640 - early.cursor.x) / (640 - voteCenter.x);
  const middleShare = (640 - middle.cursor.x) / (640 - voteCenter.x);
  assert.ok(earlyShare > 0 && earlyShare < 0.1, `early share ${earlyShare}`);
  assert.ok(Math.abs(middleShare - 0.5) < 1e-9, `middle share ${middleShare}`);
  assert.deepEqual(frameAt(show, click.start + pace.moveUntil).cursor, voteCenter);
  assert.deepEqual(frameAt(show, click.start + pace.actAt - 1).cursor, voteCenter, "the cursor rests on the target before it clicks");
  assert.equal(frameAt(show, click.start + pace.actAt - 1).ring, null);
});

test("nothing is drawn around the target before or after the page changes; only the cursor points at it", () => {
  const click = segmentOf(show, 1, 1);
  const { swapAt } = paceOf(show, click);
  for (const time of [click.start + 10, click.start + swapAt - 1, click.start + swapAt]) {
    const frame = frameAt(show, time);
    assert.ok(frame.cursor);
    assert.equal("target" in frame, false);
  }
});

test("a click shows a ring that grows and fades while the cursor stays on the target", () => {
  const click = segmentOf(show, 1, 1);
  const pace = paceOf(show, click);
  assert.equal(frameAt(show, click.start + pace.actAt - 1).ring, null);
  const first = frameAt(show, click.start + pace.actAt).ring;
  const later = frameAt(show, click.start + (pace.actAt + pace.actUntil) / 2).ring;
  assert.ok(first && later);
  assert.deepEqual({ x: first.x, y: first.y }, voteCenter);
  assert.ok(Math.abs(first.scale - 0.4) < 1e-9);
  assert.ok(Math.abs(first.opacity - 1) < 1e-9);
  assert.ok(later.scale > first.scale && later.opacity < first.opacity);
  assert.equal(frameAt(show, click.start + pace.actUntil).ring, null);
});

test("typing shows the value key by key after the cursor has rested on the field, and stops when the page changes", () => {
  const fill = segmentOf(show, 1, 3);
  const pace = paceOf(show, fill);
  const typing = pace.actAt + 3 * pace.keyGapMs;
  assert.equal(frameAt(show, fill.start + pace.actAt - 1).typed, null);
  assert.equal(frameAt(show, fill.start + pace.actAt).typed, "");
  assert.equal(frameAt(show, fill.start + typing).typed, "A");
  assert.equal(frameAt(show, fill.start + typing + pace.keyGapMs).typed, "An");
  assert.equal(frameAt(show, fill.start + typing + 2 * pace.keyGapMs).typed, "Ann");
  assert.equal(frameAt(show, fill.start + pace.swapAt - 1).typed, "Ann");
  assert.equal(frameAt(show, fill.start + pace.swapAt).typed, null);
  assert.equal(frameAt(show, segmentOf(show, 1, 1).start + pace.actAt + 200).typed, null, "a click types nothing");
});

test("after a click the cursor rests on what was clicked, and moves on from there", () => {
  const said = segmentOf(show, 1, 2);
  assert.deepEqual(frameAt(show, at(said, 0.5)).cursor, voteCenter);
  const fill = segmentOf(show, 1, 3);
  assert.deepEqual(frameAt(show, fill.start).cursor, voteCenter);
  assert.deepEqual(frameAt(show, fill.start + paceOf(show, fill).moveUntil).cursor, nameCenter);
  assert.equal(frameAt(show, fill.start + paceOf(show, fill).actAt + 50).ring, null);
});

test("a step that could not be shown says so and keeps the last page", () => {
  const failed = sampleShow({ failFill: true });
  const fill = segmentOf(failed, 1, 3);
  const frame = frameAt(failed, at(fill, 0.8));
  assert.equal(frame.failure, "No textbox named Type a name");
  assert.equal(frame.picture?.snapshotId, 1);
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

test("an action with a recording is captioned like narration, word by word, and one without stays an action's caption", () => {
  const source = sampleSource();
  const words = ["I", "click", "Vote."].map((text, index) => ({ text, startMs: index * 300, endMs: index * 300 + 250 }));
  const presentation: Presentation = structuredClone(source.presentation);
  const beat = presentation.points[1]?.beats[1];
  assert.ok(beat);
  beat.text = "I click Vote.";
  const clips = [{ pointIndex: 1, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 1000, words }];
  const told = showOf({ ...source, presentation, timeline: buildTimeline(presentation, source.snapshots, source.failures, clips) });
  const click = segmentOf(told, 1, 1);
  const frame = frameAt(told, click.start + 350);
  assert.equal(frame.caption, "I click Vote.");
  assert.equal(frame.acting, true);
  assert.equal(told.cues[frame.cueIndex]?.acting, false);
  assert.equal(frame.spokenWords, 2);
  const silent = frameAt(show, segmentOf(show, 1, 1).start + 350);
  assert.equal(silent.caption, "Vote");
  assert.equal(show.cues[silent.cueIndex]?.acting, true);
  assert.equal(silent.spokenWords, null);
});

test("a step of a visual with a recording is captioned like narration from the moment the step starts", () => {
  const scene = { visual: { template: "flow", data: { title: "T", nodes: [] }, steps: [{}, {}] }, stepMs: [3000, 800] };
  const step = (index: number, text: string) => ({ kind: "show" as const, text, action: "" as const, find: "" as const, role: "", query: "", value: "", step: index });
  const presentation: Presentation = { points: [{ title: "Drawn", relatesTo: [], beats: [say("Look."), step(0, "I send the text."), step(1, "Sent")], visual: { kind: "none", source: "", caption: "" }, scene }] };
  const words = ["I", "send", "the", "text."].map((text, index) => ({ text, startMs: index * 250, endMs: index * 250 + 200 }));
  const clips = [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 1000, words }];
  const drawn = showOf({ presentation, timeline: buildTimeline(presentation, [], [], clips), snapshots: [], failures: [] });
  const told = segmentOf(drawn, 0, 1);
  const first = frameAt(drawn, told.start);
  assert.equal(first.caption, "I send the text.");
  assert.equal(first.scene?.step, 0);
  assert.equal(first.spokenWords, 1, "the sentence starts with the step");
  assert.equal(drawn.cues[first.cueIndex]?.acting, false);
  assert.equal(frameAt(drawn, told.start + 2900).scene?.step, 0);
  const silent = frameAt(drawn, segmentOf(drawn, 0, 2).start);
  assert.equal(silent.caption, "Sent");
  assert.equal(drawn.cues[silent.cueIndex]?.acting, true);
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

const resized = showOf(resizedSource());
const phone = { width: 390, height: 844 };
const menuCenter = { x: MENU_BOX.x + MENU_BOX.width / 2, y: MENU_BOX.y + MENU_BOX.height / 2 };

test("a picture taken at another size than the stage carries that size, and one taken at the stage's size carries none", () => {
  const resize = segmentOf(resized, 1, 0);
  const { swapAt } = paceOf(resized, resize);
  assert.deepEqual(frameAt(resized, resize.start + swapAt - 1).picture, { snapshotId: 1, file: "0001.png", url: "http://localhost:4000/", before: false });
  assert.deepEqual(frameAt(resized, resize.start + swapAt).picture, { snapshotId: 2, file: "0002.png", url: "http://localhost:4000/", before: false, viewport: phone });
  assert.deepEqual(frameAt(resized, at(segmentOf(resized, 1, 1), 0.5)).picture?.viewport, phone);
  const click = segmentOf(resized, 1, 2);
  assert.deepEqual(frameAt(resized, at(click, 0.2)).picture, { snapshotId: 3, file: "0003-before.png", url: "http://localhost:4000/", before: true, viewport: phone });
  assert.deepEqual(frameAt(resized, click.end - 1).picture?.viewport, phone);
});

test("after the window changes its size the cursor is not carried over, and the next target is reached from the middle of the new page", () => {
  assert.deepEqual(frameAt(resized, at(segmentOf(resized, 0, 2), 0.5)).cursor, { x: VOTE_BOX.x + VOTE_BOX.width / 2, y: VOTE_BOX.y + VOTE_BOX.height / 2 });
  assert.equal(frameAt(resized, segmentOf(resized, 1, 0).end - 1).cursor, null);
  assert.equal(frameAt(resized, at(segmentOf(resized, 1, 1), 0.5)).cursor, null);
  const click = segmentOf(resized, 1, 2);
  const pace = paceOf(resized, click);
  assert.deepEqual(frameAt(resized, click.start).cursor, { x: phone.width / 2, y: phone.height / 2 });
  assert.deepEqual(frameAt(resized, click.start + pace.moveUntil).cursor, menuCenter);
  const ring = frameAt(resized, click.start + pace.actAt).ring;
  assert.deepEqual(ring && { x: ring.x, y: ring.y }, menuCenter);
  assert.deepEqual(frameAt(resized, at(segmentOf(resized, 1, 3), 0.5)).cursor, menuCenter);
});

test("a picture of another size is fitted into the stage as a centered device, and one of the stage's size fills it", () => {
  const stage = { width: 1280, height: 800 };
  assert.deepEqual(screenBox(stage, stage), { left: 0, top: 0, width: 1, height: 1 });
  const tall = screenBox(phone, stage);
  assert.ok(Math.abs(tall.height - DEVICE_SHARE) < 1e-9);
  assert.ok(Math.abs(tall.top - (1 - DEVICE_SHARE) / 2) < 1e-9);
  assert.ok(Math.abs((tall.width * stage.width) / (tall.height * stage.height) - phone.width / phone.height) < 1e-9, "the device keeps the picture's shape");
  assert.ok(Math.abs(tall.left + tall.width / 2 - 0.5) < 1e-9);
  const wide = screenBox({ width: 1920, height: 1080 }, stage);
  assert.ok(Math.abs(wide.width - DEVICE_SHARE) < 1e-9);
  assert.ok(Math.abs(wide.top + wide.height / 2 - 0.5) < 1e-9);
});

const sided = showOf(sideSource());
const tablet = { width: 768, height: 1024 };
const desktop = { width: 1280, height: 800 };

test("sizes given side by side are carried by every picture from that step on, and one size given later ends it", () => {
  const list = segmentOf(sided, 0, 1);
  const { swapAt } = paceOf(sided, list);
  assert.equal(frameAt(sided, list.start + swapAt - 1).picture?.side, undefined, "the step before it had one size");
  assert.deepEqual(frameAt(sided, list.start + swapAt).picture, {
    snapshotId: 1,
    file: "0001.png",
    url: "http://localhost:4000/",
    before: false,
    viewport: phone,
    side: [
      { file: "0001-side1.png", viewport: tablet },
      { file: "0001-side2.png", viewport: desktop },
    ],
  });
  assert.deepEqual(frameAt(sided, at(segmentOf(sided, 0, 2), 0.5)).picture?.side?.map((shot) => shot.file), ["0001-side1.png", "0001-side2.png"]);
  const back = segmentOf(sided, 0, 5);
  assert.equal(frameAt(sided, back.end - 1).picture?.side, undefined);
});

test("side by side, an action in the first size keeps the other sizes as they were until the page changes, then shows them after it", () => {
  const click = segmentOf(sided, 0, 3);
  const pace = paceOf(sided, click);
  const before = frameAt(sided, click.start + pace.swapAt - 1).picture;
  assert.equal(before?.file, "0002-before.png");
  assert.deepEqual(before?.side?.map((shot) => shot.file), ["0001-side1.png", "0001-side2.png"]);
  const after = frameAt(sided, click.start + pace.swapAt).picture;
  assert.equal(after?.file, "0002.png");
  assert.deepEqual(after?.side?.map((shot) => shot.file), ["0002-side1.png", "0002-side2.png"]);
  assert.deepEqual(frameAt(sided, click.start + pace.moveUntil).cursor, menuCenter, "the cursor moves in the first size's page");
});

test("the other sizes' pictures are loaded with the rest, and a size that had no page has nothing to load", () => {
  const source = sideSource();
  assert.deepEqual(imageFiles(source.snapshots), ["0000.png", "0001.png", "0001-side1.png", "0001-side2.png", "0002-before.png", "0002.png", "0002-side1.png", "0002-side2.png", "0003.png"]);
  const blank = source.snapshots.map((snapshot) => (snapshot.side ? { ...snapshot, side: snapshot.side.map((shot) => ({ ...shot, file: "" })) } : snapshot));
  assert.ok(!imageFiles(blank).some((file) => file.includes("side")));
});

test("sizes side by side share one scale, stand in their order with a gap, line up at the top and leave room for their labels", () => {
  const stage = { width: 1280, height: 800 };
  const boxes = sideBoxes([phone, tablet, desktop], stage);
  assert.equal(boxes.length, 3);
  const scales = boxes.map((box, index) => (box.width * stage.width) / [phone, tablet, desktop][index]!.width);
  for (const scale of scales) assert.ok(Math.abs(scale - scales[0]!) < 1e-9, "one scale for every size, so the same text is the same size in each");
  boxes.forEach((box, index) => {
    const size = [phone, tablet, desktop][index]!;
    assert.ok(Math.abs((box.width * stage.width) / (box.height * stage.height) - size.width / size.height) < 1e-9, "each keeps its shape");
    assert.ok(Math.abs(box.top - boxes[0]!.top) < 1e-9, "they line up at the top");
  });
  assert.ok(boxes[0]!.left + boxes[0]!.width < boxes[1]!.left && boxes[1]!.left + boxes[1]!.width < boxes[2]!.left, "in their order, with a gap");
  const left = boxes[0]!.left;
  const right = boxes[2]!.left + boxes[2]!.width;
  assert.ok(Math.abs(left + right - 1) < 1e-9, "the row is centred");
  assert.ok(right - left <= DEVICE_SHARE + 1e-9);
  const tallest = Math.max(...boxes.map((box) => box.top + box.height));
  assert.ok(tallest + SIDE_LABEL_SHARE <= 1 - (1 - DEVICE_SHARE) / 2 + 1e-9, "the labels fit under the tallest");
  const two = sideBoxes([phone, desktop], stage);
  assert.ok(two[1]!.width > boxes[2]!.width, "two sizes get more room than three");
  assert.deepEqual(sideBoxes([phone], stage), [screenBox(phone, stage)], "one size is a device on its own");
  assert.deepEqual(pictureBoxes({ viewport: phone, side: [{ file: "a.png", viewport: tablet }] }, stage), sideBoxes([phone, tablet], stage));
  assert.deepEqual(pictureBoxes({ side: [{ file: "a.png", viewport: phone }] }, stage), sideBoxes([desktop, phone], stage), "a first size of the stage's own size is the desktop");
});

function pictured(images: { path: string; label: string; file?: string }[], beats = [say("Here is how it looked before and after.")]): Presentation["points"][number] {
  return { title: "Before and after", relatesTo: [], beats, visual: { kind: "image", source: "", caption: "The board on a phone", images } };
}

test("a point with pictures the thread took shows them side by side in place of the page, with their labels and the caption", () => {
  const images = [
    { path: "/tmp/before.png", label: "Before · phone", file: "p00-1.png" },
    { path: "/tmp/missing.png", label: "Lost" },
    { path: "/tmp/after.png", label: "After · phone", file: "p00-2.png" },
  ];
  const presentation: Presentation = { points: [pictured(images), { title: "Talk", relatesTo: [], beats: [say("Next.")], visual: { kind: "none", source: "", caption: "" } }] };
  const shown = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  const frame = frameAt(shown, 10);
  assert.equal(frame.layout, "diagram");
  assert.deepEqual(frame.gallery, {
    pointIndex: 0,
    images: [
      { label: "Before · phone", file: "p00-1.png" },
      { label: "After · phone", file: "p00-2.png" },
    ],
    caption: "The board on a phone",
  });
  assert.equal(frame.diagram, null);
  const next = frameAt(shown, segmentOf(shown, 1, 0).start);
  assert.equal(next.gallery, null);
  assert.equal(next.layout, "browser");
});

test("pictures that were never copied into the recap are not a picture to show", () => {
  const presentation: Presentation = { points: [pictured([{ path: "/tmp/gone.png", label: "Gone" }])] };
  const shown = showOf({ presentation, timeline: buildTimeline(presentation, [], []), snapshots: [], failures: [] });
  assert.equal(frameAt(shown, 10).gallery, null);
  assert.equal(frameAt(shown, 10).layout, "browser");
});

test("a point with pictures and actions on the page opens on the pictures, shows the page while it acts, and lets the viewer swap them", () => {
  const source = sampleSource();
  const beats = [say("This is how it looked."), { kind: "do" as const, text: "Vote", action: "click" as const, find: "role" as const, role: "button", query: "Vote", value: "" }, say("And after.")];
  const presentation: Presentation = { points: [source.presentation.points[0]!, pictured([{ path: "/tmp/a.png", label: "Before", file: "p01-1.png" }], beats)] };
  const snapshots = [source.snapshots[0]!, { ...source.snapshots[1]!, pointIndex: 1, beatIndex: 1 }];
  const mixed = showOf({ presentation, timeline: buildTimeline(presentation, snapshots, []), snapshots, failures: [] });
  const talk = frameAt(mixed, segmentOf(mixed, 1, 0).start);
  assert.equal(talk.mixed, true);
  assert.equal(talk.layout, "diagram");
  assert.equal(talk.gallery?.images[0]?.file, "p01-1.png");
  const acting = frameAt(mixed, at(segmentOf(mixed, 1, 1), 0.5));
  assert.equal(acting.layout, "browser");
  assert.equal(acting.mixed, true);
});
