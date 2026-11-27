import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { AgentAdapter, StreamOptions, StreamResult } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { QUESTIONS_FILE, RESTARTED } from "./book.js";
import { SseReader, type SseFrame } from "./events.js";
import { FakeLivePage, sampleRecap } from "./fixtures.js";
import type { LivePageSource } from "./live.js";
import { ENDPOINT_VARIABLE, TOKEN_VARIABLE } from "./mcp.js";
import { askRoutes, loopbackHost, parseQuestion } from "./routes.js";
import type { Moment, Question } from "./types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };

interface Call {
  prompt: string;
  options: StreamOptions;
  started: number;
  ended: number;
}

type Script = (prompt: string, options: StreamOptions) => Promise<void>;

const write =
  (...pieces: string[]): Script =>
  async (_prompt, options) => {
    for (const piece of pieces) {
      await new Promise((resolve) => setTimeout(resolve, 15));
      options.onText(piece);
    }
  };

class FakeAdapter implements AgentAdapter {
  readonly name = "claude-code";
  readonly calls: Call[] = [];
  script: Script = write("Because ", "you asked ", "for it.");

  detect() {
    return null;
  }
  async userRequests() {
    return [];
  }
  async waitUntilIdle() {
    return true;
  }
  async ask<T>(): Promise<never> {
    throw new Error("not used");
  }
  async stream(_session: unknown, prompt: string, options: StreamOptions): Promise<StreamResult> {
    const call: Call = { prompt, options, started: Date.now(), ended: 0 };
    this.calls.push(call);
    await this.script(prompt, options);
    call.ended = Date.now();
    return { text: "", copyId: options.copyId, durationMs: call.ended - call.started };
  }
}

const roots: string[] = [];
const servers: Server[] = [];
after(async () => {
  for (const server of servers) server.closeAllConnections();
  servers.forEach((server) => server.close());
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function setup(options: { livePage?: LivePageSource; root?: string; recaps?: Recap[] } = {}) {
  const root = options.root ?? (await mkdtemp(join(tmpdir(), "recapp-ask-")));
  roots.push(root);
  const recaps = new Map((options.recaps ?? [sampleRecap("abcd1234", root)]).map((recap) => [recap.id, recap]));
  const store = { get: (id: string) => recaps.get(id) ?? null, dirFor: (id: string) => join(root, id) };
  const adapter = new FakeAdapter();
  let routes: ReturnType<typeof askRoutes> | null = null;
  const server = createServer((req, res) => {
    void routes?.(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  routes = askRoutes({ store, host: "127.0.0.1", port, adapterFor: () => adapter, livePage: options.livePage, cli: "/opt/recapp/cli.js" });
  const base = `http://127.0.0.1:${port}/api/recaps/abcd1234`;

  const post = (body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}/questions`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  const list = async () => (await (await fetch(`${base}/questions`)).json()) as Question[];

  const events = async () => {
    const controller = new AbortController();
    const response = await fetch(`${base}/events`, { signal: controller.signal });
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    const sse = new SseReader();
    const frames: { event: string; data: any; at: number }[] = [];
    void (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return;
          for (const frame of sse.push(value) as SseFrame[]) frames.push({ event: frame.event, data: JSON.parse(frame.data), at: Date.now() });
        }
      } catch {}
    })();
    const until = async (check: () => boolean, ms = 5000) => {
      const deadline = Date.now() + ms;
      while (!check()) {
        if (Date.now() > deadline) throw new Error(`Timed out; events so far: ${JSON.stringify(frames.map((frame) => frame.event))}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    };
    const finished = (id: string) => frames.some((frame) => frame.event === "question" && frame.data.id === id && (frame.data.status === "done" || frame.data.status === "failed"));
    return { frames, until, finished, close: () => controller.abort() };
  };

  return { root, adapter, routes: routes!, post, list, events, base, port };
}

test("answers a question as a stream and keeps it with the recap", async () => {
  const { adapter, post, list, events, root } = await setup();
  const stream = await events();
  const response = await post({ text: "  Why only one vote per idea?  ", at });
  assert.equal(response.status, 201);
  const { id } = (await response.json()) as { id: string };
  assert.match(id, /^[a-f0-9]{12}$/);
  await stream.until(() => stream.finished(id));

  const mine = stream.frames.filter((frame) => frame.data.id === id);
  assert.deepEqual(
    mine.map((frame) => (frame.event === "question" ? frame.data.status : frame.event)),
    ["waiting", "answering", "answer", "answer", "answer", "done"],
  );
  assert.deepEqual(
    mine.filter((frame) => frame.event === "answer").map((frame) => frame.data),
    [
      { id, delta: "Because " },
      { id, delta: "you asked " },
      { id, delta: "for it." },
    ],
  );
  const done = mine[mine.length - 1]?.data as Question;
  assert.equal(done.answer, "Because you asked for it.");
  assert.equal(done.text, "Why only one vote per idea?");
  assert.deepEqual(done.at, at);
  assert.equal(done.error, null);

  const stored = await list();
  assert.deepEqual(stored, [done]);
  assert.deepEqual(JSON.parse(await readFile(join(root, "abcd1234", QUESTIONS_FILE), "utf8")), [done]);

  const call = adapter.calls[0];
  assert.ok(call);
  assert.match(call.prompt, /<question>\nWhy only one vote per idea\?\n<\/question>/);
  assert.match(call.prompt, /They asked at 0:07 of the show, in point 2 of 2/);
  assert.equal(call.options.copyId, "copy-session");
  assert.equal(call.options.model, "sonnet");
  assert.deepEqual(call.options.toolServers, { recapp: { command: process.execPath, args: ["/opt/recapp/cli.js", "mcp"] } });
  assert.deepEqual(call.options.allowedTools, ["mcp__recapp__look_at_page", "mcp__recapp__act_on_page", "mcp__recapp__point_at_moment"]);
  assert.match(call.options.env?.[TOKEN_VARIABLE] ?? "", /^[a-f0-9]{64}$/);
  assert.equal(call.options.env?.[ENDPOINT_VARIABLE], `http://127.0.0.1:${(servers[servers.length - 1]?.address() as AddressInfo).port}/api/recaps/abcd1234/questions/${id}/tools`);
  stream.close();
});

test("answers one question at a time, in the order they were asked", async () => {
  const { adapter, post, events, list } = await setup();
  adapter.script = write("One ", "two ", "three.");
  const stream = await events();
  const [first, second, third] = await Promise.all(
    ["First?", "Second?", "Third?"].map(async (text, index) => {
      await new Promise((resolve) => setTimeout(resolve, index * 5));
      return ((await (await post({ text, at })).json()) as { id: string }).id;
    }),
  );
  assert.ok(first && second && third);
  await stream.until(() => [first, second, third].every((id) => stream.finished(id)));
  assert.equal(adapter.calls.length, 3);
  for (let index = 1; index < adapter.calls.length; index++) {
    assert.ok((adapter.calls[index]?.started ?? 0) >= (adapter.calls[index - 1]?.ended ?? Infinity), "an answer starts after the one before it ends");
  }
  assert.deepEqual(
    adapter.calls.map((call) => /<question>\n(.*)\n<\/question>/.exec(call.prompt)?.[1]),
    ["First?", "Second?", "Third?"],
  );
  const doneAt = (id: string) => stream.frames.find((frame) => frame.event === "question" && frame.data.id === id && frame.data.status === "done")?.at ?? Infinity;
  const firstPiece = (id: string) => stream.frames.find((frame) => frame.event === "answer" && frame.data.id === id)?.at ?? -1;
  assert.ok(firstPiece(second) >= doneAt(first));
  assert.ok(firstPiece(third) >= doneAt(second));
  assert.deepEqual(
    (await list()).map((question) => [question.text, question.status]),
    [
      ["First?", "done"],
      ["Second?", "done"],
      ["Third?", "done"],
    ],
  );
  stream.close();
});

test("lets only the answer in progress use the tools, and points the player", async () => {
  const live = new FakeLivePage();
  const { adapter, post, events } = await setup({ livePage: () => live });
  const outcomes: { status: number; body: any }[] = [];
  let endpoint = "";
  let token = "";
  const callTool = async (name: string, args: object, bearer: string) => {
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${bearer}` }, body: JSON.stringify({ name, arguments: args }) });
    outcomes.push({ status: response.status, body: await response.json() });
  };
  adapter.script = async (_prompt, options) => {
    endpoint = options.env?.[ENDPOINT_VARIABLE] ?? "";
    token = options.env?.[TOKEN_VARIABLE] ?? "";
    await callTool("point_at_moment", { moment: "0:05" }, token);
    await callTool("act_on_page", { action: "click", find: "role", role: "button", query: "Vote for Dark mode", text: "Vote for Dark mode" }, token);
    await callTool("look_at_page", {}, "0".repeat(64));
    options.onText("It counted the vote.");
  };
  const stream = await events();
  const { id } = (await (await post({ text: "What happens if I vote for Dark mode?", at })).json()) as { id: string };
  await stream.until(() => stream.finished(id));

  assert.deepEqual(outcomes[0], { status: 200, body: { text: "The viewer's player is now at 0:05.", isError: false } });
  assert.equal(outcomes[1]?.status, 200);
  assert.match(outcomes[1]?.body.text, /^Done: Vote for Dark mode\./);
  assert.deepEqual(outcomes[2], { status: 401, body: { error: "This is only for the answer in progress" } });
  assert.deepEqual(live.calls, ["status", "status", "restore 1", "act click", "look"]);

  const player = stream.frames.filter((frame) => frame.event === "player");
  assert.deepEqual(
    player.map((frame) => frame.data),
    [{ seek: 5000 }],
  );
  const updates = stream.frames.filter((frame) => frame.event === "question" && frame.data.id === id).map((frame) => [frame.data.status, frame.data.actions.length]);
  assert.deepEqual(updates, [
    ["waiting", 0],
    ["answering", 0],
    ["answering", 1],
    ["done", 1],
  ]);

  await callTool("point_at_moment", { moment: "0:01" }, token);
  assert.equal(outcomes[3]?.status, 401);
  const unauthenticated = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(unauthenticated.status, 401);
  assert.equal(stream.frames.filter((frame) => frame.event === "player").length, 1);
  stream.close();
});

test("marks a question failed when the copy cannot answer, and goes on with the next", async () => {
  const { adapter, post, events, list } = await setup();
  let calls = 0;
  adapter.script = async (_prompt, options) => {
    calls++;
    if (calls === 1) throw new Error("Claude Code exited with code 1 and no result.");
    if (calls === 2) return;
    options.onText("Fine.");
  };
  const stream = await events();
  const ids: string[] = [];
  for (const text of ["Broken?", "Silent?", "Fine?"]) ids.push(((await (await post({ text, at })).json()) as { id: string }).id);
  await stream.until(() => ids.every((id) => stream.finished(id)));
  assert.deepEqual(
    (await list()).map((question) => [question.status, question.error]),
    [
      ["failed", "Claude Code exited with code 1 and no result."],
      ["failed", "The copy of the thread gave no answer"],
      ["done", null],
    ],
  );
  stream.close();
});

test("refuses questions it cannot take", async () => {
  const notReady = { ...sampleRecap("feed0000"), timeline: null };
  const { post, base, port } = await setup({ recaps: [sampleRecap(), notReady] });
  const status = async (response: Promise<Response>) => (await response).status;
  assert.equal(await status(post({ at })), 400);
  assert.equal(await status(post({ text: "Why?", at: { ...at, pointIndex: 5 } })), 400);
  assert.equal(await status(post({ text: "Why?", at, extra: true }, { origin: "http://evil.example" })), 403);
  assert.equal(await status(post({ text: "Why?", at }, { origin: `http://127.0.0.1:${port}` })), 201);
  assert.equal(await status(fetch(`${base}/questions`, { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" })), 415);
  assert.equal(await status(fetch(base.replace("abcd1234", "00000000") + "/questions")), 404);
  assert.equal(await status(fetch(base.replace("abcd1234", "00000000") + "/events")), 404);
  const early = await fetch(base.replace("abcd1234", "feed0000") + "/questions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Why?", at }) });
  assert.equal(early.status, 409);
  assert.deepEqual(await early.json(), { error: "The recap is not ready for questions yet" });
  assert.equal(await status(fetch(`${base}/questions`, { method: "DELETE" })), 405);
  assert.equal(await status(fetch(`${base}/elsewhere`)), 404);
});

test("checks the moment against the show", () => {
  const recap = sampleRecap();
  assert.deepEqual(parseQuestion({ text: "Why?", at: { ...at, time: 7300.4 } }, recap), { text: "Why?", at });
  assert.deepEqual(parseQuestion({ text: "Why?", at: { ...at, snapshotId: null, url: null } }, recap).at, { ...at, snapshotId: null, url: null });
  const bad: [unknown, RegExp][] = [
    [{ text: "", at }, /needs a "text"/],
    [{ text: "x".repeat(4001), at }, /longer than/],
    [{ text: "Why?" }, /needs "at"/],
    [{ text: "Why?", at: { ...at, time: -1 } }, /"at.time"/],
    [{ text: "Why?", at: { ...at, time: 999_999 } }, /"at.time"/],
    [{ text: "Why?", at: { ...at, beatIndex: 3 } }, /"at.beatIndex"/],
    [{ text: "Why?", at: { ...at, snapshotId: 9 } }, /"at.snapshotId"/],
    [{ text: "Why?", at: { ...at, url: undefined } }, /"at.url"/],
  ];
  for (const [body, expected] of bad) assert.throws(() => parseQuestion(body, recap), expected);
  assert.equal(loopbackHost("0.0.0.0"), "127.0.0.1");
  assert.equal(loopbackHost("::"), "[::1]");
  assert.equal(loopbackHost("100.64.0.1"), "100.64.0.1");
  assert.equal(loopbackHost("fd7a::1"), "[fd7a::1]");
});

test("after a restart, a question cut off is failed and the waiting ones are answered", async () => {
  const root = await mkdtemp(join(tmpdir(), "recapp-ask-"));
  const question = (id: string, status: Question["status"], text: string): Question => ({
    id,
    text,
    at,
    askedAt: "2026-11-27T00:00:00.000Z",
    status,
    answer: status === "answering" ? "Half an" : "",
    actions: [],
    error: null,
  });
  await mkdir(join(root, "abcd1234"), { recursive: true });
  await writeFile(
    join(root, "abcd1234", QUESTIONS_FILE),
    JSON.stringify([question("aaaaaaaaaaaa", "answering", "Cut off?"), question("bbbbbbbbbbbb", "waiting", "Waiting?")]),
  );
  const { list, events, adapter } = await setup({ root });
  const stream = await events();
  await stream.until(() => stream.finished("bbbbbbbbbbbb"));
  const questions = await list();
  assert.deepEqual(
    questions.map((entry) => [entry.id, entry.status, entry.error, entry.answer]),
    [
      ["aaaaaaaaaaaa", "failed", RESTARTED, "Half an"],
      ["bbbbbbbbbbbb", "done", null, "Because you asked for it."],
    ],
  );
  assert.equal(adapter.calls.length, 1);
  assert.deepEqual(
    stream.frames.slice(0, 2).map((frame) => [frame.event, frame.data.id]),
    [
      ["question", "aaaaaaaaaaaa"],
      ["question", "bbbbbbbbbbbb"],
    ],
  );
  assert.equal(stream.frames[0]?.data.status, "failed");
  stream.close();
});
