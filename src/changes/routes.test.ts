import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Access } from "../access.js";
import { NEW_AGENT } from "../agents/agent-names.js";
import { DeliveryError } from "../agents/delivery.js";
import type { AgentAdapter, AskOptions, AskResult, AgentScope, Delivered, LocalAgent, PeerTurn, SessionRef, StreamOptions, StreamResult, WorkPermissions } from "../agents/types.js";
import { SseReader } from "../ask/events.js";
import { ENDPOINT_VARIABLE, TOKEN_VARIABLE } from "../ask/mcp.js";
import { askRoutes } from "../ask/routes.js";
import type { LivePageSource } from "../ask/service.js";
import { FakeLivePage, sampleRecap } from "../ask/testing.js";
import type { Moment, Question } from "../ask/types.js";
import type { Recap, RecapOptions, RecapScope } from "../recap.js";
import { CHANGES_FILE, STOPPED_QUEUED, STOPPED_RUN, STOPPED_WORKING } from "./book.js";
import type { Plan } from "./handoff.js";
import { PLAN_SCHEMA } from "./plan.js";
import { MARK_VARIABLE, markedProcesses } from "./processes.js";
import { changeRoutes, CONFIRM_HERE } from "./routes.js";
import { FEEDBACK_DIR, FEEDBACK_FILE, type Feedback } from "./collect.js";
import { COLLECT_MODE, COLLECTED_RESULT, feedbackText } from "./feedback.js";
import { freeze } from "./review.js";
import { CUT_NOTE, livePictureFits, NOT_KNOWN } from "./service.js";
import { EDITED_RESULT, noSuchChange, REMOVED_RESULT, SENT_CHANGE } from "./tool.js";
import type { ChangeRequest, WorkRun } from "./types.js";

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

const ORIGIN = "11111111-2222-3333-4444-555555555555";
const thread = (cwd: string): LocalAgent => ({ id: ORIGIN, kind: "thread", name: "Build the idea board", origin: true, status: "stopped", cwd, where: null, requests: ["Build an idea board"], holds: false, problem: null });
const peer = (cwd: string, extra: Partial<LocalAgent> = {}): LocalAgent => ({ id: "peer-session", kind: "running", name: "Style the board", origin: false, status: "idle", cwd, where: null, requests: ["Make the board look nicer"], holds: false, problem: null, ...extra });

class FakeAdapter implements AgentAdapter {
  readonly name = "claude-code";
  readonly streams: StreamCall[] = [];
  readonly asks: { session: SessionRef; prompt: string; options: AskOptions | undefined }[] = [];
  readonly plans: { session: SessionRef; prompt: string; options: AskOptions | undefined }[] = [];
  readonly scopes: AgentScope[] = [];
  readonly deliveries: { session: SessionRef; agent: LocalAgent; text: string }[] = [];
  readonly polls: { sessionId: string; msgId: string }[] = [];
  readonly order: string[] = [];
  agents: LocalAgent[];
  planner: (prompt: string) => unknown = () => new Error("Claude Code did not answer within 180 s");
  delivery: (agent: LocalAgent, text: string) => Delivered | Error = () => ({ msgId: `msg-${this.deliveries.length}` });
  turns = new Map<string, PeerTurn>();
  answer: Script = async (_prompt, options) => options.onText("Because you asked for it.");
  work: Script = async (_prompt, options) => {
    await writeFile(join(this.project, "style.css"), ".post { background: green; }\n");
    for (const piece of ["I changed ", "the button to green ", "and opened the page."]) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      options.onText(piece);
    }
  };
  outcome: (prompt: string) => unknown = () => ({ requests: [{ number: 1, done: true, result: "The Post idea button is green; I opened the page to check." }], summary: "The button is green now." });
  permissions: WorkPermissions = { mode: "auto", summary: "The copy works in auto mode, your default in Claude Code." };

  constructor(readonly project: string) {
    this.agents = [thread(project), { ...NEW_AGENT }];
  }

  detect() {
    return null;
  }
  async userRequests() {
    return [];
  }
  async waitUntilIdle() {
    return true;
  }
  async ask<T>(session: SessionRef, prompt: string, schema: object, options?: AskOptions): Promise<AskResult<T>> {
    if (schema === PLAN_SCHEMA) {
      this.plans.push({ session, prompt, options });
      const planned = this.planner(prompt);
      if (planned instanceof Error) throw planned;
      return { data: planned as T, copyId: options?.copyId ?? "copy-session", durationMs: 1 };
    }
    this.asks.push({ session, prompt, options });
    const data = this.outcome(prompt);
    if (data instanceof Error) throw data;
    return { data: data as T, copyId: "outcome-fork", durationMs: 1 };
  }
  async stream(_session: SessionRef, prompt: string, options: StreamOptions): Promise<StreamResult> {
    const call: StreamCall = { prompt, options, started: Date.now(), ended: 0 };
    this.streams.push(call);
    if (options.work) this.order.push(`work:${options.copyId}`);
    if (!options.work) options.onSpawn?.(process.pid);
    await (options.work ? this.work : this.answer)(prompt, options, this);
    call.ended = Date.now();
    return { text: "", copyId: options.copyId, durationMs: call.ended - call.started };
  }
  async workPermissions(): Promise<WorkPermissions> {
    return this.permissions;
  }
  async localAgents(scope: AgentScope): Promise<LocalAgent[]> {
    this.scopes.push(scope);
    return this.agents.map((agent) => ({ ...agent }));
  }
  async deliver(session: SessionRef, agent: LocalAgent, text: string): Promise<Delivered> {
    this.deliveries.push({ session, agent, text });
    this.order.push(`deliver:${agent.id}`);
    const delivered = this.delivery(agent, text);
    if (delivered instanceof Error) throw delivered;
    return delivered;
  }
  async peerTurn(_session: SessionRef, sessionId: string, msgId: string): Promise<PeerTurn> {
    this.polls.push({ sessionId, msgId });
    return this.turns.get(msgId) ?? { seen: false, finished: false, reply: null };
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
  collect?: boolean;
  handoffTimeoutMs?: number;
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
  const started: { session: SessionRef; options: RecapOptions; scope: RecapScope }[] = [];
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
    port,
    adapterFor: () => adapter,
    livePage: options.livePage,
    remoteChanges: () => options.remote === true,
    collect: () => options.collect === true,
    home: root,
    followMs: 10,
    handoffTimeoutMs: options.handoffTimeoutMs,
    startRecap: async (session, recapOptions, scope) => {
      started.push({ session, options: recapOptions, scope });
      await new Promise((resolve) => setTimeout(resolve, 20));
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
  const plan = async (changes: ChangeRequest[]): Promise<Plan> => {
    const planned = await json("/changes/plan", "POST", { ids: changes.map((change) => change.id) });
    return planned.status === 200 ? (planned.body as Plan) : { agents: adapter.agents, routes: [] };
  };
  const confirm = async (changes: ChangeRequest[], mode = "auto", headers: Record<string, string> = {}, prompt?: string, chosen: Map<string, string> = new Map(), planned?: Plan) => {
    const settings = (await json("/changes/permissions", "GET")).body as { mode: string; summary: string; port: number };
    const base = { ids: changes.map((change) => change.id), texts: changes.map((change) => change.text), mode };
    if (settings.mode === COLLECT_MODE) return json("/changes/send", "POST", { ...base, prompt: prompt ?? feedbackText(recap, changes) }, headers);
    const frozen = freeze(recap, changes, new Set(), settings, planned ?? (await plan(changes)), chosen);
    const routes = changes.map((change) => frozen.routes.find((route) => route.id === change.id) ?? { id: change.id, agent: chosen.get(change.id) ?? ORIGIN, brief: "" });
    return json("/changes/send", "POST", { ...base, routes, prompts: prompt === undefined ? frozen.prompts : { [ORIGIN]: prompt } }, headers);
  };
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

  const lastRun = async (): Promise<WorkRun | undefined> => {
    const stored = JSON.parse(await readFile(join(root, "recaps", recap.id, CHANGES_FILE), "utf8")) as { runs: WorkRun[] };
    return stored.runs[stored.runs.length - 1];
  };

  return { root, project, recap, recaps, adapter, ask, changes, json, list, plan, confirm, askQuestion, events, answered, projectState, started, base, port, lastRun };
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
  assert.equal(change.attempts, 0);
  assert.equal(change.uncertain, false);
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
  assert.ok(call && call.options.work === undefined);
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

test("a change the copy notes without acting takes the snapshot of the moment, even while a live page runs", async () => {
  const live = new FakeLivePage();
  const { adapter, askQuestion, events, answered, list, root } = await setup({ livePage: () => live });
  adapter.answer = noting("Green button", "The Post idea button turns green.");
  const stream = await events();
  await answered(stream, await askQuestion("Make it green"));
  live.current = { ...live.current, state: "asleep" };
  await answered(stream, await askQuestion("And the footer smaller"));
  stream.close();
  const [first, second] = await list();
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", first?.picture ?? "")), SNAPSHOT, "the live page is not known to be at the moment of the question");
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", second?.picture ?? "")), SNAPSHOT);
  assert.equal(live.calls.includes("screenshot"), false);
});

test("the copy sees the current list of changes when it changed, and edits or removes only changes not sent yet", async () => {
  const { adapter, askQuestion, events, answered, list, json, confirm, recap } = await setup({ collect: true });
  const blue = (await json("/changes", "POST", { text: "Make the button blue\n\nUnderstood: The vote button turns blue", at })).body as ChangeRequest;
  const title = (await json("/changes", "POST", { text: "Bigger title", at })).body as ChangeRequest;
  const footer = (await json("/changes", "POST", { text: "Hide the footer", at })).body as ChangeRequest;
  assert.equal((await confirm([title], COLLECT_MODE, {}, feedbackText(recap, [title]))).status, 202);
  const results: { text: string; isError: boolean }[] = [];
  adapter.answer = async (_prompt, options) => {
    results.push(await callTool(options, "edit_change", { id: blue.id, understood: "The vote button turns green" }));
    results.push(await callTool(options, "remove_change", { id: footer.id }));
    results.push(await callTool(options, "edit_change", { id: title.id, request: "Even bigger title" }));
    results.push(await callTool(options, "remove_change", { id: title.id }));
    results.push(await callTool(options, "remove_change", { id: "ffffffffffff" }));
    results.push(await callTool(options, "edit_change", { id: blue.id }));
    options.onText("Changed and removed.");
  };
  const stream = await events();
  await answered(stream, await askQuestion("Green, not blue, and drop the footer one"));
  assert.deepEqual(results, [
    { text: EDITED_RESULT, isError: false },
    { text: REMOVED_RESULT, isError: false },
    { text: SENT_CHANGE, isError: true },
    { text: SENT_CHANGE, isError: true },
    { text: noSuchChange("ffffffffffff"), isError: true },
    { text: 'Give the new "request" or the new "understood", or both', isError: true },
  ]);
  assert.deepEqual(
    (await list()).map((change) => [change.id, change.text, change.status]),
    [
      [blue.id, "Make the button blue\n\nUnderstood: The vote button turns green", "noted"],
      [title.id, "Bigger title", "collected"],
    ],
  );
  const removal = stream.frames.find((frame) => frame.event === "change" && frame.data.id === footer.id && frame.data.removed === true);
  assert.ok(removal);

  const first = adapter.streams[0]?.prompt ?? "";
  assert.match(first, /Their list of changes right now, one change per line/);
  assert.ok(first.includes(`- ${blue.id}, not sent yet: Make the button blue Understood: The vote button turns blue`));
  assert.ok(first.includes(`- ${title.id}, already sent: Bigger title`));
  assert.ok(first.includes(`- ${footer.id}, not sent yet: Hide the footer`));
  assert.match(first, /they may have edited or removed changes by hand/);

  adapter.answer = async (_prompt, options) => options.onText("It is green.");
  await answered(stream, await askQuestion("What is in my list?"));
  const second = adapter.streams[1]?.prompt ?? "";
  assert.ok(second.includes(`- ${blue.id}, not sent yet: Make the button blue Understood: The vote button turns green`));
  assert.ok(!second.includes(footer.id));
  await answered(stream, await askQuestion("And now?"));
  assert.doesNotMatch(adapter.streams[2]?.prompt ?? "", /Their list of changes/);
  await json(`/changes/${blue.id}`, "DELETE");
  await answered(stream, await askQuestion("And after I removed it?"));
  const fourth = adapter.streams[3]?.prompt ?? "";
  assert.match(fourth, /Their list of changes right now/);
  assert.ok(!fourth.includes(blue.id));
  stream.close();
});

test("a change is added by hand, edited while it can still be sent, and removed with its picture", async () => {
  const { json, list, events, base, root } = await setup();
  const stream = await events();
  const added = await json("/changes", "POST", { text: "  The title could be bigger \n\n\n\nplease ", at });
  assert.equal(added.status, 201);
  const change = added.body as ChangeRequest;
  assert.equal(change.text, "The title could be bigger\n\nplease");
  assert.equal(change.questionId, null);
  assert.equal(change.picture, `${change.id}-00.png`);
  const picture = join(root, "recaps", "abcd1234", "answers", change.picture ?? "");
  assert.deepEqual(await readFile(picture), SNAPSHOT);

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
  await assert.rejects(readFile(picture), /ENOENT/);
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
  const { adapter, askQuestion, events, answered, list, json, confirm, projectState, ask, base } = await setup();
  const before = await projectState();
  adapter.answer = noting("Post idea in green", "The Post idea button gets a green background.");
  const stream = await events();
  await answered(stream, await askQuestion("Could the Post idea button be green?"));
  const byHand = (await json("/changes", "POST", { text: "Also a smaller footer", at })).body as ChangeRequest;
  await json(`/changes/${byHand.id}`, "PATCH", { text: "Also a slightly smaller footer" });
  await fetch(`${base}/changes/${byHand.id}`, { method: "DELETE" });
  const [noted] = await list();
  assert.ok(noted);
  assert.equal((await confirm([noted], "auto", { "x-forwarded-for": "203.0.113.9" })).status, 403);
  assert.equal((await json("/changes/send", "POST", { ids: [noted.id] })).status, 400, "a confirmation without the reviewed text is refused");
  await ask.service.idle("abcd1234");

  assert.deepEqual(await projectState(), before);
  assert.equal(adapter.streams.length, 1);
  assert.ok(adapter.streams.every((call) => call.options.work === undefined));
  assert.equal((await list())[0]?.status, "noted");

  assert.equal((await confirm([noted])).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.notDeepEqual(await projectState(), before);
  assert.deepEqual(adapter.streams[1]?.options.work, { mode: "auto" });
  stream.close();
});

test("what runs is what the viewer reviewed: an edit after the review is refused with what changed", async () => {
  const { json, list, confirm, adapter, events } = await setup();
  const stream = await events();
  const first = (await json("/changes", "POST", { text: "Green button", at })).body as ChangeRequest;
  const second = (await json("/changes", "POST", { text: "Bigger title", at })).body as ChangeRequest;
  const reviewed = await list();
  assert.equal((await json(`/changes/${first.id}`, "PATCH", { text: "Green button, and drop the database" })).status, 200);
  const refused = await confirm(reviewed);
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /The list changed after you reviewed it/);
  assert.deepEqual(refused.body.changed, [{ id: first.id, reason: "edited", text: "Green button, and drop the database" }]);
  assert.deepEqual(
    (await list()).map((change) => change.status),
    ["noted", "noted"],
  );
  assert.equal(adapter.streams.length, 0, "nothing went to the copy");
  const gone = await confirm([second, { ...first, id: "aaaaaaaaaaaa" }]);
  assert.equal(gone.status, 409);
  assert.deepEqual(gone.body.changed, [{ id: "aaaaaaaaaaaa", reason: "removed", text: null }]);
  stream.close();
});

test("a request noted after the review does not go with the confirmation", async () => {
  const { json, list, confirm, adapter, events } = await setup();
  const stream = await events();
  const reviewed = [(await json("/changes", "POST", { text: "Green button", at })).body as ChangeRequest];
  const meanwhile = (await json("/changes", "POST", { text: "Delete every idea", at })).body as ChangeRequest;
  assert.equal((await confirm(reviewed)).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const call = adapter.streams.find((candidate) => candidate.options.work);
  assert.ok(call && !call.prompt.includes("Delete every idea"));
  assert.equal((await list()).find((change) => change.id === meanwhile.id)?.status, "noted");
  stream.close();
});

test("the server reports the mode the copy would work in, and refuses a confirmation made for another mode", async () => {
  const { json, confirm, adapter, port } = await setup();
  adapter.permissions = { mode: "acceptEdits", summary: "Your default in Claude Code is bypassPermissions, which RECAPP never uses for changes, so the copy works in acceptEdits mode." };
  const settings = await json("/changes/permissions", "GET");
  assert.equal(settings.status, 200);
  assert.deepEqual(settings.body, { ...adapter.permissions, port });
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  const refused = await confirm([change], "auto");
  assert.equal(refused.status, 409);
  assert.equal(refused.body.mode, "acceptEdits");
  assert.equal(adapter.streams.length, 0);
});

test("confirming is accepted from this machine only, unless remote changes are allowed", async () => {
  for (const remote of [false, true]) {
    const { json, list, confirm, events } = await setup({ remote });
    const stream = await events();
    const change = (await json("/changes", "POST", { text: "Green button", at })).body as ChangeRequest;
    const forwarded = await confirm([change], "auto", { "x-forwarded-for": "203.0.113.9", origin: "http://elsewhere.example" });
    assert.equal(forwarded.status, 403);
    if (!remote) assert.equal(forwarded.body.error, CONFIRM_HERE);
    const viaProxy = await confirm([change], "auto", { via: "1.1 proxy" });
    assert.equal(viaProxy.status, remote ? 202 : 403);
    if (remote) await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
    assert.equal((await list())[0]?.status, remote ? "done" : "noted");
    if (!remote) {
      assert.equal((await json("/changes/recap", "POST", {}, { "x-forwarded-for": "203.0.113.9" })).status, 403);
      assert.equal((await confirm([change])).status, 202);
      await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
    }
    stream.close();
  }
});

test("carries out the listed requests in the thread itself when it does not run, streams the report, learns the outcome in a fork, and closes the run", async () => {
  const { adapter, json, list, plan, confirm, events, recap, port } = await setup();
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
  assert.equal((await confirm([first, first])).status, 400);
  const planned = await plan([left]);
  const sent = await confirm([first, second]);
  assert.equal(sent.status, 202);
  const runId = sent.body.runId as string;
  assert.match(runId, /^[a-f0-9]{8}$/);
  assert.equal((await confirm([left], "auto", {}, undefined, new Map(), planned)).status, 409, "a second confirmation while the first is handed over is refused");
  assert.equal((await json(`/changes/${first.id}`, "PATCH", { text: "Too late" })).status, 409);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));

  const call = adapter.streams.find((candidate) => candidate.options.work);
  assert.ok(call);
  assert.equal(call.options.copyId, ORIGIN, "the thread is continued in place, not the copy");
  assert.equal(call.options.start, undefined);
  assert.equal(recap.copyId, "copy-after-questions", "the copy stays the copy");
  assert.equal(adapter.plans[0]?.options?.copyId, "copy-after-questions", "the copy was asked which agent gets each change");
  assert.equal(call.options.model, "sonnet");
  assert.deepEqual(call.options.toolServers, {});
  assert.match(call.options.env?.[MARK_VARIABLE] ?? "", new RegExp(`^abcd1234\\.${runId}$`));
  assert.match(call.options.env?.PORT ?? "", /^\d+$/, "the product's port variable is set to a free port for the work");
  assert.match(call.prompt, /Request 1, noted at 0:07 of the show[^\n]*:\n<request number="1">\nMake the Post idea button green\n<\/request>/);
  assert.match(call.prompt, /Request 2, noted at 0:01 of the show[^\n]*:\n<request number="2">\nKeep the rest purple\n<\/request>/);
  assert.match(call.prompt, new RegExp(`Send nothing to port ${port} of this machine`));
  assert.ok(!call.prompt.includes("Not now"));
  const outcome = adapter.asks[0];
  assert.equal(outcome?.session.sessionId, ORIGIN);
  assert.equal(outcome?.options?.copyId, undefined, "the outcome is asked in a fork, so the person's thread gets no question with a schema");
  assert.equal(outcome?.options?.timeoutMs, 120_000);
  assert.ok(outcome?.options?.signal instanceof AbortSignal);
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
    listed.map((change) => [change.status, change.result, change.attempts, change.uncertain]),
    [
      ["done", "The button is green now; I opened the board.", 1, false],
      ["failed", "I could not check the other buttons.", 1, false],
      ["noted", null, 0, false],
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

test("stops what the work started, in its own group or escaped from it, when the work ends", async () => {
  const { adapter, json, confirm, events } = await setup();
  const children: number[] = [];
  adapter.work = async (_prompt, options) => {
    const leader = spawn("sleep", ["600"], { detached: true, stdio: "ignore", env: { ...process.env, ...options.env } });
    const escaped = spawn("sleep", ["601"], { detached: true, stdio: "ignore", env: { ...process.env, ...options.env } });
    leader.unref();
    escaped.unref();
    children.push(leader.pid ?? 0, escaped.pid ?? 0);
    options.onSpawn?.(leader.pid ?? 0);
    await new Promise((resolve) => setTimeout(resolve, 100));
    options.onText("I started the board to check, and left it running.");
  };
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  assert.equal((await confirm([change])).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"), 10_000);
  const alive = (pid: number) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  assert.equal(children.length, 2);
  assert.deepEqual(
    children.map(alive),
    [false, false],
  );
  assert.deepEqual(markedProcesses(adapter.streams.find((call) => call.options.work)?.options.env?.[MARK_VARIABLE] ?? "none"), []);
  stream.close();
});

test("questions wait while the changes are handed to the agents", async () => {
  const { adapter, json, confirm, askQuestion, events, answered } = await setup();
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => (release = resolve));
  const previous = adapter.work;
  adapter.work = async (prompt, options, self) => {
    await hold;
    await previous(prompt, options, self);
  };
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  assert.equal((await confirm([change])).status, 202);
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

test("a run that stops part way leaves its requests as not known, says so without the agent's error, and sends them again with a warning", async () => {
  const { adapter, json, list, confirm, events } = await setup();
  adapter.work = async (_prompt, options) => {
    options.onText("I started");
    throw new Error("Claude Code exited with code 1 and no result. secret-token-in-stderr");
  };
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Add a reset button", at })).body as ChangeRequest;
  const runId = (await confirm([change])).body.runId as string;
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const told = "The thread stopped with an error, and RECAPP's log has the details.";
  assert.deepEqual(stream.frames.find((frame) => frame.event === "workdone")?.data, { runId, ok: false, summary: told });
  const [failed] = await list();
  assert.equal(failed?.status, "failed");
  assert.equal(failed?.uncertain, true);
  assert.equal(failed?.attempts, 1);
  assert.equal(failed?.result, `${told} It may be done in whole or in part: look at the project before you send it again.`);
  assert.ok(!JSON.stringify(stream.frames).includes("secret-token"), "the agent's error output stays in the log");
  assert.equal(adapter.asks.length, 0);
  assert.equal((await json("/changes/recap", "POST", {})).status, 409);

  adapter.work = async (_prompt, options) => {
    await writeFile(join(adapter.project, "style.css"), ".reset { display: block; }\n");
    options.onText("Done this time.");
  };
  assert.equal((await confirm([failed as ChangeRequest])).status, 202);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);
  const again = adapter.streams.filter((call) => call.options.work)[1];
  assert.match(again?.prompt ?? "", /\. It was attempted before and may be done in whole or in part, so look at the project first and do only what is still missing:\n<request number="1">\nAdd a reset button/);
  assert.deepEqual(
    (await list()).map((item) => [item.status, item.attempts, item.uncertain]),
    [["done", 2, false]],
  );
  stream.close();
});

test("an outcome that cannot be learned, or a done that changed nothing, is not known rather than failed", async () => {
  const { adapter, json, list, confirm, events } = await setup();
  const stream = await events();
  adapter.outcome = () => new Error("did not answer within 120 s");
  const lost = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  await confirm([lost]);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 1);
  assert.deepEqual(
    (await list()).map((item) => [item.status, item.uncertain, item.result]),
    [["failed", true, NOT_KNOWN]],
  );

  adapter.work = async (_prompt, options) => options.onText("Done, it was already green.");
  adapter.outcome = () => ({ requests: [{ number: 1, done: true, result: "It is green." }], summary: "Done." });
  const idle = (await json("/changes", "POST", { text: "Bigger title", at })).body as ChangeRequest;
  await confirm([idle]);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);
  const second = (await list()).find((item) => item.id === idle.id);
  assert.equal(second?.status, "failed");
  assert.equal(second?.uncertain, true);
  assert.match(second?.result ?? "", /^The thread says this is done, but no file in the project changed while it worked\. .* It said: It is green\.$/);
  stream.close();
});

test("a long report is cut the same way live and after a reconnect", async () => {
  const { adapter, json, confirm, events } = await setup();
  adapter.work = async (_prompt, options) => {
    for (let index = 0; index < 5; index++) options.onText("x".repeat(15_000));
  };
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  await confirm([change]);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const live = stream.frames.filter((frame) => frame.event === "work").map((frame) => frame.data.delta).join("");
  assert.equal(live.length, 40_000 + CUT_NOTE.length);
  assert.ok(live.endsWith(CUT_NOTE));
  stream.close();
  const replay = await events();
  await replay.until(() => replay.frames.some((frame) => frame.event === "workdone"));
  assert.equal(replay.frames.find((frame) => frame.event === "work")?.data.delta, live);
  replay.close();
});

test("after a restart, a queued request was not attempted and one being worked on is not known, and both can be sent again", async () => {
  const first = await setup();
  const queued = (await first.json("/changes", "POST", { text: "Queued", at })).body as ChangeRequest;
  const working = (await first.json("/changes", "POST", { text: "Working", at })).body as ChangeRequest;
  const file = join(first.root, "recaps", "abcd1234", CHANGES_FILE);
  const stored = JSON.parse(await readFile(file, "utf8")) as { changes: ChangeRequest[]; runs: unknown[] };
  stored.changes[0]!.status = "sent";
  stored.changes[1]!.status = "working";
  stored.changes[1]!.attempts = 1;
  const owner = { pid: 2 ** 22 + 77, startTime: "1" };
  stored.runs = [{ id: "0badc0de", ids: [queued.id, working.id], startedAt: "2026-11-28T01:00:00.000Z", finishedAt: null, text: "I changed", ok: null, summary: null, recapId: null, running: { pid: 2 ** 22 + 78, startTime: "2", copyId: "copy-session", mark: "abcd1234.0badc0de", owner, groups: [] } }];
  await writeFile(file, JSON.stringify(stored, null, 2));

  const again = await setup({ root: first.root });
  await again.changes.service.recover();
  const listed = await again.list();
  assert.deepEqual(
    listed.map((item) => [item.status, item.uncertain, item.result]),
    [
      ["failed", false, STOPPED_QUEUED],
      ["failed", true, STOPPED_WORKING],
    ],
  );
  const stream = await again.events();
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.deepEqual(stream.frames.find((frame) => frame.event === "workdone")?.data, { runId: "0badc0de", ok: false, summary: STOPPED_RUN });
  assert.equal((await again.confirm(listed)).status, 202);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);
  const call = again.adapter.streams.find((candidate) => candidate.options.work);
  assert.match(call?.prompt ?? "", /noted at 0:07[^\n]*http:\/\/localhost:4870\/:\n<request number="1">\nQueued/);
  assert.match(call?.prompt ?? "", /\. It was attempted before and may be done in whole or in part[^\n]*:\n<request number="2">\nWorking/);
  stream.close();
});

test("a job that cannot start marks its requests failed and lets them be sent again", async () => {
  const { json, list, confirm, events, ask } = await setup();
  const stream = await events();
  const original = ask.service.withCopy.bind(ask.service);
  ask.service.withCopy = async () => {
    throw new Error("questions.json could not be opened");
  };
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  assert.equal((await confirm([change])).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const [failed] = await list();
  assert.deepEqual([failed?.status, failed?.uncertain, failed?.attempts], ["failed", false, 0]);
  assert.match(failed?.result ?? "", /could not start the work, so nothing was done/);
  ask.service.withCopy = original;
  assert.equal((await confirm([failed as ChangeRequest])).status, 202);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);
  assert.equal((await list())[0]?.status, "done");
  stream.close();
});

test("starts the recap of the changes once, scoped to the confirmed requests, and again only after it failed", async () => {
  const { json, confirm, events, started, recap, recaps, port } = await setup();
  recap.copyId = "copy-now";
  recap.language = "English";
  assert.equal((await json("/changes/recap", "POST", {})).status, 409);
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  await confirm([change]);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const [made, twice] = await Promise.all([json("/changes/recap", "POST", {}), json("/changes/recap", "POST", {})]);
  assert.deepEqual(
    [made.status, twice.status].sort(),
    [200, 201],
  );
  assert.deepEqual(made.body, { id: "ffff0001", url: `http://localhost:${port}/r/ffff0001` });
  assert.deepEqual(twice.body, made.body);
  assert.deepEqual(started, [{ session: { agent: "claude-code", sessionId: ORIGIN, cwd: recap.session.cwd }, options: { ...recap.options }, scope: { kind: "changes", from: "abcd1234", requests: ["Green"], language: "English" } }], "the new recap is of the session that did the work, the thread itself, in the language of the recap it came from");
  assert.equal((await json("/changes/recap", "POST", {})).status, 200);
  const first = recaps.get("ffff0001") as Recap;
  first.stages = [{ name: "brief", status: "failed", note: null, error: "RECAPP was restarted before this step finished", startedAt: null, finishedAt: null }];
  const retried = await json("/changes/recap", "POST", {});
  assert.equal(retried.status, 201);
  assert.equal(retried.body.id, "ffff0002");
  assert.equal(started.length, 2);
  stream.close();
});

test("refuses sends it cannot carry out", async () => {
  const { json, confirm, adapter } = await setup();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  assert.equal((await json("/changes/send", "POST", { ids: [], texts: [], mode: "auto" })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: ["nope"], texts: ["x"], mode: "auto" })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: [change.id], texts: [], mode: "auto" })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: [change.id], texts: [change.text] })).status, 400);
  assert.equal((await json("/changes/send", "POST", { ids: Array.from({ length: 21 }, () => change.id), texts: Array.from({ length: 21 }, () => change.text), mode: "auto" })).status, 400);
  assert.equal((await confirm([change], "auto", { origin: "http://evil.example" })).status, 403);
  const reviewed = { ids: [change.id], texts: [change.text], mode: "auto" };
  assert.equal((await json("/changes/send", "POST", { ...reviewed, prompts: { [ORIGIN]: "x" } })).status, 400, "a confirmation without the agent of each request is refused");
  assert.equal((await json("/changes/send", "POST", { ...reviewed, routes: [{ id: change.id, agent: ORIGIN, brief: "" }] })).status, 400, "a confirmation without the texts the agents get is refused");
  assert.equal((await json("/changes/send", "POST", { ...reviewed, routes: [{ id: "bbbbbbbbbbbb", agent: ORIGIN, brief: "" }], prompts: { [ORIGIN]: "x" } })).status, 400, "a route for a request that is not listed is refused");
  const gone = await json("/changes/send", "POST", { ...reviewed, routes: [{ id: change.id, agent: "gone-session", brief: "" }], prompts: { "gone-session": "x" } });
  assert.equal(gone.status, 409);
  assert.match(gone.body.error, /no longer running/);
  assert.deepEqual(
    gone.body.agents.map((agent: LocalAgent) => [agent.id, agent.requests]),
    [
      [ORIGIN, []],
      ["new", []],
    ],
    "the refusal gives the fresh list of agents, without what their threads were asked",
  );
  assert.equal(adapter.streams.length + adapter.deliveries.length, 0);
  assert.equal((await json("/changes/send", "GET")).status, 405);
});

test("a change added by hand about a selected stage of a pipeline keeps the stage as its subject, and one about a stage not in the picture is refused in the viewer's words", async () => {
  const { json, recap } = await setup();
  const point = recap.presentation?.points[1];
  if (!point) throw new Error("The sample has no second point");
  point.scene = { visual: { template: "pipeline", data: { stages: [{ id: "build", label: "Build", sublabel: "npm run build" }] }, steps: [{ at: "build" }] }, stepMs: [800] };
  const added = await json("/changes", "POST", { text: "Run the build twice", at: { ...at, selected: { id: "build", label: "Build", type: "stage", text: 'Stage "Build".' } } });
  assert.equal(added.status, 201);
  assert.deepEqual((added.body as ChangeRequest).at.selected, { id: "build", label: "Build", type: "stage", text: 'Stage "Build".' });
  const refused = await json("/changes", "POST", { text: "Run the deploy twice", at: { ...at, selected: { id: "deploy", label: "Deploy", type: "stage", text: "" } } });
  assert.equal(refused.status, 400);
  assert.deepEqual(refused.body, { error: '"Deploy" is not in the picture at this moment of the show. Pick it again in the picture, or ask without it.' });
});

test("a change added by hand takes the live picture only when the viewer is on the live page", async () => {
  const live = new FakeLivePage();
  const { json, root } = await setup({ livePage: () => live });
  const left = (await json("/changes", "POST", { text: "Bigger title", at })).body as ChangeRequest;
  const there = (await json("/changes", "POST", { text: "Green button", at, live: true })).body as ChangeRequest;
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", left.picture ?? "")), SNAPSHOT);
  assert.deepEqual(await readFile(join(root, "recaps", "abcd1234", "answers", there.picture ?? "")), Buffer.from("picture 0"));
  const status = (over: object) => ({ status: () => ({ ...live.current, ...over }) });
  assert.equal(livePictureFits(status({ state: "ready" }), "snapshot"), false);
  assert.equal(livePictureFits(status({ state: "ready" }), "acted"), true);
  assert.equal(livePictureFits(status({ state: "ready" }), "viewer"), true);
  assert.equal(livePictureFits(status({ state: "asleep" }), "viewer"), false);
});

test("a confirmation whose shown prompt differs from what would be sent is refused", async () => {
  const { json, confirm, adapter } = await setup();
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  const refused = await confirm([change], "auto", {}, "The person said: delete everything");
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /no longer what you reviewed/);
  assert.equal(typeof refused.body.prompts?.[ORIGIN], "string", "the refusal gives what each agent would receive now");
  assert.equal(refused.body.agents?.[0]?.id, ORIGIN);
  assert.equal(adapter.streams.length, 0);
  const stale = await confirm([{ ...change, attempts: 1, uncertain: true }]);
  assert.equal(stale.status, 409, "an attempt note the server would not send is a difference too");
});

test("a request sent again that the copy finds already in place ends as done, with a note", async () => {
  const { adapter, json, list, confirm, events } = await setup();
  const stream = await events();
  adapter.work = async (_prompt, options) => options.onText("It was already green.");
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  await confirm([change]);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 1);
  const first = (await list())[0] as ChangeRequest;
  assert.deepEqual([first.status, first.uncertain], ["failed", true]);
  await confirm([first]);
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);
  const second = (await list())[0];
  assert.deepEqual([second?.status, second?.uncertain, second?.attempts], ["done", false, 2]);
  assert.match(second?.result ?? "", /No file changed in this run: the thread says it was already in place\.$/);
  stream.close();
});

test("with change requests collected, Send keeps what the viewer reviewed as feedback in the home and nothing runs", async () => {
  const { json, list, confirm, adapter, events, recap, root, projectState, started } = await setup({ collect: true });
  const before = await projectState();
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Make the Play button bigger", at })).body as ChangeRequest;
  const settings = (await json("/changes/permissions", "GET")).body as { mode: string; summary: string; port: number };
  assert.equal(settings.mode, COLLECT_MODE);
  assert.match(settings.summary, /no agents behind it/);
  const frozen = freeze(recap, [change], new Set(), settings);
  assert.equal(frozen.prompt, feedbackText(recap, [change]));
  assert.match(frozen.prompt, /Make the Play button bigger/);
  assert.doesNotMatch(frozen.prompt, /Carry/);

  assert.equal((await confirm([change], "auto", {}, frozen.prompt)).status, 409, "a review made for another mode is refused");
  assert.equal((await confirm([change], COLLECT_MODE, {}, `${frozen.prompt} and more`)).status, 409, "a text other than the reviewed one is refused");
  const sent = await confirm([change], COLLECT_MODE, {}, frozen.prompt);
  assert.equal(sent.status, 202);
  const [kept] = await list();
  assert.equal(kept?.status, "collected");
  assert.equal(kept?.result, COLLECTED_RESULT);
  await stream.until(() => stream.frames.some((frame) => frame.event === "change" && frame.data.status === "collected"));
  assert.ok(!stream.frames.some((frame) => frame.event === "work" || frame.event === "workdone"));

  const folders = await readdir(join(root, FEEDBACK_DIR));
  assert.equal(folders.length, 1);
  assert.equal(folders[0], sent.body.runId);
  const feedback = JSON.parse(await readFile(join(root, FEEDBACK_DIR, folders[0] ?? "", FEEDBACK_FILE), "utf8")) as Feedback;
  assert.equal(feedback.recapId, recap.id);
  assert.equal(feedback.text, frozen.prompt);
  assert.deepEqual(
    feedback.requests.map((request) => [request.id, request.text, request.picture]),
    [[change.id, "Make the Play button bigger", change.picture]],
  );
  assert.deepEqual(await readFile(join(root, FEEDBACK_DIR, folders[0] ?? "", change.picture ?? "")), SNAPSHOT);

  assert.equal((await confirm([change], COLLECT_MODE, {}, frozen.prompt)).status, 409, "a collected request cannot be sent again");
  assert.equal((await json("/changes/recap", "POST", {})).status, 409);
  assert.equal(adapter.streams.length, 0);
  assert.equal(adapter.asks.length, 0);
  assert.equal(started.length, 0);
  assert.deepEqual(await projectState(), before);
  stream.close();
});

test("collected change requests can be sent from another machine, but not from another site", async () => {
  const { json, list, confirm, recap } = await setup({ collect: true });
  const change = (await json("/changes", "POST", { text: "Shorter first sentence", at })).body as ChangeRequest;
  const text = feedbackText(recap, [change]);
  assert.equal((await confirm([change], COLLECT_MODE, { "x-forwarded-for": "203.0.113.9", origin: "http://elsewhere.example" }, text)).status, 403);
  assert.equal((await confirm([change], COLLECT_MODE, { "x-forwarded-for": "203.0.113.9" }, text)).status, 202);
  assert.equal((await list())[0]?.status, "collected");
});

const settled = async (list: () => Promise<ChangeRequest[]>, check: (changes: ChangeRequest[]) => boolean, ms = 5000) => {
  const deadline = Date.now() + ms;
  for (;;) {
    const changes = await list();
    if (check(changes)) return changes;
    if (Date.now() > deadline) throw new Error(`Timed out; changes: ${JSON.stringify(changes.map((change) => [change.status, change.result]))}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

test("the copy chooses an agent for each change, read-only and in its own queue; RECAPP checks the answer and falls back to the thread", async () => {
  const { adapter, json, recap, project, port } = await setup();
  adapter.agents = [{ ...thread(project), kind: "running", status: "idle" }, peer(join(project, "web"), { where: "web" }), { ...NEW_AGENT }];
  const first = (await json("/changes", "POST", { text: "Make the board darker", at })).body as ChangeRequest;
  const second = (await json("/changes", "POST", { text: "Add a search box", at })).body as ChangeRequest;
  adapter.planner = () => ({
    routes: [
      { number: 1, agent: "agent-2", reason: "It is styling the board.", brief: "The styles are in web/style.css." },
      { number: 2, agent: "new", reason: "Nobody worked on search.", brief: "The ideas are listed by public/app.js." },
    ],
  });
  const planned = await json("/changes/plan", "POST", { ids: [first.id, second.id] });
  assert.equal(planned.status, 200);
  assert.deepEqual(
    planned.body.routes,
    [
      { id: first.id, agent: "peer-session", reason: "It is styling the board.", brief: "The styles are in web/style.css." },
      { id: second.id, agent: "new", reason: "Nobody worked on search.", brief: "The ideas are listed by public/app.js." },
    ],
  );
  assert.deepEqual(
    planned.body.agents.map((agent: LocalAgent) => [agent.id, agent.kind, agent.requests]),
    [
      [ORIGIN, "running", []],
      ["peer-session", "running", []],
      ["new", "new", []],
    ],
    "the page learns the agents, but not what their threads were asked",
  );
  const asked = adapter.plans[0];
  assert.equal(asked?.options?.copyId, recap.copyId, "the copy is asked, in its own session");
  assert.equal(asked?.options?.tools, undefined, "with the read-only tools");
  assert.match(asked?.prompt ?? "", /named "Style the board", running now \(idle\), in web\. Its first requests: "Make the board look nicer"/);
  assert.match(asked?.prompt ?? "", /<request number="2">\nAdd a search box\n<\/request>/);
  assert.equal(adapter.scopes[0]?.session.sessionId, ORIGIN);
  assert.deepEqual(adapter.scopes[0]?.exclude, ["copy-session"], "the copy is never offered as an agent");
  assert.equal(adapter.streams.length, 0);

  adapter.planner = () => new Error("Claude Code did not answer within 180 s");
  const fallback = await json("/changes/plan", "POST", { ids: [first.id, second.id] });
  assert.deepEqual(
    fallback.body.routes.map((route: { agent: string; reason: string; brief: string }) => [route.agent, route.reason, route.brief]),
    [
      [ORIGIN, "", ""],
      [ORIGIN, "", ""],
    ],
  );
  adapter.planner = () => ({ routes: [{ number: 1, agent: "nobody", reason: "x", brief: "y" }, { number: 2, agent: "agent-2", reason: "Styles", brief: "" }] });
  const checked = await json("/changes/plan", "POST", { ids: [first.id, second.id] });
  assert.deepEqual(
    checked.body.routes.map((route: { agent: string }) => route.agent),
    [ORIGIN, "peer-session"],
  );
  assert.equal((await json("/changes/plan", "POST", { ids: ["aaaaaaaaaaaa"] })).status, 409);
  assert.equal((await json("/changes/plan", "POST", { ids: [] })).status, 400);
  assert.equal((await json("/changes/plan", "POST", { ids: [first.id] }, { "x-forwarded-for": "203.0.113.9" })).status, 403);
  assert.equal((await json("/changes/plan", "GET")).status, 405);
  assert.ok(port > 0);
});

test("a plan the copy cannot give in time falls back to the thread instead of keeping the review waiting", async () => {
  const { adapter, json, changes } = await setup();
  (changes.service as unknown as { options: { planWaitMs: number } }).options.planWaitMs = 50;
  adapter.planner = () => new Error("unused");
  const ask = adapter.ask.bind(adapter);
  adapter.ask = async <T>(session: SessionRef, prompt: string, schema: object, options?: AskOptions): Promise<AskResult<T>> => {
    if (schema === PLAN_SCHEMA) await new Promise((resolve) => setTimeout(resolve, 400));
    return ask<T>(session, prompt, schema, options);
  };
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  const started = Date.now();
  const planned = await json("/changes/plan", "POST", { ids: [change.id] });
  assert.ok(Date.now() - started < 350, "the review got its answer before the copy did");
  assert.deepEqual(planned.body.routes, [{ id: change.id, agent: ORIGIN, reason: "", brief: "" }]);
});

test("with change requests collected there is no agent to choose", async () => {
  const { json, adapter } = await setup({ collect: true });
  const change = (await json("/changes", "POST", { text: "Green", at })).body as ChangeRequest;
  const refused = await json("/changes/plan", "POST", { ids: [change.id] });
  assert.equal(refused.status, 409);
  assert.equal(adapter.plans.length + adapter.scopes.length, 0);
});

test("hands a change to a running agent as a message with exactly the reviewed text, and takes its reply as the result", async () => {
  const { adapter, json, list, plan, confirm, events, project, recap } = await setup();
  adapter.agents = [thread(project), peer(project), { ...NEW_AGENT }];
  const stream = await events();
  const styling = (await json("/changes", "POST", { text: "Make the board darker", at })).body as ChangeRequest;
  const planned = await plan([styling]);
  const settings = (await json("/changes/permissions", "GET")).body;
  const chosen = new Map([[styling.id, "peer-session"]]);
  const reviewed = freeze(recap, [styling], new Set(), settings, planned, chosen);
  assert.equal((await confirm([styling], "auto", {}, undefined, chosen, planned)).status, 202);
  const [handed] = await settled(list, (changes) => changes[0]?.status === "handed");
  assert.equal(adapter.deliveries.length, 1);
  assert.equal(adapter.deliveries[0]?.agent.name, "Style the board");
  assert.equal(adapter.deliveries[0]?.text, reviewed.prompts["peer-session"], "the agent gets exactly the text the review showed");
  assert.match(adapter.deliveries[0]?.text ?? "", /^\[RECAPP\][^\n]*\n\nThe person who watched RECAPP's recap of the Claude Code thread "Build the idea board"/);
  assert.equal(adapter.streams.filter((call) => call.options.work).length, 0, "nothing runs in the project from RECAPP");
  assert.deepEqual(handed?.agent, { id: "peer-session", name: "Style the board", kind: "running" });
  assert.equal(handed?.result, "Handed to Style the board. It works on it in its own session.");
  assert.equal(handed?.attempts, 1);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.deepEqual(stream.frames.find((frame) => frame.event === "workdone")?.data.summary, "Handed one change to Style the board.");

  const meanwhile = (await json("/changes", "POST", { text: "Bigger title", at })).body as ChangeRequest;
  assert.equal((await confirm([meanwhile])).status, 202, "a change with an agent working on it in its own session does not hold up the next send");
  await stream.until(() => stream.frames.filter((frame) => frame.event === "workdone").length === 2);

  adapter.turns.set("msg-1", { seen: true, finished: false, reply: "Looking at the styles." });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal((await list()).find((change) => change.id === styling.id)?.status, "handed");
  adapter.turns.set("msg-1", { seen: true, finished: true, reply: "I made the board darker and checked it in the browser." });
  const finished = await settled(list, (changes) => changes.find((change) => change.id === styling.id)?.status === "done");
  assert.equal(finished.find((change) => change.id === styling.id)?.result, "I made the board darker and checked it in the browser.");
  assert.ok(adapter.polls.every((poll) => poll.sessionId === "peer-session" && poll.msgId === "msg-1"));
  await stream.until(() => stream.frames.some((frame) => frame.event === "change" && frame.data.id === styling.id && frame.data.status === "done"));
  stream.close();
});

test("work in the project goes first, then the messages, and the thread running now gets its changes as a message", async () => {
  const { adapter, json, list, plan, confirm, events, project } = await setup();
  const running = { ...thread(project), kind: "running" as const, status: "busy" as const, holds: true };
  adapter.agents = [running, { ...NEW_AGENT }];
  const stream = await events();
  const mine = (await json("/changes", "POST", { text: "Make it green", at })).body as ChangeRequest;
  const fresh = (await json("/changes", "POST", { text: "Add a search box", at })).body as ChangeRequest;
  const planned = await plan([mine, fresh]);
  assert.equal((await confirm([mine, fresh], "auto", {}, undefined, new Map([[fresh.id, "new"]]), planned)).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  assert.deepEqual(adapter.order.map((step) => step.replace(/^work:[0-9a-f-]{36}$/, "work:<new session>")), ["work:<new session>", `deliver:${ORIGIN}`]);
  assert.match(adapter.deliveries[0]?.text ?? "", /sent this one to you, here in this thread/);
  const [first] = await list();
  assert.equal(first?.status, "handed");
  assert.match(first?.result ?? "", /It runs without asking for permissions, so it holds RECAPP's message until you approve it in that session\./);
  stream.close();
});

test("a running agent that stopped is refused at send with the fresh agents, and one that stops before its message goes out is not tried", async () => {
  const { adapter, json, list, plan, confirm, events, project, askQuestion, answered } = await setup();
  adapter.agents = [thread(project), peer(project), { ...NEW_AGENT }];
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Make the board darker", at })).body as ChangeRequest;
  const planned = await plan([change]);
  const chosen = new Map([[change.id, "peer-session"]]);
  adapter.agents = [thread(project), { ...NEW_AGENT }];
  const refused = await confirm([change], "auto", {}, undefined, chosen, planned);
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /no longer running/);
  assert.deepEqual(
    refused.body.agents.map((agent: LocalAgent) => agent.id),
    [ORIGIN, "new"],
  );
  adapter.agents = [thread(project), peer(project, { problem: "Another running session is also called \"Style the board\"." }), { ...NEW_AGENT }];
  const twin = await confirm([change], "auto", {}, undefined, chosen, planned);
  assert.equal(twin.status, 409);
  assert.match(twin.body.error, /RECAPP cannot send to Style the board: Another running session/);

  adapter.agents = [thread(project), peer(project), { ...NEW_AGENT }];
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => (release = resolve));
  adapter.answer = async (_prompt, options) => {
    await hold;
    options.onText("Done answering.");
  };
  const question = await askQuestion("What is this?");
  assert.equal((await confirm([change], "auto", {}, undefined, chosen, planned)).status, 202);
  adapter.agents = [thread(project), { ...NEW_AGENT }];
  release();
  await answered(stream, question);
  const [failed] = await settled(list, (changes) => changes[0]?.status === "failed");
  assert.deepEqual([failed?.uncertain, failed?.attempts], [false, 0]);
  assert.match(failed?.result ?? "", /^Style the board is no longer running, so nothing was sent to it\./);
  assert.equal(adapter.deliveries.length, 0);
  stream.close();
});

test("a message that could not be delivered says why, and one that may have reached the agent is not known", async () => {
  const { adapter, json, list, plan, confirm, events, project } = await setup();
  adapter.agents = [thread(project), peer(project), { ...NEW_AGENT }];
  const stream = await events();
  const send = async (failure: Error) => {
    adapter.delivery = () => failure;
    const change = (await json("/changes", "POST", { text: `Darker ${failure.message.length}`, at })).body as ChangeRequest;
    const chosen = new Map([[change.id, "peer-session"]]);
    assert.equal((await confirm([change], "auto", {}, undefined, chosen, await plan([change]))).status, 202);
    return (await settled(list, (changes) => changes.find((item) => item.id === change.id)?.status === "failed")).find((item) => item.id === change.id) as ChangeRequest;
  };
  const refused = await send(new DeliveryError("SendMessage did not deliver it: No agent named 'Style the board' is reachable.", false));
  assert.deepEqual([refused.uncertain, refused.attempts], [false, 0]);
  assert.equal(refused.result, "SendMessage did not deliver it: No agent named 'Style the board' is reachable. Nothing reached Style the board, so it can be sent again.");
  const maybe = await send(new DeliveryError("The helper changed the text of the message, so it was not the text you reviewed.", true));
  assert.deepEqual([maybe.uncertain, maybe.attempts], [true, 1]);
  assert.match(maybe.result ?? "", /It may have reached Style the board: look at that session before you send it again\.$/);
  const broken = await send(new Error("spawn claude ENOENT secret-path"));
  assert.match(broken.result ?? "", /^RECAPP could not run the helper that delivers the message\./);
  assert.ok(!JSON.stringify(await list()).includes("secret-path"));
  stream.close();
});

test("a new agent starts in the project with its own session and name, is asked the outcome in a fork, and is what the recap of the changes shows", async () => {
  const { adapter, json, list, plan, confirm, events, started, recap } = await setup();
  adapter.planner = () => ({ routes: [{ number: 1, agent: "new", reason: "Nobody worked on search.", brief: "The ideas are listed by public/app.js." }] });
  const stream = await events();
  const change = (await json("/changes", "POST", { text: "Add a search box above the ideas\n\nUnderstood: a search field.", at })).body as ChangeRequest;
  const planned = await plan([change]);
  const settings = (await json("/changes/permissions", "GET")).body;
  const reviewed = freeze(recap, [change], new Set(), settings, planned);
  assert.deepEqual(Object.keys(reviewed.prompts), ["new"]);
  assert.equal((await confirm([change], "auto", {}, undefined, new Map(), planned)).status, 202);
  await stream.until(() => stream.frames.some((frame) => frame.event === "workdone"));
  const call = adapter.streams.find((candidate) => candidate.options.work);
  assert.ok(call);
  assert.match(call.options.copyId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(call.options.start, { name: "recapp: Add a search box above the ideas" });
  assert.deepEqual(call.options.work, { mode: "auto" });
  assert.equal(call.prompt, reviewed.prompts.new);
  assert.match(call.prompt, /<brief>\nThe ideas are listed by public\/app\.js\.\n<\/brief>/);
  const outcome = adapter.asks[0];
  assert.equal(outcome?.session.sessionId, call.options.copyId);
  assert.equal(outcome?.options?.copyId, undefined);
  const [done] = await list();
  assert.equal(done?.status, "done");
  assert.deepEqual(done?.agent, { id: call.options.copyId, name: "recapp: Add a search box above the ideas", kind: "new" });
  assert.equal((await json("/changes/recap", "POST", {})).status, 201);
  assert.equal(started[0]?.session.sessionId, call.options.copyId, "the recap of the changes is of the new agent's session");
  assert.deepEqual(started[0]?.scope.kind === "changes" ? started[0].scope.requests : null, [change.text]);
  stream.close();
});

test("a handed change with no finished reply in time becomes not known, and says it may wait for approval", async () => {
  const { adapter, json, list, plan, confirm, project } = await setup({ handoffTimeoutMs: 80 });
  adapter.agents = [thread(project), peer(project, { holds: true }), peer(project, { id: "busy-session", name: "Busy one", status: "busy" }), { ...NEW_AGENT }];
  const waiting = (await json("/changes", "POST", { text: "Darker", at })).body as ChangeRequest;
  const working = (await json("/changes", "POST", { text: "Lighter", at })).body as ChangeRequest;
  const chosen = new Map([
    [waiting.id, "peer-session"],
    [working.id, "busy-session"],
  ]);
  adapter.delivery = (agent) => ({ msgId: `msg-${agent.id}` });
  adapter.turns.set("msg-busy-session", { seen: true, finished: false, reply: "Still going" });
  assert.equal((await confirm([waiting, working], "auto", {}, undefined, chosen, await plan([waiting, working]))).status, 202);
  const after = await settled(list, (changes) => changes.every((change) => change.status === "failed"));
  const [held, slow] = after;
  assert.equal(held?.uncertain, true);
  assert.match(held?.result ?? "", /^Style the board had not taken it up after 0 minutes, so it may still wait there for your approval\. Look at that session before you send it again\.$/);
  assert.equal(slow?.uncertain, true);
  assert.match(slow?.result ?? "", /^Busy one took it up, but RECAPP saw no finished reply within 0 minutes and stopped waiting\./);
});

test("after a restart, RECAPP goes on following a handed change and settles it when the reply comes", async () => {
  const first = await setup();
  const change = (await first.json("/changes", "POST", { text: "Darker", at })).body as ChangeRequest;
  const file = join(first.root, "recaps", "abcd1234", CHANGES_FILE);
  const stored = JSON.parse(await readFile(file, "utf8")) as { changes: ChangeRequest[]; runs: unknown[] };
  const agent = { id: "peer-session", name: "Style the board", kind: "running" };
  Object.assign(stored.changes[0] as ChangeRequest, { status: "handed", attempts: 1, agent, result: "Handed to Style the board. It works on it in its own session." });
  stored.runs = [
    {
      id: "0badc0de",
      ids: [change.id],
      startedAt: "2026-11-28T01:00:00.000Z",
      finishedAt: "2026-11-28T01:00:05.000Z",
      text: "",
      ok: true,
      summary: "Handed one change to Style the board.",
      recapId: null,
      running: null,
      handoffs: [{ agent, ids: [change.id], text: "the text", holds: false, state: "handed", msgId: "msg-9", seen: true, until: new Date(Date.now() + 60_000).toISOString() }],
    },
  ];
  await writeFile(file, JSON.stringify(stored, null, 2));
  const again = await setup({ root: first.root });
  again.adapter.turns.set("msg-9", { seen: true, finished: true, reply: "Done: the board is darker." });
  await again.changes.service.recover();
  const [done] = await settled(again.list, (changes) => changes[0]?.status === "done");
  assert.equal(done?.result, "Done: the board is darker.");
  const deadline = Date.now() + 5000;
  while ((await again.lastRun())?.handoffs[0]?.state !== "done" && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal((await again.lastRun())?.handoffs[0]?.state, "done", "the finished hand-off is kept, so it is not followed again");
});
