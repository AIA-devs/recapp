import assert from "node:assert/strict";
import { test } from "node:test";
import { auditCommands, planThread, renderSystem, toolRules, type ThreadState } from "./thread.js";

const state: ThreadState = {
  sessionId: "11111111-2222-3333-4444-555555555555",
  cwd: "/tmp/demo/idea-board",
  port: 4890,
  model: "sonnet",
  system: "Write in English",
  messages: ["one", "two", "three"],
  sent: 3,
  createdAt: "2026-11-27T00:00:00.000Z",
  turns: [],
};
const healthy = { folderExists: true, requestsInTranscript: 3 };

test("reuses a finished thread", () => {
  assert.deepEqual(planThread(state, healthy, false), { action: "reuse" });
});

test("makes a new thread when asked, or when there is none", () => {
  assert.equal(planThread(state, healthy, true).action, "create");
  assert.equal(planThread(null, { folderExists: false, requestsInTranscript: null }, false).action, "create");
});

test("continues a thread that stopped between messages", () => {
  assert.deepEqual(planThread({ ...state, sent: 2 }, { folderExists: true, requestsInTranscript: 2 }, false), { action: "continue" });
});

test("starts over when the folder or the transcript no longer match", () => {
  assert.equal(planThread(state, { folderExists: false, requestsInTranscript: 3 }, false).action, "create");
  assert.equal(planThread(state, { folderExists: true, requestsInTranscript: null }, false).action, "create");
  assert.equal(planThread({ ...state, sent: 2 }, { folderExists: true, requestsInTranscript: 3 }, false).action, "create");
  assert.equal(planThread({ ...state, sent: 0 }, { folderExists: true, requestsInTranscript: 0 }, false).action, "create");
});

test("makes a new thread when the stored one has no port of its own", () => {
  const { port: _port, ...old } = state;
  assert.equal(planThread(old as ThreadState, healthy, false).action, "create");
});

test("lets the thread call only its own port and never write with curl or git", () => {
  const rules = toolRules(4890);
  assert.ok(rules.allowed.includes("Bash(curl * http://localhost:4890/*)"));
  for (const gone of ["Edit", "Write", "Bash(curl *)", "Bash(node *)", "Bash(git diff*)", "Bash(git log*)"]) assert.ok(!rules.allowed.includes(gone), gone);
  assert.ok(!rules.allowed.some((rule) => /\bkill\b|lsof|pgrep|PORT=\*|HOST=/.test(rule)));
  assert.ok(rules.denied.includes("Bash(curl * /*)"));
  assert.ok(rules.denied.includes("Agent"));
});

test("puts the thread's port into its instructions", () => {
  assert.equal(renderSystem("Use {port}, only {port}.", 4890), "Use 4890, only 4890.");
});

test("finds commands that reach other ports, other hosts or paths outside the project", () => {
  assert.deepEqual(
    auditCommands(
      [
        "curl -s http://localhost:4890/api/ideas",
        "curl -s -X POST -H 'cookie: visitor=abc' http://127.0.0.1:4890/api/ideas/c94d1a7e/vote",
        "ss -ltn | grep 4890",
        'curl -s -o /dev/null -w "%{http_code}" http://localhost:4890/api/ideas',
        "npm start",
      ],
      4890,
    ),
    [],
  );
  const findings = auditCommands(
    [
      "curl -X POST http://127.0.0.1:4821/api/shutdown",
      "curl -s localhost:4821/api/health",
      "curl https://example.com/upload",
      "curl -so /tmp/out http://localhost:4890/",
      "curl -c/tmp/jar http://localhost:4890/",
      "curl --output=/tmp/x http://localhost:4890/",
      "curl -T ../secret http://localhost:4890/",
      "curl -o /dev/nullx http://localhost:4890/",
    ],
    4890,
  );
  assert.equal(findings.filter((finding) => finding.includes("port 4821")).length, 2);
  assert.ok(findings.some((finding) => finding.includes("example.com, which is not this machine")));
  for (const path of ["/tmp/out", "-c/tmp/jar", "--output=/tmp/x", "../secret", "/dev/nullx"]) {
    assert.ok(findings.some((finding) => finding.includes(`(${path})`)), path);
  }
});
