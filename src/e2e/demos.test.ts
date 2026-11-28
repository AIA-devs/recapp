import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { test } from "node:test";
import { DEMO_APP, DEMO_SCRIPT, DEMOS, findDemo, IDEA_BOARD, LANDING, THREAD_STATE, THREADS } from "./paths.js";
import { readScript, threadFolder, workingCopyPath } from "./thread.js";

const sandbox = [
  "never stop a process you did not start yourself, and never call any port but this project's own, {port}.",
  "The PORT environment variable is already set to {port}.",
  "start it as a background task with npm start, check it with curl on http://localhost:{port}/ (write the address without quotes), and stop that background task before you end your turn.",
  "Do not write scratch files: keep curl's output on screen, and send a cookie with -H instead of a cookie file.",
];

test("keeps the idea board where it always was", () => {
  assert.equal(findDemo("idea-board"), IDEA_BOARD);
  assert.equal(IDEA_BOARD.app, DEMO_APP);
  assert.equal(IDEA_BOARD.script, DEMO_SCRIPT);
  assert.equal(IDEA_BOARD.state, THREAD_STATE);
  assert.equal(IDEA_BOARD.threads, THREADS);
  assert.equal(workingCopyPath(IDEA_BOARD, "e45e3016-0000-0000-0000-000000000000"), `${THREADS}/e45e3016/idea-board`);
});

test("keeps the landing thread's state and folder apart from the idea board's", () => {
  assert.equal(findDemo("landing"), LANDING);
  const states = new Set(DEMOS.map((demo) => demo.state));
  const threads = new Set(DEMOS.map((demo) => demo.threads));
  assert.equal(states.size, DEMOS.length);
  assert.equal(threads.size, DEMOS.length);
  const cwd = workingCopyPath(LANDING, "0123abcd-0000-0000-0000-000000000000");
  assert.equal(threadFolder(LANDING.threads, cwd), `${LANDING.threads}/0123abcd`);
  assert.equal(threadFolder(IDEA_BOARD.threads, cwd), null);
  assert.equal(threadFolder(LANDING.threads, workingCopyPath(IDEA_BOARD, "0123abcd-0000")), null);
});

test("refuses a demo it does not know and names the ones it does", () => {
  assert.throws(() => findDemo("shop"), /no demo called "shop".*idea-board, landing/);
});

test("gives the landing thread the idea board's sandbox, with the person writing in Russian", async () => {
  const board = await readScript(IDEA_BOARD.script);
  const landing = await readScript(LANDING.script);
  for (const sentence of sandbox) {
    assert.ok(board.system.includes(sentence), sentence);
    assert.ok(landing.system.includes(sentence), sentence);
  }
  assert.match(landing.system, /writes in Russian/);
  assert.equal(landing.messages.length, 3);
  for (const message of landing.messages) assert.match(message, /[а-яё]{4}/i);
  assert.match(landing.messages[0] ?? "", /Оставить заявку/);
  assert.match(landing.messages[1] ?? "", /\/requests/);
  assert.match(landing.messages[2] ?? "", /двух заявок за десять минут/);
});

test("gives the landing page the commands RECAPP looks for and the files the thread may check", async () => {
  const files = await readdir(LANDING.app);
  for (const name of ["package.json", "server.js", "store.js", "reset.js", "seed.json"]) assert.ok(files.includes(name), name);
  assert.ok((await readdir(`${LANDING.app}/public`)).includes("app.js"));
});
