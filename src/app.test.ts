import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { freePort, groupListensOn, planLaunch, setPortVariable, startApp, stopAllApps, withPort } from "./app.js";

const hasProc = (() => {
  try {
    readFileSync("/proc/net/tcp");
    return true;
  } catch {
    return false;
  }
})();

const dirs: string[] = [];

after(async () => {
  await stopAllApps(500);
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

async function folder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-app-"));
  dirs.push(dir);
  return dir;
}

function server(script: string): string {
  return `node -e '${script}'`;
}

const SERVE_PORT = `require("http").createServer((q, s) => s.end(String(process.pid))).listen(Number(process.env.PORT), "127.0.0.1")`;

async function answers(url: string): Promise<boolean> {
  return fetch(url, { signal: AbortSignal.timeout(1000) }).then(
    () => true,
    () => false,
  );
}

async function gone(url: string): Promise<boolean> {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (!(await answers(url))) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

function listen(port: number): Promise<Server> {
  const other = createServer((_req, res) => res.end("someone else"));
  return new Promise((resolve) => other.listen(port, "127.0.0.1", () => resolve(other)));
}

function close(other: Server): Promise<void> {
  return new Promise((resolve) => other.close(() => resolve()));
}

test("moves an address to another port and keeps its path", () => {
  assert.equal(withPort("http://localhost:4870", 41234), "http://localhost:41234");
  assert.equal(withPort("http://localhost:4870/", 41234), "http://localhost:41234/");
  assert.equal(withPort("http://localhost/board?x=1", 41234), "http://localhost:41234/board?x=1");
});

test("replaces a plain port assignment at the start of the command", () => {
  assert.equal(setPortVariable("PORT=4871 npm start", "PORT", "5000"), "PORT=5000 npm start");
  assert.equal(setPortVariable("PORT='4871' node server.js", "PORT", "5000"), "PORT=5000 node server.js");
  assert.equal(setPortVariable("NODE_ENV=dev PORT=4871 npm start", "PORT", "5000"), "NODE_ENV=dev PORT=5000 npm start");
  assert.equal(setPortVariable("npm start", "PORT", "5000"), "npm start");
  assert.equal(setPortVariable("APP_PORT=1 VITE_PORT=2 npm start", "PORT", "5000"), "APP_PORT=1 VITE_PORT=2 npm start");
});

test("refuses a command that sets the port in any other way", () => {
  for (const command of [
    "PORT=$((4870+1)) npm start",
    "PORT=$(get-port) npm start",
    "PORT=`get-port` npm start",
    'PORT="$BASE" npm start',
    'sh -c "PORT=4871 npm start"',
    "cd app && PORT=4871 npm start",
    "export PORT=4871; npm start",
    "env PORT=4871 npm start",
  ]) {
    assert.throws(() => setPortVariable(command, "PORT", "5000"), /sets PORT itself/, command);
  }
});

test("puts the product on the port RECAPP chose when the copy names the variable", () => {
  const plan = planLaunch({ start: "PORT=4871 npm start", url: "http://localhost:4871", portEnv: "PORT" }, 43210);
  assert.deepEqual(plan, {
    command: "PORT=43210 npm start",
    url: "http://localhost:43210",
    portEnv: "PORT",
    port: 43210,
    env: { PORT: "43210" },
  });
  assert.throws(() => planLaunch({ start: "cd app && PORT=4871 npm start", url: "http://localhost:4871", portEnv: "PORT" }, 43210), /sets PORT itself/);
});

test("keeps the address as given when the port cannot be set", () => {
  const plan = planLaunch({ start: "npm start", url: "http://localhost:4870", portEnv: "" }, null);
  assert.deepEqual(plan, { command: "npm start", url: "http://localhost:4870", portEnv: "", port: null, env: {} });
});

test("refuses commands and addresses it cannot use", () => {
  assert.throws(() => planLaunch({ start: " ", url: "http://localhost:1", portEnv: "" }, null), /no command/);
  assert.throws(() => planLaunch({ start: "npm start", url: "localhost:4870", portEnv: "" }, null), /not a web address/);
  assert.throws(() => planLaunch({ start: "npm start", url: "4870", portEnv: "" }, null), /not an address/);
  assert.throws(() => planLaunch({ start: "npm start", url: "https://localhost:4870", portEnv: "" }, null), /cannot record a product served over https/);
  assert.throws(() => planLaunch({ start: "npm start", url: "http://example.com", portEnv: "" }, null), /not on this machine/);
  assert.throws(() => planLaunch({ start: "npm start", url: "http://localhost:1", portEnv: "PORT; rm" }, 5), /not a valid name/);
  assert.throws(() => planLaunch({ start: "npm start", url: "http://localhost:1", portEnv: "PORT" }, null), /free port/);
});

test("finds a port nobody listens on", async () => {
  const port = await freePort();
  assert.ok(port > 0);
  await close(await listen(port));
});

test("tells which process group listens on a port", { skip: !hasProc && "no /proc here" }, async () => {
  const port = await freePort();
  const other = await listen(port);
  try {
    const stat = readFileSync("/proc/self/stat", "utf8");
    const ownGroup = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[2]);
    assert.equal(groupListensOn(ownGroup, port), true);
    assert.equal(groupListensOn(ownGroup + 1_000_000, port), false);
  } finally {
    await close(other);
  }
});

test("does not adopt something that already answers at the address", async () => {
  const port = await freePort();
  const other = await listen(port);
  const dir = await folder();
  try {
    const plan = planLaunch({ start: "sleep 30", url: `http://127.0.0.1:${port}`, portEnv: "" }, null);
    await assert.rejects(startApp(plan, dir, join(dir, "app.log")), /already answering/);
  } finally {
    await close(other);
  }
});

test("does not adopt something that starts answering while the product is starting", { skip: !hasProc && "no /proc here" }, async () => {
  const port = await freePort();
  const dir = await folder();
  const plan = planLaunch({ start: "sleep 30", url: `http://127.0.0.1:${port}`, portEnv: "" }, null);
  const starting = startApp(plan, dir, join(dir, "app.log"));
  await new Promise((resolve) => setTimeout(resolve, 300));
  const other = await listen(port);
  try {
    await assert.rejects(starting, /Something else started answering/);
  } finally {
    await close(other);
  }
});

test("starts the product with the chosen port, checks it owns the port and stops it", async () => {
  const dir = await folder();
  const port = await freePort();
  const plan = planLaunch({ start: server(SERVE_PORT), url: "http://127.0.0.1:1", portEnv: "PORT" }, port);
  const app = await startApp(plan, dir, join(dir, "app.log"));
  assert.equal(app.url, `http://127.0.0.1:${port}`);
  assert.equal(app.ownerChecked, hasProc);
  assert.ok(await answers(app.url));
  await app.stop();
  assert.ok(await gone(app.url));
});

test("stops a product whose start command puts it in the background", async () => {
  const dir = await folder();
  const port = await freePort();
  const plan = planLaunch({ start: `${server(SERVE_PORT)} &`, url: "http://127.0.0.1:1", portEnv: "PORT" }, port);
  await assert.rejects(startApp(plan, dir, join(dir, "app.log")), /has to stay in the foreground/);
  assert.ok(await gone(`http://127.0.0.1:${port}`));
});

test("stops the whole product even when its first process has already exited", async () => {
  const dir = await folder();
  const port = await freePort();
  const plan = planLaunch({ start: `${server(SERVE_PORT)} & exec sleep 30`, url: "http://127.0.0.1:1", portEnv: "PORT" }, port);
  const app = await startApp(plan, dir, join(dir, "app.log"));
  process.kill(app.pid, "SIGKILL");
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.ok(await answers(app.url));
  await app.stop();
  assert.ok(await gone(app.url));
});

test("kills a product that ignores SIGTERM when everything is stopped", async () => {
  const dir = await folder();
  const port = await freePort();
  const stubborn = `process.on("SIGTERM", () => {}); ${SERVE_PORT}`;
  const plan = planLaunch({ start: server(stubborn), url: "http://127.0.0.1:1", portEnv: "PORT" }, port);
  const app = await startApp(plan, dir, join(dir, "app.log"));
  await stopAllApps(300);
  assert.ok(await gone(app.url));
});
