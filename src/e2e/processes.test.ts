import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { acquireLock, HarnessBusy, holderAlive, releaseLockSync, type LockHolder } from "./lock.js";
import { childEnv, environHas, freePort, ownedProcesses, portFree, RUN_ID, RUN_MARKER, runProcess, sleep, stopOwnedProcesses } from "./processes.js";

const hasProc = await readFile("/proc/self/environ").then(
  () => true,
  () => false,
);

test("gives children the machine's settings without the calling thread's and marks them", () => {
  const env = childEnv(
    { EXTRA: "1" },
    {
      PATH: "/bin",
      ANTHROPIC_API_KEY: "key",
      HTTPS_PROXY: "http://proxy",
      TMPDIR: "/scratch",
      CLAUDE_CODE_SESSION_ID: "parent",
      CLAUDE_PID: "1",
      CLAUDE_CODE_EXECPATH: "/bin/claude",
      RECAPP_PORT: "4821",
      RECAPP_HOME: "/home/someone/.recapp",
      RECAPP_E2E_RUN: "another-run",
      RECAPP_CLAUDE_BIN: "/opt/claude",
    },
    "this-run",
  );
  assert.equal(env.PATH, "/bin");
  assert.equal(env.ANTHROPIC_API_KEY, "key");
  assert.equal(env.HTTPS_PROXY, "http://proxy");
  assert.equal(env.TMPDIR, "/scratch");
  assert.equal(env.RECAPP_CLAUDE_BIN, "/opt/claude");
  assert.equal(env.EXTRA, "1");
  assert.equal(env[RUN_MARKER], "this-run");
  for (const gone of ["CLAUDE_CODE_SESSION_ID", "CLAUDE_PID", "CLAUDE_CODE_EXECPATH", "RECAPP_PORT", "RECAPP_HOME"]) assert.equal(env[gone], undefined, gone);
});

test("finds the marker only as a whole variable", () => {
  const environ = Buffer.from(`PATH=/bin\0${RUN_MARKER}=run-1\0HOME=/home/a\0`);
  assert.ok(environHas(environ, RUN_MARKER, "run-1"));
  assert.ok(!environHas(environ, RUN_MARKER, "run"));
  assert.ok(!environHas(Buffer.from(`X${RUN_MARKER}=run-1\0`), RUN_MARKER, "run-1"));
  assert.ok(!environHas("", RUN_MARKER, "run-1"));
});

test("runs a command and reports its output and exit code", async () => {
  const output = await runProcess(process.execPath, ["-e", "console.log('hi'); console.error('oops'); process.exit(3)"], {
    cwd: tmpdir(),
    env: childEnv(),
    timeoutMs: 10_000,
  });
  assert.equal(output.stdout.trim(), "hi");
  assert.equal(output.stderr.trim(), "oops");
  assert.equal(output.code, 3);
  assert.equal(output.timedOut, false);
});

test("stops a command that runs past its time, with its children", async () => {
  const output = await runProcess(process.execPath, ["-e", "require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); setInterval(() => {}, 1000)"], {
    cwd: tmpdir(),
    env: childEnv({}, process.env, `${RUN_ID}-timeout`),
    timeoutMs: 500,
  });
  assert.equal(output.timedOut, true);
  await sleep(300);
  if (hasProc) assert.deepEqual(ownedProcesses(`${RUN_ID}-timeout`), []);
});

test("finds and stops only the processes that carry this run's marker", { skip: !hasProc && "no /proc here" }, async () => {
  const runId = `${RUN_ID}-sweep`;
  const marked = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { env: childEnv({}, process.env, runId), stdio: "ignore" });
  const unmarked = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { env: childEnv({}, process.env, `${runId}-other`), stdio: "ignore" });
  try {
    await sleep(300);
    assert.deepEqual(
      ownedProcesses(runId).map((found) => found.pid),
      [marked.pid],
    );
    const exited = new Promise((resolve) => marked.once("exit", resolve));
    const stopped = await stopOwnedProcesses(runId);
    assert.deepEqual(
      stopped.map((found) => found.pid),
      [marked.pid],
    );
    await exited;
    assert.equal(unmarked.exitCode, null);
  } finally {
    marked.kill("SIGKILL");
    unmarked.kill("SIGKILL");
  }
});

test("finds a free port and sees a taken one", async () => {
  const port = await freePort();
  assert.notEqual(port, 4821);
  assert.ok(await portFree(port));
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(port, "0.0.0.0", resolve));
  try {
    assert.equal(await portFree(port), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("tells a live lock holder from a dead or reused one", async () => {
  const me: LockHolder = { pid: process.pid, runId: "a", startTicks: "100", startedAt: "", command: "" };
  assert.ok(holderAlive(me, () => "100"));
  assert.ok(!holderAlive(me, () => "200"));
  assert.ok(holderAlive({ ...me, startTicks: null }, () => "200"));
  const gone = spawn(process.execPath, ["-e", ""], { stdio: "ignore" });
  await new Promise((resolve) => gone.once("exit", resolve));
  assert.ok(!holderAlive({ ...me, pid: gone.pid ?? 0 }, () => null));
});

test("lets one run hold the lock and takes over a dead run's lock", async () => {
  const dir = await mkdtemp(join(tmpdir(), "recapp-lock-"));
  const path = join(dir, "harness.lock");
  try {
    const first = await acquireLock(path, "first");
    assert.equal(first.staleRun, null);
    await assert.rejects(acquireLock(path, "second"), HarnessBusy);
    releaseLockSync(path);
    const gone = spawn(process.execPath, ["-e", ""], { stdio: "ignore" });
    await new Promise((resolve) => gone.once("exit", resolve));
    await writeFile(path, JSON.stringify({ pid: gone.pid, runId: "dead-run", startTicks: null, startedAt: "", command: "old" }));
    const taken = await acquireLock(path, "third");
    assert.equal(taken.staleRun, "dead-run");
    assert.equal(JSON.parse(await readFile(path, "utf8")).runId, RUN_ID);
    releaseLockSync(path);
    await assert.rejects(readFile(path, "utf8"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
