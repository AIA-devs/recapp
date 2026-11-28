import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeLivePage } from "./fixtures.js";
import { allowedToolNames, AnswerTools, beatFrom, NOT_AVAILABLE, TOOLS, type ToolContext } from "./tools.js";
import type { Moment, QuestionAction } from "./types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };

function tools(live: FakeLivePage | null, moment: Moment = at) {
  const actions: QuestionAction[] = [];
  const seeks: number[] = [];
  const context: ToolContext = { live, at: moment, duration: 9800, onAction: (action) => void actions.push(action), onSeek: (ms) => void seeks.push(ms) };
  return { tools: new AnswerTools(context), actions, seeks };
}

test("offers three tools under the recapp server", () => {
  assert.deepEqual(
    TOOLS.map((tool) => tool.name),
    ["look_at_page", "act_on_page", "point_at_moment"],
  );
  assert.deepEqual(allowedToolNames(), ["mcp__recapp__look_at_page", "mcp__recapp__act_on_page", "mcp__recapp__point_at_moment"]);
});

test("says the live page is not available when none is plugged in", async () => {
  const { tools: noPage, actions } = tools(null);
  assert.deepEqual(await noPage.call("look_at_page", {}), { text: NOT_AVAILABLE, isError: true });
  assert.deepEqual(await noPage.call("act_on_page", { action: "goto", value: "/", text: "Open" }), { text: NOT_AVAILABLE, isError: true });
  assert.deepEqual(actions, []);
});

test("brings the page to the moment of the question before the first look", async () => {
  const live = new FakeLivePage();
  const { tools: answer } = tools(live);
  const result = await answer.call("look_at_page", {});
  assert.equal(result.isError, false);
  assert.match(result.text, /^Address: http:\/\/localhost:4870\/\nTitle: Idea board\n/);
  assert.match(result.text, /button "Vote for Dark mode"/);
  await answer.call("look_at_page", {});
  assert.deepEqual(live.calls, ["status", "restore 1", "look", "look"]);
});

test("leaves the page alone when the viewer has used it since, or it is already there", async () => {
  const touched = new FakeLivePage();
  touched.current = { ...touched.current, snapshotId: 0, offScript: true };
  await tools(touched).tools.call("look_at_page", {});
  assert.deepEqual(touched.calls, ["status", "look"]);
  const there = new FakeLivePage();
  there.current = { ...there.current, snapshotId: 1 };
  await tools(there).tools.call("look_at_page", {});
  assert.deepEqual(there.calls, ["status", "look"]);
  const before = new FakeLivePage();
  await tools(before, { ...at, snapshotId: null }).tools.call("look_at_page", {});
  assert.deepEqual(before.calls, ["status", "look"]);
});

test("acts on the page with the fields of a do beat and records the action", async () => {
  const live = new FakeLivePage();
  const { tools: answer, actions } = tools(live);
  const result = await answer.call("act_on_page", { action: "click", find: "role", role: "button", query: "Vote for Dark mode", text: "Vote for Dark mode" });
  assert.equal(result.isError, false);
  assert.match(result.text, /^Done: Vote for Dark mode\. The page is at http:\/\/localhost:4870\/\.\n\nAddress:/);
  assert.deepEqual(live.acted, [{ kind: "do", text: "Vote for Dark mode", action: "click", find: "role", role: "button", query: "Vote for Dark mode", value: "" }]);
  assert.deepEqual(live.calls, ["status", "restore 1", "act click", "look"]);
  assert.deepEqual(actions, [{ text: "Vote for Dark mode", snapshotFile: null }]);
  const opened = await answer.call("act_on_page", { action: "goto", value: "/ideas", text: "" });
  assert.match(opened.text, /^Done: goto \/ideas\. The page is at http:\/\/localhost:4870\/, which answered 200\./);
  assert.equal(actions.length, 2);
});

test("tells the copy what went wrong when an action fails, with the page as it is", async () => {
  const live = new FakeLivePage();
  live.failAct = "No element matches";
  const { tools: answer, actions } = tools(live);
  const result = await answer.call("act_on_page", { action: "click", find: "text", query: "Missing", text: "Click missing" });
  assert.equal(result.isError, true);
  assert.match(result.text, /^The action "Click missing" did not work: No element matches\n\nAddress:/);
  assert.deepEqual(actions, []);
});

test("refuses actions that are not complete beats", async () => {
  const live = new FakeLivePage();
  const { tools: answer } = tools(live);
  const cases: [Record<string, unknown>, RegExp][] = [
    [{ action: "drag", text: "x" }, /"action" must be one of/],
    [{ action: "click", query: "Vote", text: "x" }, /needs "find"/],
    [{ action: "click", find: "role", query: "Vote", text: "x" }, /needs "role"/],
    [{ action: "fill", find: "label", text: "x" }, /needs "query"/],
    [{ action: "goto", value: "https://example.com/", text: "x" }, /path on the product/],
    [{ action: "press", text: "x" }, /needs the key/],
    [{ action: "click", find: "nearby", query: "Vote", text: "x" }, /"find" must be one of/],
    [{ action: "click", find: "text", query: 3, text: "x" }, /"query" must be a string/],
  ];
  for (const [args, expected] of cases) {
    const result = await answer.call("act_on_page", args);
    assert.equal(result.isError, true);
    assert.match(result.text, expected);
  }
  assert.deepEqual(live.acted, []);
  assert.deepEqual(beatFrom({ action: "press", value: "Enter" }), { kind: "do", text: "press Enter", action: "press", find: "", role: "", query: "", value: "Enter" });
});

test("points the viewer at a moment of the show", async () => {
  const { tools: answer, seeks } = tools(null);
  assert.deepEqual(await answer.call("point_at_moment", { moment: "0:07" }), { text: "The viewer's player is now at 0:07.", isError: false });
  assert.deepEqual(await answer.call("point_at_moment", { moment: "0:10" }), { text: "The viewer's player is now at 0:10.", isError: false });
  assert.deepEqual(seeks, [7000, 9800]);
  const late = await answer.call("point_at_moment", { moment: "0:11" });
  assert.equal(late.isError, true);
  assert.match(late.text, /only 0:10 long/);
  assert.equal((await answer.call("point_at_moment", { moment: "7 seconds" })).isError, true);
  assert.equal((await answer.call("nothing", {})).isError, true);
  assert.deepEqual(seeks, [7000, 9800]);
});
