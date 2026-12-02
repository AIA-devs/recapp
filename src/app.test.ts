import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import {
  freePort,
  groupListensOn,
  killAllAppsNow,
  groupOf,
  keepProductRegistry,
  planLaunch,
  processSource,
  runCommand,
  runReset,
  setPortVariable,
  startApp,
  startTimeOf,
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

function idle(script = "setTimeout(() => {}, 30000)"): ChildProcess {
  return spawn(process.execPath, ["-e", `${script}; console.log("ready")`], { detached: true, stdio: ["ignore", "pipe", "ignore"], env: withoutSessionVars(process.env) });
}

function ready(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => child.stdout?.once("data", () => resolve()));
}

function running(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null;
}

const DEAD_OWNER = { pid: 999999999, startTime: "12345" };

function entry(child: ChildProcess): { group: number; startTime: string } {
  return { group: child.pid ?? 0, startTime: startTimeOf(child.pid ?? 0) ?? "" };
}

test("reads when a process started, from /proc and from ps alike", { skip: !hasProc && "no /proc here" }, () => {
  for (const how of ["proc", "ps"] as const) {
    const own = startTimeOf(process.pid, how);
    assert.ok(own, how);
    assert.equal(startTimeOf(process.pid, how), own, `${how} gives the same answer twice`);
    assert.equal(startTimeOf(999999999, how), null, how);
    assert.equal(groupOf(process.pid, how), groupOf(process.pid, "proc"), how);
  }
  assert.ok(["proc", "ps"].includes(processSource() ?? ""));
});

test("keeps a list of the product groups it started, with when their first process started, while they run", { skip: !hasProc && "no /proc here" }, async () => {
  const registry = await folder();
  keepProductRegistry(registry);
  const file = join(registry, `${process.pid}.json`);
  const dir = await folder();
  const plan = planLaunch({ start: server(SERVE_PORT), url: "http://127.0.0.1:1", portEnv: "PORT" }, await freePort());
  const app = await startApp(plan, dir, join(dir, "app.log"));
  const kept = JSON.parse(readFileSync(file, "utf8")) as { owner: { pid: number; startTime: string }; groups: { group: number; startTime: string }[] };
  assert.deepEqual(kept.owner, { pid: process.pid, startTime: startTimeOf(process.pid) });
  assert.deepEqual(kept.groups, [{ group: app.pid, startTime: startTimeOf(app.pid) }]);
  const environ = readFileSync(`/proc/${app.pid}/environ`, "utf8");
  assert.doesNotMatch(environ, /RECAPP_PRODUCT/, "nothing is put into the product's environment for its children to inherit");
  await app.stop();
  assert.equal(existsSync(file), false, "the list is gone with the last product");
});

test("stops only the groups a dead RECAPP process listed, and only while their first process is the same one", { skip: !hasProc && "no /proc here" }, async () => {
  const registry = await folder();
  const orphan = idle();
  const stubborn = idle(`process.on("SIGTERM", () => {}); setTimeout(() => {}, 30000)`);
  const reused = idle();
  const ofLiveOwner = idle();
  const unlisted = idle();
  const all = [orphan, stubborn, reused, ofLiveOwner, unlisted];
  try {
    await Promise.all(all.map(ready));
    writeFileSync(join(registry, "999999999.json"), JSON.stringify({ owner: DEAD_OWNER, groups: [entry(orphan), entry(stubborn), { ...entry(reused), startTime: "1" }, { group: process.pid, startTime: startTimeOf(process.pid) }] }));
    writeFileSync(join(registry, "999999998.json"), JSON.stringify({ owner: { pid: process.pid, startTime: startTimeOf(process.pid) }, groups: [entry(ofLiveOwner)] }));
    writeFileSync(join(registry, "999999997.json"), "not json");
    writeFileSync(join(registry, "notes.txt"), "something else");
    const found = await stopLeftProducts(600, registry);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(found.skipped, null);
    assert.deepEqual(found.stopped.map((left) => left.pid).sort(), [orphan.pid, stubborn.pid].sort());
    assert.ok(found.stopped.every((left) => left.command !== ""));
    assert.equal(orphan.signalCode, "SIGTERM");
    assert.equal(stubborn.signalCode, "SIGKILL");
    for (const kept of [reused, ofLiveOwner, unlisted]) assert.equal(running(kept), true, "a group whose first process is another one now, of a live owner, or not listed is left alone");
    assert.deepEqual(readdirSync(registry).sort(), ["999999997.json", "999999998.json", "notes.txt"], "the dead owner's list is removed, the others stay");
  } finally {
    for (const child of all) if (running(child)) child.kill("SIGKILL");
  }
});

test("without a list of started groups there is nothing to stop", async () => {
  assert.deepEqual(await stopLeftProducts(100, null), { stopped: [], skipped: null });
  assert.deepEqual(await stopLeftProducts(100, join(await folder(), "missing")), { stopped: [], skipped: null });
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

test("a reset command that fails is reported with its exit code, and what it printed stays in the log", async () => {
  const dir = await folder();
  const logPath = join(dir, "app.log");
  const command = "echo postgres://admin:secret@db/board is locked >&2; exit 3";
  await assert.rejects(runReset(command, dir, logPath), (error: Error) => {
    assert.ok(error.message.startsWith(`The reset command "${command}" ended with code 3. What it printed is in ${logPath}`));
    assert.equal(error.message.split("is locked").length, 2, "the output itself is not repeated in the message");
    return true;
  });
  assert.match(readFileSync(logPath, "utf8"), /admin:secret@db\/board is locked\n$/);
});

test("a reset command that hangs is stopped", async () => {
  const dir = await folder();
  const tracked = trackedGroups();
  const began = Date.now();
  await assert.rejects(runReset("echo waiting; sleep 30", dir, join(dir, "app.log"), 400), /did not finish within 0\.4 s, so it was stopped\. What it printed is in /);
  assert.ok(Date.now() - began < 3000);
  assert.ok(await untilTracked(tracked));
});

test("a command gives back what it printed, runs with the variables it is given, and keeps hidden what it is told to hide", async () => {
  const dir = await folder();
  const logPath = join(dir, "app.log");
  const printed = await runCommand('echo "for $WHO"; echo noise >&2; echo token-123', dir, logPath, { what: "command", env: { WHO: "the owner" }, hide: (output) => output.replaceAll("token-123", "(hidden)") });
  assert.equal(printed, "for the owner\ntoken-123\n", "only what it printed on its output, not its errors");
  const log = readFileSync(logPath, "utf8");
  assert.match(log, /for the owner/);
  assert.match(log, /noise/);
  assert.match(log, /\(hidden\)/);
  assert.doesNotMatch(log, /token-123/);
  await assert.rejects(runCommand("exit 2", dir, logPath, { what: "command that prepares the test account" }), /^Error: The command that prepares the test account "exit 2" ended with code 2/);
});

test("a reset command that cannot be started is reported", async () => {
  const dir = await folder();
  await assert.rejects(runReset("true", join(dir, "missing"), join(dir, "app.log")), /The reset command "true" could not be run/);
});
