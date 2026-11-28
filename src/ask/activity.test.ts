import assert from "node:assert/strict";
import { test } from "node:test";
import { ClaudeStreamParser } from "../agents/claude-stream.js";
import { ACTIVITY_LABELS } from "../voice/view.js";
import { activityOf } from "./activity.js";
import { allowedToolNames } from "./tools.js";

test("a tool call of the copy becomes what the viewer is told", () => {
  assert.equal(activityOf("mcp__recapp__record_change"), "change");
  assert.equal(activityOf("mcp__recapp__edit_change"), "edit");
  assert.equal(activityOf("mcp__recapp__remove_change"), "remove");
  assert.equal(activityOf("mcp__recapp__look_at_page"), "page");
  assert.equal(activityOf("mcp__recapp__act_on_page"), "page");
  assert.equal(activityOf("mcp__recapp__point_at_moment"), "thinking");
  assert.equal(activityOf("mcp__recapp__point_at_visual"), "visual");
  for (const tool of ["Read", "Grep", "Glob", "Bash"]) assert.equal(activityOf(tool), "code");
  assert.equal(activityOf("TodoWrite"), "thinking");
  assert.equal(activityOf("mcp__other__record_change"), "thinking");
  for (const tool of allowedToolNames()) assert.ok(activityOf(tool) in ACTIVITY_LABELS, tool);
  assert.deepEqual(ACTIVITY_LABELS, { change: "Writing down your change", edit: "Updating your change", remove: "Removing your change", page: "Trying it on the page", visual: "Showing it on the diagram", code: "Checking the code", thinking: "Thinking" });
});

test("the stream announces a tool call when it starts, before its input is written", () => {
  const parser = new ClaudeStreamParser();
  const start = JSON.stringify({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "toolu_1", name: "mcp__recapp__record_change", input: {} } } });
  const input = JSON.stringify({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '{"text":"Make' } } });
  assert.deepEqual(parser.line(start), [{ type: "tool", name: "mcp__recapp__record_change" }]);
  assert.deepEqual(parser.line(input), []);
  const inner = JSON.stringify({ type: "stream_event", parent_tool_use_id: "toolu_9", event: { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: "toolu_2", name: "Read", input: {} } } });
  assert.deepEqual(parser.line(inner), []);
});
