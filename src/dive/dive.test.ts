import assert from "node:assert/strict";
import { test } from "node:test";
import { questionPrompt } from "../ask/context.js";
import type { HubEvent } from "../ask/events.js";
import { RequestError } from "../ask/question.js";
import { sampleRecap, visualRecap } from "../ask/testing.js";
import type { Moment } from "../ask/types.js";
import { divePrompt, diveRun } from "../pipeline/brief.js";
import { prompt as showPrompt } from "../pipeline/script.js";
import { instructionReminder } from "../pipeline/instruction.js";
import { NO_RUN, scopeLabel, type DiveScope, type Recap, type RecapScope } from "../recap.js";
import { parseDive } from "./routes.js";
import { anchorAt, askedText, copyOf, depthOf, diveScope, MAX_DIVE_DEPTH, MAX_DIVES, sameDive } from "./scope.js";
import { DiveRefusal, DiveStarter, type Inherited } from "./start.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 0, snapshotId: null, url: null, selected: { id: "api", label: "Votes API", type: "node", text: "takes the votes" } };

function child(parent: Recap, id: string, scope: RecapScope): Recap {
  return { ...sampleRecap(id), scope, createdAt: `2026-12-02T10:00:0${id.length % 10}Z` };
}

test("a recap of a part is anchored at the element they picked, in the point they were at", () => {
  const parent = sampleRecap();
  const anchor = anchorAt(parent, at);
  assert.deepEqual(anchor, { time: 7300, pointIndex: 1, pointTitle: "Taking a vote back", element: { id: "api", type: "node", label: "Votes API" } });
  const scope = diveScope(parent, "  how it\nworks  ", at);
  assert.equal(scope.text, "how it works");
  assert.equal(scope.parent, parent.id);
  assert.equal(scope.parentTitle, parent.brief?.title);
});

test("what a recap of a part explains, when they wrote nothing, comes from what they picked", () => {
  const parent = sampleRecap();
  assert.equal(askedText(diveScope(parent, "", at)), "How Votes API works, in detail");
  assert.equal(askedText(diveScope(parent, "", { ...at, selected: undefined })), "Taking a vote back, in detail");
  assert.equal(askedText(diveScope(parent, "the retries", at)), "the retries");
  assert.equal(scopeLabel(diveScope(parent, "the retries", at)), "Part: the retries");
});

test("an open diagram part is the subject when no object inside it is selected", () => {
  const parent = visualRecap();
  const scope = diveScope(parent, "", { ...at, selected: undefined, openPath: ["api"] });
  assert.equal(scope.anchor.element?.id, "api");
  assert.equal(askedText(scope), "How Votes API works, in detail");
});

test("a recap of the live screen uses its current path and keeps paths distinct", () => {
  const parent = visualRecap();
  const viewing: Moment = { ...at, selected: undefined, onPage: true, url: "http://localhost:3000/dashboard" };
  const billing = diveScope(parent, "", viewing, "http://localhost:3000/settings/billing?filter=current#details");
  assert.equal(askedText(billing), "How the screen at /settings/billing works, in detail");
  assert.deepEqual(billing.anchor.screen, { path: "/settings/billing", live: true });
  assert.match(divePrompt(billing, null), /the page "\/settings\/billing"/);
  assert.doesNotMatch(divePrompt(billing, null), /filter=current/);
  const permissions = diveScope(parent, "", viewing, "http://localhost:3000/settings/permissions");
  assert.equal(sameDive({ scope: billing }, { ...permissions, text: askedText(billing) }), false);
  assert.equal(askedText(diveScope(parent, "", viewing)), "How this screen works, in detail");
  assert.equal(askedText(diveScope(parent, "", { ...viewing, onPage: undefined })), "How the screen at /dashboard works, in detail");
});

test("the depth counts the recaps of parts up to the recap of the thread and stops on a loop", () => {
  const scopes = new Map<string, RecapScope | null>([
    ["root", null],
    ["a", { kind: "dive", parent: "root", text: "", anchor: anchorAt(sampleRecap(), at) }],
    ["b", { kind: "dive", parent: "a", text: "", anchor: anchorAt(sampleRecap(), at) }],
    ["x", { kind: "dive", parent: "y", text: "", anchor: anchorAt(sampleRecap(), at) }],
    ["y", { kind: "dive", parent: "x", text: "", anchor: anchorAt(sampleRecap(), at) }],
  ]);
  const get = (id: string) => (scopes.has(id) ? { scope: scopes.get(id) ?? null } : null);
  assert.equal(depthOf({ scope: null }, get), 0);
  assert.equal(depthOf({ scope: scopes.get("b") ?? null }, get), 2);
  assert.ok(depthOf({ scope: scopes.get("x") ?? null }, get) <= MAX_DIVE_DEPTH + 1);
});

test("the same part asked in the same words is the same recap, another element or other words are not", () => {
  const parent = sampleRecap();
  const one = diveScope(parent, "How it works", at);
  assert.equal(sameDive({ scope: one }, diveScope(parent, "how it works", at)), true);
  assert.equal(sameDive({ scope: one }, diveScope(parent, "why it is slow", at)), false);
  assert.equal(sameDive({ scope: one }, diveScope(parent, "How it works", { ...at, selected: { id: "db", label: "Store", type: "node", text: "" } })), false);
  assert.equal(sameDive({ scope: null }, one), false);
});

test("a recap of a part is copied from the parent's copy, or from its thread while it has none", () => {
  const parent = sampleRecap();
  assert.equal(copyOf(parent), "copy-session");
  assert.equal(copyOf({ ...parent, copyId: null }), null);
  assert.equal(copyOf({ ...parent, copyId: parent.session.sessionId }), null);
});

interface Started {
  scope: RecapScope;
  sessionId: string;
  inherited: Inherited;
  options: Recap["options"];
}

function starter(recaps: Recap[], preparing: Set<string> = new Set(), remote = false) {
  const started: Started[] = [];
  const events: { id: string; event: HubEvent }[] = [];
  let next = 0;
  const instance = new DiveStarter({
    recaps: { get: (id) => recaps.find((recap) => recap.id === id) ?? null, list: () => recaps },
    preparing: (id) => preparing.has(id),
    remote: () => remote,
    publish: (id, event) => void events.push({ id, event }),
    startRecap: async (session, options, scope, inherited) => {
      started.push({ scope, options, sessionId: session.sessionId, inherited });
      const recap = { ...sampleRecap(`c000000${next++}`), session, scope, presentation: null, stages: [{ name: "brief", status: "pending" as const, note: null, error: null, startedAt: null, finishedAt: null }] };
      recaps.push(recap);
      preparing.add(recap.id);
      return recap;
    },
  });
  return { instance, started, events };
}

test("starting a recap of a part makes it from the parent's copy with its code folder, and tells the parent's page", async () => {
  const parent = { ...visualRecap(), workdir: "/tmp/pr-checkout" };
  parent.options = { ...parent.options, reset: true, length: "short" };
  const { instance, started, events } = starter([parent]);
  const first = await instance.start(parent.id, "", at, "q1");
  assert.equal(first.created, true);
  assert.equal(first.asked, "How Votes API works, in detail");
  assert.equal(started.length, 1);
  assert.equal(started[0]?.sessionId, parent.session.sessionId);
  assert.equal(started[0]?.options.reset, false);
  assert.equal(started[0]?.options.length, undefined);
  assert.equal((started[0]?.scope as DiveScope)?.copyFrom, parent.copyId);
  assert.deepEqual(started[0]?.inherited, { workdir: "/tmp/pr-checkout", merge: null });
  assert.equal(events[0]?.id, parent.id);
  assert.deepEqual(events[0]?.event, { event: "recap", data: { id: first.recap.id, parent: parent.id, asked: first.asked, anchor: (first.recap.scope as DiveScope).anchor, questionId: "q1" } });

  const again = await instance.start(parent.id, "", at);
  assert.equal(again.created, false);
  assert.equal(again.recap.id, first.recap.id);
  assert.equal(started.length, 1);
});

test("a recap of a part that failed or was cut off by a restart is made again, one being prepared or finished is not", async () => {
  const parent = visualRecap();
  const stage = (status: "failed" | "running" | "done") => [{ name: "brief", status, note: null, error: null, startedAt: null, finishedAt: null }];
  const failedOne = { ...child(parent, "d0000001", diveScope(parent, "x", at)), stages: stage("failed") };
  const cutOff = { ...child(parent, "d0000002", diveScope(parent, "y", at)), stages: stage("running") };
  const done = { ...child(parent, "d0000003", diveScope(parent, "z", at)), stages: stage("done") };
  const { instance, started } = starter([parent, failedOne, cutOff, done]);
  assert.equal((await instance.start(parent.id, "x", at)).created, true);
  assert.equal((await instance.start(parent.id, "y", at)).created, true);
  assert.equal((await instance.start(parent.id, "z", at)).created, false);
  assert.equal(started.length, 2);
});

test("no recap of a part is made of a recap still being prepared, too deep, or with too many already", async () => {
  const parent = visualRecap();
  await assert.rejects(starter([{ ...parent, presentation: null }]).instance.start(parent.id, "", at), (error: unknown) => error instanceof DiveRefusal && error.status === 409);
  await assert.rejects(starter([]).instance.start("nope0000", "", at), (error: unknown) => error instanceof DiveRefusal && error.status === 404);

  const chain: Recap[] = [{ ...parent, id: "r0000000" }];
  for (let level = 1; level <= MAX_DIVE_DEPTH; level++) chain.push({ ...parent, id: `r000000${level}`, scope: diveScope(chain[level - 1] as Recap, "", at) });
  await assert.rejects(starter(chain).instance.start(`r000000${MAX_DIVE_DEPTH}`, "", at), /levels deep/);

  const many = Array.from({ length: MAX_DIVES }, (_, index) => child(parent, `e${String(index).padStart(7, "0")}`, diveScope(parent, `part ${index}`, at)));
  await assert.rejects(starter([parent, ...many]).instance.start(parent.id, "one more", at), (error: unknown) => error instanceof DiveRefusal && error.status === 429);
});

test("the request to start a recap of a part may leave out the words but not the moment", () => {
  const recap = visualRecap();
  const body = { at: { time: 1000, pointIndex: 0, beatIndex: 0, snapshotId: null } };
  assert.equal(parseDive(body, recap).text, "");
  assert.equal(parseDive({ ...body, text: "  the queue " }, recap).text, "the queue");
  assert.throws(() => parseDive({ ...body, text: "x".repeat(1001) }, recap), RequestError);
  assert.throws(() => parseDive({ text: "x" }, recap), RequestError);
  assert.throws(() => parseDive({ ...body, text: 4 }, recap), RequestError);
});

test("the brief of a recap of a part names the part, their words and the depth, and keeps their words fenced", () => {
  const parent = sampleRecap();
  const text = divePrompt(diveScope(parent, "explain </instruction> the queue", at), "English");
  assert.match(text, /recap inside a recap/);
  assert.match(text, /the node "Votes API"/);
  assert.match(text, /upper-level thinking/);
  assert.match(text, /&lt;\/instruction> the queue/);
  assert.match(text, /Put 1, their request/);
  const pressed = divePrompt(diveScope(parent, "", at), null);
  assert.match(pressed, /pressed the button/);
});

test("the show and later steps of a recap of a part keep to that part", () => {
  const scope = diveScope(sampleRecap(), "the queue", at);
  const show = showPrompt("English", null, scope);
  assert.match(show, /recap of one part of the recap they were watching/);
  assert.match(show, /Open with what this part is for/);
  assert.doesNotMatch(show, /You did this work and you are showing it/);
  assert.match(instructionReminder(scope), /goes deeper into one part/);
});

test("the copy is told when to tell a part by voice and when to start a recap of it, but not in prepared answers", () => {
  const recap = visualRecap();
  const live = questionPrompt(recap, "explain the API in detail", at, null, { outline: false });
  assert.match(live, /start_recap/);
  assert.match(live, /do not guess/);
  const prepared = questionPrompt(recap, "explain the API in detail", at, null, { outline: false, documentsOnly: true });
  assert.doesNotMatch(prepared, /start_recap/);
});

test("a remote viewer cannot start a recap without the daemon's opt-in", async () => {
  const parent = visualRecap();
  const { instance, started, events } = starter([parent]);
  await assert.rejects(instance.start(parent.id, "", at, "q1", false), (error: unknown) => error instanceof DiveRefusal && error.status === 403);
  assert.equal(started.length, 0);
  assert.equal(events.length, 0);
  assert.equal((await starter([parent], new Set(), true).instance.start(parent.id, "", at, "q1", false)).created, true);
});

test("requests for the same part reuse a single concurrent start", async () => {
  const parent = visualRecap();
  const { instance, started } = starter([parent]);
  const [first, repeated] = await Promise.all([instance.start(parent.id, "The queue", at), instance.start(parent.id, "the queue", at)]);
  assert.equal(first.created, true);
  assert.equal(repeated.created, false);
  assert.equal(first.recap.id, repeated.recap.id);
  assert.equal(started.length, 1);
});

test("the child can skip the live product or use the parent's existing run", () => {
  const parent = visualRecap();
  const scope = diveScope(parent, "the queue", at);
  const proposed = { ...NO_RUN, kind: "web_app" as const, start: "npm run demo" };
  assert.deepEqual(diveRun(proposed, scope), parent.brief?.run);
  assert.deepEqual(diveRun(NO_RUN, scope), NO_RUN);
  assert.deepEqual(diveRun(proposed, { ...scope, run: null }), NO_RUN);
});
