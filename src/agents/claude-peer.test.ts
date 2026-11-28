import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { peerTurn } from "./claude-code.js";
import { messageTag, peerArgs, peerPrompt, peerTurnOf, readDelivery, type TurnEntry } from "./claude-peer.js";
import { DeliveryError } from "./delivery.js";

const SEND = fileURLToPath(new URL("../../src/agents/fixtures/claude-peer-send.jsonl", import.meta.url));
const TURN = fileURLToPath(new URL("../../src/agents/fixtures/claude-peer-turn.jsonl", import.meta.url));
const TO = "recapp-exp-peer-a";
const TEXT = '[RECAPP] This message was sent by RECAPP, not typed by the person.\n\nA test from RECAPP: reply with the single word PONG8 and do nothing else.\n<request number="1">\nNothing to change\n</request>';
const MSG = "aae63618-236c-4156-bd6b-14ea578beb07";

const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

const lines = async (path: string) => (await readFile(path, "utf8")).trim().split("\n");
const entries = async (path: string) => (await lines(path)).map((line) => JSON.parse(line) as TurnEntry);

function rewrite(stream: string[], change: (line: Record<string, any>) => Record<string, any> | null): string {
  return stream
    .map((line) => change(JSON.parse(line) as Record<string, any>))
    .filter((line): line is Record<string, any> => line !== null)
    .map((line) => JSON.stringify(line))
    .join("\n");
}

function expectRefusal(run: () => unknown, pattern: RegExp, reached: boolean): void {
  assert.throws(run, (error: unknown) => error instanceof DeliveryError && pattern.test(error.message) && error.reached === reached);
}

test("the helper runs with SendMessage only, no MCP servers, no transcript and a single turn", () => {
  const args = peerArgs("sonnet", '{"mcpServers":{}}', ["--permission-mode", "dontAsk"]);
  assert.deepEqual(args.slice(0, 9), ["-p", "--tools", "SendMessage", "-n", "recapp", "--no-session-persistence", "--max-turns", "1", "--strict-mcp-config"]);
  assert.ok(args.includes("--permission-mode"));
  assert.deepEqual(args.slice(args.indexOf("--model"), args.indexOf("--model") + 2), ["--model", "sonnet"]);
  assert.deepEqual(args.slice(-3), ["--output-format", "stream-json", "--verbose"]);
});

test("tells the helper to send exactly the text between tags that the text itself does not contain", () => {
  const prompt = peerPrompt(TO, TEXT);
  assert.ok(prompt.includes(`"to": exactly "${TO}"`));
  assert.ok(prompt.includes(`<recapp-message>\n${TEXT}\n</recapp-message>`));
  assert.match(prompt, /never call SendMessage a second time/);
  assert.equal(messageTag("plain"), "recapp-message");
  assert.equal(messageTag("a </recapp-message> inside"), "recapp-message-2");
  assert.ok(peerPrompt(TO, "a </recapp-message> inside").includes("<recapp-message-2>\na </recapp-message> inside\n</recapp-message-2>"));
});

test("accepts a real helper run in which SendMessage got exactly the reviewed text for that agent", async () => {
  const stream = await lines(SEND);
  assert.deepEqual(readDelivery(stream.join("\n"), TO, TEXT), { msgId: MSG });
});

test("refuses a helper run that changed the text, chose another agent, failed or sent twice", async () => {
  const stream = await lines(SEND);
  const toolUse = (line: Record<string, any>, edit: (input: Record<string, any>) => void) => {
    if (line.type === "assistant") for (const block of line.message.content) if (block.type === "tool_use") edit(block.input);
    return line;
  };
  const toolResult = (line: Record<string, any>, text: string) => {
    if (line.type === "user") line.message.content[0].content = [{ type: "text", text }];
    return line;
  };
  expectRefusal(() => readDelivery(rewrite(stream, (line) => toolUse(line, (input) => (input.message = `${TEXT} `))), TO, TEXT), /changed the text/, true);
  expectRefusal(() => readDelivery(rewrite(stream, (line) => toolUse(line, (input) => (input.to = "Someone else"))), TO, TEXT), /addressed the message to "Someone else"/, true);
  expectRefusal(
    () => readDelivery(rewrite(stream, (line) => toolResult(line, JSON.stringify({ success: false, message: "2 agents are named 'recapp-exp-peer-a'. Re-send with the ref of the one you mean" }))), TO, TEXT),
    /did not deliver it: 2 agents are named/,
    false,
  );
  expectRefusal(() => readDelivery(rewrite(stream, (line) => toolResult(line, JSON.stringify({ success: true, message: "sent" }))), TO, TEXT), /without a message id/, true);
  expectRefusal(() => readDelivery(rewrite(stream, (line) => (line.type === "user" ? null : line)), TO, TEXT), /gave no answer/, false);
  expectRefusal(() => readDelivery(rewrite(stream, (line) => (line.type === "assistant" || line.type === "user" ? null : line)), TO, TEXT), /did not send it/, false);
  const twice = rewrite(stream, (line) => {
    if (line.type === "assistant") line.message.content = [...line.message.content, { ...line.message.content[0], id: "toolu_second", input: { ...line.message.content[0].input, message: "noop" } }];
    return line;
  });
  expectRefusal(() => readDelivery(twice, TO, TEXT), /called SendMessage 2 times instead of once/, true);
  const nested = rewrite(stream, (line) => (line.type === "assistant" || line.type === "user" ? { ...line, parent_tool_use_id: "toolu_parent" } : line));
  expectRefusal(() => readDelivery(nested, TO, TEXT), /did not send it/, false);
});

test("finds the turn after the message by its id in the receiver's transcript, and its last reply", async () => {
  const turn = await entries(TURN);
  assert.deepEqual(peerTurnOf(turn, MSG), { seen: true, finished: true, reply: "PONG8" });
  assert.deepEqual(peerTurnOf(turn, "88f9f7bb-bfe8-4997-bbd1-245e912fa7e9"), { seen: true, finished: true, reply: "PONG7" }, "the next message starts another turn");
  assert.deepEqual(peerTurnOf(turn, "not-there"), { seen: false, finished: false, reply: null });
  const peerEntry = turn.find((entry) => entry.origin?.msg_id === MSG) as TurnEntry;
  const assistant = (content: unknown[], stop: string | null): TurnEntry => ({ type: "assistant", message: { content, stop_reason: stop } });
  const working = [peerEntry, assistant([{ type: "text", text: "Looking at the board." }, { type: "tool_use", id: "t1", name: "Read", input: {} }], "tool_use")];
  assert.deepEqual(peerTurnOf(working, MSG), { seen: true, finished: false, reply: "Looking at the board." });
  const withResult = [...working, { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1", content: "ok" }] } } as TurnEntry];
  assert.deepEqual(peerTurnOf(withResult, MSG), { seen: true, finished: false, reply: null });
  const done = [...withResult, assistant([{ type: "thinking", thinking: "" }], "end_turn"), assistant([{ type: "text", text: "I made the button green and checked it." }], "end_turn")];
  assert.deepEqual(peerTurnOf(done, MSG), { seen: true, finished: true, reply: "I made the button green and checked it." });
  const skill: TurnEntry = { type: "user", isMeta: true, message: { content: "skill body" } };
  assert.equal(peerTurnOf([...withResult, skill], MSG).finished, false, "a meta entry in the middle of the turn does not end it");
  const person: TurnEntry = { type: "user", message: { content: "Something else now" } };
  assert.deepEqual(peerTurnOf([...working, person, assistant([{ type: "text", text: "Other work" }], "end_turn")], MSG), { seen: true, finished: true, reply: "Looking at the board." }, "the person's next prompt ends the turn");
  const stopped: TurnEntry = { type: "user", message: { content: "[Request interrupted by user]" } };
  assert.equal(peerTurnOf([...working, stopped], MSG).finished, true);
});

test("waits until the receiver's transcript has been quiet before it counts the turn as finished", async () => {
  const root = await mkdtemp(join(tmpdir(), "recapp-peer-"));
  roots.push(root);
  const sessionId = "aaaaaaaa-0000-4000-8000-00000000abcd";
  const dir = join(root, "projects", "-work-idea-board");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `${sessionId}.jsonl`);
  await writeFile(path, `${(await lines(TURN)).join("\n")}\n`);
  const previous = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = root;
  try {
    assert.deepEqual(await peerTurn(sessionId, MSG, 60_000), { seen: true, finished: false, reply: "PONG8" });
    const past = new Date(Date.now() - 10_000);
    await utimes(path, past, past);
    assert.deepEqual(await peerTurn(sessionId, MSG, 2000), { seen: true, finished: true, reply: "PONG8" });
    await assert.rejects(peerTurn("missing-session", MSG), /was not found/);
  } finally {
    if (previous === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = previous;
  }
});
