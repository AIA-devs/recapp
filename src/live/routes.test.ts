import assert from "node:assert/strict";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, test } from "node:test";
import { WebSocket } from "ws";
import { Access } from "../access.js";
import { FrameRoom } from "./frames.js";
import { attachLive, type Watched } from "./routes.js";
import { ASLEEP, type LiveStatus } from "./status.js";

const RECAP = "0a1b2c3d";
const KEY = "c".repeat(64);
const COOKIE = `recapp_key_4821=${KEY}`;
const READY: LiveStatus = { ...ASLEEP, state: "ready", embed: { port: 4900 } };

class FakeSession implements Watched {
  readonly frames = new FrameRoom();
  current: LiveStatus = { ...ASLEEP };
  calls: string[] = [];
  failReset: string | null = null;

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

  keep(): LiveStatus {
    this.calls.push("keep");
    return this.current;
  }

  putBack(): Promise<string | null> {
    this.calls.push("put back");
    return this.failReset === null ? Promise.resolve(null) : Promise.reject(new Error(this.failReset));
  }

  signIn(): Promise<{ status: LiveStatus; declared: string | null }> {
    this.calls.push("sign in");
    return this.failReset === null ? Promise.resolve({ status: this.current, declared: "http://localhost:3001" }) : Promise.reject(new Error(this.failReset));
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
}

function connect(headers: Record<string, string> = {}): Promise<Client> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}${live}/frame`, { headers });
    sockets.push(socket);
    const client: Client = { socket, texts: [] };
    socket.on("message", (data, isBinary) => {
      if (!isBinary) client.texts.push(JSON.parse(data.toString()) as Record<string, unknown>);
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

test("asking for the sign-in answers with where the product is and the address it calls its own, or says why it cannot", async () => {
  session.current = READY;
  const asked = await call("POST", `${live}/signin`);
  assert.deepEqual([asked.code, JSON.parse(asked.body)], [200, { status: READY, declared: "http://localhost:3001" }]);
  assert.equal((await call("GET", `${live}/signin`)).code, 405);
  session.failReset = "The product did not start";
  const failed = await call("POST", `${live}/signin`);
  assert.deepEqual([failed.code, failed.body], [409, JSON.stringify({ error: "The product did not start" })]);
  assert.deepEqual(session.calls, ["sign in", "sign in"]);
});

test("wrong methods, a missing recap and a frame channel asked for without a WebSocket are answered plainly", async () => {
  assert.equal((await call("POST", live)).code, 405);
  assert.equal((await call("GET", `${live}/wake`)).code, 405);
  assert.equal((await call("GET", `${live}/sleep`)).code, 405);
  assert.equal((await call("GET", `${live}/frame`)).code, 426);
  assert.equal((await call("GET", "/api/recaps/ffffffff/live")).code, 404);
  assert.equal((await call("POST", "/api/recaps/ffffffff/live/wake")).code, 404);
  assert.deepEqual(session.calls, []);
});

test("everything else is left to the handlers that were there before", async () => {
  for (const path of ["/api/recaps", `/api/recaps/${RECAP}`, `/api/recaps/${RECAP}/live/other`, `/api/recaps/${RECAP}/live/stream`, `/api/recaps/${RECAP}/live/follow`, "/"]) {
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

test("a forwarded request without the viewer key is refused on the status, the wake and the frame channel", async () => {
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
  client.socket.send(JSON.stringify({ type: "frame", ready: true }));
  await until("the page to be ready", () => session.frames.current() !== null);
  const sleep = await call("POST", `${live}/sleep`, keyed);
  assert.equal(sleep.code, 403);
  assert.match(sleep.body, /only available on the machine/);
  assert.ok(!session.calls.includes("sleep"));
  assert.equal((await call("POST", `${live}/sleep`)).code, 200);
});

test("a page served by RECAPP itself may use the routes and the frame channel", async () => {
  const headers = { origin: `http://127.0.0.1:${port}` };
  assert.equal((await call("POST", `${live}/wake`, headers)).code, 200);
  const client = await connect(headers);
  client.socket.send(JSON.stringify({ type: "frame", ready: true }));
  await until("the page to be ready", () => session.frames.current() !== null);
});

test("a frame channel for a recap that does not exist, or a WebSocket on another live route, is refused", async () => {
  for (const [path, code] of [
    ["/api/recaps/ffffffff/live/frame", 404],
    [`${live}/stream`, 404],
  ] as const) {
    await assert.rejects(
      new Promise((resolve, reject) => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
        sockets.push(socket);
        socket.once("open", resolve);
        socket.once("unexpected-response", (_request, response) => reject(new Error(`refused with ${response.statusCode}`)));
        socket.once("error", reject);
      }),
      new RegExp(`refused with ${code}`),
      path,
    );
  }
});

test("a message larger than the frame channel allows closes the connection", async () => {
  const client = await connect();
  const closed = new Promise<number>((resolve) => client.socket.once("close", (code) => resolve(code)));
  client.socket.send(JSON.stringify({ type: "paged", id: 1, ok: true, result: { html: "x".repeat(100_000) } }));
  assert.equal(await closed, 1009);
});

test("the page in a frame asks for the product's data to be put back, and hears why when it cannot be", async () => {
  session.current = READY;
  const done = await call("POST", `${live}/reset`);
  assert.deepEqual([done.code, JSON.parse(done.body)], [200, { note: null, status: READY }]);
  session.failReset = "The live page is asleep";
  const failed = await call("POST", `${live}/reset`);
  assert.deepEqual([failed.code, JSON.parse(failed.body)], [409, { error: "The live page is asleep" }]);
  assert.equal((await call("GET", `${live}/reset`)).code, 405);
  assert.equal((await call("POST", `${live}/reset`, { "x-forwarded-for": "203.0.113.9" })).code, 403);
  assert.deepEqual(session.calls, ["put back", "put back"]);
});

test("a page in a frame joins the frame channel, says when it is ready, and answers the copy's commands", async () => {
  session.current = READY;
  const client = await connect();
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(client.texts.length, 0, "the channel sends nothing until the copy has a command");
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
  assert.equal((await serializing).html, html, "a page too large for the channel comes back by POST");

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
