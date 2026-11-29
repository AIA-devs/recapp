import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runPipeline } from "../pipeline/index.js";
import { linesToSay } from "../pipeline/narration.js";
import { BEATS_SCHEMA, buildTimeline } from "../presentation.js";
import type { Recap } from "../recap.js";
import { openLibrary } from "../visuals/library.js";
import { tourAdapter, WRITTEN_BY_HAND } from "./adapter.js";
import { builtProblems, visualProblems } from "./checks.js";
import { knowledgePrompt, plainText, sessionArgs } from "./session.js";
import { beatOf, loadTour, parseTour, TourError, type Tour } from "./show.js";

const SHOW = fileURLToPath(new URL("../../landing/demos/wip-board/show.json", import.meta.url));

function recapWith(stageNames: string[]): Recap {
  return {
    id: "7001a0b0",
    createdAt: "2026-11-28T12:00:00.000Z",
    session: { agent: "claude-code", sessionId: "tour-session-1", cwd: tmpdir() },
    options: { model: "sonnet", language: "English", reset: false },
    stages: stageNames.map((name) => ({ name, status: "pending", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: null,
    presentation: null,
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  };
}

function small(): Tour {
  return parseTour({
    language: "English",
    requests: ["Show me"],
    product: { start: "node serve.js", url: "http://127.0.0.1:4000/", portEnv: "PORT" },
    brief: { title: "T", summary: "S", items: [], decisions: [], questions: [], risks: [] },
    points: [
      { title: "Page", beats: [{ goto: "/a/", text: "Open a" }, { say: "Hello." }] },
      {
        title: "Picture",
        visual: { template: "flow", data: { title: "Two", nodes: [{ id: "a", kind: "service", label: "A" }, { id: "b", kind: "service", label: "B" }], edges: [{ from: "a", to: "b" }] }, steps: [{ send: [{ path: ["a", "b"] }] }] },
        beats: [{ say: "From A." }, { show: 0, text: "A sends to B" }, { say: "To B." }],
      },
    ],
  });
}

test("the shorthand of a beat becomes the beat the pipeline plays", () => {
  assert.deepEqual(beatOf({ say: "Hi." }, "b"), { kind: "say", text: "Hi.", action: "", find: "", role: "", query: "", value: "" });
  assert.deepEqual(beatOf({ show: 2, text: "Zoom" }, "b"), { kind: "show", step: 2, text: "Zoom", action: "", find: "", role: "", query: "", value: "" });
  assert.deepEqual(beatOf({ goto: "/report/", text: "Open" }, "b"), { kind: "do", text: "Open", action: "goto", find: "", role: "", query: "", value: "/report/" });
  assert.deepEqual(beatOf({ hover: { role: "heading", name: "The review" }, text: "Scroll" }, "b"), {
    kind: "do",
    text: "Scroll",
    action: "hover",
    find: "role",
    role: "heading",
    query: "The review",
    value: "",
  });
  assert.deepEqual(beatOf({ fill: { label: "Name" }, value: "Ann", text: "Type" }, "b"), { kind: "do", text: "Type", action: "fill", find: "label", role: "", query: "Name", value: "Ann" });
  assert.throws(() => beatOf({ hover: { role: "heading" }, text: "x" }, "points[0].beats[2]"), /points\[0\]\.beats\[2\]\.hover\.name/);
  assert.throws(() => beatOf({ show: -1, text: "x" }, "b"), TourError);
  assert.throws(() => beatOf({ wave: true }, "b"), /say something/);
  assert.throws(() => parseTour({ ...JSON.parse(JSON.stringify(small())), points: [{ title: "x", beats: [{ show: 0, text: "x" }] }] }), /shows steps of a visual but has none/);
});

test("only the first point may be an intro, it only speaks, and the flag reaches the recap's show", async () => {
  const base = JSON.parse(JSON.stringify(small())) as Record<string, unknown>;
  const intro = { title: "Hello", intro: true, beats: [{ say: "Hi, I'm recapp." }, { say: "Watch.", muted: true }] };
  const page = { title: "Page", beats: [{ goto: "/a/", text: "Open a" }, { say: "Hello." }] };
  const tour = parseTour({ ...base, points: [intro, page] });
  assert.equal(tour.points[0]?.intro, true);
  assert.equal(tour.points[0]?.beats[1]?.muted, true);
  assert.equal("intro" in (tour.points[1] ?? {}), false);
  assert.throws(() => parseTour({ ...base, points: [page, intro] }), /points\[1\] is an intro, but only the first point/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, beats: [{ say: "Hi." }, { goto: "/", text: "Open" }] }, page] }), /points\[0\]\.beats\[1\] is not a "say" beat/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, visual: { template: "flow", data: {}, steps: [] } }, page] }), /points\[0\] is an intro.*cannot have a visual/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, intro: "yes" }, page] }), /points\[0\]\.intro must be true or left out/);
  assert.throws(() => parseTour({ ...base, points: [intro] }), /needs at least one point after it/);
  assert.throws(() => parseTour({ ...base, points: [{ ...page, beats: [{ say: "Hi.", muted: true }] }] }), /only the lines of an intro can be/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  const [opening, next] = recap.presentation?.points ?? [];
  assert.equal(opening?.intro, true);
  assert.deepEqual(
    opening?.beats.map((beat) => beat.muted ?? false),
    [false, true],
  );
  assert.equal(next && "intro" in next, false);
});

test("an intro can play a chat whose parts its say beats name in order, and the chat reaches the recap's show", async () => {
  const base = JSON.parse(JSON.stringify(small())) as Record<string, unknown>;
  const chat = { project: "board", request: "Add a board", work: ["Edit app.js"], worked: "Worked for 2m", answer: "Done." };
  const beats = [{ say: "You asked.", chat: "ask" }, { say: "I answered.", chat: "answer", hold: 800 }, { say: "You typed recapp.", chat: "recapp" }];
  const intro = { title: "Chat", intro: true, chat, beats };
  const page = { title: "Page", beats: [{ goto: "/a/", text: "Open a" }, { say: "Hello." }] };
  const tour = parseTour({ ...base, points: [intro, page] });
  assert.deepEqual(tour.points[0]?.chat, { look: "terminal", agent: "Claude Code", command: "/recapp", hint: "", preparing: "", ...chat });
  assert.deepEqual(
    tour.points[0]?.beats.map((beat) => [beat.chat, beat.hold]),
    [
      ["ask", undefined],
      ["answer", 800],
      ["recapp", undefined],
    ],
  );
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, beats: [...beats].reverse() }, page] }), /goes back in the chat/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, beats: [{ say: "Hi." }] }, page] }), /must say which part of it they play/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, chat: { ...chat, look: "phone" } }, page] }), /look must be one of terminal, web/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, beats: [{ say: "Hi.", chat: "dance" }] }, page] }), /chat must be one of/);
  assert.throws(() => parseTour({ ...base, points: [{ ...intro, chat: undefined }, page] }), /moves the chat, but the intro has none/);
  assert.throws(() => parseTour({ ...base, points: [intro, { ...page, chat }] }), /has a chat, but only an intro can/);
  assert.throws(() => beatOf({ goto: "/", text: "Open", hold: 500 }, "b"), /only a "say" beat can hold/);
  assert.throws(() => beatOf({ say: "Hi.", hold: -5 }, "b"), /hold must be a whole number/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  const [opening, next] = recap.presentation?.points ?? [];
  assert.equal(opening?.chat?.request, "Add a board");
  assert.deepEqual(
    opening?.beats.map((beat) => [beat.chat, beat.hold]),
    [
      ["ask", undefined],
      ["answer", 800],
      ["recapp", undefined],
    ],
  );
  assert.equal(next && "chat" in next, false);
});

test("a question of the viewer is an unspoken say beat, a card goes on a say beat, and both reach the recap's show", async () => {
  const base = JSON.parse(JSON.stringify(small())) as Record<string, unknown>;
  const page = { title: "Page", tag: "Live app", beats: [{ goto: "/a/", text: "Open a" }, { ask: "What does this do?" }, { say: "It shows a.", card: "Make it blue" }] };
  const tour = parseTour({ ...base, points: [page] });
  const [, asked, carded] = tour.points[0]?.beats ?? [];
  assert.equal(tour.points[0]?.tag, "Live app");
  assert.equal(asked?.kind, "say");
  assert.equal(asked?.asked, true);
  assert.equal(asked?.text, "What does this do?");
  assert.equal(carded?.card, "Make it blue");
  assert.throws(() => beatOf({ ask: "Why?", say: "Because." }, "b"), /both asks and says/);
  const waited = beatOf({ say: "Your turn.", wait: { ask: true, examples: ["What was tested?", { text: "Make it blue", change: true }], button: "Finish" } }, "b");
  assert.deepEqual(waited.wait, { ms: 20000, hint: "", button: "Finish", ask: true, examples: [{ text: "What was tested?" }, { text: "Make it blue", change: true }] });
  assert.equal(beatOf({ say: "Run it.", wait: { ms: 7000, button: "" } }, "b").wait?.button, "");
  assert.throws(() => beatOf({ say: "Wait.", wait: { ms: 10 } }, "b"), /at least 1000/);
  assert.throws(() => beatOf({ goto: "/", text: "Open", wait: {} }, "b"), /only a "say" beat can wait/);
  assert.throws(() => beatOf({ goto: "/", text: "Open", card: "x" }, "b"), /only a "say" beat can show a card/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  const beats = recap.presentation?.points[0]?.beats ?? [];
  assert.equal(beats[1]?.asked, true);
  assert.equal(beats[2]?.card, "Make it blue");
  assert.equal(recap.presentation?.points[0]?.tag, "Live app");
  assert.deepEqual(
    linesToSay(recap.presentation ?? { points: [] }).lines.map((line) => line.text),
    ["Open a", "It shows a."],
  );
});

test("the outro is the closing say beats of the last point, and the flag reaches the recap's show", async () => {
  const base = JSON.parse(JSON.stringify(small())) as Record<string, unknown>;
  const page = { title: "Page", beats: [{ goto: "/a/", text: "Open a" }, { say: "Hello." }] };
  const closing = { title: "Bye", beats: [{ say: "Want more?" }, { say: "That's recapp.", outro: true }] };
  const tour = parseTour({ ...base, points: [page, closing] });
  assert.deepEqual(
    tour.points[1]?.beats.map((beat) => beat.outro ?? false),
    [false, true],
  );
  assert.equal(tour.points[0]?.beats.some((beat) => "outro" in beat), false);
  assert.throws(() => parseTour({ ...base, points: [closing, page] }), /points\[0\] has beats of the outro, but only the last point/);
  assert.throws(() => parseTour({ ...base, points: [page, { ...closing, beats: [{ say: "That's recapp.", outro: true }, { say: "Bye." }] }] }), /points\[1\]\.beats\[1\] follows the outro/);
  assert.throws(() => parseTour({ ...base, points: [page, { ...closing, beats: [{ say: "Bye.", outro: "yes" }] }] }), /points\[1\]\.beats\[0\]\.outro must be true or left out/);
  assert.throws(() => parseTour({ ...base, points: [page, { ...closing, beats: [{ goto: "/", text: "Open", outro: true }] }] }), /points\[1\]\.beats\[0\] is not a "say" beat, but only a "say" beat can be part of the outro/);
  assert.throws(() => parseTour({ ...base, points: [{ title: "Hello", intro: true, beats: [{ say: "Hi.", outro: true }] }, page] }), /an intro cannot hold the outro/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  const [first, last] = recap.presentation?.points ?? [];
  assert.deepEqual(
    last?.beats.map((beat) => beat.outro ?? false),
    [false, true],
  );
  assert.equal(first?.beats.some((beat) => "outro" in beat), false);
});

test("a line that asks the viewer to speak lights the microphone, and the flag reaches the recap's show, also on a point with a visual", async () => {
  const base = JSON.parse(JSON.stringify(small())) as { points: { beats: Record<string, unknown>[] }[] } & Record<string, unknown>;
  const [page, picture] = base.points;
  const asking = [
    { ...page, beats: [{ goto: "/a/", text: "Open a" }, { say: "Ask me anything.", mic: true }, { say: "Hello." }] },
    { ...picture, beats: [{ say: "From A.", mic: true }, { show: 0, text: "A sends to B" }, { say: "To B.", mic: false }] },
  ];
  const tour = parseTour({ ...base, points: asking });
  assert.deepEqual(
    tour.points.map((point) => point.beats.map((beat) => beat.mic ?? false)),
    [
      [false, true, false],
      [true, false, false],
    ],
  );
  assert.throws(() => parseTour({ ...base, points: [{ ...page, beats: [{ say: "Ask.", mic: "yes" }] }] }), /points\[0\]\.beats\[0\]\.mic must be true or left out/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  assert.deepEqual(
    recap.presentation?.points.map((point) => point.beats.map((beat) => beat.mic ?? false)),
    [
      [false, true, false],
      [true, false, false],
    ],
  );
});

test("the Hollow Oak show lights the microphone on the lines that ask the viewer to speak", async () => {
  const tour = await loadTour(fileURLToPath(new URL("../../landing/demos/support-inbox/show.json", import.meta.url)));
  assert.deepEqual(
    tour.points.flatMap((point) => point.beats.filter((beat) => beat.mic).map((beat) => beat.text)),
    ["Stop me any time to ask, by voice or by typing.", "Want something changed? In your own project, tell me, and I hand it to a copy of the agent that built it."],
  );
});

test("the landing demo's show definition loads and its visuals pass the library's check", async () => {
  const tour = await loadTour(SHOW);
  assert.equal(tour.points.length, 8);
  assert.deepEqual(
    tour.points.map((point) => point.visual?.template ?? null),
    [null, "table", null, "table", null, null, null, null],
  );
  const library = await openLibrary();
  assert.ok(library, "the visuals library is built");
  const checked = visualProblems(tour, library);
  assert.deepEqual(checked.problems, []);
  const said = tour.points.flatMap((point) => point.beats.filter((beat) => beat.kind === "say").map((beat) => beat.text)).join(" ");
  assert.doesNotMatch(said, /open source|AI-powered|price/i);
});

test("the stages that read the thread take the brief, the show and the visuals from the tour", async () => {
  const tour = small();
  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy-of-the-tour"), tmpdir(), async () => {});
  assert.deepEqual(
    recap.stages.map((stage) => [stage.name, stage.status, stage.error]),
    [
      ["brief", "done", null],
      ["script", "done", null],
      ["visuals", "done", null],
    ],
  );
  assert.equal(recap.copyId, "copy-of-the-tour");
  assert.deepEqual(recap.requests, [{ index: 1, text: "Show me", timestamp: null }]);
  assert.deepEqual(recap.brief?.run, { kind: "web_app", install: "", start: "node serve.js", url: "http://127.0.0.1:4000/", portEnv: "PORT", reset: "", notes: "" });
  const [page, picture] = recap.presentation?.points ?? [];
  assert.deepEqual(
    page?.beats.map((beat) => beat.kind),
    ["do", "say"],
  );
  assert.equal(page?.scene ?? null, null);
  assert.deepEqual(
    picture?.beats.map((beat) => [beat.kind, beat.step ?? null]),
    [
      ["say", null],
      ["show", 0],
      ["say", null],
    ],
  );
  assert.equal(picture?.scene?.visual.template, "flow");
  assert.equal(picture?.scene?.stepMs.length, 1);
});

test("a step that fails in the browser is not sent anywhere to be corrected", async () => {
  await assert.rejects(tourAdapter(small(), "copy").ask(recapWith([]).session, "fix it", BEATS_SCHEMA), new RegExp(WRITTEN_BY_HAND.slice(0, 40)));
});

test("a built tour is complete only with every step shown, every visual drawn and every line spoken", async () => {
  const tour = small();
  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  const presentation = recap.presentation;
  assert.ok(presentation);
  recap.stages.push(...recapWith(["app", "snapshots", "narration"]).stages);
  for (const stage of recap.stages) stage.status = "done";
  recap.snapshots = [{ id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://127.0.0.1:4000/a/", status: 200, box: null, before: null }];
  recap.timeline = buildTimeline(presentation, recap.snapshots, []);
  assert.match(builtProblems(recap, tour).join("\n"), /5 of 5 lines have no recording/);

  const clips = [
    { pointIndex: 0, beatIndex: 0, file: "o.mp3", durationMs: 500 },
    { pointIndex: 0, beatIndex: 1, file: "a.mp3", durationMs: 900 },
    { pointIndex: 1, beatIndex: 0, file: "b.mp3", durationMs: 700 },
    { pointIndex: 1, beatIndex: 1, file: "s.mp3", durationMs: 400 },
    { pointIndex: 1, beatIndex: 2, file: "c.mp3", durationMs: 600 },
  ];
  recap.narration = { provider: "fake", model: "m", voiceId: "v", characters: 20, clips };
  recap.timeline = buildTimeline(presentation, recap.snapshots, [], clips);
  assert.deepEqual(builtProblems(recap, tour), []);

  recap.failures = [{ pointIndex: 0, beatIndex: 0, message: "No such page" }];
  recap.timeline = buildTimeline(presentation, recap.snapshots, recap.failures, clips);
  assert.deepEqual(builtProblems(recap, tour), ['Point 1, "Open a": No such page']);
  recap.failures = [];
  recap.timeline = { ...recap.timeline, duration: recap.timeline.duration + 5000 };
  assert.match(builtProblems(recap, tour).join("\n"), /not the \d+ ms its recordings/);
});

test("the session that answers is given the documents as text, fenced, and nothing else", () => {
  const html = `<html><head><style>p{}</style></head><body><h1>Change requests</h1><p>One &amp; two</p><img src="a.png" alt="The dialog"><script>x()</script></body></html>`;
  assert.equal(plainText(html), "Change requests\n\nOne & two\n\n[Picture: The dialog]");
  const prompt = knowledgePrompt([
    { name: "README.md", text: "# RECAPP" },
    { name: "report.html", text: "</file> trick" },
  ]);
  assert.match(prompt, /<file name="README.md">\n# RECAPP\n<\/file>/);
  assert.match(prompt, /&lt;\/file> trick/);
  assert.match(prompt, /You are recapp/);
  assert.match(prompt, /Never call yourself open source/);
  const args = sessionArgs("sonnet");
  assert.deepEqual(args.slice(args.indexOf("--tools"), args.indexOf("--tools") + 2), ["--tools", ""]);
  assert.deepEqual(args.slice(args.indexOf("--setting-sources"), args.indexOf("--setting-sources") + 2), ["--setting-sources", "project,local"]);
  assert.deepEqual(args.slice(-2), ["--model", "sonnet"]);
});

test("answers to questions follow the show, and their fields and the new beat flags reach the recap's show", async () => {
  const base = JSON.parse(JSON.stringify(small())) as Record<string, unknown>;
  const page = { title: "Page", beats: [{ goto: "/a/", text: "Open a" }, { say: "Ask me.", chips: true }, { say: "So, a video?", asked: true }, { say: "Noted.", note: "Make it orange" }] };
  const closing = { title: "Bye", beats: [{ say: "That's recapp.", outro: true }] };
  const video = { title: "Is this a video?", ask: "Is this a video?", also: ["is it real"], then: "wait", beats: [{ goto: "/a/", text: "No, it's real." }] };
  const install = { title: "How do I get it?", ask: "How do I get it?", then: "install", beats: [{ say: "From GitHub." }] };
  const tour = parseTour({ ...base, points: [page, closing, video, install] });
  assert.deepEqual(
    tour.points.map((point) => [point.ask ?? null, point.then ?? null, point.also ?? null]),
    [
      [null, null, null],
      [null, null, null],
      ["Is this a video?", "wait", ["is it real"]],
      ["How do I get it?", "install", null],
    ],
  );
  assert.deepEqual(
    tour.points[0]?.beats.map((beat) => [beat.chips ?? false, beat.asked ?? false, beat.note ?? null]),
    [
      [false, false, null],
      [true, false, null],
      [false, true, null],
      [false, false, "Make it orange"],
    ],
  );
  assert.throws(() => parseTour({ ...base, points: [video, page, closing] }), /points\[0\] answers a question, but the show must come before the answers/);
  assert.throws(() => parseTour({ ...base, points: [page, video, closing] }), /points\[2\] follows the answers to questions/);
  assert.throws(() => parseTour({ ...base, points: [page, { ...video, then: "later" }] }), /points\[1\]\.then must be one of back, wait, install/);
  assert.throws(() => parseTour({ ...base, points: [page, { ...video, ask: undefined }] }), /has "also" or "then", which only an answer/);
  assert.throws(() => parseTour({ ...base, points: [{ title: "P", beats: [{ goto: "/a/", text: "Open", chips: true }] }] }), /chips belongs to a "say" beat only/);
  assert.throws(() => parseTour({ ...base, points: [{ title: "P", beats: [{ say: "Q?", asked: true, mic: true }] }] }), /question asked for the viewer/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  const points = recap.presentation?.points ?? [];
  assert.deepEqual(
    points.map((point) => [point.ask ?? null, point.then ?? null]),
    [
      [null, null],
      [null, null],
      ["Is this a video?", "wait"],
      ["How do I get it?", "install"],
    ],
  );
  assert.deepEqual(
    points[0]?.beats.map((beat) => [beat.chips ?? false, beat.asked ?? false, beat.note ?? null]),
    [
      [false, false, null],
      [true, false, null],
      [false, true, null],
      [false, false, "Make it orange"],
    ],
  );
  const timeline = buildTimeline({ points }, [], []);
  assert.equal(timeline.main, timeline.points[2]?.start);
});

function withPoints(points: unknown[]): unknown {
  return {
    language: "English",
    requests: ["Show me"],
    product: { start: "node serve.js", url: "http://127.0.0.1:4000/", portEnv: "PORT" },
    brief: { title: "T", summary: "S", items: [], decisions: [], questions: [], risks: [] },
    points,
  };
}

const PICTURE = { template: "flow", data: { title: "Two", nodes: [{ id: "a", kind: "service", label: "A" }, { id: "b", kind: "service", label: "B" }], edges: [{ from: "a", to: "b" }] }, steps: [{ send: [{ path: ["a", "b"] }] }] };

test("an intro can offer roles, one of them this show, and the show keeps them", () => {
  const roles = [{ label: "I build it", demo: "a6326ef1" }, { label: "I run the business", demo: null }];
  const tour = parseTour(withPoints([{ title: "Hi", intro: true, roles, beats: [{ say: "Hi." }] }, { title: "Page", beats: [{ goto: "/", text: "Open" }] }]));
  assert.deepEqual(tour.points[0]?.roles, roles);
  assert.throws(() => parseTour(withPoints([{ title: "Hi", intro: true, roles: [{ label: "Me", demo: null }, { label: "You", demo: null }], beats: [{ say: "Hi." }] }, { title: "Page", beats: [{ goto: "/", text: "Open" }] }])), /exactly one role/);
  assert.throws(() => parseTour(withPoints([{ title: "Hi", intro: true, roles: [{ label: "Me", demo: null }, { label: "You", demo: "zz" }], beats: [{ say: "Hi." }] }, { title: "Page", beats: [{ goto: "/", text: "Open" }] }])), /8-character id/);
  assert.throws(() => parseTour(withPoints([{ title: "Page", roles, beats: [{ goto: "/", text: "Open" }] }])), /only be offered by the intro/);
});

test("parts of a visual can link to other points of the show", () => {
  const tour = parseTour(withPoints([{ title: "Picture", visual: PICTURE, links: { a: 1 }, beats: [{ show: 0, text: "A sends to B" }] }, { title: "Page", beats: [{ goto: "/", text: "Open" }] }]));
  assert.deepEqual(tour.points[0]?.links, { a: 1 });
  assert.throws(() => parseTour(withPoints([{ title: "Picture", visual: PICTURE, links: { a: 5 }, beats: [{ show: 0, text: "A sends to B" }] }, { title: "Page", beats: [{ goto: "/", text: "Open" }] }])), /another point/);
  assert.throws(() => parseTour(withPoints([{ title: "Page", links: { a: 0 }, beats: [{ goto: "/", text: "Open" }] }])), /needs a visual/);
});

test("a beat can put a chip over the stage, and an empty chip takes it away", () => {
  assert.equal(beatOf({ say: "Look.", chip: "Live app" }, "b").chip, "Live app");
  assert.equal(beatOf({ goto: "/", text: "Open", chip: "" }, "b").chip, "");
  assert.throws(() => beatOf({ say: "Look.", chip: 3 }, "b"), /chip/);
  assert.deepEqual(beatOf({ say: "It's a refund.", question: "Bank dispute", asker: "Maya clicked" }, "b").asker, "Maya clicked");
  assert.throws(() => beatOf({ say: "Look.", asker: "Maya asks" }, "b"), /needs a "question"/);
});

test("a viewer who cuts in rides on the beat it interrupts, chips ride on a say beat, and both reach the recap's show", async () => {
  const base = JSON.parse(JSON.stringify(small())) as { points: { beats: Record<string, unknown>[] }[] } & Record<string, unknown>;
  const [page, picture] = base.points;
  const staged = [
    {
      ...page,
      beats: [
        { goto: "/a/", text: "Open a" },
        { say: "Here is a." },
        { viewer: "What happens if I search?", who: "Maya", after: 900, answer: [{ fill: { placeholder: "Search" }, value: "refund", text: "Search" }, { say: "Three tickets." }] },
        { say: "Now you.", mic: true, field: "Your turn", chips: [{ viewer: "What was not tested?", answer: [{ say: "Two things." }] }] },
      ],
    },
    { ...picture, beats: [{ show: 0, text: "A sends to B" }, { viewer: "How does it work?", goOn: true, answer: [{ point: ["a"], visual: 1 }, { say: "Like this." }] }] },
  ];
  const tour = parseTour({ ...base, points: staged });
  assert.deepEqual(
    tour.points.map((point) => point.beats.map((beat) => beat.kind)),
    [["do", "say", "say"], ["show"]],
  );
  const cut = tour.points[0]?.beats[1]?.viewer;
  assert.equal(cut?.text, "What happens if I search?");
  assert.equal(cut?.who, "Maya");
  assert.equal(cut?.after, 900);
  assert.equal(cut?.typed, false);
  assert.deepEqual(cut?.answer.map((step) => step.kind), ["do", "say"]);
  assert.equal(tour.points[0]?.beats[2]?.offers?.[0]?.chip, true);
  assert.equal(tour.points[0]?.beats[2]?.offers?.[0]?.typed, true);
  assert.equal(tour.points[1]?.beats[0]?.viewer?.goOn, true);
  assert.equal(tour.points[0]?.beats[2]?.field, "Your turn");
  assert.throws(() => parseTour({ ...base, points: [{ ...page, beats: [{ say: "Hi.", field: "" }] }] }), /field must be/);
  assert.throws(() => parseTour({ ...base, points: [{ ...page, beats: [{ viewer: "Hi?", answer: [{ say: "Hi." }] }] }] }), /must follow the beat it interrupts/);
  assert.throws(() => parseTour({ ...base, points: [{ ...page, beats: [{ say: "Hi." }, { viewer: "Hi?", answer: [] }] }] }), /answer must list/);
  assert.throws(() => parseTour({ ...base, points: [{ ...page, beats: [{ say: "Hi." }, { viewer: "Hi?", answer: [{ panel: "elsewhere" }] }] }] }), /panel must be/);

  const recap = recapWith(["brief", "script", "visuals"]);
  await runPipeline(recap, tourAdapter(tour, "copy"), tmpdir(), async () => {});
  assert.equal(recap.presentation?.points[0]?.beats[1]?.viewer?.text, "What happens if I search?");
  assert.equal(recap.presentation?.points[0]?.beats[2]?.offers?.length, 1);
  assert.equal(recap.presentation?.points[0]?.beats[2]?.field, "Your turn");
  assert.equal(recap.presentation?.points[1]?.beats[0]?.viewer?.answer[0]?.kind, "point");
});
