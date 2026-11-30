import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRecap } from "../../ask/testing.js";
import type { Moment, Question } from "../../ask/types.js";
import { COLLECT_MODE, COLLECT_SUMMARY, COLLECTED_RESULT } from "../../changes/feedback.js";
import { freeze } from "../../changes/review.js";
import type { ChangeRequest, ChangeUpdate } from "../../changes/types.js";
import type { Recap } from "../../recap.js";
import { insideLine, pickedLine } from "../../voice/guide.js";
import { StaticBackend } from "./backend.js";
import { installStaticBackend, type StaticPage } from "./install.js";
import type { FrameCommand } from "./page.js";
import { ASK_ROUNDS, type AskRequest, type PageRequest } from "./protocol.js";
import { CUT_SHORT, NO_ANSWER, TOO_MANY_STEPS, UNREACHABLE, type Fetch } from "./questions.js";
import type { LocalEventSource } from "./stream.js";

const ORIGIN = "http://demo.test";
const OWN_LINES = {
  guide: [
    { file: "pick.mp3", durationMs: 2100, text: pickedLine("Idea board") },
    { file: "inside.mp3", durationMs: 2300, text: insideLine("Votes API") },
    { file: "cell.mp3", durationMs: 2600, text: pickedLine("Requests row 2, Status") },
    { file: "column.mp3", durationMs: 1900, text: pickedLine("Status") },
  ],
};
const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };

interface Received {
  event: string;
  data: unknown;
}

type AskReply = (body: AskRequest) => Response | Promise<Response>;

function sse(events: { event: string; data: unknown }[]): string {
  return events.map(({ event, data }) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join("");
}

function streamed(chunks: string[], end = true): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      if (end) controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream; charset=utf-8" } });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function until(check: () => boolean, ms = 3000): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > ms) throw new Error("Timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function setup(reply: AskReply, recap: Recap = sampleRecap("abcd1234"), product: string | null = null) {
  const asked: AskRequest[] = [];
  const transcribed: { url: string; type: string | null; bytes: number[] }[] = [];
  const blobs: { url: string; bytes: number[]; type: string }[] = [];
  const fetch: Fetch = async (input, init) => {
    if (input === `/demo/data/${recap.id}/recap.json`) return new Response(JSON.stringify({ ...recap, status: "ready" }), { status: 200 });
    if (input === `/demo/data/${recap.id}/bridge.json`) return jsonResponse(200, { lines: [{ file: "line.mp3", durationMs: 900, text: "Okay, back to the demo." }] });
    if (input === `/demo/data/${recap.id}/lines.json`) return jsonResponse(200, OWN_LINES);
    if (input === "/api/ask") {
      const body = JSON.parse(String(init?.body)) as AskRequest;
      asked.push(body);
      return reply(body);
    }
    if (input.startsWith("/api/transcribe")) {
      const headers = new Headers(init?.headers);
      transcribed.push({ url: input, type: headers.get("content-type"), bytes: [...new Uint8Array(init?.body as ArrayBuffer)] });
      return jsonResponse(200, { text: "What is this?", language: "en" });
    }
    return jsonResponse(404, { error: "Not found" });
  };
  const backend = new StaticBackend({
    base: "/demo/",
    product,
    fetch,
    objectUrl: (bytes, type) => {
      const url = `blob:${ORIGIN}/${blobs.length + 1}`;
      blobs.push({ url, bytes: [...bytes], type });
      return url;
    },
  });
  const call = async (method: string, path: string, body?: unknown, type = "application/json") => {
    const response = await backend.handle(new Request(`${ORIGIN}${path}`, { method, headers: body === undefined ? {} : { "content-type": type }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) }));
    const text = await response.text();
    return { status: response.status, body: text === "" ? null : (JSON.parse(text) as unknown) };
  };
  return { recap, backend, asked, transcribed, blobs, call };
}

async function listen(backend: StaticBackend, recapId: string): Promise<{ source: LocalEventSource; received: Received[] }> {
  const received: Received[] = [];
  const source = new backend.EventSource(`${ORIGIN}/api/recaps/${recapId}/events`);
  for (const name of ["question", "answer", "activity", "player", "visual", "speech", "change", "work", "workdone"]) {
    source.addEventListener(name, (event) => received.push({ event: event.type, data: JSON.parse((event as MessageEvent<string>).data) as unknown }));
  }
  let opened = false;
  source.onopen = () => {
    opened = true;
  };
  await until(() => opened);
  return { source, received };
}

function questionsOf(received: Received[]): Question[] {
  return received.filter((item) => item.event === "question").map((item) => item.data as Question);
}

function settled(received: Received[], id: string): boolean {
  return questionsOf(received).some((question) => question.id === id && (question.status === "done" || question.status === "failed"));
}

test("a question is answered from the stream of /api/ask, with the events the server sends", async () => {
  const audio = Buffer.from("fake mp3 bytes").toString("base64");
  const { backend, asked, blobs, call } = setup(() =>
    streamed([
      sse([
        { event: "activity", data: { kind: "thinking" } },
        { event: "answer", data: { delta: "It takes the vote " } },
      ]),
      sse([
        { event: "answer", data: { delta: "back." } },
        { event: "player", data: { seek: 99_999_999 } },
        { event: "visual", data: { call: 1, pointIndex: 1, ids: ["api"], text: "here", time: 4200 } },
        { event: "activity", data: { kind: "change" } },
        { event: "change", data: { request: "Make it blue", understood: "Make the vote button blue" } },
        { event: "speech", data: { index: 3, text: "It takes the vote back.", durationMs: 1200, words: [{ text: "It", startMs: 0, endMs: 100 }], audio } },
        { event: "done", data: { answer: "It takes the vote back." } },
      ]),
    ]),
  );
  const { received } = await listen(backend, "abcd1234");
  const created = await call("POST", "/api/recaps/abcd1234/questions", { text: "  What happens on a second click?  ", at, spoken: true });
  assert.equal(created.status, 201);
  const id = (created.body as { id: string }).id;
  assert.match(id, /^[a-f0-9]{12}$/);
  await until(() => settled(received, id));

  assert.deepEqual(
    received.map((item) => item.event),
    ["question", "question", "activity", "answer", "answer", "player", "visual", "activity", "change", "speech", "question"],
  );
  const [waiting, answering, done] = questionsOf(received);
  assert.equal(waiting?.status, "waiting");
  assert.deepEqual(waiting?.speech, []);
  assert.equal(waiting?.text, "What happens on a second click?");
  assert.equal(answering?.status, "answering");
  assert.equal(done?.status, "done");
  assert.equal(done?.answer, "It takes the vote back.");
  assert.equal(done?.error, null);

  assert.deepEqual(asked, [{ recapId: "abcd1234", question: { text: "What happens on a second click?", at, spoken: true }, history: [], changes: [] }]);
  assert.deepEqual(received[3]?.data, { id, delta: "It takes the vote " });
  assert.deepEqual(received[2]?.data, { id, kind: "thinking" });
  assert.deepEqual(received[5]?.data, { seek: sampleRecap().timeline?.duration });
  assert.deepEqual(received[6]?.data, { id, call: 1, pointIndex: 1, ids: ["api"], text: "here", time: 4200 });

  const change = received[8]?.data as ChangeRequest;
  assert.equal(change.questionId, id);
  assert.equal(change.text, "Make it blue\n\nUnderstood: Make the vote button blue");
  assert.equal(change.picture, "0001.png");
  assert.equal(change.status, "noted");

  assert.equal(blobs.length, 1);
  assert.equal(blobs[0]?.type, "audio/mpeg");
  assert.deepEqual(blobs[0]?.bytes, [...Buffer.from("fake mp3 bytes")]);
  const part = { file: blobs[0]?.url, durationMs: 1200, text: "It takes the vote back.", words: [{ text: "It", startMs: 0, endMs: 100 }] };
  assert.deepEqual(received[9]?.data, { id, index: 0, ...part });
  assert.deepEqual(done?.speech, [part]);

  const listed = await call("GET", "/api/recaps/abcd1234/questions");
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body, [done]);
  const changes = await call("GET", "/api/recaps/abcd1234/changes");
  assert.deepEqual(changes.body, [change]);
});

test("a question and a change request about a selected cell of a table carry the cell to /api/ask and the list, and one not in the table is refused in the viewer's words", async () => {
  const recap = sampleRecap("abcd1234");
  const point = recap.presentation?.points[1];
  if (!point) throw new Error("The sample has no second point");
  point.scene = {
    visual: { template: "table", data: { tables: [{ id: "orders", label: "orders", columns: [{ id: "status", label: "status" }], rows: [{ id: "r1", cells: { status: "new" } }] }] }, steps: [{ apply: [{ table: "orders", update: "r1", cells: { status: "paid" } }] }] },
    stepMs: [800],
  };
  const { backend, asked, call } = setup(() => streamed([sse([{ event: "done", data: { answer: "It was paid." } }])]), recap);
  const { received } = await listen(backend, "abcd1234");
  const selected = { id: "orders#r1.status", label: "orders row 1, status", type: "cell", text: 'Cell "orders row 1, status" (id orders#r1.status). Marked as changed.' };
  const created = await call("POST", "/api/recaps/abcd1234/questions", { text: "Explain in few words what happened here?", at: { ...at, selected }, spoken: true });
  assert.equal(created.status, 201);
  await until(() => settled(received, (created.body as { id: string }).id));
  assert.deepEqual(asked[0]?.question, { text: "Explain in few words what happened here?", at: { ...at, selected }, spoken: true });
  const noted = await call("POST", "/api/recaps/abcd1234/changes", { text: "Show the old status too", at: { ...at, selected } });
  assert.equal(noted.status, 201);
  assert.deepEqual((noted.body as ChangeRequest).at.selected, selected);
  const unknown = { ...selected, id: "orders#r2.status", label: "orders row 2, status" };
  const refused = await call("POST", "/api/recaps/abcd1234/questions", { text: "And this?", at: { ...at, selected: unknown } });
  assert.equal(refused.status, 400);
  assert.deepEqual(refused.body, { error: '"orders row 2, status" is not in the picture at this moment of the show. Pick it again in the picture, or ask without it.' });
  assert.equal((await call("POST", "/api/recaps/abcd1234/changes", { text: "And this", at: { ...at, selected: unknown } })).status, 400);
});

test("the next question carries the answered ones before it, and the stream replays them on open", async () => {
  let turn = 0;
  const { backend, asked, call } = setup(() => {
    turn++;
    return streamed([sse([{ event: "answer", data: { delta: `Answer ${turn}` } }, { event: "done", data: { answer: `Answer ${turn}` } }])]);
  });
  const { received } = await listen(backend, "abcd1234");
  const first = (await call("POST", "/api/recaps/abcd1234/questions", { text: "First?", at })).body as { id: string };
  await until(() => settled(received, first.id));
  const second = (await call("POST", "/api/recaps/abcd1234/questions", { text: "Second?", at: { ...at, time: 100, pointIndex: 0, beatIndex: 0, snapshotId: null, url: null } })).body as { id: string };
  await until(() => settled(received, second.id));
  assert.deepEqual(asked[1]?.history, [{ text: "First?", at, answer: "Answer 1" }]);
  assert.equal(asked[1]?.question.spoken, false);

  const later = await listen(backend, "abcd1234");
  await until(() => later.received.length >= 2);
  assert.deepEqual(
    later.received.map((item) => [item.event, (item.data as Question).text, (item.data as Question).status]),
    [
      ["question", "First?", "done"],
      ["question", "Second?", "done"],
    ],
  );
});

test("each question carries the current list of changes, and the answer's edits and removals are applied to it", async () => {
  let edits: { event: string; data: unknown }[] = [];
  const { backend, asked, call, recap } = setup(() => streamed([sse([...edits, { event: "answer", data: { delta: "Done." } }, { event: "done", data: { answer: "Done." } }])]));
  const { received } = await listen(backend, "abcd1234");
  const blue = (await call("POST", "/api/recaps/abcd1234/changes", { text: "Make the button blue\n\nUnderstood: The vote button turns blue", at })).body as ChangeRequest;
  const title = (await call("POST", "/api/recaps/abcd1234/changes", { text: "Bigger title", at })).body as ChangeRequest;
  const gone = (await call("POST", "/api/recaps/abcd1234/changes", { text: "Hide the footer", at })).body as ChangeRequest;
  const frozen = freeze(recap, [title], new Set(), { mode: COLLECT_MODE, summary: COLLECT_SUMMARY, port: 0 });
  assert.equal((await call("POST", "/api/recaps/abcd1234/changes/send", { ids: [title.id], texts: [title.text], mode: frozen.mode, prompt: frozen.prompt })).status, 202);

  edits = [
    { event: "activity", data: { kind: "edit" } },
    { event: "change", data: { id: blue.id, understood: "The vote button turns green" } },
    { event: "activity", data: { kind: "remove" } },
    { event: "change", data: { id: gone.id, removed: true } },
    { event: "change", data: { id: title.id, request: "Even bigger title" } },
    { event: "change", data: { id: "ffffffffffff", removed: true } },
  ];
  const first = (await call("POST", "/api/recaps/abcd1234/questions", { text: "Green, not blue, and drop the footer one", at })).body as { id: string };
  await until(() => settled(received, first.id));
  assert.deepEqual(asked[0]?.changes, [
    { id: blue.id, request: "Make the button blue", understood: "The vote button turns blue", status: "noted" },
    { id: title.id, request: "Bigger title", understood: "", status: "collected" },
    { id: gone.id, request: "Hide the footer", understood: "", status: "noted" },
  ]);
  const listed = (await call("GET", "/api/recaps/abcd1234/changes")).body as ChangeRequest[];
  assert.deepEqual(
    listed.map((change) => [change.id, change.text, change.status]),
    [
      [blue.id, "Make the button blue\n\nUnderstood: The vote button turns green", "noted"],
      [title.id, "Bigger title", "collected"],
    ],
  );
  const updates = received.filter((item) => item.event === "change").map((item) => item.data as ChangeUpdate);
  assert.deepEqual(updates.slice(-2).map((update) => [update.id, update.removed === true]), [
    [blue.id, false],
    [gone.id, true],
  ]);
  assert.deepEqual(received.filter((item) => item.event === "activity").map((item) => (item.data as { kind: string }).kind), ["edit", "remove"]);

  edits = [];
  const second = (await call("POST", "/api/recaps/abcd1234/questions", { text: "What is in my list?", at })).body as { id: string };
  await until(() => settled(received, second.id));
  assert.deepEqual(asked[1]?.changes.map((change) => [change.id, change.understood]), [
    [blue.id, "The vote button turns green"],
    [title.id, ""],
  ]);
});

test("a failed answer settles the question as failed with a short error", async () => {
  const replies: AskReply[] = [
    () => jsonResponse(503, { error: "Questions cannot be answered on this page right now." }),
    () => streamed([sse([{ event: "answer", data: { delta: "Half" } }, { event: "error", data: { error: "The answer could not be finished." } }])]),
    () => streamed([sse([{ event: "answer", data: { delta: "Cut" } }])]),
    () => streamed([sse([{ event: "done", data: { answer: "" } }])]),
    () => {
      throw new TypeError("Failed to fetch");
    },
  ];
  let next = 0;
  const { backend, call } = setup((body) => (replies[next++] ?? replies[0] ?? (() => jsonResponse(500, {})))(body));
  const { received } = await listen(backend, "abcd1234");
  const errors: (string | null)[] = [];
  for (let index = 0; index < replies.length; index++) {
    const { id } = (await call("POST", "/api/recaps/abcd1234/questions", { text: `Question ${index}?`, at })).body as { id: string };
    await until(() => settled(received, id));
    const last = questionsOf(received).filter((question) => question.id === id).at(-1);
    assert.equal(last?.status, "failed");
    errors.push(last?.error ?? null);
  }
  assert.deepEqual(errors, ["Questions cannot be answered on this page right now.", "The answer could not be finished.", CUT_SHORT, NO_ANSWER, UNREACHABLE]);
});

test("questions are checked like the server checks them and queue up to eight waiting", async () => {
  let release: (response: Response) => void = () => {};
  let first = true;
  const { backend, call } = setup(() => {
    if (!first) return jsonResponse(503, { error: "off" });
    first = false;
    return new Promise<Response>((resolve) => {
      release = resolve;
    });
  });
  const { received } = await listen(backend, "abcd1234");
  assert.equal((await call("POST", "/api/recaps/abcd1234/questions", { text: "", at })).status, 400);
  assert.equal((await call("POST", "/api/recaps/abcd1234/questions", { text: "Why?", at: { ...at, pointIndex: 9 } })).status, 400);
  assert.equal((await call("POST", "/api/recaps/abcd1234/questions", { text: "x".repeat(2001), at })).status, 400);
  assert.equal((await call("POST", "/api/recaps/abcd1234/questions", "{", "text/plain")).status, 415);
  assert.equal((await call("POST", "/api/recaps/abcd1234/questions", "{")).status, 400);
  assert.equal((await call("POST", "/api/recaps/abcd1234/questions", { text: "x".repeat(70_000), at })).status, 413);
  assert.equal((await call("POST", "/api/recaps/ffff0000/questions", { text: "Why?", at })).status, 404);

  const answering = (await call("POST", "/api/recaps/abcd1234/questions", { text: "Held?", at })).body as { id: string };
  await until(() => questionsOf(received).some((question) => question.id === answering.id && question.status === "answering"));
  for (let index = 0; index < 8; index++) assert.equal((await call("POST", "/api/recaps/abcd1234/questions", { text: `Waiting ${index}?`, at })).status, 201);
  const refused = await call("POST", "/api/recaps/abcd1234/questions", { text: "One too many?", at });
  assert.equal(refused.status, 429);
  assert.deepEqual(refused.body, { error: "8 questions are already waiting. Ask again when one of them is answered." });
  release(streamed([sse([{ event: "done", data: { answer: "Held." } }])]));
  await until(() => questionsOf(received).filter((question) => question.status === "done" || question.status === "failed").length === 9);
});

test("a spoken question silences the speech of the answer before it", async () => {
  const audio = Buffer.from("x").toString("base64");
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let turn = 0;
  const { backend, call } = setup(async () => {
    turn++;
    if (turn > 1) return streamed([sse([{ event: "answer", data: { delta: "Two." } }, { event: "done", data: { answer: "Two." } }])]);
    const encoder = new TextEncoder();
    return new Response(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode(sse([{ event: "answer", data: { delta: "One." } }])));
          await held;
          controller.enqueue(encoder.encode(sse([{ event: "speech", data: { index: 0, text: "One.", durationMs: 500, words: [], audio } }, { event: "done", data: { answer: "One." } }])));
          controller.close();
        },
      }),
      { status: 200 },
    );
  });
  const { received } = await listen(backend, "abcd1234");
  const one = (await call("POST", "/api/recaps/abcd1234/questions", { text: "One?", at, spoken: true })).body as { id: string };
  await until(() => received.some((item) => item.event === "answer"));
  const two = (await call("POST", "/api/recaps/abcd1234/questions", { text: "Two?", at, spoken: true })).body as { id: string };
  release();
  await until(() => settled(received, two.id));
  assert.equal(received.filter((item) => item.event === "speech").length, 0);
  assert.deepEqual(questionsOf(received).filter((question) => question.id === one.id).at(-1)?.speech, []);
});

test("change requests stay in the page and Send marks them as sent to the recapp team", async () => {
  const { backend, recap, call } = setup(() => jsonResponse(503, {}));
  const { received } = await listen(backend, "abcd1234");
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/changes/permissions")).body, { mode: COLLECT_MODE, summary: COLLECT_SUMMARY, port: 0 });

  const noted = await call("POST", "/api/recaps/abcd1234/changes", { text: "  Make the button blue  ", at: { ...at, snapshotId: 0 } });
  assert.equal(noted.status, 201);
  const first = noted.body as ChangeRequest;
  assert.equal(first.text, "Make the button blue");
  assert.equal(first.picture, "0000.png");
  assert.equal(first.questionId, null);
  const plain = (await call("POST", "/api/recaps/abcd1234/changes", { text: "Say less", at: { ...at, snapshotId: null, url: null } })).body as ChangeRequest;
  assert.equal(plain.picture, null);
  assert.equal((await call("POST", "/api/recaps/abcd1234/changes", { text: " ", at })).status, 400);

  const edited = await call("PATCH", `/api/recaps/abcd1234/changes/${plain.id}`, { text: "Say much less" });
  assert.equal(edited.status, 200);
  assert.equal((edited.body as ChangeRequest).text, "Say much less");
  assert.equal((await call("DELETE", `/api/recaps/abcd1234/changes/${plain.id}`)).status, 204);
  assert.equal((await call("DELETE", `/api/recaps/abcd1234/changes/${plain.id}`)).status, 404);

  const listed = (await call("GET", "/api/recaps/abcd1234/changes")).body as ChangeRequest[];
  const frozen = freeze(recap, listed, new Set(), { mode: COLLECT_MODE, summary: COLLECT_SUMMARY, port: 0 });
  const body = { ids: frozen.items.map((item) => item.id), texts: frozen.items.map((item) => item.text), mode: frozen.mode, prompt: frozen.prompt };
  const stale = await call("POST", "/api/recaps/abcd1234/changes/send", { ...body, prompt: "Something else" });
  assert.equal(stale.status, 409);
  assert.equal((stale.body as { prompt: string }).prompt, frozen.prompt);
  const wrongMode = await call("POST", "/api/recaps/abcd1234/changes/send", { ...body, mode: "acceptEdits" });
  assert.equal(wrongMode.status, 409);
  assert.equal((wrongMode.body as { mode: string }).mode, COLLECT_MODE);

  const sent = await call("POST", "/api/recaps/abcd1234/changes/send", body);
  assert.equal(sent.status, 202);
  assert.match((sent.body as { runId: string }).runId, /^\d{8}T\d{6}Z-abcd1234-[a-f0-9]{6}$/);
  const again = await call("POST", "/api/recaps/abcd1234/changes/send", body);
  assert.equal(again.status, 409);
  assert.deepEqual((again.body as { changed: unknown }).changed, [{ id: first.id, reason: "sent", text: "Make the button blue" }]);
  assert.equal((await call("PATCH", `/api/recaps/abcd1234/changes/${first.id}`, { text: "Too late" })).status, 409);

  const recapped = await call("POST", "/api/recaps/abcd1234/changes/recap", {});
  assert.equal(recapped.status, 409);
  assert.equal(typeof (recapped.body as { error: unknown }).error, "string");

  await until(() => received.filter((item) => item.event === "change").length === 5);
  const updates = received.filter((item) => item.event === "change").map((item) => item.data as ChangeUpdate);
  assert.deepEqual(
    updates.map((update) => [update.id === first.id ? "first" : "plain", update.status, update.removed === true]),
    [
      ["first", "noted", false],
      ["plain", "noted", false],
      ["plain", "noted", false],
      ["plain", "noted", true],
      ["first", "collected", false],
    ],
  );
  const collected = updates.at(-1);
  assert.equal(collected?.status, "collected");
  assert.equal(collected?.result, COLLECTED_RESULT);
  assert.equal(received.some((item) => item.event === "work" || item.event === "workdone"), false);

  const later = await listen(backend, "abcd1234");
  await until(() => later.received.length >= 1);
  assert.deepEqual(later.received.map((item) => [item.event, (item.data as ChangeRequest).status]), [["change", "collected"]]);
});

test("the agent's own lines are answered from the files the build carries: every line about the visuals, and one line by what was opened or picked", async () => {
  const recap = sampleRecap("abcd1234");
  const point = recap.presentation?.points[1];
  assert.ok(point);
  point.scene = { visual: { template: "flow", data: { nodes: [{ id: "board", label: "Idea board" }, { id: "api", label: "Votes API", inside: { nodes: [{ id: "limit", label: "Rate limit" }] } }] }, steps: [{}] }, stepMs: [800] };
  const { call } = setup(() => jsonResponse(503, {}), recap);
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/voice/guide")).body, { lines: OWN_LINES.guide });
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=board")).body, { line: OWN_LINES.guide[0] });
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&open=api")).body, { line: OWN_LINES.guide[1] });
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=limit")).body, { line: null });
  assert.equal((await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=nowhere")).status, 400);
  assert.equal((await call("GET", "/api/recaps/abcd1234/voice/guide?point=x")).status, 400);
  assert.equal((await call("GET", "/api/recaps/abcd1234/voice/thinking")).status, 404);
});

test("a picked cell, row, column or table of a table visual gets its own line, as any other element does", async () => {
  const recap = sampleRecap("abcd1234");
  const point = recap.presentation?.points[1];
  assert.ok(point);
  const data = { tables: [{ id: "requests", label: "Requests", columns: [{ id: "asked", label: "Asked" }, { id: "status", label: "Status" }], rows: [{ id: "first", asked: "Board", status: "Done" }] }] };
  point.scene = { visual: { template: "table", data, steps: [{ apply: [{ table: "requests", insert: { id: "second", asked: "Limit", status: "Open" } }] }] }, stepMs: [800] };
  const { call } = setup(() => jsonResponse(503, {}), recap);
  assert.deepEqual(await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=requests%23second.status"), { status: 200, body: { line: OWN_LINES.guide[2] } });
  assert.deepEqual(await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=requests.status"), { status: 200, body: { line: OWN_LINES.guide[3] } });
  assert.deepEqual(await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=requests%23first"), { status: 200, body: { line: null } });
  assert.equal((await call("GET", "/api/recaps/abcd1234/voice/guide?point=1&pick=requests%23third")).status, 400);
});

test("the rest of the player's calls are answered from the static files", async () => {
  const { backend, recap, transcribed, call } = setup(() => jsonResponse(503, {}));
  const loaded = await call("GET", "/api/recaps/abcd1234");
  assert.equal(loaded.status, 200);
  assert.deepEqual(loaded.body, { ...recap, status: "ready" });
  assert.equal((await call("GET", "/api/recaps/ffff0000")).status, 404);
  assert.deepEqual((await call("GET", "/api/recaps/ffff0000")).body, { error: "No such recap" });
  assert.deepEqual((await call("GET", "/api/embed")).body, { origins: [] });
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/voice")).body, { provider: "elevenlabs", speak: true, transcribe: true });
  assert.deepEqual((await call("GET", "/api/recaps/abcd1234/voice/bridge")).body, { lines: [{ file: "line.mp3", durationMs: 900, text: "Okay, back to the demo." }] });
  assert.deepEqual((await call("POST", "/api/recaps/abcd1234/questions/0123456789ab/pointed", { call: 1, state: "pointed", applied: [], skipped: [] })).body, { ok: true });
  assert.equal((await call("GET", "/api/recaps")).status, 404);

  const recording = await backend.handle(new Request(`${ORIGIN}/api/recaps/abcd1234/voice/transcribe`, { method: "POST", headers: { "content-type": "audio/wav" }, body: new Uint8Array([1, 2, 3]) }));
  assert.equal(recording.status, 200);
  assert.deepEqual(await recording.json(), { text: "What is this?", language: "en" });
  assert.deepEqual(transcribed, [{ url: "/api/transcribe?recap=abcd1234", type: "audio/wav", bytes: [1, 2, 3] }]);

  assert.equal(backend.serves(new URL(`${ORIGIN}/api/recaps/abcd1234`)), true);
  assert.equal(backend.serves(new URL(`${ORIGIN}/api/ask`)), false);
  assert.equal(backend.serves(new URL(`${ORIGIN}/api/transcribe?recap=abcd1234`)), false);
  assert.equal(backend.serves(new URL(`${ORIGIN}/demo/data/abcd1234/recap.json`)), false);

  const missing = new backend.EventSource(`${ORIGIN}/api/recaps/ffff0000/events`);
  let failed = false;
  missing.onerror = () => {
    failed = true;
  };
  await until(() => failed);
  assert.equal(missing.readyState, 2);
});

test("the live page of a landing with its product is always awake in a frame on the landing's own origin", async () => {
  const { call } = setup(() => jsonResponse(503, {}), sampleRecap("abcd1234"), "/product");
  const status = { state: "ready", error: null, embed: { path: "/product" } };
  assert.deepEqual(await call("GET", "/api/recaps/abcd1234/live"), { status: 200, body: status });
  for (const action of ["wake", "keep", "sleep"]) assert.deepEqual(await call("POST", `/api/recaps/abcd1234/live/${action}`), { status: 200, body: status });
  assert.deepEqual(await call("POST", "/api/recaps/abcd1234/live/reset"), { status: 200, body: { note: null, status } });
  assert.equal((await call("GET", "/api/recaps/abcd1234/live/wake")).status, 405);
  assert.equal((await call("POST", "/api/recaps/abcd1234/live/frame")).status, 404);
  assert.equal((await call("GET", "/api/recaps/ffff0000/live")).status, 404);
});

test("a landing without its product has no live page", async () => {
  const { call } = setup(() => jsonResponse(503, {}));
  assert.equal((await call("GET", "/api/recaps/abcd1234/live")).status, 404);
  assert.equal((await call("POST", "/api/recaps/abcd1234/live/wake")).status, 404);
});

test("the installed fetch answers the player's API and passes everything else to the page's own fetch", async () => {
  const passed: string[] = [];
  const page: StaticPage = {
    fetch: async (input) => {
      passed.push(String(input));
      return jsonResponse(404, { error: "Not here" });
    },
    EventSource: null,
    location: { href: `${ORIGIN}/r/abcd1234?embed=landing`, origin: ORIGIN },
  };
  installStaticBackend(page, "/demo/");
  assert.deepEqual(await (await page.fetch("/api/embed")).json(), { origins: [] });
  await page.fetch("/api/ask", { method: "POST" });
  await page.fetch("/demo/lib/visuals.js");
  await page.fetch("https://elsewhere.test/api/embed");
  assert.deepEqual(passed, ["/api/ask", "/demo/lib/visuals.js", "https://elsewhere.test/api/embed"]);
  assert.equal(typeof page.EventSource, "function");
});

const STATUS_LIST = {
  box: { x: 900, y: 300, width: 200, height: 32 },
  options: [
    { value: "open", label: "Open", disabled: false, selected: true },
    { value: "pending", label: "Pending", disabled: false, selected: false },
    { value: "solved", label: "Solved", disabled: false, selected: false },
  ],
  chosen: "open",
  multiple: false,
  disabled: false,
};

function fakeFrame(fail: string | null = null) {
  const commands: FrameCommand[] = [];
  let acted = false;
  return {
    commands,
    frame: {
      usable: () => true,
      run: async (command: FrameCommand): Promise<object> => {
        commands.push(command);
        if (command.command === "act") {
          if (fail !== null) throw new Error(fail);
          acted = true;
          return { url: "/tickets/1050", title: "Ticket #1050", box: STATUS_LIST.box, quiet: true, navigating: false, chosen: null, list: STATUS_LIST, limit: { kind: "native-list", text: "The list of Status opens only under the real pointer", list: STATUS_LIST } };
        }
        return {
          url: "/product/tickets/1050",
          title: "Ticket #1050 · Hollow Oak Support",
          viewport: { width: 1280, height: 800 },
          scroll: { x: 0, y: 0 },
          aria: '- heading "Ticket #1050"\n- combobox "Status": Open',
          limit: acted ? { kind: "native-list", text: "The list of Status opens only under the real pointer", list: STATUS_LIST } : null,
        };
      },
    },
  };
}

const OPEN_STATUS = { action: "click", find: "role", role: "combobox", query: "Status", text: "Open the Status dropdown" };

function pageRequest(calls: { id: string; name: string; input: unknown }[], results: PageRequest["results"] = [], extra: Record<string, unknown>[] = []): PageRequest {
  return {
    content: [{ type: "thinking", thinking: "", signature: "c2lnbmVk" }, ...calls.map((call) => ({ type: "tool_use", ...call })), ...extra],
    calls,
    results,
  };
}

test("with the live frame, a page request runs on the frame and the answer goes on in the same question", async () => {
  const seek = { type: "tool_result" as const, tool_use_id: "toolu_2", content: "The viewer's player is now at 0:02." };
  const request = pageRequest([{ id: "toolu_1", name: "act_on_page", input: OPEN_STATUS }], [seek], [{ type: "tool_use", id: "toolu_2", name: "point_at_moment", input: { moment: "0:02" } }]);
  const { backend, asked, call } = setup(
    (body) =>
      streamed([
        body.turns === undefined
          ? sse([
              { event: "answer", data: { delta: "Opening it." } },
              { event: "activity", data: { kind: "page" } },
              { event: "page", data: request },
            ])
          : sse([
              { event: "answer", data: { delta: "\n\nThe list shows Open, Pending and Solved." } },
              { event: "done", data: { answer: "Opening it.\n\nThe list shows Open, Pending and Solved." } },
            ]),
      ]),
    sampleRecap("abcd1234"),
    "/product",
  );
  const { commands, frame } = fakeFrame();
  backend.frame.connect(frame);
  const { received } = await listen(backend, "abcd1234");
  const id = ((await call("POST", "/api/recaps/abcd1234/questions", { text: "Open the Status dropdown", at: { ...at, onPage: true } })).body as { id: string }).id;
  await until(() => settled(received, id));

  assert.equal(asked.length, 2);
  assert.equal(asked[0]?.live, true);
  assert.equal(asked[0]?.turns, undefined);
  assert.deepEqual({ ...asked[1], turns: undefined }, { ...asked[0], turns: undefined });
  assert.deepEqual(commands, [
    { command: "act", step: { text: "Open the Status dropdown", action: "click", find: "role", role: "combobox", query: "Status", value: "" }, pace: "show" },
    { command: "look" },
  ]);
  const [answerTurn, resultTurn] = asked[1]?.turns ?? [];
  assert.deepEqual(answerTurn, { role: "assistant", content: request.content });
  assert.equal(resultTurn?.role, "user");
  const [acted, seeked] = (resultTurn?.content ?? []) as { tool_use_id: string; content: string; is_error?: true }[];
  assert.deepEqual(seeked, seek);
  assert.equal(acted?.tool_use_id, "toolu_1");
  assert.equal(acted?.is_error, undefined);
  assert.match(acted?.content ?? "", /^Done: Open the Status dropdown\. The page is at \/tickets\/1050\.\n\nWhat the last action could not do: The list of Status opens only under the real pointer\. RECAPP showed the viewer the options of the list itself/);
  assert.match(acted?.content ?? "", /1\. "Open" \(value "open"\) \[chosen now\]\n2\. "Pending" \(value "pending"\)/);
  assert.match(acted?.content ?? "", /\nAddress: \/tickets\/1050\nTitle: Ticket #1050 · Hollow Oak Support\nWhat the page contains, as an accessibility tree:\n- heading "Ticket #1050"/);

  const done = questionsOf(received).at(-1);
  assert.equal(done?.status, "done");
  assert.equal(done?.answer, "Opening it.\n\nThe list shows Open, Pending and Solved.");
  assert.deepEqual(done?.actions, [{ text: "Open the Status dropdown", snapshotFile: null }]);
  assert.deepEqual(
    received.filter((item) => item.event === "answer").map((item) => (item.data as { delta: string }).delta),
    ["Opening it.", "\n\nThe list shows Open, Pending and Solved."],
  );
});

test("when the answer goes on after the live page, the next round carries the list of changes as the answer left it", async () => {
  let footer = "";
  const { backend, asked, call } = setup(
    (body) =>
      streamed([
        body.turns === undefined
          ? sse([
              { event: "change", data: { id: footer, removed: true } },
              { event: "page", data: pageRequest([{ id: "toolu_1", name: "look_at_page", input: {} }], [{ type: "tool_result", tool_use_id: "toolu_2", content: "Removed" }], [{ type: "tool_use", id: "toolu_2", name: "remove_change", input: { id: footer } }]) },
            ])
          : sse([{ event: "done", data: { answer: "Removed it." } }]),
      ]),
    sampleRecap("abcd1234"),
    "/product",
  );
  backend.frame.connect(fakeFrame().frame);
  const { received } = await listen(backend, "abcd1234");
  const kept = (await call("POST", "/api/recaps/abcd1234/changes", { text: "Bigger title", at })).body as ChangeRequest;
  footer = ((await call("POST", "/api/recaps/abcd1234/changes", { text: "Hide the footer", at })).body as ChangeRequest).id;
  const id = ((await call("POST", "/api/recaps/abcd1234/questions", { text: "Drop the footer one and look at the page", at: { ...at, onPage: true } })).body as { id: string }).id;
  await until(() => settled(received, id));
  assert.deepEqual(asked[0]?.changes.map((change) => change.id), [kept.id, footer]);
  assert.deepEqual(asked[1]?.changes.map((change) => change.id), [kept.id]);
});

test("a look at the page answers with its address, title and tree, and what the page cannot do comes back as a result, not a failure", async () => {
  const results: AskRequest["turns"][] = [];
  const { backend, asked, call } = setup(
    (body) => {
      if (body.turns !== undefined) {
        results.push(body.turns);
        return streamed([sse([{ event: "answer", data: { delta: "Here." } }, { event: "done", data: { answer: "Here." } }])]);
      }
      return streamed([
        sse([
          {
            event: "page",
            data: pageRequest([
              { id: "toolu_1", name: "look_at_page", input: {} },
              { id: "toolu_2", name: "act_on_page", input: { action: "click", text: "Click somewhere" } },
              { id: "toolu_3", name: "act_on_page", input: { action: "goto", value: "https://elsewhere.test/" } },
              { id: "toolu_4", name: "act_on_page", input: "click" },
              { id: "toolu_5", name: "act_on_page", input: { ...OPEN_STATUS, action: "select", value: "Pending" } },
            ]),
          },
        ]),
      ]);
    },
    sampleRecap("abcd1234"),
    "/product",
  );
  const { commands, frame } = fakeFrame("The page did not answer");
  backend.frame.connect(frame);
  const { received } = await listen(backend, "abcd1234");
  const id = ((await call("POST", "/api/recaps/abcd1234/questions", { text: "What does it show?", at })).body as { id: string }).id;
  await until(() => settled(received, id));
  assert.equal(asked.length, 2);
  const turn = results[0]?.[1]?.content as { tool_use_id: string; content: string; is_error?: true }[];
  assert.deepEqual(
    turn.map((result) => [result.tool_use_id, result.is_error ?? false]),
    [
      ["toolu_1", false],
      ["toolu_2", true],
      ["toolu_3", true],
      ["toolu_4", true],
      ["toolu_5", true],
    ],
  );
  assert.equal(turn[0]?.content, 'Address: /tickets/1050\nTitle: Ticket #1050 · Hollow Oak Support\nWhat the page contains, as an accessibility tree:\n- heading "Ticket #1050"\n- combobox "Status": Open');
  assert.equal(turn[1]?.content, 'A "click" needs "find" to say how to find the element');
  assert.match(turn[2]?.content ?? "", /^A "goto" opens a path on the product/);
  assert.equal(turn[3]?.content, JSON.stringify({ INVALID_JSON: '"click"' }));
  assert.match(turn[4]?.content ?? "", /^The action "Open the Status dropdown" did not work: The page did not answer\n\nAddress: \/tickets\/1050/);
  assert.deepEqual(
    commands.map((command) => command.command),
    ["look", "act", "look"],
  );
  assert.deepEqual(questionsOf(received).at(-1)?.actions, []);
});

test("without a usable frame the question is not marked live, and a page request gets errors as its results", async () => {
  const { backend, asked, call } = setup(
    (body) =>
      streamed([
        sse(
          body.turns === undefined
            ? [{ event: "page", data: pageRequest([{ id: "toolu_1", name: "look_at_page", input: {} }]) }]
            : [
                { event: "answer", data: { delta: "I could not see it." } },
                { event: "done", data: { answer: "I could not see it." } },
              ],
        ),
      ]),
    sampleRecap("abcd1234"),
    "/product",
  );
  const leave = backend.frame.connect({ usable: () => false, run: async () => ({}) });
  const { received } = await listen(backend, "abcd1234");
  const id = ((await call("POST", "/api/recaps/abcd1234/questions", { text: "What is on the page?", at })).body as { id: string }).id;
  await until(() => settled(received, id));
  leave();
  assert.equal(asked[0]?.live, undefined);
  assert.deepEqual(asked[1]?.turns?.[1], { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "The live page is not available.", is_error: true }] });
  assert.equal(backend.frame.current(), null);
});

test("a question stops after its rounds on the live page run out", async () => {
  const { backend, asked, call } = setup(() => streamed([sse([{ event: "page", data: pageRequest([{ id: "toolu_1", name: "look_at_page", input: {} }]) }])]), sampleRecap("abcd1234"), "/product");
  backend.frame.connect(fakeFrame().frame);
  const { received } = await listen(backend, "abcd1234");
  const id = ((await call("POST", "/api/recaps/abcd1234/questions", { text: "Look again and again", at })).body as { id: string }).id;
  await until(() => settled(received, id));
  const failed = questionsOf(received).at(-1);
  assert.equal(failed?.status, "failed");
  assert.equal(failed?.error, TOO_MANY_STEPS);
  assert.equal(asked.length, ASK_ROUNDS + 1);
  assert.equal(asked.at(-1)?.turns?.length, ASK_ROUNDS * 2);
});

test("a landing without its product never marks a question live", async () => {
  const { backend, asked, call } = setup(() => streamed([sse([{ event: "answer", data: { delta: "No." } }, { event: "done", data: { answer: "No." } }])]));
  backend.frame.connect(fakeFrame().frame);
  const { received } = await listen(backend, "abcd1234");
  const id = ((await call("POST", "/api/recaps/abcd1234/questions", { text: "Open it", at })).body as { id: string }).id;
  await until(() => settled(received, id));
  assert.equal(asked[0]?.live, undefined);
});
