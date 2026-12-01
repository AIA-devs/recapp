import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { figureNote, recordFigureRequests, takeRequests } from "./collect.js";
import { figureLines, indexSummary, MAX_LISTED, readIndex, type FigureIndex } from "./figure-index.js";
import { figureRequest, MAX_FIGURE_REQUESTS, requestsOf, type FigureRequest } from "./request.js";
import { figureRequestRule } from "./rule.js";
import { exportFigures, saveFigureRequests } from "./store.js";
import { rawRequest as raw, validRequest } from "./testing.js";

const CLI = fileURLToPath(new URL("../cli.js", import.meta.url));
const FIXTURES = fileURLToPath(new URL("../../src/figures/fixtures", import.meta.url));
const SEEDS = ["graph-walk", "anatomy", "range", "threshold-rails", "pass-timeline", "ruler", "formula", "branch-map", "status-board"];
const roots: string[] = [];

after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function temporary(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-figures-"));
  roots.push(root);
  return root;
}

async function seeds(): Promise<FigureRequest[]> {
  return Promise.all(SEEDS.map(async (slug) => JSON.parse(await readFile(join(FIXTURES, `${slug}.json`), "utf8")) as FigureRequest));
}

const seenIn = (markdown: string): string[] => markdown.slice(markdown.indexOf("## Seen in")).split("\n").filter((line) => line.startsWith("- "));

test("a request is trimmed and kept, and each broken field is named", () => {
  const result = figureRequest(raw(" range ", { name: "  Range  ", example: { point: 1, beats: [3, 2], narration: " Told. " } }));
  assert.ok("request" in result);
  assert.equal(result.request.slug, "range");
  assert.equal(result.request.name, "Range");
  assert.deepEqual(result.request.example, { recap: "", narration: "Told.", point: 1 });
  const bare = figureRequest(raw("range", { example: undefined, steps: undefined, whyNotExisting: undefined, dataSketch: undefined }));
  assert.ok("request" in bare);
  assert.deepEqual([bare.request.example, bare.request.steps, bare.request.whyNotExisting, bare.request.dataSketch], [{ recap: "", narration: "" }, [], [], {}]);
  const problem = (change: Record<string, unknown>): string => {
    const found = figureRequest(raw("range", change));
    return "problem" in found ? found.problem : "";
  };
  assert.match(problem({ slug: "Graph Walk" }), /"slug" must be lowercase letters, digits and dashes/);
  assert.match(problem({ slug: "1range" }), /"slug"/);
  assert.match(problem({ fallbackUsed: undefined }), /"fallbackUsed" is missing/);
  assert.match(problem({ fallbackUsed: "  " }), /"fallbackUsed" is missing/);
  assert.match(problem({ fallbackUsed: "the flow template" }), /"fallbackUsed" must be the name of the template/);
  assert.match(problem({ lostByFallback: undefined }), /"lostByFallback" is missing/);
  assert.match(problem({ summary: "x".repeat(201) }), /"summary" has 201 characters, at most 200/);
  assert.equal(problem({ summary: "x".repeat(200) }), "");
  for (const priority of [0, 4, "1", 1.5, null]) assert.match(problem({ priority }), /"priority" must be 1, 2 or 3/);
  assert.deepEqual(figureRequest("range"), { problem: "it is not an object" });
  assert.deepEqual(requestsOf({}), []);
  assert.deepEqual(requestsOf({ figureRequests: "no" }), []);
  assert.deepEqual(requestsOf({ figureRequests: [1] }), [1]);
});

test("a recap keeps at most five requests, across its calls, and a repeated one is taken once", () => {
  const taken = new Set<string>();
  const first = takeRequests([raw("a", { example: { point: 0 } }), raw("b"), { slug: "broken" }, raw("b"), "text", raw("c"), raw("d")], "5fb53d0b", taken);
  assert.deepEqual(
    first.requests.map((request) => request.slug),
    ["a", "b", "c", "d"],
  );
  assert.ok(first.requests.every((request) => request.example.recap === "5fb53d0b"));
  assert.deepEqual(first.warnings, ['figure request "broken" was dropped: "name" is missing', "figure request number 5 was dropped: it is not an object"]);
  const second = takeRequests([raw("e"), raw("f", { priority: 3 }), raw("a", { example: { point: 0 } })], "5fb53d0b", taken);
  assert.deepEqual(
    second.requests.map((request) => request.slug),
    ["e"],
  );
  assert.deepEqual(second.warnings, [`figure request "f" was dropped: a recap keeps at most ${MAX_FIGURE_REQUESTS}`]);
  assert.equal(taken.size, MAX_FIGURE_REQUESTS);
});

test("a repeated slug from another recap adds a Seen in entry and counts, instead of overwriting", async () => {
  const dir = await temporary();
  const first = validRequest(raw("range"));
  const second: FigureRequest = { ...validRequest(raw("range", { fallbackUsed: "flow", priority: 1 })), example: { recap: "bbbb2222", narration: "Again a gap.", point: 4, beats: [0, 1] } };
  assert.deepEqual(await saveFigureRequests(dir, [first], "2026-11-29"), { saved: ["range"], failed: [] });
  assert.deepEqual(await saveFigureRequests(dir, [second], "2026-11-30"), { saved: ["range"], failed: [] });
  assert.deepEqual((await readdir(dir)).sort(), ["index.json", "range.json", "range.md"]);
  const markdown = await readFile(join(dir, "range.md"), "utf8");
  assert.deepEqual(seenIn(markdown), [
    '- aaaa1111, 2026-11-29, point 1, beats 2-3, fallback `table`: "The price sits in a gap."',
    '- bbbb2222, 2026-11-30, point 4, beats 0-1, fallback `flow`: "Again a gap."',
  ]);
  assert.match(markdown, /^# `range`: Range with a cursor\n\n- priority 1; fallbacks used: `table` x1, `flow` x1; seen 2 times in recaps `aaaa1111`, `bbbb2222`\n- \*\*Summary\.\*\* /);
  for (const heading of ["Summary", "What it shows", "Step actions", "Why not existing", "Lost with the fallback", "Narration it illustrates", "Data sketch"]) assert.ok(markdown.includes(`- **${heading}.**`), heading);
  assert.deepEqual(JSON.parse(await readFile(join(dir, "range.json"), "utf8")), second);
  assert.deepEqual((await readIndex(dir)).range, {
    name: "Range with a cursor",
    summary: "Bars of a quantity over a range with a cursor.",
    count: 2,
    firstSeen: "2026-11-29",
    lastSeen: "2026-11-30",
    recaps: ["aaaa1111", "bbbb2222"],
    fallbacks: { table: 1, flow: 1 },
  });
});

test("saves of one slug at the same time are all kept, and no temporary file is left", async () => {
  const dir = await temporary();
  const from = (id: string, slug: string): FigureRequest => ({ ...validRequest(raw(slug)), example: { recap: id, narration: `From ${id}.` } });
  const ids = ["aaaa0001", "aaaa0002", "aaaa0003", "aaaa0004"];
  const results = await Promise.all(ids.map((id) => saveFigureRequests(dir, [from(id, "range"), from(id, "other")], "2026-11-30")));
  assert.ok(results.every((result) => result.failed.length === 0));
  assert.equal(seenIn(await readFile(join(dir, "range.md"), "utf8")).length, 4);
  const index = await readIndex(dir);
  assert.equal(index.range?.count, 4);
  assert.equal(index.other?.count, 4);
  assert.deepEqual([...(index.range?.recaps ?? [])].sort(), ids);
  assert.deepEqual((await readdir(dir)).filter((name) => name.endsWith(".tmp")), []);
});

test("a folder that cannot be written is reported and never thrown, and a broken index is left as it is", async () => {
  const root = await temporary();
  await writeFile(join(root, "file"), "not a folder");
  const dir = join(root, "file", "figure-requests");
  const saved = await saveFigureRequests(dir, [validRequest(raw("range")), validRequest(raw("other"))], "2026-11-30");
  assert.deepEqual(saved.saved, []);
  assert.deepEqual(
    saved.failed.map((failure) => failure.slug),
    ["range", "other"],
  );
  const note = await recordFigureRequests([raw("range")], "5fb53d0b", new Set(), dir, "2026-11-30");
  assert.match(note, /^figure requests were not saved: .+/);
  assert.equal(await recordFigureRequests([], "5fb53d0b", new Set(), dir), "");
  await writeFile(join(root, "index.json"), "{ not json");
  const kept = await saveFigureRequests(root, [validRequest(raw("range"))], "2026-11-30");
  assert.match(kept.failed[0]?.reason ?? "", /index\.json is not valid JSON, so it was left as it is/);
  assert.equal(await readFile(join(root, "index.json"), "utf8"), "{ not json");
});

test("the note names what was saved, what was refused and why", () => {
  assert.equal(figureNote({ saved: ["graph-walk", "range"], failed: [] }, []), "2 figure requests (graph-walk, range)");
  assert.equal(figureNote({ saved: ["range", "range"], failed: [] }, []), "2 figure requests (range)");
  assert.equal(figureNote({ saved: ["range"], failed: [] }, ['figure request "x" was dropped: "name" is missing']), '1 figure request (range); figure request "x" was dropped: "name" is missing');
  assert.equal(figureNote({ saved: [], failed: [{ slug: "range", reason: "EACCES" }] }, []), "figure requests were not saved: EACCES");
});

test("the prompts get the most requested figures first, at most fifty, each clipped to a line", async () => {
  const dir = await temporary();
  assert.deepEqual(await indexSummary(dir), []);
  const index: FigureIndex = {};
  for (let number = 0; number < 60; number++) {
    index[`figure-${number}`] = { name: `Figure ${number}`, summary: `Summary ${number}. ${"x".repeat(300)}`, count: number % 7, firstSeen: "2026-11-01", lastSeen: "2026-11-30", recaps: [], fallbacks: {} };
  }
  await writeFile(join(dir, "index.json"), JSON.stringify(index));
  const listed = await indexSummary(dir);
  assert.equal(listed.length, MAX_LISTED);
  assert.deepEqual(
    new Set(listed.slice(0, 8).map((entry) => entry.slug)),
    new Set(["figure-6", "figure-13", "figure-20", "figure-27", "figure-34", "figure-41", "figure-48", "figure-55"]),
  );
  const counts = listed.map((entry) => index[entry.slug]?.count ?? -1);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
  const rule = figureRequestRule(listed);
  assert.equal(rule.split("\n").filter((line) => line.startsWith("- ")).length, MAX_LISTED);
  assert.ok(rule.split("\n").filter((line) => line.startsWith("- ")).every((line) => line.length <= 140));
  assert.equal(figureRequestRule(Array.from({ length: 80 }, (_, number) => ({ slug: `s${number}`, summary: "a" }))).split("\n").filter((line) => line.startsWith("- ")).length, MAX_LISTED);
  await writeFile(join(dir, "index.json"), "{ not json");
  assert.deepEqual(await indexSummary(dir), []);
});

test("the rule asks for a request only when it matters, with the existing slugs after it", () => {
  const plain = figureRequestRule([]);
  assert.match(plain, /^Figure requests, optional/);
  assert.match(plain, /loses something the narration relies on/);
  assert.match(plain, /Draw the point with the best template there is anyway, and say in "fallbackUsed" which one and in "lostByFallback" what the viewer does not see/);
  assert.match(plain, /at most 5 in the whole show/);
  assert.match(plain, /use its slug/);
  assert.match(plain, /generic words, with no names from this project in "summary"/);
  assert.doesNotMatch(plain, /already requested:/);
  const listed = figureRequestRule([{ slug: "graph-walk", summary: "A graph walked\nstep by step." }]);
  assert.ok(listed.startsWith(plain));
  assert.ok(listed.endsWith("Figures already requested:\n- graph-walk: A graph walked step by step."));
});

test("the nine seed requests load into an empty folder and give the index they ship with", async () => {
  const dir = await temporary();
  const requests = await seeds();
  for (const seed of requests) assert.deepEqual(validRequest(seed, "5fb53d0b"), seed);
  assert.deepEqual(await saveFigureRequests(dir, requests, "2026-11-30"), { saved: SEEDS, failed: [] });
  const shipped = JSON.parse(await readFile(join(FIXTURES, "index.json"), "utf8")) as FigureIndex;
  assert.deepEqual(await readIndex(dir), shipped);
  assert.deepEqual(Object.keys(shipped), SEEDS);
  for (const [slug, entry] of Object.entries(shipped)) {
    assert.deepEqual([entry.count, entry.firstSeen, entry.lastSeen, entry.recaps], [1, "2026-11-30", "2026-11-30", ["5fb53d0b"]], slug);
    assert.ok(entry.summary.length <= 200 && entry.name !== "", slug);
    assert.equal(Object.values(entry.fallbacks).reduce((total, count) => total + count, 0), 1, slug);
    for (const extension of ["md", "json"]) assert.equal(await readFile(join(dir, `${slug}.${extension}`), "utf8"), await readFile(join(FIXTURES, `${slug}.${extension}`), "utf8"), `${slug}.${extension}`);
  }
  assert.deepEqual(
    Object.entries(shipped).map(([slug, entry]) => [slug, Object.keys(entry.fallbacks)[0]]),
    [
      ["graph-walk", "flow"],
      ["anatomy", "flow"],
      ["range", "table"],
      ["threshold-rails", "table"],
      ["pass-timeline", "flow"],
      ["ruler", "none"],
      ["formula", "none"],
      ["branch-map", "none"],
      ["status-board", "none"],
    ],
  );
  assert.equal((await readdir(FIXTURES)).length, 19);
});

test("the folder is exported as it is, and the list shows the most requested figure first", async () => {
  const dir = await temporary();
  const target = join(await temporary(), "sent", "library");
  await saveFigureRequests(dir, await seeds(), "2026-11-30");
  await saveFigureRequests(dir, [{ ...validRequest(raw("range")), example: { recap: "bbbb2222", narration: "" } }], "2026-12-01");
  await writeFile(join(dir, "notes.txt"), "not a figure");
  const copied = await exportFigures(dir, target);
  assert.deepEqual(copied, [...SEEDS.flatMap((slug) => [`${slug}.json`, `${slug}.md`]), "index.json"].sort());
  assert.deepEqual((await readdir(target)).sort(), copied);
  assert.equal(await readFile(join(target, "range.md"), "utf8"), await readFile(join(dir, "range.md"), "utf8"));
  assert.deepEqual(await exportFigures(join(dir, "missing"), join(target, "empty")), []);
  const lines = figureLines(await readIndex(dir));
  assert.equal(lines.length, 9);
  assert.equal(lines[0], "  2  range  Range with a cursor  last seen 2026-12-01  fallbacks: table x2");
  assert.match(lines[1] ?? "", /^ {2}1 {2}anatomy {2}/);
});

test("recapp figures lists the folder and recapp figures --export copies it", async () => {
  const dir = await temporary();
  const target = join(await temporary(), "out");
  await saveFigureRequests(dir, await seeds(), "2026-11-30");
  await saveFigureRequests(dir, [{ ...validRequest(raw("pass-timeline", { fallbackUsed: "flow" })), example: { recap: "bbbb2222", narration: "" } }], "2026-12-02");
  const env = { ...process.env, RECAPP_FIGURE_REQUESTS_DIR: dir };
  const listed = spawnSync(process.execPath, [CLI, "figures"], { env, encoding: "utf8" });
  assert.equal(listed.status, 0, listed.stderr);
  const lines = listed.stdout.trimEnd().split("\n");
  assert.equal(lines.length, 9);
  assert.match(lines[0] ?? "", /^ {2}2 {2}pass-timeline {2}.+ {2}last seen 2026-12-02 {2}fallbacks: flow x2$/);
  assert.match(lines[1] ?? "", /^ {2}1 {2}anatomy {2}Anatomy of one composite object with a computed total and a decision {2}last seen 2026-11-30 {2}fallbacks: flow x1$/);
  const exported = spawnSync(process.execPath, [CLI, "figures", "--export", target], { env, encoding: "utf8" });
  assert.equal(exported.status, 0, exported.stderr);
  assert.match(exported.stdout, /^Copied 19 files from /);
  assert.equal((await readdir(target)).length, 19);
  assert.deepEqual(JSON.parse(await readFile(join(target, "index.json"), "utf8")), await readIndex(dir));
  const none = { ...process.env, RECAPP_FIGURE_REQUESTS_DIR: join(dir, "none") };
  assert.match(spawnSync(process.execPath, [CLI, "figures"], { env: none, encoding: "utf8" }).stdout, /^No figure requests yet in /);
  const nothing = spawnSync(process.execPath, [CLI, "figures", "--export", join(target, "again")], { env: none, encoding: "utf8" });
  assert.equal(nothing.status, 1);
  assert.match(nothing.stderr, /There are no figure requests in /);
});
