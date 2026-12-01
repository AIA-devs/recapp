import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentAdapter } from "../agents/types.js";
import { sampleRecap } from "../ask/testing.js";
import { scopeLabel, type BriefItem, type Recap } from "../recap.js";
import { earlierPart, prompt as briefPrompt } from "./brief.js";
import { choiceStage, ChoiceRefused, choose, defaultTicks, earlierItems, earlierRecap, firstAfter, viewed, type ChoiceTiming } from "./choice.js";
import type { StageContext } from "./index.js";
import { runtimeFor, stages } from "./index.js";
import { prompt as showPrompt } from "./script.js";

function item(request: string, sourceMessages: number[]): BriefItem {
  return { request, sourceMessages, status: "done", result: `${request} works`, evidence: "Checked with curl" };
}

let next = 0;

function recapOf(items: BriefItem[]): Recap {
  const recap = sampleRecap(`c0ffee${String(next++).padStart(2, "0")}`);
  recap.presentation = null;
  recap.brief = { ...(recap.brief as NonNullable<Recap["brief"]>), items };
  recap.requests = [
    { index: 1, text: "Add voting", timestamp: "2026-11-29T10:00:00.000Z" },
    { index: 2, text: "Top idea badge", timestamp: "2026-11-29T10:10:00.000Z" },
    { index: 3, text: "Limit posting", timestamp: "2026-11-29T12:00:00.000Z" },
  ];
  return recap;
}

const ITEMS = [item("Add voting", [1]), item("Top idea badge", [2]), item("Limit posting", [3])];

function context(recap: Recap, notes: string[] = []): StageContext {
  return { recap, adapter: {} as AgentAdapter, runtime: runtimeFor(recap, "/tmp"), note: async (text) => void notes.push(text) };
}

const QUICK: ChoiceTiming = { waitMs: 5_000, awayMs: 5_000, checkMs: 5 };

async function waiting(recap: Recap): Promise<void> {
  for (let tries = 0; tries < 400 && !recap.choice; tries++) await new Promise((done) => setTimeout(done, 5));
  assert.ok(recap.choice, "the recap waits for a choice");
}

test("the choice of items comes right after the brief, before the show is written", () => {
  const names = stages.map((stage) => stage.name);
  assert.equal(names.indexOf("choice"), names.indexOf("brief") + 1);
  assert.ok(names.indexOf("choice") < names.indexOf("script"));
});

test("with the page open, the recap waits for the person's choice and the show leaves out what they unticked", async () => {
  const recap = recapOf(ITEMS);
  viewed(recap.id);
  const notes: string[] = [];
  const running = choiceStage(QUICK).run(context(recap, notes));
  await waiting(recap);
  assert.deepEqual(recap.choice?.ticked, [0, 1, 2], "everything is ticked at first");
  assert.equal(recap.choice?.done, false);
  assert.ok(Date.parse(recap.choice?.until ?? "") > Date.now());
  choose(recap, { ticked: [0, 2], done: true });
  await running;
  assert.equal(recap.choice, null);
  assert.deepEqual(recap.scope, { kind: "items", kept: ["Add voting", "Limit posting"], left: ["Top idea badge"], since: false });
  assert.deepEqual(
    recap.brief?.items.map((entry) => entry.request),
    ["Add voting", "Limit posting"],
  );
  assert.equal(scopeLabel(recap.scope), "Chosen: 2 of 3 items");
  assert.match(notes.at(-1) ?? "", /As you chose, it covers 2 of 3 items/);
  const show = showPrompt(null, recap.brief?.run, recap.scope);
  assert.match(show, /Show only these items of the brief:\n- Add voting\n- Limit posting/);
  assert.match(show, /Leave these out, even though they are in the brief:\n- Top idea badge/);
});

test("keeping every item leaves the recap about the whole thread", async () => {
  const recap = recapOf(ITEMS);
  viewed(recap.id);
  const running = choiceStage(QUICK).run(context(recap));
  await waiting(recap);
  choose(recap, { ticked: [2, 1, 0, 1], done: true });
  await running;
  assert.equal(recap.scope, undefined);
  assert.equal(recap.brief?.items.length, 3);
});

test("nobody choosing in time does not hold the recap: it goes on with what is ticked", async () => {
  const recap = recapOf(ITEMS);
  viewed(recap.id);
  const notes: string[] = [];
  const started = Date.now();
  const running = choiceStage({ waitMs: 150, awayMs: 60_000, checkMs: 5 }).run(context(recap, notes));
  await waiting(recap);
  choose(recap, { ticked: [1] });
  await running;
  assert.ok(Date.now() - started < 2_000);
  assert.deepEqual(recap.brief?.items.map((entry) => entry.request), ["Top idea badge"]);
  assert.match(notes.at(-1) ?? "", /Nobody chose in time/);
});

test("closing the page stops the wait at once", async () => {
  const recap = recapOf(ITEMS);
  viewed(recap.id, Date.now() - 4_800);
  const notes: string[] = [];
  const started = Date.now();
  await choiceStage({ waitMs: 60_000, awayMs: 5_000, checkMs: 5 }).run(context(recap, notes));
  assert.ok(Date.now() - started < 2_000);
  assert.equal(recap.scope, undefined);
  assert.match(notes.at(-1) ?? "", /The page was closed/);
});

test("a recap nobody has open goes on at once with everything, and one item or a typed focus asks nothing", async () => {
  const alone = recapOf(ITEMS);
  const notes: string[] = [];
  await choiceStage(QUICK).run(context(alone, notes));
  assert.equal(alone.choice, undefined);
  assert.equal(alone.scope, undefined);
  assert.match(notes[0] ?? "", /Nobody had this page open, so it covers everything/);

  const single = recapOf([item("Add voting", [1, 2, 3])]);
  viewed(single.id);
  await choiceStage(QUICK).run(context(single));
  assert.equal(single.choice, undefined);
  assert.equal(single.scope, undefined);

  const focused = recapOf(ITEMS);
  focused.scope = { kind: "focus", text: "only the badge", prs: [], run: null };
  viewed(focused.id);
  await choiceStage(QUICK).run(context(focused));
  assert.equal(focused.choice, undefined);
  assert.equal(focused.brief?.items.length, 3);
});

test("a choice is refused when nothing waits for it, or when it names items the brief does not have", async () => {
  const recap = recapOf(ITEMS);
  assert.throws(() => choose(recap, { ticked: [0], done: true }), (error: unknown) => error instanceof ChoiceRefused && error.status === 409);
  recap.choice = { ticked: [0, 1, 2], earlier: [], until: new Date(Date.now() + 1000).toISOString(), done: false };
  for (const body of [{ ticked: [3] }, { ticked: [-1] }, { ticked: [0.5] }, { ticked: "0" }, {}, null, { ticked: [0], done: "yes" }, { ticked: [], done: true }]) {
    assert.throws(() => choose(recap, body), (error: unknown) => error instanceof ChoiceRefused && error.status === 400, JSON.stringify(body));
  }
  assert.deepEqual(choose(recap, { ticked: [] }), { ticked: [], earlier: [], until: recap.choice.until, done: false });
});

function earlierOf(id: string, createdAt: string, change: Partial<Recap> = {}): Recap {
  const recap = sampleRecap(id);
  return { ...recap, createdAt, ...change };
}

test("a second recap of the same chat finds the last one that showed it, not a focused one or another chat's", () => {
  const now = sampleRecap("feedf00d");
  now.createdAt = "2026-11-29T13:00:00.000Z";
  const other = { ...now.session, sessionId: "99999999-2222-3333-4444-555555555555" };
  const recaps = [
    now,
    earlierOf("00000001", "2026-11-29T11:00:00.000Z"),
    earlierOf("00000002", "2026-11-29T11:30:00.000Z", { scope: { kind: "focus", text: "only the badge", prs: [], run: null } }),
    earlierOf("00000003", "2026-11-29T11:40:00.000Z", { session: other }),
    earlierOf("00000004", "2026-11-29T11:50:00.000Z", { presentation: null }),
    earlierOf("00000005", "2026-11-29T14:00:00.000Z"),
  ];
  assert.deepEqual(earlierRecap(recaps, now), { id: "00000001", createdAt: "2026-11-29T11:00:00.000Z" });
  assert.equal(earlierRecap([now], now), null);
});

test("a second recap covers by default what happened since the last one", async () => {
  const recap = recapOf(ITEMS);
  recap.earlier = { id: "00000001", createdAt: "2026-11-29T11:00:00.000Z" };
  assert.equal(firstAfter(recap.requests, recap.earlier.createdAt), 3);
  const text = briefPrompt(recap.requests, null, null, 3);
  assert.ok(text.includes(earlierPart(3)));
  assert.match(text, /An earlier recap of this thread was made before message \[3\]\. Still write the items for the whole thread/);
  assert.doesNotMatch(briefPrompt(recap.requests, null), /An earlier recap/);
  const notes: string[] = [];
  await choiceStage(QUICK).run(context(recap, notes));
  assert.deepEqual(recap.scope, { kind: "items", kept: ["Limit posting"], left: ["Add voting", "Top idea badge"], since: true });
  assert.equal(scopeLabel(recap.scope), "Since the last recap: 1 of 3 items");
  assert.match(notes[0] ?? "", /Nobody had this page open, so it covers what happened since the last recap, 1 of 3 items/);
  assert.match(showPrompt(null, recap.brief?.run, recap.scope), /Leave these out, even though they are in the brief, which an earlier recap of this thread already showed:/);
});

test("on a second recap the person can still take the whole chat", async () => {
  const recap = recapOf(ITEMS);
  recap.earlier = { id: "00000001", createdAt: "2026-11-29T11:00:00.000Z" };
  viewed(recap.id);
  const running = choiceStage(QUICK).run(context(recap));
  await waiting(recap);
  assert.deepEqual(recap.choice?.earlier, [0, 1]);
  assert.deepEqual(recap.choice?.ticked, [2]);
  choose(recap, { ticked: [0, 1, 2], done: true });
  await running;
  assert.equal(recap.scope, undefined);
  assert.equal(recap.brief?.items.length, 3);
});

test("with nothing new since the last recap, or nothing old, everything is ticked", () => {
  assert.equal(firstAfter([{ index: 1, text: "Add voting", timestamp: "2026-11-29T10:00:00.000Z" }], "2026-11-29T11:00:00.000Z"), null);
  assert.equal(firstAfter([{ index: 1, text: "Add voting", timestamp: null }], "2026-11-29T09:00:00.000Z"), null);
  assert.deepEqual(earlierItems(ITEMS, null), []);
  assert.deepEqual(earlierItems([...ITEMS, item("Spoke of it", [])], 3), [0, 1]);
  assert.deepEqual(earlierItems([item("Voting and its fix", [1, 3])], 3), []);
  assert.deepEqual(defaultTicks(3, []), [0, 1, 2]);
  assert.deepEqual(defaultTicks(3, [0, 1, 2]), [0, 1, 2]);
  assert.deepEqual(defaultTicks(3, [0]), [1, 2]);
});
