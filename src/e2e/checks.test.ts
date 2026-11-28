import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type Presentation, type Snapshot } from "../presentation.js";
import type { Brief, Recap } from "../recap.js";
import { beforeFrameProblems, endsWithOffer, firstFrameProblems, languageProblems, looksEnglish, recapProblems, seekBackPair, seekTargets, sentencesOf, shortAnswerProblems, snapshotProblems, timelineProblems } from "./checks.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const act = (text: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query: text, value: "" });
const none = { kind: "none", source: "", caption: "" } as const;

const presentation: Presentation = {
  points: [
    { title: "Where it stands", relatesTo: [1], beats: [say("Voting works"), act("Open the board"), say("Here is the board")], visual: none },
    { title: "Voting", relatesTo: [1, 2], beats: [act("Vote"), say("One vote used"), act("Vote again"), act("Third vote"), say("No votes left")], visual: none },
    { title: "Reset", relatesTo: [3], beats: [act("Reset"), say("Clean board")], visual: none },
  ],
};

function snapshotsFor(show: Presentation): Snapshot[] {
  const taken: Snapshot[] = [];
  show.points.forEach((point, pointIndex) =>
    point.beats.forEach((beat, beatIndex) => {
      if (beat.kind !== "do") return;
      const id = taken.length;
      const file = `${String(id).padStart(4, "0")}.png`;
      const url = `http://localhost:41234/${pointIndex === 2 ? "admin" : ""}`;
      taken.push({ id, pointIndex, beatIndex, file, url, status: 200, box: null, before: { file: file.replace(".png", "-before.png"), url } });
    }),
  );
  return taken;
}

const brief: Brief = {
  title: "Voting",
  summary: "Voting works",
  items: [
    { request: "Voting", sourceMessages: [1], status: "done", result: "", evidence: "" },
    { request: "Badge", sourceMessages: [2], status: "done", result: "", evidence: "" },
    { request: "Reset", sourceMessages: [3], status: "done", result: "", evidence: "" },
  ],
  decisions: [],
  run: { kind: "web_app", install: "", start: "npm start", url: "http://localhost:4870", portEnv: "PORT", reset: "", notes: "" },
  demo: [],
  questions: [],
  risks: [],
};

const expected = { requests: 3, english: true };

function recap(): Recap {
  const snapshots = snapshotsFor(presentation);
  const show: Presentation = structuredClone(presentation);
  return {
    id: "abcdef12",
    createdAt: "2026-11-27T00:00:00.000Z",
    session: { agent: "claude-code", sessionId: "11111111-2222-3333-4444-555555555555", cwd: "/tmp/demo" },
    options: { model: "sonnet", language: null, reset: false },
    stages: ["brief", "script", "app", "snapshots"].map((name) => ({
      name,
      status: "done",
      note: "ok",
      error: null,
      startedAt: null,
      finishedAt: null,
    })),
    requests: [1, 2, 3].map((index) => ({ index, text: `Message ${index}`, timestamp: null })),
    brief: structuredClone(brief),
    copyId: "copy",
    presentation: show,
    product: { command: "PORT=41234 npm start", url: "http://localhost:41234", portEnv: "PORT", port: 41234, ownerChecked: true },
    snapshots,
    failures: [],
    timeline: buildTimeline(show, snapshots, []),
  };
}

test("accepts a complete recap", () => {
  assert.deepEqual(recapProblems(recap(), expected), []);
});

test("reports only the stages when the recap did not finish", () => {
  const broken = recap();
  const script = broken.stages[1];
  if (script) {
    script.status = "failed";
    script.error = "no answer";
  }
  for (const stage of broken.stages.slice(2)) stage.status = "pending";
  broken.brief = null;
  assert.deepEqual(recapProblems(broken, expected), [
    "The script stage is failed: no answer",
    "The app stage is pending",
    "The snapshots stage is pending",
  ]);
});

test("reports a missing request and failed steps", () => {
  const broken = recap();
  broken.brief?.items.pop();
  broken.failures.push({ pointIndex: 1, beatIndex: 2, message: "not found" });
  const problems = recapProblems(broken, expected);
  assert.ok(problems.some((problem) => problem.includes("No brief item covers message 3")));
  assert.ok(problems.some((problem) => problem.includes("Step 2.3 failed: not found")));
});

test("reports too few snapshots, snapshots of something else and error pages", () => {
  const broken = recap();
  broken.snapshots = broken.snapshots.slice(0, 2);
  const [first, second] = broken.snapshots;
  if (first && second) {
    first.url = "http://localhost:4870/";
    second.status = 500;
  }
  const problems = snapshotProblems(broken);
  assert.ok(problems.some((problem) => problem.includes("Only 2 snapshots")));
  assert.ok(problems.some((problem) => problem.includes("Snapshot 0 shows http://localhost:4870/, which is not the product")));
  assert.ok(problems.some((problem) => problem.includes("Snapshot 1 shows an error page: the product answered 500")));
  assert.deepEqual(snapshotProblems({ ...recap(), product: null }), ["The recap does not record the address of the product RECAPP started"]);
});

test("reports a show that keeps the product off screen too long", () => {
  assert.deepEqual(firstFrameProblems(recap()), []);
  const late: Presentation = structuredClone(presentation);
  late.points[0]?.beats.unshift(say("x".repeat(300)));
  const snapshots = snapshotsFor(late);
  const slow = { ...recap(), presentation: late, snapshots, timeline: buildTimeline(late, snapshots, []) };
  assert.match(firstFrameProblems(slow)[0] ?? "", /first appears 2\d s into the show/);
  const library = structuredClone(slow);
  if (library.brief) library.brief.run.kind = "library";
  assert.deepEqual(firstFrameProblems(library), []);
});

test("tells English from other languages", () => {
  assert.ok(looksEnglish("Voting works: each visitor has three votes, and the list is sorted by votes."));
  assert.ok(looksEnglish("Top idea badge"));
  assert.ok(!looksEnglish("\u0413\u043E\u043B\u043E\u0441\u043E\u0432\u0430\u043D\u0438\u0435 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442: \u0443 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u043F\u043E\u0441\u0435\u0442\u0438\u0442\u0435\u043B\u044F \u0442\u0440\u0438 \u0433\u043E\u043B\u043E\u0441\u0430."));
  assert.ok(!looksEnglish("La votaci\u00F3n funciona: cada visitante tiene tres votos y la lista se ordena por votos."));
  assert.ok(!looksEnglish("Die Abstimmung funktioniert: jeder Besucher hat drei Stimmen, und die Liste wird sortiert."));
  assert.deepEqual(languageProblems(recap()), []);
  const russian = recap();
  if (russian.brief) russian.brief.summary = "\u0413\u043E\u043B\u043E\u0441\u043E\u0432\u0430\u043D\u0438\u0435 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442, \u0441\u043F\u0438\u0441\u043E\u043A \u043E\u0442\u0441\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u043D \u043F\u043E \u0433\u043E\u043B\u043E\u0441\u0430\u043C.";
  assert.match(languageProblems(russian)[0] ?? "", /not in English in the brief's title and summary/);
});

test("reports a brief that names messages that do not exist", () => {
  const broken = recap();
  broken.brief?.items.push({ request: "Ghost", sourceMessages: [7], status: "done", result: "", evidence: "" });
  assert.ok(recapProblems(broken, expected).some((problem) => problem.includes("names message 7")));
});

test("reports a timeline that does not match the show", () => {
  const broken = recap();
  const timeline = broken.timeline;
  assert.ok(timeline);
  const second = timeline.segments[1];
  const third = timeline.segments[2];
  if (second && third) {
    second.end += 500;
    third.snapshotId = 99;
  }
  const lastPoint = timeline.points[2];
  if (lastPoint) lastPoint.end -= 10;
  const problems = timelineProblems(broken);
  assert.ok(problems.some((problem) => problem.includes("Segment 2 starts at")));
  assert.ok(problems.some((problem) => problem.includes("snapshot 99, which does not exist")));
  assert.ok(problems.some((problem) => problem.startsWith("Point 3 spans")));
});

test("reports an action that shows another action's snapshot", () => {
  const broken = recap();
  const timeline = broken.timeline;
  const segment = timeline?.segments.find((candidate) => candidate.kind === "do" && candidate.snapshotId === 2);
  if (segment) segment.snapshotId = 1;
  assert.ok(timelineProblems(broken).some((problem) => problem.includes("instead of its own 2")));
});

test("reports an action with a target that has no frame from before it", () => {
  const broken = recap();
  const [first, second] = broken.snapshots;
  assert.ok(first && second);
  first.before = null;
  second.before = { file: "0009-before.png", url: second.url };
  assert.deepEqual(beforeFrameProblems(broken), [
    'The action 1.2 "Open the board" has no frame from just before it',
    "The frame before action 2.1 is stored as 0009-before.png",
  ]);
  assert.ok(recapProblems(broken, expected).some((problem) => problem.includes("no frame from just before it")));
});

test("does not ask for a before-frame where nothing is pointed at", () => {
  const goto = recap();
  const presentation = goto.presentation;
  assert.ok(presentation);
  const beat = presentation.points[0]?.beats[1];
  const snapshot = goto.snapshots[0];
  assert.ok(beat && snapshot);
  beat.action = "goto";
  snapshot.before = null;
  assert.deepEqual(beforeFrameProblems(goto), []);
});

test("seeks between narration moments that show different snapshots", () => {
  const targets = seekTargets(recap());
  assert.deepEqual(
    targets.map((target) => [target.text, target.snapshot.id]),
    [
      ["Here is the board", 0],
      ["One vote used", 1],
      ["No votes left", 3],
      ["Clean board", 4],
    ],
  );
  const pair = seekBackPair(targets);
  assert.equal(pair?.later.text, "Clean board");
  assert.equal(pair?.earlier.text, "Here is the board");
  const timeline = recap().timeline;
  const segment = timeline?.segments[pair?.earlier.segmentIndex ?? -1];
  assert.ok(segment && pair && pair.earlier.time > segment.start && pair.earlier.time < segment.end);
});

test("falls back to the end of actions when narration shows one snapshot only", () => {
  const show: Presentation = { points: [{ title: "Only", relatesTo: [1], beats: [act("Open"), act("Vote"), say("Done")], visual: none }] };
  const snapshots = snapshotsFor(show);
  const single = { ...recap(), presentation: show, snapshots, timeline: buildTimeline(show, snapshots, []) };
  const pair = seekBackPair(seekTargets(single));
  assert.equal(pair?.earlier.snapshot.id, 0);
  assert.notEqual(pair?.later.snapshot.id, 0);
});

test("a short answer is one to three sentences that end without an offer", () => {
  const plain = "Because the server keeps one vote per visitor and idea. A second click takes the vote back instead.";
  assert.deepEqual(sentencesOf(plain), ["Because the server keeps one vote per visitor and idea", "A second click takes the vote back instead"]);
  assert.deepEqual(shortAnswerProblems("Why once?", plain), []);
  assert.equal(endsWithOffer(plain), false);
  for (const offer of ["Let me know if you want it changed.", "If you'd like, I can note that as a change.", "Want me to show it on the page?", "I can also show you where that happens.", "Should it allow more?"]) {
    assert.equal(endsWithOffer(`One vote per idea keeps the list honest. ${offer}`), true, offer);
  }
  assert.equal(endsWithOffer("You can take a vote back by clicking again."), false);
  assert.equal(shortAnswerProblems("Why once?", "One. Two. Three. Four.").length, 1);
  assert.equal(shortAnswerProblems("Why once?", `${"A long sentence without an end that goes on ".repeat(12)}.`).length, 1);
  assert.equal(shortAnswerProblems("Why once?", "There are two reasons:\n- one vote per idea\n- three votes in all").length, 1);
});
