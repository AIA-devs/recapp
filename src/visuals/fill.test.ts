import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { recordFigureRequests } from "../figures/collect.js";
import { figureRequestRule } from "../figures/rule.js";
import { rawRequest } from "../figures/testing.js";
import type { Beat, Point, Presentation, ShowAnswer, VisualEntry } from "../presentation.js";
import { applyFill, bareLongPoints, beatIssues, emptyStartIssues, fillNote, keptBeats, fillPrompt, fillVisuals, MAX_REPAIRS, MAX_VISUALS, maxVisuals, normalBeat, quietIssues, repairPrompt, selectWanted, SHORT_VISUALS, standIn, type Wanted } from "./fill.js";
import { LIBRARY_ROOT, openLibrary, type Library } from "./library.js";
import { VOICE } from "../pipeline/instruction.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const show = (step: number, text = `Step ${step}`): Beat => ({ kind: "show", text, action: "", find: "", role: "", query: "", value: "", step });
const open: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };
const none = { kind: "none", source: "", caption: "" } as const;

const data = {
  title: "Posting is limited",
  nodes: [
    { id: "browser", kind: "client", label: "Browser" },
    { id: "limit", kind: "function", label: "Rate limit", change: "added" },
    { id: "store", kind: "file", label: "ideas.json" },
  ],
  edges: [
    { from: "browser", to: "limit", label: "POST /api/ideas" },
    { from: "limit", to: "store", label: "save" },
  ],
};
const steps = [
  { send: [{ path: ["browser", "limit", "store"], label: "idea" }] },
  { set: { limit: { badge: "3 of 3" } }, focus: ["limit"] },
  { send: [{ path: ["browser", "limit"], label: "idea" }, { path: ["limit", "browser"], label: "429", tone: "error" }] },
];
const told = [say("Posting is now limited."), say("A fourth idea in a minute is refused.")];
const drawn = [say("Posting is now limited."), show(0), say("The first ideas go through."), show(1), show(2), say("A fourth idea in a minute is refused.")];

function point(title: string, template: string, beats: Beat[] = told): Point {
  return { title, relatesTo: [1], beats: beats.map((beat) => ({ ...beat })), visual: none, template };
}

function entry(pointNumber: number, change: Partial<VisualEntry> = {}): VisualEntry {
  return { point: pointNumber, template: "flow", data: structuredClone(data), steps: structuredClone(steps), beats: drawn.map((beat) => ({ ...beat })), ...change };
}

function answer(...visuals: VisualEntry[]): ShowAnswer {
  return { points: [], visuals };
}

class FakeCopy {
  readonly prompts: string[] = [];

  constructor(private readonly answers: (ShowAnswer | Error)[]) {}

  readonly ask = async (prompt: string): Promise<ShowAnswer> => {
    this.prompts.push(prompt);
    const next = this.answers.shift();
    if (!next) throw new Error("The fake copy has no more answers");
    if (next instanceof Error) throw next;
    return next;
  };
}

async function library(): Promise<Library> {
  const opened = await openLibrary();
  assert.ok(opened, `The visuals library is missing from ${LIBRARY_ROOT}`);
  return opened;
}

function wantedOf(presentation: Presentation, ...indexes: number[]): Wanted[] {
  return indexes.map((pointIndex) => {
    const found = presentation.points[pointIndex];
    if (!found) throw new Error(`No point ${pointIndex}`);
    return { pointIndex, point: found, template: found.template ?? "" };
  });
}

test("the library lists its templates, checks a visual in Node and times its steps", async () => {
  const opened = await library();
  assert.ok(opened.templates.some((template) => template.name === "flow"));
  assert.match((await opened.templateFile("flow")) ?? "", /"dataSchema"/);
  assert.equal(await opened.templateFile("../catalog"), null);
  assert.deepEqual(opened.validate({ template: "flow", data, steps }).issues, []);
  const broken = opened.validate({ template: "flow", data, steps: [{ focus: ["limt"] }] });
  assert.equal(broken.ok, false);
  assert.equal(broken.issues[0]?.path, "steps[0].focus[0]");
  const times = opened.stepMs({ template: "flow", data, steps });
  assert.equal(times.length, 3);
  assert.equal(times[0], 4800);
  assert.ok(times.every((ms) => ms > 0));
});

test("a valid visual is taken at the first answer, with its beats and the time of each step", async () => {
  const presentation: Presentation = { points: [point("Board", ""), point("Limit", "flow")] };
  const copy = new FakeCopy([answer(entry(2))]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 1), language: null });
  assert.equal(result.asks, 1);
  assert.deepEqual(result.dropped, []);
  const [filled] = result.filled;
  assert.equal(filled?.pointIndex, 1);
  assert.deepEqual(filled?.scene.visual, { template: "flow", data, steps });
  assert.equal(filled?.scene.stepMs.length, 3);
  applyFill(presentation, result);
  assert.deepEqual(presentation.points[1]?.beats, drawn);
  assert.equal(presentation.points[1]?.scene?.stepMs[0], 4800);
  assert.equal(presentation.points[0]?.scene, undefined);
  assert.match(copy.prompts[0] ?? "", /<template name="flow">\n\{"name":"flow"/);
  assert.match(copy.prompts[0] ?? "", /<point number="2" template="flow" title="Limit">\n1\. say: Posting is now limited\./);
  assert.match(fillNote(result, [], 12), /^1 visual drawn in 12 s: point 2 \(flow, 3 steps\)\.$/);
});

test("a visual whose beats are in another language than the recap's goes back to the copy to be written in the recap's", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow")] };
  const russian = entry(1, { beats: [say("Теперь публикация идей ограничена."), show(0, "Идея уходит на сервер."), say("Первые идеи проходят."), show(1, "Счётчик растёт."), show(2, "Четвёртая отклоняется."), say("Четвёртая идея за минуту отклоняется.")] });
  const copy = new FakeCopy([answer(russian), answer(entry(1))]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0), language: "English" });
  assert.equal(result.asks, 2);
  assert.match(copy.prompts[1] ?? "", /The beats are written in Russian, but this recap is in English\./);
  assert.match(copy.prompts[1] ?? "", /Write all the prose in English: the beats and the labels, titles and notes in the picture\./);
  assert.deepEqual(result.filled[0]?.beats, drawn);
  const kept = new FakeCopy([answer(russian)]);
  const asIs = await fillVisuals({ ask: kept.ask, library: await library(), wanted: wantedOf({ points: [point("Limit", "flow")] }, 0), language: "Russian" });
  assert.equal(asIs.asks, 1);
  assert.equal(asIs.filled.length, 1);
});

test("problems go back to the copy with the issue list, and a repaired visual is kept", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow"), point("Store", "flow")] };
  const misspelled = entry(1, { steps: [{ focus: ["limt"] }, ...steps.slice(1)] });
  const outOfRange = entry(2, { beats: [say("Saved."), show(0), show(5)] });
  const copy = new FakeCopy([answer(misspelled, outOfRange), answer(entry(1), entry(2))]);
  const repairs: string[] = [];
  const result = await fillVisuals({
    ask: copy.ask,
    library: await library(),
    wanted: wantedOf(presentation, 0, 1),
    language: null,
    onRepair: async (points, round) => {
      repairs.push(`${points.join(",")}@${round}`);
    },
  });
  assert.equal(result.asks, 2);
  assert.deepEqual(repairs, ["0,1@1"]);
  assert.deepEqual(
    result.filled.map((filled) => [filled.pointIndex, filled.repairs]),
    [
      [0, 1],
      [1, 1],
    ],
  );
  const repair = copy.prompts[1] ?? "";
  assert.match(repair, /^RECAPP checked the visuals/);
  assert.match(repair, /Point 1 \(flow\):\n- steps\[0\]\.focus\[0\]: No object with id "limt"\. Did you mean "limit"\?/);
  assert.match(repair, /Point 2 \(flow\):\n- beats\[2\]\.step: The visual has no step 5\. Steps are counted from 0\. This visual has steps 0 to 2\./);
});

test("a visual whose parts enter step by step is kept with the library's own fields, hidden until their steps", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow")] };
  const building = entry(1, { steps: [{ enter: ["browser", "limit"], send: [{ path: ["browser", "limit"], label: "idea" }] }, { enter: ["store"], focus: ["store"] }, steps[2] as Record<string, unknown>] });
  const copy = new FakeCopy([answer(building)]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0), language: null });
  assert.equal(result.asks, 1);
  assert.deepEqual(result.dropped, []);
  const visual = result.filled[0]?.scene.visual;
  assert.ok(visual);
  assert.deepEqual(
    (visual.data.nodes as { id: string; hidden?: boolean }[]).map((node) => [node.id, node.hidden]),
    [
      ["browser", true],
      ["limit", true],
      ["store", true],
    ],
  );
  assert.deepEqual(
    visual.steps.map((step) => [step.enter, step.show, step.focus]),
    [
      [undefined, ["browser", "limit"], ["browser", "limit", "browser->limit"]],
      [undefined, ["store"], ["store"]],
      [undefined, undefined, undefined],
    ],
  );
  assert.equal(result.filled[0]?.scene.stepMs.length, 3);
  assert.ok(result.filled[0]?.warnings.some((issue) => issue.path === "beats[0]" && /empty picture/.test(issue.message)), "the first beat is said over an empty picture: worth fixing, and the visual is still kept");
});

test("a wrong enter goes back to the copy with the step and the place it was written in", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow")] };
  const misspelled = entry(1, { steps: [{ enter: ["browser", "limt"] }, ...steps.slice(1)] });
  const copy = new FakeCopy([answer(misspelled), answer(entry(1))]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0), language: null });
  assert.equal(result.asks, 2);
  assert.match(copy.prompts[1] ?? "", /- steps\[0\]\.enter\[1\]: There is no object with id "limt" in "data"\. Enter only ids that "data" defines: "browser", "limit", "store", "browser->limit", "limit->store"\./);
});

test("a picture whose parts all enter warns when something is said before its first step", () => {
  const entering = { template: "flow", data: { ...data, nodes: data.nodes.map((node) => ({ ...node, hidden: true })) }, steps };
  const warned = emptyStartIssues(entering, [say("Posting is now limited."), say("Here is how."), show(0), show(1), show(2)]);
  assert.deepEqual(
    warned.map((issue) => [issue.path, issue.message]),
    [["beats[0]", "Every part of the picture enters with a step, so beats 1 to 2 play over an empty picture."]],
  );
  assert.deepEqual(emptyStartIssues(entering, [show(0), say("Posting is now limited."), show(1), show(2)]), []);
  assert.deepEqual(emptyStartIssues({ template: "flow", data, steps }, [say("Posting is now limited."), show(0), show(1), show(2)]), []);
});

test("only the visuals that still fail are asked for again", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow"), point("Store", "flow")] };
  const copy = new FakeCopy([answer(entry(1), entry(2, { template: "flowchart" })), answer(entry(2))]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0, 1), language: null });
  assert.equal(result.filled.length, 2);
  assert.doesNotMatch(copy.prompts[1] ?? "", /Point 1 /);
  assert.match(copy.prompts[1] ?? "", /Point 2 \(flowchart\):\n- template: Unknown template "flowchart"/);
});

test("a visual that cannot be repaired is dropped after two repairs and the point keeps its narration", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow"), point("Store", "flow")] };
  const broken = () => entry(1, { data: { ...data, nodes: [] } });
  const copy = new FakeCopy([answer(broken(), entry(2)), answer(broken()), answer(broken()), answer(entry(1))]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0, 1), language: null });
  assert.equal(result.asks, 1 + MAX_REPAIRS);
  assert.deepEqual(
    result.dropped.map((dropped) => [dropped.pointIndex, dropped.repairs]),
    [[0, MAX_REPAIRS]],
  );
  assert.ok((result.dropped[0]?.issues.length ?? 0) > 0);
  applyFill(presentation, result);
  assert.equal(presentation.points[0]?.scene, null);
  assert.deepEqual(presentation.points[0]?.beats, told);
  assert.ok(presentation.points[1]?.scene);
  assert.match(fillNote(result, [], 40), /Point 1 is told without its flow visual after 2 repairs: data\.nodes/);
});

test("a point the copy leaves out is asked for again, and is dropped when the copy stops answering", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow")] };
  const copy = new FakeCopy([answer(), new Error("Claude Code did not answer within 900 s")]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0), language: null });
  assert.equal(result.filled.length, 0);
  assert.match(copy.prompts[1] ?? "", /There is no entry in "visuals" for point 1\./);
  assert.equal(result.error, "Claude Code did not answer within 900 s");
  assert.equal(result.dropped[0]?.pointIndex, 0);
});

test("a show beat must name a step of the visual, every step once and in order", () => {
  assert.deepEqual(beatIssues(drawn, 3), []);
  assert.deepEqual(
    beatIssues([show(1), show(0), show(3), show(-1)], 3).map((issue) => issue.path),
    ["beats[0].step", "beats[1].step", "beats[2].step", "beats[3].step", "beats"],
  );
  assert.match(beatIssues([show(0), show(2)], 3)[0]?.message ?? "", /names step 2, but the next step to show is 1/);
  assert.match(beatIssues([show(0), show(1)], 3)[0]?.message ?? "", /Steps 2 to 2 are never shown/);
  assert.match(beatIssues([say("Only words")], 3)[0]?.message ?? "", /never move/);
  assert.deepEqual(normalBeat({ kind: "show", text: "Saved", action: "click", step: 2 }), show(2, "Saved"));
  assert.deepEqual(normalBeat({ ...open, step: 0 }), open);
});

test("a point that names an unbuilt template gets the closest built one, and the show has at most the configured number of visuals", () => {
  const presentation: Presentation = {
    points: [point("A", "flow"), point("B", ""), point("C", "graph-walk"), point("D", "flow"), point("E", "range"), point("F", "flow")],
  };
  const templates = [
    { name: "flow", summary: "Systems" },
    { name: "table", summary: "Rows" },
  ];
  const { wanted, skipped, replaced } = selectWanted(presentation, templates, 4);
  assert.deepEqual(
    wanted.map((item) => [item.pointIndex, item.template]),
    [
      [0, "flow"],
      [2, "flow"],
      [3, "flow"],
      [4, "table"],
    ],
  );
  assert.deepEqual(
    replaced.map((item) => [item.pointIndex, item.asked, item.template]),
    [
      [2, "graph-walk", "flow"],
      [4, "range", "table"],
    ],
  );
  assert.deepEqual(
    skipped.map((item) => [item.pointIndex, item.reason]),
    [[5, "the show already has 4 visuals"]],
  );
  assert.equal(selectWanted(presentation, templates).wanted.length, 5);
  assert.match(fillNote({ filled: [], dropped: [], asks: 0, error: null, figureRequests: [] }, skipped, 0, replaced, [1]), /Point 3 asked for graph-walk, which the library does not draw yet, and gets flow instead\..*Point 2 has no visual although nothing is shown on a page there\./);
});

test("the budget of visuals comes from RECAPP_MAX_VISUALS, twelve by default", () => {
  assert.equal(maxVisuals(undefined), MAX_VISUALS);
  assert.equal(MAX_VISUALS, 12);
  assert.equal(maxVisuals(null, "20"), 20);
  assert.equal(maxVisuals("short", "5"), 5);
  assert.equal(maxVisuals(null, "0"), 0);
  assert.equal(maxVisuals(null, "lots"), 12);
  assert.equal(maxVisuals(null, " "), 12);
});

test("a stand-in is the closest built template, then flow or table", () => {
  assert.equal(standIn("graph-walk", new Set(["table", "flow"])), "flow");
  assert.equal(standIn("range", new Set(["table", "chart"])), "chart");
  assert.equal(standIn("status-board", new Set(["flow", "table"])), "table");
  assert.equal(standIn("anything", new Set(["sequence"])), "sequence");
  assert.equal(standIn("anything", new Set()), null);
});

test("only long points without a page and without a template are reported as bare", () => {
  const long = "This is a long sentence that keeps going for a while about a mechanism. ".repeat(2);
  const presentation: Presentation = {
    points: [point("A", "", [say(long)]), point("B", "flow", [say(long)]), point("C", "", [say("Next.")]), point("D", "", [say(long), { ...say(""), kind: "do", action: "goto", value: "/" }])],
  };
  assert.deepEqual(bareLongPoints(presentation), [0]);
});

test("a long stretch of narration over an unchanged picture and a late first step are warnings", () => {
  const long = "x".repeat(140);
  const warned = quietIssues([say("Hi."), say("Two."), say("Three."), show(0), say(long)]);
  assert.match(warned[0]?.message ?? "", /The first show beat is beat 4/);
  assert.match(warned[1]?.message ?? "", /Beats 5 to 5 are about 9 s of narration over a picture that does not change\./);
  assert.deepEqual(quietIssues([say("Hi."), show(0), say("x".repeat(60)), show(1), say("x".repeat(60))]), []);
});

test("a short recap gets one visual, and the others as many as a full one", () => {
  assert.equal(maxVisuals("short"), SHORT_VISUALS);
  assert.equal(SHORT_VISUALS, 1);
  assert.equal(maxVisuals("full"), MAX_VISUALS);
  assert.equal(maxVisuals(null), MAX_VISUALS);
  assert.equal(maxVisuals(undefined), MAX_VISUALS);
  const presentation: Presentation = { points: [point("A", "flow"), point("B", "flow"), point("C", "flow")] };
  const { wanted, skipped } = selectWanted(presentation, [{ name: "flow", summary: "Systems" }], maxVisuals("short"));
  assert.deepEqual(
    wanted.map((item) => item.pointIndex),
    [0],
  );
  assert.deepEqual(
    skipped.map((item) => [item.pointIndex, item.reason]),
    [
      [1, "the show already has 1 visual"],
      [2, "the show already has 1 visual"],
    ],
  );
});

test("asks for as many steps as the change has parts worth seeing move", async () => {
  const file = await readFile(join(LIBRARY_ROOT, "catalog", "flow.json"), "utf8");
  const presentation: Presentation = { points: [point("Limit", "flow", [say("First")])] };
  const sized = fillPrompt(wantedOf(presentation, 0), new Map([["flow", file]]), null);
  assert.doesNotMatch(sized, /three to seven steps/);
  assert.match(sized, /as many steps as the change has parts worth seeing move, two or three for a small one and up to seven for a large one\./);
  assert.equal(fillPrompt(wantedOf(presentation, 0), new Map([["flow", file]]), null, "full"), sized);
  assert.match(fillPrompt(wantedOf(presentation, 0), new Map([["flow", file]]), null, "short"), /packet labels of at most 18, two or three steps\./);
});

test("the prompts carry the beats as written and the issues with their hints", async () => {
  const file = await readFile(join(LIBRARY_ROOT, "catalog", "flow.json"), "utf8");
  const presentation: Presentation = { points: [point("Limit", "flow", [say("First"), open])] };
  const text = fillPrompt(wantedOf(presentation, 0), new Map([["flow", file]]), "Russian");
  assert.match(text, /1\. say: First\n2\. do goto \/: Open the board/);
  assert.match(text, /Write the prose in Russian/);
  assert.match(text, /"camera": zoom to the objects the step talks about when the picture is too large/);
  assert.match(text, /A small picture needs no camera moves/);
  assert.match(text, /a step gives "camera" only to change the view/);
  assert.match(text, /"inside" and "open" \(flow only\)/);
  assert.match(text, /Never move the view in every step/);
  assert.match(text, /\{ "open": null \} comes back out/);
  assert.match(text, /Its "text" is said aloud while the step plays and is its caption: one short sentence, in the voice of the one who built it, saying what happens in the step: what goes from where to where and why/);
  assert.match(text, /It starts with the step, so say it as the picture moves, not after\. Keep it under twelve words: the picture holds its last state until the sentence is said\./);
  assert.match(text, /Never leave a step in which something moves or changes without its sentence\./);
  assert.match(text, /The say beats around the show beats carry only what the steps' sentences leave out, such as what a step means for them: none leads into a step or repeats what its sentence says\./);
  assert.ok(text.includes(`${VOICE} The show beats and any say beat you reword are said this way too.`), "the sentences of the visuals keep the voice of the show");
  assert.match(text, /within 12,000 characters/);
  assert.match(text, /Show the state the algorithm keeps, not the components that run it\./);
  assert.match(text, /An algorithm may use up to sixteen nodes and up to twenty steps/);
  assert.match(text, /"part": "Before" and "part": "After"/);
  assert.match(text, /Math is a derivation revealed term by term/);
  assert.match(text, /drawn as a faded or dashed version of the bad outcome/);
  assert.match(text, /Every number said aloud is on the picture at the step whose sentence says it/);
  assert.match(text, /No stretch of about eight seconds of narration/);
  assert.match(text, /never invent a production number/);
  assert.match(text, /"illustrative": true when the picture needs example data/);
  assert.match(text, /A scheme builds up as you tell it\. Plan the whole picture in "data", every part in its final place, but do not show it all at once: each part comes in at the moment the narration first talks about it, and is lit while that is said\./);
  assert.match(text, /- "enter" on a step: the ids of the parts its sentence brings in\./);
  assert.match(text, /Enter the parts of every flow, sequence, state diagram, tree and other picture of parts and how they connect, in the order the narration reaches them/);
  assert.match(text, /A picture whose whole is the point is drawn whole from the start/);
  assert.match(text, /\{ "enter": \["queue"\], "send": \[\{ "path": \["api", "queue"\], "label": "job" \}\] \}/);
  assert.match(text, /or, at a step that brings a part in, what that part is there for/);
  assert.doesNotMatch(text, /build a large picture up gradually/);
  assert.doesNotMatch(text, /a caption of what changes on screen in at most eight words/);
  const repair = repairPrompt([
    {
      wanted: wantedOf(presentation, 0)[0] as Wanted,
      entry: entry(1),
      issues: [{ path: "data.nodes[0].kind", message: "Unknown kind.", hint: "Use one of service, database." }],
      warnings: [{ path: "steps", message: "The scene has 1 step; 4 to 10 read best." }],
      repairs: 1,
    },
  ]);
  assert.match(repair, /- data\.nodes\[0\]\.kind: Unknown kind\. Use one of service, database\./);
  assert.match(repair, /Worth fixing too, though the visual would work without it:\n- steps: The scene has 1 step/);
});

test("the do beats stay as they were: a changed field is put back, a lost or added one goes back to the copy", () => {
  const typed: Beat = { kind: "do", text: "Type a title", action: "fill", find: "label", role: "", query: "Your idea", value: "Dark mode" };
  const original = [open, say("Here is the board."), typed, say("Posted.")];
  const reworded = keptBeats([{ ...open, value: "/home" }, say("The board."), show(0), { ...typed, value: "Light mode", text: "Type it" }, say("Posted.")], original);
  assert.deepEqual(reworded.issues, []);
  assert.deepEqual(reworded.beats, [open, say("The board."), show(0), typed, say("Posted.")]);
  const lost = keptBeats([say("Here is the board."), show(0), typed, say("Posted.")], original);
  assert.match(lost.issues[0]?.message ?? "", /there are 1 instead of 2/);
  assert.match(lost.issues[0]?.hint ?? "", /This point has 2: goto \/; fill label "Your idea" Dark mode\./);
  const quiet = keptBeats([open, show(0), typed, say("Posted.")], original);
  assert.match(quiet.issues[0]?.message ?? "", /1 say beats instead of at least 2/);
  const nothingToOpen = keptBeats([say("Told."), open, show(0)], [say("Told.")]);
  assert.match(nothingToOpen.issues[0]?.hint ?? "", /This point has no do beats: leave them out\./);
});

test("a visual that loses a do beat is sent back, and the original do beats are kept when it comes back changed", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow", [open, ...told])] };
  const lost = entry(1, { beats: drawn });
  const moved = entry(1, { beats: [{ ...open, value: "/elsewhere" }, ...drawn] });
  const copy = new FakeCopy([answer(lost), answer(moved)]);
  const result = await fillVisuals({ ask: copy.ask, library: await library(), wanted: wantedOf(presentation, 0), language: null });
  assert.match(copy.prompts[1] ?? "", /The do beats changed: there are 0 instead of 1/);
  assert.deepEqual(result.filled[0]?.beats, [open, ...drawn]);
});

async function recorded(raws: unknown[], taken = new Set<string>()): Promise<{ note: string; slugs: string[] }> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-fill-figures-"));
  try {
    const note = await recordFigureRequests(raws, "0123abcd", taken, dir, "2026-11-30");
    return { note, slugs: (await readdir(dir)).filter((name) => name.endsWith(".md")).map((name) => name.replace(/\.md$/, "")).sort() };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("figure requests in the answers of the copy are collected with the answer and its repairs, and change nothing about the visuals", async () => {
  const presentation: Presentation = { points: [point("Limit", "flow"), point("Store", "flow")] };
  const wanted = async () => ({ library: await library(), wanted: wantedOf(presentation, 0, 1), language: null });
  const without = await fillVisuals({ ask: new FakeCopy([answer(entry(1), entry(2))]).ask, ...(await wanted()) });
  assert.deepEqual(without.figureRequests, []);
  assert.deepEqual(await recorded(without.figureRequests), { note: "", slugs: [] });
  const request = (slug: string, change: Record<string, unknown> = {}) => rawRequest(slug, change);
  const one = await fillVisuals({ ask: new FakeCopy([{ ...answer(entry(1), entry(2)), figureRequests: [request("range")] }]).ask, ...(await wanted()) });
  assert.deepEqual(await recorded(one.figureRequests), { note: "1 figure request (range)", slugs: ["range"] });
  const six = await fillVisuals({ ask: new FakeCopy([{ ...answer(entry(1), entry(2)), figureRequests: ["a", "b", "c", "d", "e", "f"].map((slug) => request(slug)) }]).ask, ...(await wanted()) });
  assert.equal(six.figureRequests.length, 6);
  assert.deepEqual(await recorded(six.figureRequests), { note: '5 figure requests (a, b, c, d, e); figure request "f" was dropped: a recap keeps at most 5', slugs: ["a", "b", "c", "d", "e"] });
  const invalid = await fillVisuals({ ask: new FakeCopy([{ ...answer(entry(1), entry(2)), figureRequests: [request("range"), request("flow-map", { fallbackUsed: undefined }), request("Bad Slug"), request("tall", { summary: "x".repeat(201) })] }]).ask, ...(await wanted()) });
  assert.deepEqual(await recorded(invalid.figureRequests), {
    note: '1 figure request (range); figure request "flow-map" was dropped: "fallbackUsed" is missing; figure request "Bad Slug" was dropped: "slug" must be lowercase letters, digits and dashes, starting with a letter; figure request "tall" was dropped: "summary" has 201 characters, at most 200 are allowed',
    slugs: ["range"],
  });
  for (const result of [one, six, invalid]) {
    assert.deepEqual(result.filled.map((filled) => filled.pointIndex), [0, 1]);
    assert.deepEqual([result.dropped, result.asks, result.error], [[], 1, null]);
  }
  const broken = entry(1, { steps: [{ focus: ["limt"] }, ...steps.slice(1)] });
  const repaired = await fillVisuals({
    ask: new FakeCopy([{ ...answer(broken), figureRequests: [request("range")] }, { ...answer(entry(1)), figureRequests: [request("range"), request("anatomy", { priority: 1 })] }]).ask,
    library: await library(),
    wanted: wantedOf(presentation, 0),
    language: null,
  });
  assert.equal(repaired.asks, 2);
  assert.equal(repaired.figureRequests.length, 3);
  assert.deepEqual(await recorded(repaired.figureRequests), { note: "2 figure requests (range, anatomy)", slugs: ["anatomy", "range"] });
  const failed = await fillVisuals({ ask: new FakeCopy([new Error("The copy is gone")]).ask, ...(await wanted()) });
  assert.deepEqual([failed.figureRequests, failed.error], [[], "The copy is gone"]);
});

test("the fill prompt grows only by the figure request rule and the list of figures already asked for", async () => {
  const file = await readFile(join(LIBRARY_ROOT, "catalog", "flow.json"), "utf8");
  const presentation: Presentation = { points: [point("Limit", "flow", [say("First")])] };
  const figures = Array.from({ length: 50 }, (_, number) => ({ slug: `figure-${number}`, summary: `Figure number ${number}, ${"drawn with many words ".repeat(12)}` }));
  const plain = fillPrompt(wantedOf(presentation, 0), new Map([["flow", file]]), "Russian");
  const listed = fillPrompt(wantedOf(presentation, 0), new Map([["flow", file]]), "Russian", null, figures);
  assert.ok(plain.endsWith(` The labels, titles and notes in the pictures are prose too.\n\n${figureRequestRule([])}`));
  assert.ok(listed.endsWith(`\n\n${figureRequestRule(figures)}`));
  assert.equal(listed.length - plain.length, figureRequestRule(figures).length - figureRequestRule([]).length);
  assert.ok(listed.length - plain.length <= 50 * 140);
  assert.equal(listed.split("\n").filter((line) => line.startsWith("- figure-")).length, 50);
  assert.match(listed, /\n- figure-0: Figure number 0, drawn with many words/);
});
