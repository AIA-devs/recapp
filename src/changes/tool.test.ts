import assert from "node:assert/strict";
import { test } from "node:test";
import { handleMessage } from "../ask/mcp.js";
import { allowedToolNames, AnswerTools, TOOLS } from "../ask/tools.js";
import type { Moment } from "../ask/types.js";
import { EDIT_CHANGE, RECORD_CHANGE, REMOVE_CHANGE } from "./rule.js";
import { changeParts } from "./text.js";
import { changeId, EDIT_CHANGE_TOOL, editArguments, editedText, recordArguments, RECORD_CHANGE_TOOL, REMOVE_CHANGE_TOOL } from "./tool.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };

function tools(onRecordChange?: (args: Record<string, unknown>) => Promise<{ text: string; isError: boolean }>): AnswerTools {
  return new AnswerTools({ live: null, at, duration: 20_000, productUrl: null, onAction: () => {}, onSeek: () => {}, onRecordChange });
}

test("record_change sits next to the four answer tools and is allowed without asking", () => {
  assert.deepEqual(
    TOOLS.map((tool) => tool.name),
    ["look_at_page", "act_on_page", "point_at_moment", "point_at_visual", "continue_show", "start_recap", RECORD_CHANGE, EDIT_CHANGE, REMOVE_CHANGE],
  );
  assert.ok(allowedToolNames().includes("mcp__recapp__record_change"));
  assert.deepEqual((RECORD_CHANGE_TOOL.inputSchema as { required: string[] }).required, ["request", "understood"]);
  assert.match(RECORD_CHANGE_TOOL.description, /It does not change anything now/);
});

test("the tool server lists record_change and forwards its calls", async () => {
  const listed = (await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" }, async () => ({ text: "", isError: false }))) as { result: { tools: { name: string }[] } };
  assert.ok(listed.result.tools.some((tool) => tool.name === RECORD_CHANGE));
  const forwarded: [string, Record<string, unknown>][] = [];
  const called = (await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: RECORD_CHANGE, arguments: { request: "Green", understood: "Green button" } } }, async (name, args) => {
    forwarded.push([name, args]);
    return { text: "Noted", isError: false };
  })) as { result: { content: { text: string }[]; isError: boolean } };
  assert.deepEqual(forwarded, [[RECORD_CHANGE, { request: "Green", understood: "Green button" }]]);
  assert.equal(called.result.content[0]?.text, "Noted");
});

test("an answer hands record_change to whoever keeps the changes, and refuses it when nobody does", async () => {
  const seen: Record<string, unknown>[] = [];
  const result = await tools(async (args) => {
    seen.push(args);
    return { text: "Noted in their list", isError: false };
  }).call(RECORD_CHANGE, { request: "Make it green", understood: "The button turns green" });
  assert.deepEqual(result, { text: "Noted in their list", isError: false });
  assert.deepEqual(seen, [{ request: "Make it green", understood: "The button turns green" }]);
  assert.deepEqual(await tools().call(RECORD_CHANGE, { request: "x" }), { text: "Change requests cannot be noted right now.", isError: true });
  const failing = await tools(async () => {
    throw new Error("disk full");
  }).call(RECORD_CHANGE, { request: "x" });
  assert.deepEqual(failing, { text: "disk full", isError: true });
});

test("reads the request in their own words and what the copy understood", () => {
  assert.equal(recordArguments({ request: " Could the Post idea button be green? ", understood: "Give the Post idea button a green background instead of the purple one." }), "Could the Post idea button be green?\n\nUnderstood: Give the Post idea button a green background instead of the purple one.");
  assert.equal(recordArguments({ request: "Make it green" }), "Make it green");
  assert.throws(() => recordArguments({ request: "  " }), /"request" must say what they asked for/);
  assert.throws(() => recordArguments({ request: 4 }), /"request" must say/);
  assert.throws(() => recordArguments({ request: "Green", understood: 4 }), /"understood" must be a string/);
  assert.throws(() => recordArguments({ request: "x".repeat(3000), understood: "y".repeat(3000) }), /at most 4000 characters/);
});

test("edit_change and remove_change take the id of a change in their list", () => {
  assert.deepEqual((EDIT_CHANGE_TOOL.inputSchema as { required: string[] }).required, ["id"]);
  assert.deepEqual(Object.keys((EDIT_CHANGE_TOOL.inputSchema as { properties: object }).properties), ["id", "request", "understood"]);
  assert.deepEqual((REMOVE_CHANGE_TOOL.inputSchema as { required: string[] }).required, ["id"]);
  assert.ok(allowedToolNames().includes("mcp__recapp__edit_change"));
  assert.ok(allowedToolNames().includes("mcp__recapp__remove_change"));
  assert.match(EDIT_CHANGE_TOOL.description, /was not sent yet/);
  assert.match(REMOVE_CHANGE_TOOL.description, /was not sent yet/);
});

test("an answer hands edits and removals to whoever keeps the changes, and refuses them when nobody does", async () => {
  const seen: [string, Record<string, unknown>][] = [];
  const answer = new AnswerTools({
    live: null,
    at,
    duration: 20_000,
    productUrl: null,
    onAction: () => {},
    onSeek: () => {},
    onEditChange: async (args) => {
      seen.push(["edit", args]);
      return { text: "Changed", isError: false };
    },
    onRemoveChange: async (args) => {
      seen.push(["remove", args]);
      return { text: "Removed", isError: false };
    },
  });
  assert.deepEqual(await answer.call(EDIT_CHANGE, { id: "a1a1a1a1a1a1", request: "Green" }), { text: "Changed", isError: false });
  assert.deepEqual(await answer.call(REMOVE_CHANGE, { id: "a1a1a1a1a1a1" }), { text: "Removed", isError: false });
  assert.deepEqual(seen, [
    ["edit", { id: "a1a1a1a1a1a1", request: "Green" }],
    ["remove", { id: "a1a1a1a1a1a1" }],
  ]);
  assert.deepEqual(await tools().call(EDIT_CHANGE, { id: "a1a1a1a1a1a1", request: "x" }), { text: "Their list of changes cannot be changed right now.", isError: true });
  assert.deepEqual(await tools().call(REMOVE_CHANGE, { id: "a1a1a1a1a1a1" }), { text: "Their list of changes cannot be changed right now.", isError: true });
});

test("reads an edit and keeps the part of the change that it leaves out", () => {
  const text = "Make it blue\n\nUnderstood: The vote button turns blue";
  assert.deepEqual(changeParts(text), { request: "Make it blue", understood: "The vote button turns blue" });
  assert.deepEqual(changeParts("Bigger title"), { request: "Bigger title", understood: "" });
  assert.deepEqual(editArguments({ id: " a1a1a1a1a1a1 ", understood: "The vote button turns green" }), { id: "a1a1a1a1a1a1", request: null, understood: "The vote button turns green" });
  assert.equal(editedText(text, { request: null, understood: "The vote button turns green" }), "Make it blue\n\nUnderstood: The vote button turns green");
  assert.equal(editedText(text, { request: "Make it green", understood: null }), "Make it green\n\nUnderstood: The vote button turns blue");
  assert.equal(editedText(text, { request: null, understood: "" }), "Make it blue");
  assert.equal(editedText("Bigger title", { request: null, understood: "The title is twice as big" }), "Bigger title\n\nUnderstood: The title is twice as big");
  assert.throws(() => editArguments({ id: "a1a1a1a1a1a1" }), /Give the new "request" or the new "understood"/);
  assert.throws(() => editArguments({ id: "a1a1a1a1a1a1", request: " " }), /"request" must say/);
  assert.throws(() => editArguments({ id: "a1a1a1a1a1a1", understood: 4 }), /"understood" must be a string/);
  assert.throws(() => editArguments({ request: "Green" }), /"id" must be the id of a change/);
  assert.throws(() => changeId({ id: "" }), /"id" must be the id of a change/);
  assert.throws(() => editedText(text, { request: "x".repeat(4001), understood: null }), /at most 4000 characters/);
});
