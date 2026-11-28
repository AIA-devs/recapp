import assert from "node:assert/strict";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, mock, test } from "node:test";
import { WebSocket } from "ws";
import { Access } from "../access.js";
import type { Input } from "./input.js";
import { FrameRoom } from "./frames.js";
import { attachLive, FrameSender, type Watched, type Watcher } from "./routes.js";
import { ASLEEP, type LiveStatus } from "./status.js";

const RECAP = "0a1b2c3d";
const KEY = "c".repeat(64);
const COOKIE = `recapp_key_4821=${KEY}`;
const READY: LiveStatus = { ...ASLEEP, state: "ready", snapshotId: 3, url: "http://localhost:4000/" };

class FakeSession implements Watched {
  readonly frames = new FrameRoom();
  current: LiveStatus = { ...ASLEEP };
  watchers = new Set<Watcher>();
  calls: string[] = [];
  inputs: Input[] = [];
  refuseInput: string | null = null;
  failRestore: string | null = null;
  frame: Buffer | null = Buffer.from([0xff, 0xd8, 1, 2, 3]);

  status(): LiveStatus {
    return this.current;
  }

  wake(): LiveStatus {
    this.calls.push("wake");
    this.current = { ...ASLEEP, state: "waking" };
    return this.current;
  }

  async sleep(): Promise<LiveStatus> {
    this.calls.push("sleep");
    await new Promise((resolve) => setTimeout(resolve, 30));
    this.current = { ...ASLEEP };
    return this.current;
  }

  watch(watcher: Watcher): () => void {
    this.calls.push("watch");
    this.watchers.add(watcher);
    watcher.status(this.current);
    if (this.frame) watcher.frame(this.frame);
    return () => {
      this.calls.push("leave");
      this.watchers.delete(watcher);
    };
  }

  restore(snapshotId: number, fromViewer: boolean): Promise<void> {
    this.calls.push(`restore ${snapshotId} ${fromViewer}`);
    return this.failRestore === null ? Promise.resolve() : Promise.reject(new Error(this.failRestore));
  }

  follow(snapshotId: number): LiveStatus {
    this.calls.push(`follow ${snapshotId}`);
    return this.current;
  }

  keep(): LiveStatus {
    this.calls.push("keep");
    return this.current;
  }

  putBack(): Promise<string | null> {
    this.calls.push("put back");
    return this.failRestore === null ? Promise.resolve(null) : Promise.reject(new Error(this.failRestore));
  }

  input(input: Input): string | null {
    if (this.refuseInput !== null) return this.refuseInput;
    this.inputs.push(input);
    return null;
  }
}

let server: Server;
let port = 0;
let session = new FakeSession();
const sockets: WebSocket[] = [];
let detach: () => void = () => {};

before(async () => {
  server = createServer((req, res) => {
    res.writeHead(418, { "content-type": "text/plain" });
    res.end(`other handler saw ${req.url}`);
  });
  detach = attachLive(server, { find: (id) => (id === RECAP ? session : null) }, new Access({ key: KEY, listenHost: "127.0.0.1", port: 4821, machineName: "claude-box" }));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.terminate();
  session = new FakeSession();
});

after(async () => {
  detach();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function call(method: string, path: string, headers: Record<string, string> = {}, sending = ""): Promise<{ code: number; body: string }> {
  return new Promise((resolve, reject) => {
    const sent = request({ host: "127.0.0.1", port, method, path, headers }, (res) => {
      let body = "";
      res.setEncoding("utf8").on("data", (chunk: string) => (body += chunk));
      res.on("end", () => resolve({ code: res.statusCode ?? 0, body }));
    });
    sent.on("error", reject);
    sent.end(sending);
  });
}

const live = `/api/recaps/${RECAP}/live`;

interface Client {
  socket: WebSocket;
  texts: Record<string, unknown>[];
  frames: Buffer[];
}

function connect(headers: Record<string, string> = {}, query = ""): Promise<Client> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}${live}/stream${query}`, { headers });
    sockets.push(socket);
    const client: Client = { socket, texts: [], frames: [] };
    socket.on("message", (data, isBinary) => {
      if (isBinary) client.frames.push(data as Buffer);
      else client.texts.push(JSON.parse(data.toString()) as Record<string, unknown>);
    });
    socket.once("open", () => resolve(client));
    socket.once("unexpected-response", (_request, response) => reject(new Error(`refused with ${response.statusCode}`)));
    socket.once("error", reject);
  });
}

async function until(what: string, done: () => boolean): Promise<void> {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    if (done()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail(`Waited for ${what}`);
}

test("the status is read with GET, and wake and sleep are sent with POST", async () => {
  session.current = READY;
  assert.deepEqual(await call("GET", live), { code: 200, body: JSON.stringify(READY) });
  const woken = await call("POST", `${live}/wake`);
  assert.deepEqual([woken.code, (JSON.parse(woken.body) as LiveStatus).state], [200, "waking"]);
  const slept = await call("POST", `${live}/sleep`);
  assert.deepEqual([slept.code, (JSON.parse(slept.body) as LiveStatus).state], [200, "asleep"]);
  assert.deepEqual(session.calls, ["wake", "sleep"]);
});

test("wrong methods, a missing recap and a stream asked for without a WebSocket are answered plainly", async () => {
  assert.equal((await call("POST", live)).code, 405);
  assert.equal((await call("GET", `${live}/wake`)).code, 405);
  assert.equal((await call("GET", `${live}/sleep`)).code, 405);
  assert.equal((await call("GET", `${live}/stream`)).code, 426);
  assert.equal((await call("GET", "/api/recaps/ffffffff/live")).code, 404);
  assert.equal((await call("POST", "/api/recaps/ffffffff/live/wake")).code, 404);
  assert.deepEqual(session.calls, []);
});

test("everything else is left to the handlers that were there before", async () => {
  for (const path of ["/api/recaps", `/api/recaps/${RECAP}`, `/api/recaps/${RECAP}/live/other`, `/api/recaps/${RECAP}/livestream`, "/"]) {
    assert.deepEqual(await call("GET", path), { code: 418, body: `other handler saw ${path}` }, path);
  }
});

test("a Host that RECAPP does not know is refused on every live route", async () => {
  const headers = { host: `attacker.example:${port}`, origin: `http://attacker.example:${port}` };
  for (const [method, path] of [
    ["GET", live],
    ["POST", `${live}/wake`],
    ["POST", `${live}/sleep`],
  ] as const) {
    const answer = await call(method, path, headers);
    assert.equal(answer.code, 403, path);
    assert.match(answer.body, /does not answer for the address/);
  }
  await assert.rejects(connect({ host: `attacker.example:${port}` }), /refused with 403/);
  assert.deepEqual(session.calls, [], "nothing reached the session");
});

test("a page from another site is refused on every live route", async () => {
  const headers = { origin: "http://elsewhere.example" };
  for (const [method, path] of [
    ["GET", live],
    ["POST", `${live}/wake`],
    ["POST", `${live}/sleep`],
  ] as const) {
    const answer = await call(method, path, headers);
    assert.equal(answer.code, 403, path);
    assert.match(answer.body, /Cross-site/);
  }
  await assert.rejects(connect(headers), /refused with 403/);
  assert.deepEqual(session.calls, []);
});

test("a forwarded request without the viewer key is refused on the status, the wake and the stream", async () => {
  const forwarded = { "x-forwarded-for": "203.0.113.9" };
  for (const [method, path] of [
    ["GET", live],
    ["POST", `${live}/wake`],
  ] as const) {
    const answer = await call(method, path, forwarded);
    assert.equal(answer.code, 403, path);
    assert.match(answer.body, /needs its viewer key/);
  }
  await assert.rejects(connect(forwarded), /refused with 403/);
  assert.deepEqual(session.calls, []);
});

test("with the viewer key a forwarded request uses the live page, but cannot put it to sleep", async () => {
  const keyed = { "x-forwarded-for": "203.0.113.9", cookie: COOKIE };
  assert.equal((await call("GET", live, keyed)).code, 200);
  assert.equal((await call("POST", `${live}/wake`, keyed)).code, 200);
  const client = await connect(keyed);
  await until("the first status", () => client.texts.length > 0);
  const sleep = await call("POST", `${live}/sleep`, keyed);
  assert.equal(sleep.code, 403);
  assert.match(sleep.body, /only available on the machine/);
  assert.ok(!session.calls.includes("sleep"));
  assert.equal((await call("POST", `${live}/sleep`)).code, 200);
});

test("a page served by RECAPP itself may use the routes and the stream", async () => {
  const headers = { origin: `http://127.0.0.1:${port}` };
  assert.equal((await call("POST", `${live}/wake`, headers)).code, 200);
  const client = await connect(headers);
  await until("the first status", () => client.texts.length > 0);
});

test("a stream for a recap that does not exist is refused", async () => {
  await assert.rejects(
    new Promise((resolve, reject) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}/api/recaps/ffffffff/live/stream`);
      sockets.push(socket);
      socket.once("open", resolve);
      socket.once("unexpected-response", (_request, response) => reject(new Error(`refused with ${response.statusCode}`)));
      socket.once("error", reject);
    }),
    /refused with 404/,
  );
});

test("a client gets the status and the latest frame at once, then every change, and leaves when it closes", async () => {
  session.current = READY;
  const client = await connect();
  await until("the first status and frame", () => client.texts.length === 1 && client.frames.length === 1);
  assert.deepEqual(client.texts[0], { type: "status", ...READY });
  assert.deepEqual([...(client.frames[0] ?? [])], [0xff, 0xd8, 1, 2, 3]);
  for (const watcher of session.watchers) {
    watcher.status({ ...READY, offScript: true });
    watcher.frame(Buffer.from([0xff, 0xd8, 9]));
    watcher.status({ ...ASLEEP });
  }
  await until("the changes", () => client.texts.length === 3 && client.frames.length === 2);
  assert.deepEqual(client.texts[1], { type: "status", ...READY, offScript: true });
  assert.deepEqual(client.texts[2], { type: "status", ...ASLEEP }, "a client that stays connected is told when the session falls asleep");
  client.socket.close();
  await until("the session to be left", () => session.calls.includes("leave"));
  assert.equal(session.watchers.size, 0);
});

test("requests from the client reach the session as a restore or as input", async () => {
  const client = await connect();
  client.socket.send(JSON.stringify({ type: "restore", snapshotId: 4 }));
  client.socket.send(JSON.stringify({ type: "pointer", action: "down", x: 10, y: 20, button: 0, deltaX: 0, deltaY: 0 }));
  client.socket.send(JSON.stringify({ type: "key", action: "down", key: "Enter", code: "Enter", shift: false, control: false, alt: false, meta: false }));
  client.socket.send(JSON.stringify({ type: "text", text: "hello" }));
  await until("the requests to arrive", () => session.inputs.length === 3);
  assert.ok(session.calls.includes("restore 4 true"));
  assert.deepEqual(
    session.inputs.map((input) => input.type),
    ["pointer", "key", "text"],
  );
  assert.equal(client.texts.filter((text) => text.type === "refused").length, 0);
});

test("a request that cannot be carried out is answered with a refusal and its reason", async () => {
  session.failRestore = "This recap has no snapshot 99";
  session.refuseInput = "The live page is asleep, so it takes no input";
  const client = await connect();
  client.socket.send(JSON.stringify({ type: "restore", snapshotId: 99 }));
  client.socket.send(JSON.stringify({ type: "restore", snapshotId: "first" }));
  client.socket.send(JSON.stringify({ type: "text", text: "hello" }));
  client.socket.send(JSON.stringify({ type: "pointer", action: "move", x: 1, y: 1 }));
  client.socket.send(JSON.stringify({ type: "pointer", action: "down", x: 1, y: 1 }));
  client.socket.send("not json");
  client.socket.send(Buffer.from([1, 2, 3]));
  const refusals = () => client.texts.filter((text) => text.type === "refused");
  await until("the refusals", () => refusals().length === 6);
  assert.deepEqual(refusals(), [
    { type: "refused", request: "restore", reason: "This is not a request the live stream understands" },
    { type: "refused", request: "text", reason: "The live page is asleep, so it takes no input" },
    { type: "refused", request: "pointer", reason: "The live page is asleep, so it takes no input" },
    { type: "refused", request: "unknown", reason: "This is not a request the live stream understands" },
    { type: "refused", request: "unknown", reason: "The live stream takes text messages only" },
    { type: "refused", request: "restore", reason: "This recap has no snapshot 99" },
  ]);
});

test("a client that sends too much at once has the rest dropped and is told once", async () => {
  const client = await connect();
  const big = JSON.stringify({ type: "text", text: "x".repeat(9000) });
  for (let sent = 0; sent < 60; sent++) client.socket.send(big);
  await until("the flood to be noticed", () => client.texts.some((text) => text.type === "refused"));
  await new Promise((resolve) => setTimeout(resolve, 200));
  const refusals = client.texts.filter((text) => text.type === "refused");
  assert.equal(refusals.length, 1);
  assert.match(String(refusals[0]?.reason), /Too much is being sent/);
  assert.ok(session.inputs.length > 0 && session.inputs.length < 60, `${session.inputs.length} of 60 messages were taken`);
});

test("a message larger than the stream allows closes the connection", async () => {
  const client = await connect();
  const closed = new Promise<number>((resolve) => client.socket.once("close", (code) => resolve(code)));
  client.socket.send(JSON.stringify({ type: "text", text: "x".repeat(100_000) }));
  assert.equal(await closed, 1009);
  assert.deepEqual(session.inputs, []);
});

test("frames go out as they come while the connection keeps up", () => {
  const sent: Buffer[] = [];
  const sender = new FrameSender({ open: true, bufferedAmount: 0, send: (frame) => sent.push(frame) }, 100, 50);
  sender.send(Buffer.from("a"));
  sender.send(Buffer.from("b"));
  assert.deepEqual(sent.map(String), ["a", "b"]);
});

test("a slow connection gets only the latest frame once it has caught up", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const sent: Buffer[] = [];
    const socket = { open: true, bufferedAmount: 500, send: (frame: Buffer) => sent.push(frame) };
    const sender = new FrameSender(socket, 100, 50);
    sender.send(Buffer.from("a"));
    sender.send(Buffer.from("b"));
    sender.send(Buffer.from("c"));
    assert.deepEqual(sent, []);
    mock.timers.tick(50);
    assert.deepEqual(sent, [], "still behind, so it waits on");
    socket.bufferedAmount = 0;
    mock.timers.tick(50);
    assert.deepEqual(sent.map(String), ["c"]);
    mock.timers.tick(500);
    assert.deepEqual(sent.map(String), ["c"], "the frame is not sent twice");
  } finally {
    mock.timers.reset();
  }
});

test("nothing is sent to a closed connection, and stopping drops what was waiting", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const sent: Buffer[] = [];
    const socket = { open: false, bufferedAmount: 0, send: (frame: Buffer) => sent.push(frame) };
    const sender = new FrameSender(socket, 100, 50);
    sender.send(Buffer.from("a"));
    socket.open = true;
    socket.bufferedAmount = 500;
    sender.send(Buffer.from("b"));
    sender.stop();
    socket.bufferedAmount = 0;
    mock.timers.tick(500);
    assert.deepEqual(sent, []);
  } finally {
    mock.timers.reset();
  }
});

test("the page asks the session to follow the show with a snapshot id, and anything else is refused", async () => {
  assert.equal((await call("POST", `${live}/follow?snapshot=4`)).code, 200);
  assert.deepEqual(session.calls, ["follow 4"]);
  for (const path of [`${live}/follow`, `${live}/follow?snapshot=-1`, `${live}/follow?snapshot=x`, `${live}/follow?snapshot=1.5`]) {
    assert.equal((await call("POST", path)).code, 400, path);
  }
  assert.equal((await call("GET", `${live}/follow?snapshot=4`)).code, 405);
  const forwarded = await call("POST", `${live}/follow?snapshot=4`, { "x-forwarded-for": "203.0.113.9" });
  assert.equal(forwarded.code, 403);
  assert.deepEqual(session.calls, ["follow 4"]);
});

test("the page in a frame asks for the product's data to be put back, and hears why when it cannot be", async () => {
  session.current = READY;
  const done = await call("POST", `${live}/reset`);
  assert.deepEqual([done.code, JSON.parse(done.body)], [200, { note: null, status: READY }]);
  session.failRestore = "The live page is asleep";
  const failed = await call("POST", `${live}/reset`);
  assert.deepEqual([failed.code, JSON.parse(failed.body)], [409, { error: "The live page is asleep" }]);
  assert.equal((await call("GET", `${live}/reset`)).code, 405);
  assert.equal((await call("POST", `${live}/reset`, { "x-forwarded-for": "203.0.113.9" })).code, 403);
  assert.deepEqual(session.calls, ["put back", "put back"]);
});

test("a page in a frame joins over the stream without pictures, says when it is ready, and answers the copy's commands", async () => {
  session.current = READY;
  const client = await connect({}, "?role=frame");
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual([client.texts.length, client.frames.length, session.watchers.size], [0, 0, 0], "it is not a watcher, so it gets no status and no screencast");
  assert.equal(session.frames.current(), null);
  client.socket.send(JSON.stringify({ type: "frame", ready: true }));
  await until("the page to be ready", () => session.frames.current() !== null);
  const host = session.frames.current();
  assert.ok(host);

  const looking = session.frames.look(host);
  await until("the command", () => client.texts.length === 1);
  assert.deepEqual(client.texts[0], { type: "page", id: 1, command: "look" });
  client.socket.send(JSON.stringify({ type: "paged", id: 1, ok: true, result: { url: "/#request", title: "Clean Home", aria: "- heading" } }));
  assert.deepEqual(await looking, { url: "/#request", title: "Clean Home", aria: "- heading" });

  const serializing = session.frames.serialize(host);
  await until("the second command", () => client.texts.length === 2);
  const html = `<!doctype html><p>${"x".repeat(200_000)}</p>`;
  const posted = await call("POST", `${live}/paged`, { "content-type": "application/json" }, JSON.stringify({ id: 2, ok: true, result: { url: "/", title: "", html } }));
  assert.deepEqual([posted.code, JSON.parse(posted.body)], [200, { taken: true }]);
  assert.equal((await serializing).html, html, "a page too large for the stream comes back by POST");

  assert.equal((await call("POST", `${live}/paged`, {}, "nonsense")).code, 400);
  assert.deepEqual(JSON.parse((await call("POST", `${live}/paged`, {}, JSON.stringify({ id: 7, ok: true, result: {} }))).body), { taken: false });
  assert.equal((await call("POST", `${live}/paged`, { "x-forwarded-for": "203.0.113.9" }, JSON.stringify({ id: 7, ok: true, result: {} }))).code, 403);

  const acting = session.frames.act(host, { text: "Send", action: "click", find: "role", role: "button", query: "Send", value: "" }, "show");
  client.socket.close();
  await assert.rejects(acting, /closed the page/);
  await until("the page to leave", () => session.frames.current() === null);
});

test("the page in a frame keeps the session awake with a POST, and only with the key", async () => {
  assert.equal((await call("POST", `${live}/keep`)).code, 200);
  assert.equal((await call("GET", `${live}/keep`)).code, 405);
  assert.equal((await call("POST", `${live}/keep`, { "x-forwarded-for": "203.0.113.9" })).code, 403);
  assert.deepEqual(session.calls, ["keep"]);
});
