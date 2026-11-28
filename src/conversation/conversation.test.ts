import assert from "node:assert/strict";
import { test } from "node:test";
import type { Question } from "../ask/types.js";
import { aheadOf, answering, Conversation, followsPointer, isQuestion, parseStreamMessage, type AnswerChange } from "./conversation.js";

function question(id: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    text: `Question ${id}`,
    at: { time: 4200, pointIndex: 1, beatIndex: 0, snapshotId: 1, url: "http://localhost:4870/" },
    askedAt: `2026-11-28T01:00:0${id.length % 10}.000Z`,
    status: "waiting",
    answer: "",
    actions: [],
    error: null,
    ...overrides,
  };
}

function watched(conversation: Conversation): AnswerChange[] {
  const changes: AnswerChange[] = [];
  conversation.onAnswer((change) => changes.push(change));
  return changes;
}

test("reads the three kinds of event and refuses malformed ones", () => {
  const sample = question("a1");
  assert.deepEqual(parseStreamMessage("question", JSON.stringify(sample)), { event: "question", data: sample });
  assert.deepEqual(parseStreamMessage("answer", '{"id":"a1","delta":"Hi"}'), { event: "answer", data: { id: "a1", delta: "Hi" } });
  assert.deepEqual(parseStreamMessage("player", '{"seek":63500}'), { event: "player", data: { seek: 63500 } });
  assert.deepEqual(parseStreamMessage("closed", '{"reason":"replaced"}'), { event: "closed", data: { reason: "replaced" } });
  assert.deepEqual(parseStreamMessage("visual", '{"id":"a1","call":2,"pointIndex":1,"ids":["api","db"],"text":"Here","time":9000,"extra":true}'), {
    event: "visual",
    data: { id: "a1", call: 2, pointIndex: 1, ids: ["api", "db"], text: "Here", time: 9000 },
  });
  assert.deepEqual(parseStreamMessage("visual", '{"id":"a1","call":1,"pointIndex":0,"ids":["api"],"time":null}'), { event: "visual", data: { id: "a1", call: 1, pointIndex: 0, ids: ["api"], text: "", time: null } });
  for (const bad of ['{"id":"a1","call":1,"pointIndex":1,"ids":[],"text":"","time":0}', '{"id":"a1","call":1,"pointIndex":1,"ids":[7],"time":0}', '{"id":"a1","call":-1,"pointIndex":1,"ids":["api"],"time":0}', '{"id":"a1","call":1,"pointIndex":1.5,"ids":["api"],"time":0}', '{"id":"a1","call":1,"pointIndex":1,"ids":["api"],"time":"soon"}', '{"call":1,"pointIndex":1,"ids":["api"],"time":0}', "7"]) {
    assert.equal(parseStreamMessage("visual", bad), null, bad);
  }
  assert.equal(parseStreamMessage("closed", '{"reason":"bored"}'), null);
  assert.equal(parseStreamMessage("question", "{not json"), null);
  assert.equal(parseStreamMessage("question", JSON.stringify({ ...sample, status: "lost" })), null);
  assert.equal(parseStreamMessage("question", JSON.stringify({ ...sample, at: null })), null);
  assert.equal(parseStreamMessage("question", JSON.stringify({ ...sample, actions: [{ text: 1 }] })), null);
  assert.equal(parseStreamMessage("answer", '{"id":"a1"}'), null);
  assert.equal(parseStreamMessage("player", '{"seek":"soon"}'), null);
  assert.equal(parseStreamMessage("message", "{}"), null);
  assert.equal(isQuestion({ ...sample, id: "" }), false);
});

test("adds questions oldest first and replaces them by id", () => {
  const conversation = new Conversation();
  conversation.receive({ event: "question", data: question("b", { askedAt: "2026-11-28T01:00:02.000Z" }) });
  conversation.receive({ event: "question", data: question("a", { askedAt: "2026-11-28T01:00:01.000Z" }) });
  conversation.receive({ event: "question", data: question("c", { askedAt: "2026-11-28T01:00:03.000Z" }) });
  assert.deepEqual(
    conversation.getQuestions().map((entry) => entry.id),
    ["a", "b", "c"],
  );
  conversation.receive({ event: "question", data: question("b", { askedAt: "2026-11-28T01:00:02.000Z", status: "answering" }) });
  assert.deepEqual(
    conversation.getQuestions().map((entry) => `${entry.id}:${entry.status}`),
    ["a:waiting", "b:answering", "c:waiting"],
  );
});

test("appends pieces of an answer to the question they belong to", () => {
  const conversation = new Conversation();
  conversation.receive({ event: "question", data: question("a", { status: "answering" }) });
  assert.equal(conversation.receive({ event: "answer", data: { id: "a", delta: "It is at " } }), "applied");
  assert.equal(conversation.receive({ event: "answer", data: { id: "a", delta: "0:42." } }), "applied");
  assert.equal(conversation.find("a")?.answer, "It is at 0:42.");
  assert.equal(conversation.receive({ event: "answer", data: { id: "zz", delta: "lost" } }), "unknown");
  assert.equal(conversation.receive({ event: "answer", data: { id: "a", delta: "" } }), "ignored");
  assert.equal(conversation.receive({ event: "player", data: { seek: 1000 } }), "ignored");
});

test("a reconnect that sends every question again loses nothing and doubles nothing", () => {
  const conversation = new Conversation();
  conversation.receive({ event: "question", data: question("a", { status: "answering" }) });
  conversation.receive({ event: "answer", data: { id: "a", delta: "Voting " } });
  conversation.receive({ event: "question", data: question("a", { status: "answering", answer: "Voting is limited " }) });
  conversation.receive({ event: "answer", data: { id: "a", delta: "by a cookie." } });
  assert.equal(conversation.find("a")?.answer, "Voting is limited by a cookie.");
  conversation.receive({ event: "question", data: question("a", { status: "done", answer: "Voting is limited by a cookie." }) });
  conversation.receive({ event: "question", data: question("a", { status: "done", answer: "Voting is limited by a cookie." }) });
  assert.equal(conversation.getQuestions().length, 1);
  assert.equal(conversation.find("a")?.status, "done");
});

test("pieces for a question that is already settled are ignored", () => {
  const conversation = new Conversation();
  conversation.receive({ event: "question", data: question("a", { status: "done", answer: "Done." }) });
  assert.equal(conversation.receive({ event: "answer", data: { id: "a", delta: " Extra" } }), "ignored");
  assert.equal(conversation.find("a")?.answer, "Done.");
});

test("tells a listener when the list changes", () => {
  const conversation = new Conversation();
  let calls = 0;
  const stop = conversation.subscribe(() => calls++);
  const before = conversation.getQuestions();
  conversation.receive({ event: "question", data: question("a") });
  assert.equal(calls, 1);
  assert.notEqual(conversation.getQuestions(), before);
  stop();
  conversation.receive({ event: "question", data: question("b") });
  assert.equal(calls, 1);
});

test("tells a speaker when an answer grows and when it is done", () => {
  const conversation = new Conversation();
  const changes = watched(conversation);
  conversation.receive({ event: "question", data: question("a") });
  conversation.receive({ event: "question", data: question("a", { status: "answering" }) });
  conversation.receive({ event: "answer", data: { id: "a", delta: "It is " } });
  conversation.receive({ event: "answer", data: { id: "a", delta: "at 0:42." } });
  conversation.receive({ event: "question", data: question("a", { status: "done", answer: "It is at 0:42." }) });
  assert.deepEqual(changes, [
    { kind: "text", id: "a", added: "It is ", answer: "It is " },
    { kind: "text", id: "a", added: "at 0:42.", answer: "It is at 0:42." },
    { kind: "settled", id: "a", status: "done", answer: "It is at 0:42.", error: null },
  ]);
});

test("after a reconnect a speaker hears only what it missed", () => {
  const conversation = new Conversation();
  const changes = watched(conversation);
  conversation.receive({ event: "question", data: question("a", { status: "answering", answer: "It is " }) });
  conversation.receive({ event: "question", data: question("a", { status: "failed", answer: "It is at 0:42 and", error: "The copy stopped" }) });
  assert.deepEqual(changes, [
    { kind: "text", id: "a", added: "It is ", answer: "It is " },
    { kind: "text", id: "a", added: "at 0:42 and", answer: "It is at 0:42 and" },
    { kind: "settled", id: "a", status: "failed", answer: "It is at 0:42 and", error: "The copy stopped" },
  ]);
});

test("answers that were done before the page opened are not spoken again", () => {
  const conversation = new Conversation();
  const changes = watched(conversation);
  conversation.receive({ event: "question", data: question("a", { status: "done", answer: "Old answer." }) });
  conversation.receive({ event: "question", data: question("b", { status: "failed", answer: "", error: "Restarted" }) });
  conversation.receive({ event: "question", data: question("a", { status: "done", answer: "Old answer." }) });
  assert.deepEqual(changes, []);
});

test("knows which question is being answered and how many are ahead", () => {
  const list = [question("a", { status: "done" }), question("b", { status: "answering" }), question("c"), question("d")];
  assert.equal(answering(list)?.id, "b");
  assert.equal(answering([question("a", { status: "done" })]), null);
  assert.equal(aheadOf(list, "b"), 0);
  assert.equal(aheadOf(list, "c"), 1);
  assert.equal(aheadOf(list, "d"), 2);
  assert.equal(aheadOf(list, "missing"), 0);
});

test("follows the copy's pointer only for a question this tab asked, and only while the show is not playing", () => {
  const list = [question("a", { status: "done" }), question("b", { status: "answering" }), question("c")];
  assert.equal(followsPointer(list, new Set(["b"]), "paused"), true);
  assert.equal(followsPointer(list, new Set(["b"]), "ended"), true);
  assert.equal(followsPointer(list, new Set(["b"]), "playing"), false);
  assert.equal(followsPointer(list, new Set(["a", "c"]), "paused"), false);
  assert.equal(followsPointer(list, new Set(), "paused"), false);
  assert.equal(followsPointer([question("a", { status: "done" })], new Set(["a"]), "paused"), false);
});

test("a closed stream is not a change to the list", () => {
  const conversation = new Conversation();
  assert.equal(conversation.receive({ event: "closed", data: { reason: "replaced" } }), "ignored");
  assert.equal(conversation.getQuestions().length, 0);
});
