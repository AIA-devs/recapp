import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { NEW_AGENT_ID, ORIGIN_FALLBACK_NAME } from "./agent-names.js";
import { addressName, isInside, isRecappSession, localAgents, parseAgentList, parseSessionFile, type Discovery, type RunningSession, type TranscriptFacts } from "./claude-local.js";
import { PROMPT_MARK } from "./mark.js";

const FIXTURE = fileURLToPath(new URL("../../src/agents/fixtures/claude-agents.json", import.meta.url));
const PROJECT = "/work/idea-board";
const ORIGIN = "aaaaaaaa-0000-4000-8000-000000000001";
const COPY = "aaaaaaaa-0000-4000-8000-000000000008";

const person = (first: string, extra: Partial<TranscriptFacts> = {}): TranscriptFacts => ({ first, last: first, mode: "default", entrypoint: "t3-code", title: null, ...extra });

function fake(sessions: RunningSession[], overrides: Partial<Discovery> = {}): Discovery & { asked: string[] } {
  const asked: string[] = [];
  const facts: Record<string, TranscriptFacts> = {
    [ORIGIN]: person("Build an idea board", { mode: "bypassPermissions", title: "Build the idea board" }),
    "aaaaaaaa-0000-4000-8000-000000000002": person("Make the board look nicer"),
    "aaaaaaaa-0000-4000-8000-000000000003": person("Add search to the board"),
    "aaaaaaaa-0000-4000-8000-000000000006": person("Build an idea board", { last: `${PROMPT_MARK}\n\nRECAPP is preparing a recap`, entrypoint: "sdk-cli" }),
    "aaaaaaaa-0000-4000-8000-000000000007": person(`${PROMPT_MARK}\n\nThe person who watched RECAPP's recap`, { entrypoint: "sdk-cli" }),
    "aaaaaaaa-0000-4000-8000-000000000009": person("Tidy the styles"),
  };
  const requests: Record<string, string[]> = {
    [ORIGIN]: ["Build an idea board", "Add voting", "Let a vote be taken back"],
    "aaaaaaaa-0000-4000-8000-000000000002": [`Make the board look nicer: ${"x".repeat(300)}`],
    "aaaaaaaa-0000-4000-8000-000000000003": ["Add search to the board"],
  };
  return {
    asked,
    running: async () => sessions,
    facts: async (id) => {
      asked.push(id);
      return facts[id] ?? null;
    },
    requests: async (id) => requests[id] ?? [],
    gitDir: async (cwd) => (cwd.startsWith("/work/idea-board") ? "/work/idea-board/.git" : cwd.startsWith("/work/other") ? "/work/other-project/.git" : null),
    branch: async (cwd) => (cwd.endsWith("/search") ? "search" : "main"),
    ...overrides,
  };
}

test("reads the sessions `claude agents --json` prints and skips entries it cannot use", async () => {
  const sessions = parseAgentList(await readFile(FIXTURE, "utf8"));
  assert.ok(sessions);
  assert.equal(sessions.length, 9);
  assert.deepEqual(sessions[1], { pid: 107248, sessionId: "aaaaaaaa-0000-4000-8000-000000000002", name: "Style the board", cwd: "/work/idea-board/web", status: "busy" });
  assert.equal(parseAgentList("not json"), null);
  assert.equal(parseAgentList('{"pid": 1}'), null);
  assert.deepEqual(parseAgentList('[{"pid": 5, "sessionId": "s", "cwd": "/x", "name": "  two\\u0007  words ", "status": "asleep"}]'), [{ pid: 5, sessionId: "s", cwd: "/x", name: "two words", status: null }]);
});

test("reads a session file as the fallback, with the start time of its process", () => {
  const raw = JSON.stringify({ pid: 116953, sessionId: "s1", cwd: "/work/idea-board", procStart: "88410936", name: "peer", status: "idle", kind: "interactive" });
  assert.deepEqual(parseSessionFile(raw), { pid: 116953, sessionId: "s1", cwd: "/work/idea-board", name: "peer", status: "idle", procStart: "88410936" });
  assert.equal(parseSessionFile("{"), null);
  assert.equal(parseSessionFile(JSON.stringify({ pid: "1", sessionId: "s", cwd: "/" })), null);
});

test("lists the thread of the recap first, the running sessions of the same project or repository, and a new agent last", async () => {
  const sessions = parseAgentList(await readFile(FIXTURE, "utf8")) ?? [];
  const discovery = fake(sessions);
  const agents = await localAgents({ session: { agent: "claude-code", sessionId: ORIGIN, cwd: PROJECT }, exclude: [COPY] }, discovery);
  assert.deepEqual(
    agents.map((agent) => [agent.name, agent.kind, agent.status, agent.where, agent.origin]),
    [
      ["Build the idea board", "running", "idle", null, true],
      ["Style the board", "running", "busy", "web", false],
      ["Add search", "running", "idle", "branch search, /work/idea-board-worktrees/search", false],
      ["Style the board", "running", "idle", null, false],
      ["A new agent", "new", "new", null, false],
    ],
  );
  const [origin, styling, search, twin, fresh] = agents;
  assert.deepEqual(origin?.requests, ["Build an idea board", "Add voting"], "the digest holds the first two requests");
  assert.equal(origin?.holds, true, "a session in bypassPermissions mode holds RECAPP's messages for approval");
  assert.equal(search?.holds, false);
  assert.equal(styling?.requests[0]?.length, 200, "a long request is clipped");
  assert.ok(styling?.requests[0]?.endsWith("…"));
  assert.match(styling?.problem ?? "", /Another running session is also called "Style the board"/);
  assert.match(twin?.problem ?? "", /cannot tell them apart/);
  assert.equal(origin?.problem, null);
  assert.equal(fresh?.id, NEW_AGENT_ID);
  assert.ok(!agents.some((agent) => agent.cwd === "/work/other-project"), "a session of another repository is not offered");
  assert.ok(!agents.some((agent) => agent.name === "recapp"), "RECAPP's helper runs are not offered");
  assert.ok(!agents.some((agent) => agent.id === COPY), "the copy of a recap is not offered");
  assert.ok(!agents.some((agent) => agent.name.startsWith("recapp: ")), "an agent RECAPP started, whose first prompt carries the mark, is not offered");
  assert.ok(!agents.some((agent) => agent.id === "aaaaaaaa-0000-4000-8000-000000000006"), "a headless run whose latest prompt carries the mark, such as a fork RECAPP asks, is not offered");
});

test("the thread of the recap is offered even when it does not run, by the name in its transcript", async () => {
  const discovery = fake([]);
  const agents = await localAgents({ session: { agent: "claude-code", sessionId: ORIGIN, cwd: PROJECT }, exclude: [] }, discovery);
  assert.deepEqual(
    agents.map((agent) => [agent.id, agent.kind, agent.status, agent.name, agent.holds]),
    [
      [ORIGIN, "thread", "stopped", "Build the idea board", false],
      [NEW_AGENT_ID, "new", "new", "A new agent", false],
    ],
  );
  const nameless = await localAgents({ session: { agent: "claude-code", sessionId: "unknown", cwd: PROJECT }, exclude: [] }, fake([]));
  assert.equal(nameless[0]?.name, ORIGIN_FALLBACK_NAME);
  const broken = await localAgents({ session: { agent: "claude-code", sessionId: ORIGIN, cwd: PROJECT }, exclude: [] }, fake([], { running: async () => Promise.reject(new Error("no claude")) }));
  assert.deepEqual(
    broken.map((agent) => agent.kind),
    ["thread", "new"],
  );
});

test("a project outside any repository offers only sessions inside its folder", async () => {
  const sessions: RunningSession[] = [
    { pid: 1, sessionId: "inside", name: "Inside", cwd: "/plain/app/src", status: "idle" },
    { pid: 2, sessionId: "beside", name: "Beside", cwd: "/plain/app-two", status: "idle" },
  ];
  const agents = await localAgents({ session: { agent: "claude-code", sessionId: ORIGIN, cwd: "/plain/app" }, exclude: [] }, fake(sessions, { gitDir: async () => null }));
  assert.deepEqual(
    agents.map((agent) => agent.name),
    ["Build the idea board", "Inside", "A new agent"],
  );
});

test("tells RECAPP's own sessions apart and names folders inside the project", () => {
  const exclude = new Set(["copy"]);
  assert.equal(isRecappSession({ sessionId: "copy", name: "x" }, null, exclude), true);
  assert.equal(isRecappSession({ sessionId: "a", name: "recapp" }, null, exclude), true);
  assert.equal(isRecappSession({ sessionId: "a", name: "x" }, person(`${PROMPT_MARK}\n\nWork`), exclude), true);
  assert.equal(isRecappSession({ sessionId: "a", name: "x" }, person("Mine", { last: `${PROMPT_MARK}\n\nAsk`, entrypoint: "sdk-cli" }), exclude), true);
  assert.equal(isRecappSession({ sessionId: "a", name: "x" }, person("Mine", { last: `${PROMPT_MARK}\n\nAsk`, entrypoint: "cli" }), exclude), false, "a person's interactive thread stays a candidate");
  assert.equal(isRecappSession({ sessionId: "a", name: "x" }, null, exclude), false);
  assert.equal(isInside("/a/b", "/a/b"), true);
  assert.equal(isInside("/a/b/c", "/a/b"), true);
  assert.equal(isInside("/a/bc", "/a/b"), false);
  assert.equal(isInside("/a/b/..c", "/a/b"), true);
  assert.equal(isInside("/a", "/a/b"), false);
  assert.equal(addressName(" a\n b​ "), "a b");
});
