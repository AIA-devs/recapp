import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Access } from "../access.js";
import type { AgentAdapter, AskOptions, AskResult, SessionRef, StreamOptions, StreamResult } from "../agents/types.js";
import { SseReader } from "../ask/events.js";
import { ENDPOINT_VARIABLE, TOKEN_VARIABLE } from "../ask/mcp.js";
import { askRoutes } from "../ask/routes.js";
import type { LivePageSource } from "../ask/service.js";
import { FakeLivePage, sampleRecap } from "../ask/testing.js";
import type { Moment, Question } from "../ask/types.js";
import type { Recap, RecapOptions } from "../recap.js";
import { CHANGES_FILE, STOPPED } from "./book.js";
import { changeRoutes, CONFIRM_HERE } from "./routes.js";
import type { ChangeRequest } from "./types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };
const SNAPSHOT = Buffer.from("snapshot one");
const KEY = "c".repeat(64);

interface StreamCall {
  prompt: string;
  options: StreamOptions;
  started: number;
  ended: number;
}

type Script = (prompt: string, options: StreamOptions, adapter: FakeAdapter) => Promise<void>;

async function callTool(options: StreamOptions, name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
  const response = await fetch(options.env?.[ENDPOINT_VARIABLE] ?? "", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${options.env?.[TOKEN_VARIABLE] ?? ""}` },
    body: JSON.stringify({ name, arguments: args }),
  });
  return (await response.json()) as { text: string; isError: boolean };
}

const noting =
  (request: string, understood: string): Script =>
  async (_prompt, options) => {
    const result = await callTool(options, "record_change", { request, understood });
    options.onText(result.isError ? `Could not note it: ${result.text}` : "I noted it. It is carried out once you send your list.");
  };

class FakeAdapter implements AgentAdapter {
  readonly name = "claude-code";
  readonly streams: StreamCall[] = [];
  readonly asks: { session: SessionRef; prompt: string; options: AskOptions | undefined }[] = [];
  answer: Script = async (_prompt, options) => options.onText("Because you asked for it.");
  work: Script = async (_prompt, options) => {
    await writeFile(join(this.project, "style.css"), ".post { background: green; }\n");
    for (const piece of ["I changed ", "the button to green ", "and opened the page."]) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      options.onText(piece);
    }
  };
  outcome: (prompt: string) => unknown = () => ({ requests: [{ number: 1, done: true, result: "The Post idea button is green; I opened the page to check." }], summary: "The button is green now." });

  constructor(readonly project: string) {}

  detect() {
    return null;
  }
  async userRequests() {
    return [];
  }
  async waitUntilIdle() {
    return true;
  }
  async ask<T>(session: SessionRef, prompt: string, _schema: object, options?: AskOptions): Promise<AskResult<T>> {
    this.asks.push({ session, prompt, options });
    return { data: this.outcome(prompt) as T, copyId: "outcome-fork", durationMs: 1 };
  }
  async stream(_session: SessionRef, prompt: string, options: StreamOptions): Promise<StreamResult> {
    const call: StreamCall = { prompt, options, started: Date.now(), ended: 0 };
    this.streams.push(call);
    options.onSpawn?.(process.pid);
    await (options.work ? this.work : this.answer)(prompt, options, this);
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

interface Setup {
  root?: string;
  livePage?: LivePageSource;
  remote?: boolean;
}

async function setup(options: Setup = {}) {
  const root = options.root ?? (await mkdtemp(join(tmpdir(), "recapp-changes-")));
  roots.push(root);
  const project = join(root, "project");
  await mkdir(project, { recursive: true });
  await writeFile(join(project, "style.css"), ".post { background: purple; }\n");
  const recap = sampleRecap("abcd1234", project);
  await mkdir(join(root, "recaps", recap.id, "snapshots"), { recursive: true });
  await writeFile(join(root, "recaps", recap.id, "snapshots", "0001.png"), SNAPSHOT);
  const recaps = new Map<string, Recap>([[recap.id, recap]]);
  const store = {
    get: (id: string) => recaps.get(id) ?? null,
    dirFor: (id: string) => join(root, "recaps", id),
    save: async () => {},
    list: () => [...recaps.values()],
  };
  const adapter = new FakeAdapter(project);
  const started: { session: SessionRef; options: RecapOptions }[] = [];
  let handlers: ((req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse) => Promise<boolean>)[] = [];
  const server = createServer(async (req, res) => {
    for (const handler of handlers) if (await handler(req, res)) return;
    res.writeHead(404);
    res.end();
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  const ask = askRoutes({ store, host: "127.0.0.1", port, adapterFor: () => adapter, livePage: options.livePage, cli: "/opt/recapp/cli.js" });
  const changes = changeRoutes({
    store,
    ask,
    access: new Access({ key: KEY, listenHost: "127.0.0.1", port }),
    baseUrl: `http://localhost:${port}`,
    adapterFor: () => adapter,
    livePage: options.livePage,
    remoteChanges: () => options.remote === true,
    startRecap: async (session, recapOptions) => {
      started.push({ session, options: recapOptions });
      const made = sampleRecap(`ffff000${started.length}`, session.cwd);
      recaps.set(made.id, made);
      return made;
    },
  });
  handlers = [ask, changes];
  const base = `http://127.0.0.1:${port}/api/recaps/${recap.id}`;
  const json = async (path: string, method: string, body?: unknown, headers: Record<string, string> = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: body === undefined ? headers : { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text === "" ? null : (JSON.parse(text) as any) };
  };
  const list = async () => (await json("/changes", "GET")).body as ChangeRequest[];
  const askQuestion = async (text: string) => (await json("/questions", "POST", { text, at })).body.id as string;

  const events = async () => {
    const controller = new AbortController();
    const response = await fetch(`${base}/events`, { signal: controller.signal });
    const frames: { event: string; data: any; at: number }[] = [];
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    const sse = new SseReader();
    void (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return;
          for (const frame of sse.push(value)) frames.push({ event: frame.event, data: JSON.parse(frame.data), at: Date.now() });
        }
      } catch {}
    })();
    const until = async (check: () => boolean, ms = 5000) => {
      const deadline = Date.now() + ms;
      while (!check()) {
        if (Date.now() > deadline) throw new Error(`Timed out; events so far: ${JSON.stringify(frames.map((frame) => [frame.event, frame.data.status ?? ""]))}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    };
    return { frames, until, close: () => controller.abort() };
  };

  const answered = async (stream: Awaited<ReturnType<typeof events>>, id: string) =>
    stream.until(() => stream.frames.some((frame) => frame.event === "question" && frame.data.id === id && (frame.data.status === "done" || frame.data.status === "failed")));
  const projectState = async () => {
    const files = (await readdir(project)).sort();
    return Promise.all(files.map(async (file) => `${file}:${await readFile(join(project, file), "utf8")}`));
  };

  return { root, project, recap, recaps, adapter, ask, changes, json, list, askQuestion, events, answered, projectState, started, base, port };
}

test("notes a change the copy records while it answers, with the moment and the picture on screen", async () => {
  const { adapter, askQuestion, events, answered, list, root, ask, base } = await setup();
  adapter.answer = noting("Can the Post idea button be green instead of purple?", "Give the Post idea button a green background instead of the purple accent.");
  const stream = await events();
  const id = await askQuestion("Can the Post idea button be green instead of purple?");
  await answered(stream, id);
  await ask.service.idle("abcd1234");

  const [change] = await list();
  assert.ok(change);
  assert.match(change.id, /^[a-f0-9]{12}$/);
  assert.equal(change.text, "Can the Post idea button be green instead of purple?\n\nUnderstood: Give the Post idea button a green background instead of the purple accent.");
  assert.deepEqual(change.at, at);
  assert.equal(change.questionId, id);
  assert.equal(change.status, "noted");
  assert.equal(change.result, null);
  assert.equal(change.picture, `${change.id}-00.png`);
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", change.picture ?? "")), SNAPSHOT);
  const served = await fetch(`${base}/answers/${change.picture}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), SNAPSHOT);

  const noted = stream.frames.filter((frame) => frame.event === "change");
  assert.equal(noted.length, 1);
  assert.deepEqual(noted[0]?.data, change);
  const done = stream.frames.find((frame) => frame.event === "question" && frame.data.id === id && frame.data.status === "done")?.data as Question;
  assert.match(done.answer, /I noted it/);
  const call = adapter.streams[0];
  assert.ok(call && !call.options.work);
  assert.ok(call.options.allowedTools?.includes("mcp__recapp__record_change"));
  assert.match(call.prompt, /Call record_change once for each change/);
  stream.close();

  const replay = await events();
  await replay.until(() => replay.frames.some((frame) => frame.event === "change"));
  assert.deepEqual(
    replay.frames.map((frame) => frame.event),
    ["question", "change"],
  );
  replay.close();
});

test("takes the live page's picture when there is a live page, and the snapshot otherwise", async () => {
  const live = new FakeLivePage();
  const { adapter, askQuestion, events, answered, list, root } = await setup({ livePage: () => live });
  adapter.answer = noting("Green button", "The Post idea button turns green.");
  const stream = await events();
  await answered(stream, await askQuestion("Make it green"));
  live.current = { ...live.current, state: "asleep" };
  await answered(stream, await askQuestion("And the title bigger"));
  stream.close();
  const [first, second] = await list();
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", first?.picture ?? "")), Buffer.from("picture 0"));
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", second?.picture ?? "")), SNAPSHOT);
});

test("a change is added by hand, edited while it is noted, and removed", async () => {
  const { json, list, events, base } = await setup();
  const stream = await events();
  const added = await json("/changes", "POST", { text: "  The title could be bigger \n\n\n\nplease ", at: { ...at, snapshotId: null } });
  assert.equal(added.status, 201);
  const change = added.body as ChangeRequest;
  assert.equal(change.text, "The title could be bigger\n\nplease");
  assert.equal(change.questionId, null);
  assert.equal(change.picture, null);
  assert.equal(change.at.url, null);

  const edited = await json(`/changes/${change.id}`, "PATCH", { text: "Make the title bigger" });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.text, "Make the title bigger");
  assert.equal((await list())[0]?.text, "Make the title bigger");

  assert.equal((await json("/changes", "POST", { text: "  ", at })).status, 400);
  assert.equal((await json("/changes", "POST", { text: "x", at: { ...at, pointIndex: 9 } })).status, 400);
  assert.equal((await json("/changes", "POST", { text: "x".repeat(4001), at })).status, 400);
  assert.equal((await json(`/changes/${change.id}`, "PATCH", { text: "" })).status, 400);
  assert.equal((await json("/changes/aaaaaaaaaaaa", "PATCH", { text: "x" })).status, 404);
  assert.equal((await json("/changes", "POST", { text: "x", at }, { origin: "http://evil.example" })).status, 403);

  const removed = await fetch(`${base}/changes/${change.id}`, { method: "DELETE" });
  assert.equal(removed.status, 204);
  assert.deepEqual(await list(), []);
  await stream.until(() => stream.frames.some((frame) => frame.event === "change" && frame.data.removed === true));
  assert.deepEqual(
    stream.frames.filter((frame) => frame.event === "change").map((frame) => [frame.data.text, frame.data.removed ?? false]),
    [
      ["The title could be bigger\n\nplease", false],
      ["Make the title bigger", false],
      ["Make the title bigger", true],
    ],
  );
  stream.close();
});

test("nothing in the project changes before the person confirms, and the work changes it after", async () => {
  const { adapter, askQuestion, events, answered, list, json, projectState, ask, base } = await setup();
  const before = await projectState();
  adapter.answer = noting("Post idea in green", "The Post idea button gets a green background.");
  const stream = await events();
  await answered(stream, await askQuestion("Could the Post idea button be green?"));
  const byHand = (await json("/changes", "POST", { text: "Also a smaller footer", at })).body as ChangeRequest;
  await json(`/changes/${byHand.id}`, "PATCH", { text: "Also a slightly smaller footer" });
  await fetch(`${base}/changes/${byHand.id}`, { method: "DELETE" });
  const [noted] = await list();
  assert.ok(noted);
  const refused = await json("/changes/send", "POST", { ids: [noted.id] }, { "x-forwarded-for": "203.0.113.9" });
  assert.equal(refused.status, 403);
  await ask.service.idle("abcd1234");

  assert.deepEqual(await projectState(), before);
  assert.equal(adapter.streams.length, 1);
  assert.ok(adapter.streams.every((call) => call.options.work !== true));
  assert.equal((await list())[0]?.status, "noted");

  const sent = await json("/changes/send", "POST", { ids: [noted.id] });
  assert.equal(sent.status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.notDeepEqual(await projectState(), before);
  assert.equal(adapter.streams[1]?.options.work, true);
  stream.close();
});

test("confirming is accepted from this machine only, unless remote changes are allowed", async () => {
  for (const remote of [false, true]) {
    const { json, list, events } = await setup({ remote });
    const stream = await events();
    const change = (await json("/changes", "POST", { text: "Green button", at })).body as ChangeRequest;
    const forwarded = await json("/changes/send", "POST", { ids: [change.id] }, { "x-forwarded-for": "203.0.113.9", origin: "http://elsewhere.example" });
    assert.equal(forwarded.status, 403);
    if (!remote) assert.equal(forwarded.body.error, CONFIRM_HERE);
    const viaProxy = await json("/changes/send", "POST", { ids: [change.id] }, { via: "1.1 proxy" });
    assert.equal(viaProxy.status, remote ? 202 : 403);
    if (remote) await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
    assert.equal((await list())[0]?.status, remote ? "done" : "noted");
    if (!remote) {
      assert.equal((await json("/changes/recap", "POST", {}, { "x-forwarded-for": "203.0.113.9" })).status, 403);
      assert.equal((await json("/changes/send", "POST", { ids: [change.id] })).status, 202);
      await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
    }
    stream.close();
  }
});

test("carries out the listed requests in the copy's own session, streams the report, and closes the run", async () => {
  const { adapter, json, list, events, recap } = await setup();
  recap.copyId = "copy-after-questions";
  const stream = await events();
  const first = (await json("/changes", "POST", { text: "Make the Post idea button green", at })).body as ChangeRequest;
  const second = (await json("/changes", "POST", { text: "Keep the rest purple", at: { ...at, time: 1000, pointIndex: 0, beatIndex: 0 } })).body as ChangeRequest;
  const left = (await json("/changes", "POST", { text: "Not now", at })).body as ChangeRequest;
  adapter.outcome = () => ({
    requests: [
      { number: 1, done: true, result: "The button is green now; I opened the board." },
      { number: 2, done: false, result: "I could not check the other buttons." },
    ],
    summary: "One change is done, one could not be checked.",
  });
  const sent = await json("/changes/send", "POST", { ids: [first.id, second.id, first.id] });
  assert.equal(sent.status, 202);
  const runId = sent.body.runId as string;
  assert.match(runId, /^[a-f0-9]{8}$/);
  assert.equal((await json("/changes/send", "POST", { ids: [left.id] })).status, 409);
  assert.equal((await json(`/changes/${first.id}`, "PATCH", { text: "Too late" })).status, 409);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));

  const call = adapter.streams.find((candidate) => candidate.options.work);
  assert.ok(call);
  assert.equal(call.options.copyId, "copy-after-questions");
  assert.equal(call.options.model, "sonnet");
  assert.deepEqual(call.options.toolServers, {});
  assert.match(call.prompt, /Request 1, noted at 0:07 of the show[^\n]*\n<request number="1">\nMake the Post idea button green\n<\/request>/);
  assert.match(call.prompt, /Request 2, noted at 0:01 of the show[^\n]*\n<request number="2">\nKeep the rest purple\n<\/request>/);
  assert.ok(!call.prompt.includes("Not now"));
  const outcome = adapter.asks[0];
  assert.equal(outcome?.session.sessionId, "copy-after-questions");
  assert.equal(outcome?.options?.copyId, undefined);
  assert.match(outcome?.prompt ?? "", /from 1 to 2/);

  const mine = stream.frames.filter((frame) => frame.event !== "question");
  const statuses = (id: string) => mine.filter((frame) => frame.event === "change" && frame.data.id === id).map((frame) => frame.data.status);
  assert.deepEqual(statuses(first.id), ["noted", "sent", "working", "done"]);
  assert.deepEqual(statuses(second.id), ["noted", "sent", "working", "failed"]);
  const work = mine.filter((frame) => frame.event === "work");
  assert.deepEqual(
    work.map((frame) => frame.data),
    [
      { runId, delta: "I changed " },
      { runId, delta: "the button to green " },
      { runId, delta: "and opened the page." },
    ],
  );
  assert.deepEqual(mine[mine.length - 1], { ...mine[mine.length - 1], event: "workdone", data: { runId, ok: false, summary: "One change is done, one could not be checked." } });
  const listed = await list();
  assert.deepEqual(
    listed.map((change) => [change.status, change.result]),
    [
      ["done", "The button is green now; I opened the board."],
      ["failed", "I could not check the other buttons."],
      ["noted", null],
    ],
  );
  stream.close();

  const replay = await events();
  await replay.until(() => replay.frames.some((frame) => frame.event === "workdone"));
  assert.deepEqual(
    replay.frames.map((frame) => frame.event),
    ["change", "change", "change", "work", "workdone"],
  );
  assert.deepEqual(replay.frames[3]?.data, { runId, delta: "I changed the button to green and opened the page." });
  replay.close();
});

test("questions wait while the copy carries out changes", async () => {
  const { adapter, json, askQuestion, events, answered } = await setup();
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => (release = resolve));
  const previous = adapter.work;
  adapter.work = async (prompt, options, self) => {
    await hold;
    await previous(prompt, options, self);
  };
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  assert.equal((await json("/changes/send", "POST", { ids: [change.id] })).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "change" && frame.data.status === "working"));
  const question = await askQuestion("Is it done yet?");
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(stream.frames.some((frame) => frame.event === "question" && frame.data.id === question && frame.data.status === "answering"), false);
  release();
  await answered(stream, question);
  const workEnded = adapter.streams.find((call) => call.options.work)?.ended ?? 0;
  const answerStarted = adapter.streams.find((call) => !call.options.work)?.started ?? 0;
  assert.ok(workEnded > 0 && answerStarted >= workEnded, "the question was answered only after the work");
  stream.close();
});

test("a run that fails marks its requests failed with the reason, and they can be sent again", async () => {
  const { adapter, json, list, events } = await setup();
  adapter.work = async (_prompt, options) => {
    options.onText("I started");
    throw new Error("Claude Code did not finish the work within 1200 s");
  };
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  const runId = (await json("/changes/send", "POST", { ids: [change.id] })).body.runId as string;
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.deepEqual(stream.frames.find((frame) => frame.event === "workdone")?.data, { runId, ok: false, summary: "Claude Code did not finish the work within 1200 s" });
  assert.deepEqual(
    (await list()).map((item) => [item.status, item.result]),
    [["failed", "Claude Code did not finish the work within 1200 s"]],
  );
  assert.equal(adapter.asks.length, 0);
  assert.equal((await json("/changes/recap", "POST", {})).status, 409);
  adapter.work = async (_prompt, options) => options.onText("Done this time.");
  assert.equal((await json("/changes/send", "POST", { ids: [change.id] })).status, 202);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);
  assert.equal((await list())[0]?.status, "done");
  stream.close();
});

test("work a stopped RECAPP left behind is failed with the reason when RECAPP starts again", async () => {
  const first = await setup();
  const change = (await first.json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  const file = join(first.root, "recaps", "abcd1234", CHANGES_FILE);
  const stored = JSON.parse(await readFile(file, "utf8")) as { changes: ChangeRequest[]; runs: unknown[] };
  stored.changes[0]!.status = "working";
  stored.runs = [{ id: "0badc0de", ids: [change.id], startedAt: "2026-11-28T01:00:00.000Z", finishedAt: null, text: "I changed", ok: null, summary: null, recapId: null, running: null }];
  await writeFile(file, JSON.stringify(stored, null, 2));

  const again = await setup({ root: first.root });
  await again.changes.service.recover();
  const [failed] = await again.list();
  assert.equal(failed?.status, "failed");
  assert.equal(failed?.result, STOPPED);
  const stream = await again.events();
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.deepEqual(stream.frames.find((frame) => frame.event === "workdone")?.data, { runId: "0badc0de", ok: false, summary: "RECAPP stopped while the copy of the thread was carrying out the changes." });
  assert.equal((await again.json("/changes/send", "POST", { ids: [change.id] })).status, 202);
  stream.close();
});

test("after the work, starts a new recap of the copy's session once, and links to it", async () => {
  const { json, events, started, recap, port } = await setup();
  recap.copyId = "copy-now";
  assert.equal((await json("/changes/recap", "POST", {})).status, 409);
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  await json("/changes/send", "POST", { ids: [change.id] });
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const made = await json("/changes/recap", "POST", {});
  assert.equal(made.status, 201);
  assert.deepEqual(made.body, { id: "ffff0001", url: `http://localhost:${port}/r/ffff0001` });
  assert.deepEqual(started, [{ session: { agent: "claude-code", sessionId: "copy-now", cwd: recap.session.cwd }, options: { model: "sonnet", language: null } }]);
  const again = await json("/changes/recap", "POST", {});
  assert.equal(again.status, 200);
  assert.deepEqual(again.body, made.body);
  assert.equal(started.length, 1);
  stream.close();
});

test("refuses sends it cannot carry out", async () => {
  const { json, recap } = await setup();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  assert.equal((await json("/changes/send", "POST", { ids: [] })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: ["nope"] })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: Array.from({ length: 21 }, () => change.id) })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: ["aaaaaaaaaaaa"] })).status, 409);
  assert.equal((await json("/changes/send", "POST", { ids: [change.id] }, { origin: "http://evil.example" })).status, 403);
  recap.copyId = null;
  assert.equal((await json("/changes/send", "POST", { ids: [change.id] })).status, 409);
  assert.equal((await json("/changes/send", "GET")).status, 405);
});
