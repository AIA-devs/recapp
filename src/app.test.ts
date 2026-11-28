import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import {
  freePort,
  groupListensOn,
  killAllAppsNow,
  ownerMark,
  parseOwnerMark,
  planLaunch,
  PRODUCT_OWNER,
  runReset,
  setPortVariable,
  startApp,
  stopAllApps,
  stopLeftProducts,
  trackedGroups,
  withPort,
} from "./app.js";
import { withoutSessionVars } from "./env.js";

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

const DIES_ON_REQUEST = `require("http").createServer((q, s) => { s.end("ok"); if (q.url === "/die") setTimeout(() => process.exit(0), 20); }).listen(Number(process.env.PORT), "127.0.0.1")`;

async function settled(promise: Promise<void>, limitMs: number): Promise<boolean> {
  return Promise.race([promise.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), limitMs))]);
}

async function untilTracked(count: number): Promise<boolean> {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (trackedGroups() === count) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

test("says when the product has exited after it was stopped", async () => {
  const dir = await folder();
  const tracked = trackedGroups();
  const plan = planLaunch({ start: server(SERVE_PORT), url: "http://127.0.0.1:1", portEnv: "PORT" }, await freePort());
  const app = await startApp(plan, dir, join(dir, "app.log"));
  assert.equal(trackedGroups(), tracked + 1);
  assert.equal(await settled(app.exited, 200), false);
  await app.stop();
  assert.equal(await settled(app.exited, 2000), true);
  assert.equal(trackedGroups(), tracked);
});

test("says when the product died on its own, forgets its group and signals nothing afterwards", async () => {
  const dir = await folder();
  const tracked = trackedGroups();
  const plan = planLaunch({ start: server(DIES_ON_REQUEST), url: "http://127.0.0.1:1", portEnv: "PORT" }, await freePort());
  const app = await startApp(plan, dir, join(dir, "app.log"));
  assert.equal(trackedGroups(), tracked + 1);
  await fetch(`${app.url}/die`).catch(() => null);
  assert.equal(await settled(app.exited, 3000), true);
  assert.ok(await untilTracked(tracked), "a group that is gone is no longer tracked");
  const began = Date.now();
  await app.stop();
  await stopAllApps(300);
  killAllAppsNow();
  assert.ok(Date.now() - began < 200, "stopping a product that is gone waits for nothing");
  assert.equal(trackedGroups(), tracked);
});

test("keeps tracking a product whose first process exited until the rest is gone", { skip: !hasProc && "no /proc here" }, async () => {
  const dir = await folder();
  const tracked = trackedGroups();
  const plan = planLaunch({ start: `${server(SERVE_PORT)} & exec sleep 30`, url: "http://127.0.0.1:1", portEnv: "PORT" }, await freePort());
  const app = await startApp(plan, dir, join(dir, "app.log"));
  process.kill(app.pid, "SIGKILL");
  assert.equal(await settled(app.exited, 2000), true);
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.equal(trackedGroups(), tracked + 1);
  assert.ok(await answers(app.url));
  await app.stop();
  assert.ok(await gone(app.url));
  assert.equal(trackedGroups(), tracked);
});

test("marks every product with the RECAPP process that started it", { skip: !hasProc && "no /proc here" }, async () => {
  const dir = await folder();
  const plan = planLaunch({ start: server(SERVE_PORT), url: "http://127.0.0.1:1", portEnv: "PORT" }, await freePort());
  const app = await startApp(plan, dir, join(dir, "app.log"));
  const pid = Number(await (await fetch(app.url)).text());
  const environ = readFileSync(`/proc/${pid}/environ`, "utf8").split("\0");
  assert.ok(environ.includes(`${PRODUCT_OWNER}=${ownerMark()}`));
  await app.stop();
});

test("reads the mark of the process that owns a product", () => {
  assert.deepEqual(parseOwnerMark("4321:987654"), { pid: 4321, startTime: "987654" });
  assert.deepEqual(parseOwnerMark(ownerMark()), { pid: process.pid, startTime: ownerMark().split(":")[1] });
  for (const value of ["", "4321", "4321:", ":987", "0:987", "-4:987", "4321:98x", "abc:987", "4321:987:1", " 4321:987", "4321:987\n", "99999999999:1"]) {
    assert.equal(parseOwnerMark(value), null, JSON.stringify(value));
  }
});

function marked(mark: string, script = "setTimeout(() => {}, 30000)"): ChildProcess {
  return spawn(process.execPath, ["-e", `${script}; console.log("ready")`], { detached: true, stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, [PRODUCT_OWNER]: mark } });
}

function ready(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => child.stdout?.once("data", () => resolve()));
}

function running(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null;
}

test("stops products a dead RECAPP process left behind and leaves the others alone", { skip: !hasProc && "no /proc here" }, async () => {
  const ownStart = ownerMark().split(":")[1] ?? "";
  const orphan = marked("999999999:12345");
  const reused = marked(`${process.pid}:${ownStart === "1" ? "2" : "1"}`);
  const stubborn = marked("999999998:12345", `process.on("SIGTERM", () => {}); setTimeout(() => {}, 30000)`);
  const ours = marked(ownerMark());
  const unreadable = marked("somebody else");
  const unmarked = spawn(process.execPath, ["-e", "setTimeout(() => {}, 30000)"], { detached: true, stdio: "ignore", env: withoutSessionVars(process.env) });
  const all = [orphan, reused, stubborn, ours, unreadable, unmarked];
  try {
    await Promise.all([orphan, reused, stubborn, ours, unreadable].map(ready));
    const found = await stopLeftProducts(600);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const pids = found.map((left) => left.pid);
    for (const left of [orphan, reused, stubborn]) {
      assert.ok(pids.includes(left.pid ?? 0), "a product of a dead owner is reported");
      assert.equal(running(left), false, "a product of a dead owner is stopped");
    }
    assert.equal(orphan.signalCode, "SIGTERM");
    assert.equal(stubborn.signalCode, "SIGKILL");
    assert.ok(found.every((left) => left.command !== ""));
    for (const kept of [ours, unreadable, unmarked]) {
      assert.ok(!pids.includes(kept.pid ?? 0));
      assert.equal(running(kept), true, "a process of a live owner, or without a readable mark, is left alone");
    }
    assert.ok(!pids.includes(process.pid));
  } finally {
    for (const child of all) if (running(child)) child.kill("SIGKILL");
  }
});

test("runs the reset command in the project folder and keeps its output in the log", async () => {
  const dir = await folder();
  const logPath = join(dir, "app.log");
  await runReset("echo cleaning the board && echo clean > state.txt", dir, logPath);
  assert.equal(readFileSync(join(dir, "state.txt"), "utf8").trim(), "clean");
  const log = readFileSync(logPath, "utf8");
  assert.match(log, /\$ echo cleaning the board && echo clean > state.txt/);
  assert.match(log, /cleaning the board/);
});

test("a reset command that fails is reported with what it printed", async () => {
  const dir = await folder();
  await assert.rejects(runReset("echo the data file is locked >&2; exit 3", dir, join(dir, "app.log")), (error: Error) => {
    assert.match(error.message, /The reset command "echo the data file is locked >&2; exit 3" ended with code 3/);
    assert.match(error.message, /the data file is locked/);
    return true;
  });
});

test("a reset command that hangs is stopped", async () => {
  const dir = await folder();
  const tracked = trackedGroups();
  const began = Date.now();
  await assert.rejects(runReset("echo waiting; sleep 30", dir, join(dir, "app.log"), 400), /did not finish within 0\.4 s, so it was stopped\nwaiting/);
  assert.ok(Date.now() - began < 3000);
  assert.ok(await untilTracked(tracked));
});

test("a reset command that cannot be started is reported", async () => {
  const dir = await folder();
  await assert.rejects(runReset("true", join(dir, "missing"), join(dir, "app.log")), /Could not run the reset command "true"/);
});
