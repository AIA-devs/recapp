import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type Point, type PointScene, type Presentation, type Snapshot } from "../presentation.js";
import { beatSurfaces, frameAt, heldSurfaces, imageFiles, showOf, shownSurface, stageVisualAt, type Surface } from "./frame.js";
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
  assert.ok(moving.cursor);
  const pressed = frameAt(show, at(click, SWAP_AT - 0.01));
  assert.equal(pressed.picture?.file, "0001-before.png");
  const after = frameAt(show, at(click, SWAP_AT));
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

test("nothing is drawn around the target before or after the page changes; only the cursor points at it", () => {
  const click = segmentOf(show, 1, 1);
  for (const progress of [0.1, SWAP_AT - 0.01, SWAP_AT]) {
    const frame = frameAt(show, at(click, progress));
    assert.ok(frame.cursor);
    assert.equal("target" in frame, false);
  }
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

test("a picture that has the whole stage shares it with the page, one at a time, while the live page is in use", () => {
  assert.deepEqual(heldSurfaces("diagram", false), ["visual"]);
  assert.deepEqual(heldSurfaces("diagram", true), ["page", "visual"]);
  assert.deepEqual(heldSurfaces("split", false), ["page", "visual"]);
  assert.deepEqual(heldSurfaces("browser", true), ["page"]);
  assert.equal(shownSurface({ layout: "diagram", surface: "visual" }, false), "visual");
  assert.equal(shownSurface({ layout: "diagram", surface: "visual" }, true), "page");
  assert.equal(shownSurface({ layout: "split", surface: "visual" }, true), "page");
  assert.equal(shownSurface({ layout: "split", surface: "visual" }, false), "visual");
  assert.equal(shownSurface({ layout: "browser", surface: "page" }, true, { surface: "visual", pageInUse: true }, true), "page");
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

const showBeat = (step: number): Beat => ({ kind: "show", text: `Step ${step + 1}`, action: "", find: "", role: "", query: "", value: "", step });
const act = (text: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query: text, value: "" });
const quiet = { kind: "none", source: "", caption: "" } as const;
const table: PointScene = { visual: { template: "table", data: { title: "Requests" }, steps: [{}, {}] }, stepMs: [1200, 1200] };

function mixed(title: string, beats: Beat[]): Point {
  return { title, relatesTo: [1], beats, visual: { kind: "mermaid", source: DIAGRAM, caption: "Fallback" }, template: "table", scene: table };
}

function showFrom(points: Point[]) {
  const presentation: Presentation = { points };
  const snapshots: Snapshot[] = [];
  points.forEach((point, pointIndex) =>
    point.beats.forEach((beat, beatIndex) => {
      if (beat.kind === "do") snapshots.push({ id: snapshots.length, pointIndex, beatIndex, file: `${snapshots.length}.png`, url: "http://localhost:4000/", status: 200, box: null, before: null });
    }),
  );
  return showOf({ presentation, timeline: buildTimeline(presentation, snapshots, []), snapshots, failures: [] });
}

function surfacesAt(played: ReturnType<typeof showFrom>, pointIndex: number): Surface[] {
  return (played.points[pointIndex]?.beats ?? []).map((_beat, beatIndex) => frameAt(played, at(segmentOf(played, pointIndex, beatIndex), 0.5)).surface);
}

test("a point with a page and a picture puts one of them on the stage at a time: actions and the narration next to them on the page, show beats and the narration around them on the picture", () => {
  const played = showFrom([mixed("Last night", [act("Point at the name"), say("An agent built it."), say("Here is what you got."), showBeat(0), say("Three are built."), showBeat(1), say("Let's open it.")])]);
  assert.deepEqual(surfacesAt(played, 0), ["page", "page", "visual", "visual", "visual", "visual", "visual"]);
  const frame = frameAt(played, at(segmentOf(played, 0, 4), 0.5));
  assert.equal(frame.layout, "split");
  assert.equal(frame.picture?.snapshotId, 0);
  assert.equal(frame.scene?.step, 0);
});

test("narration between an action and a show beat belongs to the picture, on either side", () => {
  assert.deepEqual(beatSurfaces(mixed("Both", [act("Open"), say("Watch the rule."), showBeat(0), say("That is the rule."), act("Try it")])), ["page", "visual", "visual", "visual", "page"]);
});

test("narration with neither an action nor a show beat next to it keeps what was on the stage, and at the start of a point takes what comes first", () => {
  const beats = [say("Last night."), say("Here is what you got."), showBeat(0), say("Three are built."), say("Not verified."), say("The fix is done."), act("Open it"), say("It opened."), say("And that is all.")];
  assert.deepEqual(beatSurfaces(mixed("Stays", beats)), ["visual", "visual", "visual", "visual", "visual", "page", "page", "page", "page"]);
  assert.deepEqual(beatSurfaces(mixed("Opens on the page", [say("First."), say("Second."), act("Open"), say("Third."), showBeat(0)])), ["page", "page", "page", "visual", "visual"]);
});

test("a picture with no show beats beside actions takes the narration that is not next to an action", () => {
  const diagram: Point = { title: "Diagram", relatesTo: [1], beats: [say("How it fits."), say("Watch."), act("Open"), say("It opened."), say("That is the flow.")], visual: { kind: "mermaid", source: DIAGRAM, caption: "" } };
  assert.deepEqual(beatSurfaces(diagram), ["visual", "page", "page", "page", "visual"]);
});

test("a point with only a page, only a picture or only words keeps one surface throughout", () => {
  assert.deepEqual(beatSurfaces({ title: "Page", relatesTo: [1], beats: [act("Open"), say("Here.")], visual: quiet }), ["page", "page"]);
  assert.deepEqual(beatSurfaces({ ...mixed("Picture", [say("Rule."), showBeat(0), say("Done.")]) }), ["visual", "visual", "visual"]);
  assert.deepEqual(beatSurfaces({ title: "Words", relatesTo: [1], beats: [say("Hello.")], visual: quiet }), ["page"]);
  const played = showFrom([{ title: "Page", relatesTo: [1], beats: [act("Open"), say("Here.")], visual: quiet }, mixed("Picture", [say("Rule."), showBeat(0), say("Done.")])]);
  assert.equal(frameAt(played, at(segmentOf(played, 0, 1), 0.5)).surface, "page");
  assert.equal(frameAt(played, at(segmentOf(played, 1, 1), 0.5)).surface, "visual");
  assert.equal(frameAt(played, at(segmentOf(played, 1, 1), 0.5)).layout, "diagram");
});

test("a seek lands on the surface of the beat it lands in, forwards and backwards, and the pause after a point keeps its last beat's surface", () => {
  const played = showFrom([
    mixed("Requests", [say("Last night."), say("Here is what you got."), showBeat(0), say("Three are built."), showBeat(1), say("Let's open it."), act("Point at the name")]),
    { title: "Running", relatesTo: [1], beats: [say("A new card."), act("New card")], visual: quiet },
  ]);
  const expected: Surface[] = ["visual", "visual", "visual", "visual", "visual", "visual", "page"];
  const order = [6, 0, 4, 2, 5, 1, 3, 6, 0];
  for (const beatIndex of order) {
    const segment = segmentOf(played, 0, beatIndex);
    for (const progress of [0, 0.5, 0.999]) assert.equal(frameAt(played, at(segment, progress)).surface, expected[beatIndex], `beat ${beatIndex} at ${progress}`);
  }
  const lastBeat = segmentOf(played, 0, 6);
  const gap = played.timeline.points[0];
  assert.ok(gap && gap.end > lastBeat.end);
  assert.equal(frameAt(played, (lastBeat.end + gap.end) / 2).surface, "page");
  assert.equal(frameAt(played, segmentOf(played, 1, 0).start).surface, "page");
});

test("the hand's choice stands over the show's while the page in use is unchanged, and a picture pointed at comes forward otherwise", () => {
  const split = { layout: "split" as const, surface: "page" as const };
  assert.equal(shownSurface(split, false, { surface: "visual", pageInUse: false }), "visual");
  assert.equal(shownSurface(split, true, { surface: "visual", pageInUse: false }), "page");
  assert.equal(shownSurface(split, true, { surface: "visual", pageInUse: true }), "visual");
  assert.equal(shownSurface({ layout: "diagram", surface: "visual" }, true, { surface: "page", pageInUse: true }), "page");
  assert.equal(shownSurface(split, false, null, true), "visual");
  assert.equal(shownSurface(split, true, null, true), "visual");
  assert.equal(shownSurface(split, false, { surface: "page", pageInUse: false }, true), "page");
});

test("the stage keeps the picture of the nearest point before, or else after, so a surface never leaves or comes in empty", () => {
  const played = showFrom([
    { title: "Open", relatesTo: [1], beats: [act("Open"), say("Here.")], visual: quiet },
    mixed("Requests", [say("What you got."), showBeat(0), say("Built."), showBeat(1), act("Open it")]),
    { title: "Running", relatesTo: [1], beats: [act("New card"), say("Made.")], visual: quiet },
  ]);
  const before = stageVisualAt(played, frameAt(played, at(segmentOf(played, 0, 1), 0.5)));
  assert.equal(before?.pointIndex, 1);
  assert.equal(before?.current, false);
  assert.equal(before?.scene?.step, -1);
  const during = stageVisualAt(played, frameAt(played, at(segmentOf(played, 1, 2), 0.5)));
  assert.equal(during?.current, true);
  assert.equal(during?.scene?.step, 0);
  const after = stageVisualAt(played, frameAt(played, at(segmentOf(played, 2, 1), 0.5)));
  assert.equal(after?.pointIndex, 1);
  assert.equal(after?.current, false);
  assert.equal(after?.scene?.step, 1);
  assert.equal(stageVisualAt(sampleShow(), frameAt(sampleShow(), 0))?.diagram?.pointIndex, 2);
  const words = showFrom([{ title: "Words", relatesTo: [1], beats: [say("Hello.")], visual: quiet }]);
  assert.equal(stageVisualAt(words, frameAt(words, 0)), null);
});
