import assert from "node:assert/strict";
import { test } from "node:test";
import { pointingTime } from "../../ask/visual.js";
import { EDITED_RESULT, noSuchChange, NOTED_RESULT, REMOVED_RESULT, SENT_CHANGE } from "../../changes/tool.js";
import { askHandler, DECLINED, FALLBACK_BETA, MAX_BODY_BYTES, MAX_RESULT_CHARS, MAX_TOOL_ROUNDS, NO_KEY, UNAVAILABLE } from "./ask.js";
import { askBody, claudeStream, fakeServer, framesOf, postJson, testAskData, textBlock, thinkingBlock, toolBlock, turn, type ClaudeEvent, type FakeServer, type Frame } from "./testing.js";

interface SentBody {
  model?: unknown;
  max_tokens?: unknown;
  stream?: unknown;
  thinking?: unknown;
  output_config?: unknown;
  fallbacks?: unknown;
  tool_choice?: unknown;
  system?: { type: string; text: string; cache_control?: unknown }[];
  tools?: { name: string; description: string; input_schema: unknown; eager_input_streaming?: unknown }[];
  messages?: { role: string; content: unknown }[];
}

function sent(server: FakeServer, index: number): SentBody {
  const request = server.received[index];
  assert.ok(request, `request ${index} reached the fake API`);
  return JSON.parse(request.body.toString("utf8")) as SentBody;
}

async function claude(rounds: ClaudeEvent[][]): Promise<FakeServer> {
  let next = 0;
  return fakeServer((_request, res) => {
    const events = rounds[Math.min(next, rounds.length - 1)] ?? [];
    next += 1;
    claudeStream(res, events);
  });
}

const env = (server: FakeServer, extra: Record<string, string> = {}): NodeJS.ProcessEnv => ({ ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: server.url, ...extra });
const named = (frames: Frame[]) => frames.map((frame) => frame.event);

test("streams a tool round then text, runs the tools itself and sends their results back", async () => {
  const data = await testAskData();
  const api = await claude([
    turn(
      [
        thinkingBlock(0),
        textBlock(1, "Let me ", "show you."),
        toolBlock(2, "toolu_1", "point_at_visual", { ids: ["api"], text: "here" }),
        toolBlock(3, "toolu_2", "point_at_moment", { moment: "0:02" }),
        toolBlock(4, "toolu_3", "record_change", { request: "Make it blue", understood: "The Votes API box is blue" }),
      ],
      "tool_use",
    ),
    turn([textBlock(0, "It counts the vote.")], "end_turn"),
  ]);
  try {
    const response = await askHandler(data, env(api)).fetch(postJson(askBody()));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "text/event-stream; charset=utf-8");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-accel-buffering"), "no");
    const frames = await framesOf(response);
    const visual = data.visuals.find((candidate) => candidate.pointIndex === 1);
    assert.ok(visual);
    const at = { time: 1000, pointIndex: 1, beatIndex: 1, snapshotId: null, url: null };
    assert.deepEqual(frames, [
      { event: "answer", data: { delta: "Let me " } },
      { event: "answer", data: { delta: "show you." } },
      { event: "activity", data: { kind: "visual" } },
      { event: "activity", data: { kind: "thinking" } },
      { event: "activity", data: { kind: "change" } },
      { event: "visual", data: { call: 1, pointIndex: 1, ids: ["api"], text: "here", time: pointingTime(data.show.timeline, visual, ["api"], at) } },
      { event: "player", data: { seek: 2000 } },
      { event: "change", data: { request: "Make it blue", understood: "The Votes API box is blue" } },
      { event: "answer", data: { delta: "\n\nIt counts the vote." } },
      { event: "done", data: { answer: "Let me show you.\n\nIt counts the vote." } },
    ]);

    assert.equal(api.received.length, 2);
    const request = api.received[0];
    assert.equal(request?.path, "/v1/messages");
    assert.equal(request?.headers.authorization, "Bearer test-key");
    assert.match(String(request?.headers["anthropic-beta"]), new RegExp(FALLBACK_BETA));
    const first = sent(api, 0);
    assert.equal(first.model, "claude-sonnet-5-5");
    assert.equal(first.max_tokens, 16000);
    assert.equal(first.stream, true);
    assert.equal(first.thinking, undefined);
    assert.equal(first.tool_choice, undefined);
    assert.deepEqual(first.output_config, { effort: "high" });
    assert.equal(first.fallbacks, "default");
    assert.deepEqual(first.system?.map((block) => block.cache_control), [{ type: "ephemeral" }]);
    assert.deepEqual(
      first.tools?.map((tool) => [tool.name, tool.eager_input_streaming]),
      [
        ["point_at_moment", true],
        ["point_at_visual", true],
        ["record_change", true],
        ["edit_change", true],
        ["remove_change", true],
      ],
    );
    assert.equal(first.messages?.length, 1);
    assert.match(String(first.messages?.[0]?.content), /<question>\nWhat happens to the vote\?\n<\/question>/);

    const second = sent(api, 1);
    assert.deepEqual(second.system, first.system);
    assert.deepEqual(second.tools, first.tools);
    assert.deepEqual(second.messages?.[1], {
      role: "assistant",
      content: [
        { type: "thinking", thinking: "", signature: "c2lnbmVk" },
        { type: "text", text: "Let me show you." },
        { type: "tool_use", id: "toolu_1", name: "point_at_visual", input: { ids: ["api"], text: "here" } },
        { type: "tool_use", id: "toolu_2", name: "point_at_moment", input: { moment: "0:02" } },
        { type: "tool_use", id: "toolu_3", name: "record_change", input: { request: "Make it blue", understood: "The Votes API box is blue" } },
      ],
    });
    assert.deepEqual(second.messages?.[2], {
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: "toolu_1", content: 'The viewer now sees the visual of point 2 zoomed in on "Votes API" (api), with the pointer saying "here".' },
        { type: "tool_result", tool_use_id: "toolu_2", content: "The viewer's player is now at 0:02." },
        { type: "tool_result", tool_use_id: "toolu_3", content: NOTED_RESULT },
      ],
    });
  } finally {
    await api.close();
  }
});

test("a pointing at ids the visual does not draw fails in its result and moves nothing", async () => {
  const data = await testAskData();
  const api = await claude([
    turn([toolBlock(0, "toolu_1", "point_at_visual", { ids: ["nowhere"] }), toolBlock(1, "toolu_2", "look_at_page", {})], "tool_use"),
    turn([textBlock(0, "No such part.")], "end_turn"),
  ]);
  try {
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody())));
    assert.deepEqual(named(frames), ["activity", "activity", "answer", "done"]);
    const results = sent(api, 1).messages?.[2]?.content as { tool_use_id: string; is_error?: boolean; content: string }[];
    assert.equal(results[0]?.is_error, true);
    assert.match(results[0]?.content ?? "", /^The visual of point 2 has no element "nowhere"\./);
    assert.deepEqual(results[1], { type: "tool_result", tool_use_id: "toolu_2", is_error: true, content: "There is no tool named look_at_page." });
  } finally {
    await api.close();
  }
});

test("earlier questions of the page go in as earlier turns", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "Yes.")], "end_turn")]);
  try {
    const history = [
      { text: "What is the API?", at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: 0, url: null }, answer: "It takes the votes." },
      { text: "Did it fail?", at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: null, url: null }, answer: "" },
    ];
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({ history }))));
    assert.deepEqual(named(frames), ["answer", "done"]);
    const messages = sent(api, 0).messages ?? [];
    assert.deepEqual(
      messages.map((entry) => entry.role),
      ["user", "assistant", "user"],
    );
    assert.match(String(messages[0]?.content), /<question>\nWhat is the API\?\n<\/question>/);
    assert.match(String(messages[0]?.content), /The screen showed the product at http:\/\/localhost:4870\/ \(snapshot 0\)\./);
    assert.equal(messages[1]?.content, "It takes the votes.");
    assert.match(String(messages[2]?.content), /<question>\nWhat happens to the vote\?\n<\/question>/);
  } finally {
    await api.close();
  }
});

test("the question carries their current list of changes, and the answer edits and removes only changes in it that were not sent", async () => {
  const data = await testAskData();
  const blue = "a1a1a1a1a1a1";
  const footer = "b2b2b2b2b2b2";
  const sentOne = "c3c3c3c3c3c3";
  const changes = [
    { id: blue, request: "Make the button blue", understood: "The vote button turns blue", status: "noted" },
    { id: footer, request: "Hide the footer", understood: "", status: "failed" },
    { id: sentOne, request: "Bigger title", understood: "", status: "collected" },
  ];
  const api = await claude([
    turn(
      [
        toolBlock(0, "toolu_1", "edit_change", { id: blue, understood: "The vote button turns green" }),
        toolBlock(1, "toolu_2", "remove_change", { id: footer }),
        toolBlock(2, "toolu_3", "edit_change", { id: sentOne, request: "Even bigger" }),
        toolBlock(3, "toolu_4", "remove_change", { id: "ffffffffffff" }),
        toolBlock(4, "toolu_5", "remove_change", { id: footer }),
        toolBlock(5, "toolu_6", "edit_change", { id: blue }),
      ],
      "tool_use",
    ),
    turn([textBlock(0, "Changed and removed.")], "end_turn"),
  ]);
  try {
    const history = [{ text: "What is the API?", at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: null, url: null }, answer: "It takes the votes." }];
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({ history, changes }))));
    const first = sent(api, 0);
    const messages = first.messages ?? [];
    assert.doesNotMatch(String(messages[0]?.content), /Their list of changes right now/);
    const asked = String(messages[2]?.content);
    assert.match(asked, /Their list of changes right now, one change per line/);
    assert.match(asked, /This is the truth, even where it differs from what was said or done earlier in this conversation: they may have edited or removed changes by hand\./);
    assert.ok(asked.includes(`- ${blue}, not sent yet: Make the button blue Understood: The vote button turns blue`));
    assert.ok(asked.includes(`- ${footer}, not sent yet: Hide the footer`));
    assert.ok(asked.includes(`- ${sentOne}, already sent: Bigger title`));
    assert.match(asked, /call edit_change with the id of that change/);

    assert.deepEqual(
      frames.filter((frame) => frame.event === "activity").map((frame) => (frame.data as { kind: string }).kind),
      ["edit", "remove", "edit", "remove", "remove", "edit"],
    );
    assert.deepEqual(
      frames.filter((frame) => frame.event === "change").map((frame) => frame.data),
      [
        { id: blue, understood: "The vote button turns green" },
        { id: footer, removed: true },
      ],
    );
    const results = (sent(api, 1).messages?.[messages.length + 1]?.content ?? []) as { tool_use_id: string; content: string; is_error?: boolean }[];
    assert.deepEqual(
      results.map((result) => [result.content, result.is_error === true]),
      [
        [EDITED_RESULT, false],
        [REMOVED_RESULT, false],
        [SENT_CHANGE, true],
        [noSuchChange("ffffffffffff"), true],
        [noSuchChange(footer), true],
        ['Give the new "request" or the new "understood", or both', true],
      ],
    );
  } finally {
    await api.close();
  }
});

test("without a list of changes nothing in it can be edited, and an empty list is said to be empty", async () => {
  const data = await testAskData();
  const api = await claude([turn([toolBlock(0, "toolu_1", "remove_change", { id: "a1a1a1a1a1a1" })], "tool_use"), turn([textBlock(0, "No.")], "end_turn")]);
  try {
    await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody())));
    assert.doesNotMatch(String(sent(api, 0).messages?.[0]?.content), /Their list of changes/);
    const results = (sent(api, 1).messages?.[2]?.content ?? []) as { content: string; is_error?: boolean }[];
    assert.deepEqual(results.map((result) => [result.content, result.is_error]), [[noSuchChange("a1a1a1a1a1a1"), true]]);
  } finally {
    await api.close();
  }
  const empty = await claude([turn([textBlock(0, "Empty.")], "end_turn")]);
  try {
    await framesOf(await askHandler(data, env(empty)).fetch(postJson(askBody({ changes: [] }))));
    assert.match(String(sent(empty, 0).messages?.[0]?.content), /Their list of changes right now is empty\. This is the truth/);
  } finally {
    await empty.close();
  }
});

test("after the last tool round the copy must answer without tools", async () => {
  const data = await testAskData();
  const seek = turn([toolBlock(0, "toolu_1", "point_at_moment", { moment: "0:01" })], "tool_use");
  const api = await claude([...Array.from({ length: MAX_TOOL_ROUNDS }, () => seek), turn([textBlock(0, "Here.")], "end_turn")]);
  try {
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody())));
    assert.equal(frames.at(-1)?.event, "done");
    assert.equal(api.received.length, MAX_TOOL_ROUNDS + 1);
    assert.deepEqual(
      api.received.map((_request, index) => sent(api, index).tool_choice),
      [...Array.from({ length: MAX_TOOL_ROUNDS }, () => undefined), { type: "none" }],
    );
  } finally {
    await api.close();
  }
});

test("a refusal ends the stream with an error after what was already said", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "Partly")], "refusal", { stop_details: { type: "refusal", category: "cyber", explanation: null } })]);
  try {
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody())));
    assert.deepEqual(frames, [
      { event: "answer", data: { delta: "Partly" } },
      { event: "error", data: { error: DECLINED } },
    ]);
  } finally {
    await api.close();
  }
});

test("answers 502 when the Claude API fails before anything streamed", async () => {
  const data = await testAskData();
  const api = await fakeServer((_request, res) => {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "bad" } }));
  });
  try {
    const response = await askHandler(data, env(api)).fetch(postJson(askBody()));
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
    assert.deepEqual(await response.json(), { error: UNAVAILABLE });
  } finally {
    await api.close();
  }
});

test("refuses bad requests before calling the API", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "Never.")], "end_turn")]);
  const handler = askHandler(data, env(api));
  const status = async (request: Request) => {
    const response = await handler.fetch(request);
    const body = (await response.json()) as { error?: unknown };
    assert.equal(typeof body.error, "string");
    return response.status;
  };
  try {
    assert.equal(await status(new Request("http://landing.test/api/ask")), 405);
    assert.equal(await status(postJson(askBody(), { "content-type": "text/plain" })), 415);
    assert.equal(await status(postJson(JSON.stringify({ ...askBody(), padding: "x".repeat(MAX_BODY_BYTES) }))), 413);
    assert.equal(await status(postJson("{not json")), 400);
    assert.equal(await status(postJson([])), 400);
    assert.equal(await status(postJson(askBody({ recapId: "ffff0000" }))), 404);
    assert.equal(await status(postJson(askBody({ recapId: 7 }))), 400);
    assert.equal(await status(postJson(askBody({}, { text: "   " }))), 400);
    assert.equal(await status(postJson(askBody({}, { text: "x".repeat(2001) }))), 400);
    assert.equal(await status(postJson(askBody({}, { spoken: "yes" }))), 400);
    assert.equal(await status(postJson(askBody({}, { at: { time: 0, pointIndex: 9, beatIndex: 0, snapshotId: null, url: null } }))), 400);
    assert.equal(await status(postJson(askBody({}, { at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: 7, url: null } }))), 400);
    assert.equal(await status(postJson(askBody({}, { at: { time: 0, pointIndex: 1, beatIndex: 0, snapshotId: null, url: null, selected: { id: "nowhere", text: "" } } }))), 400);
    assert.equal(await status(postJson(askBody({}, { at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: null, url: null, selected: { id: "api", text: "" } } }))), 400);
    const earlier = { text: "Why?", at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: null, url: null }, answer: "Because." };
    assert.equal(await status(postJson(askBody({ history: Array.from({ length: 7 }, () => earlier) }))), 400);
    assert.equal(await status(postJson(askBody({ history: [{ ...earlier, answer: "x".repeat(4001) }] }))), 400);
    assert.equal(await status(postJson(askBody({ history: [{ ...earlier, text: "x".repeat(2001) }] }))), 400);
    assert.equal(await status(postJson(askBody({ history: [{ ...earlier, answer: 3 }] }))), 400);
    assert.equal(await status(postJson(askBody({ history: {} }))), 400);
    const listed = { id: "a1a1a1a1a1a1", request: "Blue", understood: "", status: "noted" };
    assert.equal(await status(postJson(askBody({ changes: {} }))), 400);
    assert.equal(await status(postJson(askBody({ changes: [{ ...listed, id: "x" }] }))), 400);
    assert.equal(await status(postJson(askBody({ changes: [{ ...listed, status: "lost" }] }))), 400);
    assert.equal(await status(postJson(askBody({ changes: [{ ...listed, understood: 3 }] }))), 400);
    assert.equal(await status(postJson(askBody({ changes: [{ ...listed, request: "x".repeat(301) }] }))), 400);
    assert.equal(await status(postJson(askBody({ changes: [listed, listed] }))), 400);
    assert.equal(await status(postJson(askBody({ changes: Array.from({ length: 51 }, (_, index) => ({ ...listed, id: index.toString(16).padStart(12, "0") })) }))), 400);
    assert.equal(api.received.length, 0);
  } finally {
    await api.close();
  }
});

test("answers 503 without an API key", async () => {
  const data = await testAskData();
  const response = await askHandler(data, {}).fetch(postJson(askBody()));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: NO_KEY });
});

test("clamps the moment and points at the selected element of the visual", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "It is the API.")], "end_turn")]);
  try {
    const at = { time: 99_999_999, pointIndex: 1, beatIndex: 1, snapshotId: null, url: null, selected: { id: "api", text: "The box in the middle" } };
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({}, { at }))));
    assert.equal(frames.at(-1)?.event, "done");
    const prompt = String(sent(api, 0).messages?.[0]?.content);
    assert.match(prompt, /they had selected the node "Votes API" \(id api\)/);
    assert.match(prompt, /<picture_element>\nThe box in the middle\n<\/picture_element>/);
  } finally {
    await api.close();
  }
});

test("asks about a selected cell of a table, and refuses one not in the table in the viewer's words before calling the API", async () => {
  const data = await testAskData();
  const point = data.show.presentation?.points[1];
  assert.ok(point);
  point.scene = {
    visual: { template: "table", data: { tables: [{ id: "orders", label: "orders", columns: [{ id: "status", label: "status" }], rows: [{ id: "r1", cells: { status: "new" } }] }] }, steps: [{ apply: [{ table: "orders", update: "r1", cells: { status: "paid" } }] }] },
    stepMs: [800],
  };
  const api = await claude([turn([textBlock(0, "It was paid.")], "end_turn")]);
  try {
    const handler = askHandler(data, env(api));
    const unknown = { time: 1000, pointIndex: 1, beatIndex: 1, snapshotId: null, url: null, selected: { id: "orders#r2.status", label: "orders row 2, status", type: "cell", text: "" } };
    const refused = await handler.fetch(postJson(askBody({}, { at: unknown })));
    assert.equal(refused.status, 400);
    assert.deepEqual(await refused.json(), { error: '"orders row 2, status" is not in the picture at this moment of the show. Pick it again in the picture, or ask without it.' });
    assert.equal(api.received.length, 0);
    const at = { ...unknown, selected: { id: "orders#r1.status", label: "orders row 1, status", type: "cell", text: "Marked as changed." } };
    const frames = await framesOf(await handler.fetch(postJson(askBody({}, { text: "Explain in few words what happened here?", at, spoken: true }))));
    assert.equal(frames.at(-1)?.event, "done");
    assert.match(String(sent(api, 0).messages?.[0]?.content), /they had selected the cell "orders row 1, status" \(id orders#r1\.status\)/);
  } finally {
    await api.close();
  }
});

const PAGE_TURN = {
  role: "assistant",
  content: [
    { type: "thinking", thinking: "", signature: "c2lnbmVk" },
    { type: "text", text: "Opening it." },
    { type: "tool_use", id: "toolu_1", name: "act_on_page", input: { action: "click", find: "role", role: "combobox", query: "Status", text: "Open the Status dropdown" } },
    { type: "tool_use", id: "toolu_2", name: "point_at_moment", input: { moment: "0:02" } },
  ],
};
const PAGE_RESULTS = {
  role: "user",
  content: [
    { type: "tool_result", tool_use_id: "toolu_1", content: "Done: Open the Status dropdown. The page is at /tickets/1050." },
    { type: "tool_result", tool_use_id: "toolu_2", content: "The viewer's player is now at 0:02." },
  ],
};

test("with a live page, a call of a page tool ends the stream with the turn as it came, the page calls and the results it ran itself", async () => {
  const data = await testAskData();
  const api = await claude([
    turn(
      [
        thinkingBlock(0),
        textBlock(1, "Opening it."),
        toolBlock(2, "toolu_1", "act_on_page", PAGE_TURN.content[2]?.input),
        toolBlock(3, "toolu_2", "point_at_moment", { moment: "0:02" }),
      ],
      "tool_use",
    ),
    turn([textBlock(0, "Never asked.")], "end_turn"),
  ]);
  try {
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({ live: true }))));
    assert.deepEqual(frames, [
      { event: "answer", data: { delta: "Opening it." } },
      { event: "activity", data: { kind: "page" } },
      { event: "activity", data: { kind: "thinking" } },
      { event: "player", data: { seek: 2000 } },
      { event: "page", data: { content: PAGE_TURN.content, calls: [{ id: "toolu_1", name: "act_on_page", input: PAGE_TURN.content[2]?.input }], results: [PAGE_RESULTS.content[1]] } },
    ]);
    assert.equal(api.received.length, 1);
    const first = sent(api, 0);
    assert.deepEqual(
      first.tools?.map((tool) => tool.name),
      ["look_at_page", "act_on_page", "point_at_moment", "point_at_visual", "record_change", "edit_change", "remove_change"],
    );
    const system = first.system?.[0]?.text ?? "";
    assert.match(system, /runs live in the frame of the show, in the visitor's own browser/);
    assert.match(system, /it is the real app, not a recording, and you can look at it with look_at_page and act on it with act_on_page/);
    assert.doesNotMatch(system, /there is no live page/);
    const question = String(first.messages?.[0]?.content);
    assert.doesNotMatch(question, /The live page is not available/);
    assert.match(question, /When they ask to be shown something on the page, such as what a list offers, act on it with act_on_page/);
    assert.match(question, /When they ask about what the page shows now, look at it with look_at_page before you answer\./);
  } finally {
    await api.close();
  }
});

test("without a live page the prompt still says there is none and the page tools are not offered", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "No.")], "end_turn")]);
  try {
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({ live: false }))));
    assert.deepEqual(named(frames), ["answer", "done"]);
    const first = sent(api, 0);
    assert.deepEqual(
      first.tools?.map((tool) => tool.name),
      ["point_at_moment", "point_at_visual", "record_change", "edit_change", "remove_change"],
    );
    assert.match(first.system?.[0]?.text ?? "", /You cannot read any other file, and there is no live page of the product to look at or act on\./);
    const question = String(first.messages?.[0]?.content);
    assert.match(question, /The live page is not available right now, so the page tools will not work\./);
    assert.doesNotMatch(question, /look_at_page/);
  } finally {
    await api.close();
  }
});

test("a continuation sends the turns back unchanged after the same prompt, and the answer goes on from what was said", async () => {
  const data = await testAskData();
  const api = await claude([
    turn([toolBlock(0, "toolu_9", "point_at_visual", { ids: ["api"] }), toolBlock(1, "toolu_8", "record_change", { request: "Make it blue", understood: "Blue" })], "tool_use"),
    turn([textBlock(0, "The list is open.")], "end_turn"),
  ]);
  const opened = await claude([turn([textBlock(0, "Unused.")], "end_turn")]);
  try {
    await framesOf(await askHandler(data, env(opened)).fetch(postJson(askBody({ live: true }))));
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({ live: true, turns: [PAGE_TURN, PAGE_RESULTS] }))));
    assert.deepEqual(named(frames), ["activity", "activity", "visual", "change", "answer", "done"]);
    assert.equal((frames[2]?.data as { call: number }).call, 1);
    assert.deepEqual(frames.slice(-2), [
      { event: "answer", data: { delta: "\n\nThe list is open." } },
      { event: "done", data: { answer: "Opening it.\n\nThe list is open." } },
    ]);
    const first = sent(api, 0);
    assert.deepEqual(first.system, sent(opened, 0).system);
    assert.deepEqual(first.tools, sent(opened, 0).tools);
    assert.deepEqual(first.messages?.[0], sent(opened, 0).messages?.[0]);
    assert.deepEqual(first.messages?.slice(1), [PAGE_TURN, PAGE_RESULTS]);
    assert.equal(first.tool_choice, undefined);
    assert.equal(sent(api, 1).messages?.length, 5);
  } finally {
    await api.close();
    await opened.close();
  }
});

test("the rounds of tools are counted across the calls of one question, and the last one must answer without tools", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "Done.")], "end_turn")]);
  try {
    const turns = Array.from({ length: MAX_TOOL_ROUNDS }, () => [PAGE_TURN, PAGE_RESULTS]).flat();
    const frames = await framesOf(await askHandler(data, env(api)).fetch(postJson(askBody({ live: true, turns }))));
    assert.equal(frames.at(-1)?.event, "done");
    assert.deepEqual(sent(api, 0).tool_choice, { type: "none" });
    assert.equal(sent(api, 0).messages?.length, 1 + MAX_TOOL_ROUNDS * 2);
    const status = (await askHandler(data, env(api)).fetch(postJson(askBody({ live: true, turns: [...turns, PAGE_TURN, PAGE_RESULTS] })))).status;
    assert.equal(status, 400);
  } finally {
    await api.close();
  }
});

test("a continuation may be larger than a first question, up to its own limit", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "Fine.")], "end_turn")]);
  try {
    const big = { ...PAGE_TURN, content: [{ type: "thinking", thinking: "", signature: "s".repeat(200 * 1024) }, ...PAGE_TURN.content.slice(1)] };
    const response = await askHandler(data, env(api)).fetch(postJson(askBody({ live: true, turns: [big, PAGE_RESULTS] })));
    assert.equal(response.status, 200);
    assert.equal((await framesOf(response)).at(-1)?.event, "done");
    const huge = { ...PAGE_TURN, content: [{ type: "thinking", thinking: "", signature: "s".repeat(1024 * 1024) }, ...PAGE_TURN.content.slice(1)] };
    assert.equal((await askHandler(data, env(api)).fetch(postJson(askBody({ live: true, turns: [huge, PAGE_RESULTS] })))).status, 413);
  } finally {
    await api.close();
  }
});

test("refuses continuations that do not hold what the function sent and the page's results for it", async () => {
  const data = await testAskData();
  const api = await claude([turn([textBlock(0, "Never.")], "end_turn")]);
  const handler = askHandler(data, env(api));
  const status = async (overrides: Record<string, unknown>) => {
    const response = await handler.fetch(postJson(askBody(overrides)));
    const body = (await response.json()) as { error?: unknown };
    assert.equal(typeof body.error, "string");
    return response.status;
  };
  const results = (content: unknown[]) => ({ role: "user", content });
  const answer = (content: unknown[]) => ({ role: "assistant", content });
  const [thinking, text, act, seek] = PAGE_TURN.content;
  const [acted, seeked] = PAGE_RESULTS.content;
  try {
    assert.equal(await status({ live: "yes" }), 400);
    assert.equal(await status({ turns: [PAGE_TURN, PAGE_RESULTS] }), 400);
    assert.equal(await status({ live: false, turns: [PAGE_TURN, PAGE_RESULTS] }), 400);
    assert.equal(await status({ live: true, turns: {} }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_RESULTS, PAGE_TURN] }), 400);
    assert.equal(await status({ live: true, turns: [answer([thinking, text, seek]), results([seeked])] }), 400);
    assert.equal(await status({ live: true, turns: [answer([]), results([])] }), 400);
    assert.equal(await status({ live: true, turns: [answer([{ type: "image", source: {} }, act]), results([acted])] }), 400);
    assert.equal(await status({ live: true, turns: [answer([{ type: "text", text: 3 }, act]), results([acted])] }), 400);
    assert.equal(await status({ live: true, turns: [answer([{ type: "thinking", thinking: "" }, act]), results([acted])] }), 400);
    assert.equal(await status({ live: true, turns: [answer([act, act]), results([acted, acted])] }), 400);
    assert.equal(await status({ live: true, turns: [answer([{ ...act, input: "click" }]), results([acted])] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN, results([acted])] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN, results([seeked, acted])] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN, { role: "assistant", content: [acted, seeked] }] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN, results([{ ...acted, content: [{ type: "text", text: "x" }] }, seeked])] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN, results([{ ...acted, is_error: "yes" }, seeked])] }), 400);
    assert.equal(await status({ live: true, turns: [PAGE_TURN, results([{ ...acted, content: "x".repeat(MAX_RESULT_CHARS + 1) }, seeked])] }), 400);
    assert.equal(api.received.length, 0);
  } finally {
    await api.close();
  }
});
