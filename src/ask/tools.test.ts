import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeLivePage } from "./testing.js";
import { allowedToolNames, AnswerTools, beatFrom, NOT_AVAILABLE, productPath, TOOLS, type TakenAction, type ToolContext } from "./tools.js";
import type { Moment } from "./types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };
const PRODUCT = "http://localhost:4870";

function tools(live: FakeLivePage | null, moment: Moment = at) {
  const actions: TakenAction[] = [];
  const seeks: number[] = [];
  const context: ToolContext = {
    live,
    at: moment,
    duration: 9800,
    productUrl: PRODUCT,
    onAction: (action) => void actions.push(action),
    onSeek: (ms) => void seeks.push(ms),
  };
  return { tools: new AnswerTools(context), actions, seeks };
}

test("offers the answer tools under the recapp server", () => {
  assert.deepEqual(
    TOOLS.map((tool) => tool.name),
    ["look_at_page", "act_on_page", "point_at_moment", "record_change"],
  );
  assert.deepEqual(allowedToolNames(), ["mcp__recapp__look_at_page", "mcp__recapp__act_on_page", "mcp__recapp__point_at_moment", "mcp__recapp__record_change"]);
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

test("does not act while the page is still being brought to the moment", async () => {
  const live = new FakeLivePage();
  let release: () => void = () => {};
  const restoring = new Promise<void>((resolve) => (release = resolve));
  live.restore = async (snapshotId) => {
    live.calls.push(`restore ${snapshotId}`);
    await restoring;
    live.calls.push("restored");
  };
  const { tools: answer } = tools(live);
  const both = Promise.all([
    answer.call("look_at_page", {}),
    answer.call("act_on_page", { action: "click", find: "role", role: "button", query: "Vote for Dark mode", text: "Vote" }),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(live.calls, ["status", "restore 1"]);
  release();
  await both;
  assert.equal(live.calls.indexOf("restored"), 2);
  assert.equal(live.calls.filter((call) => call.startsWith("restore ")).length, 1);
});

test("goes on with the page when its status cannot be read", async () => {
  const live = new FakeLivePage();
  let broken = true;
  const status = live.status.bind(live);
  live.status = () => {
    if (broken) throw new Error("The session is closing");
    return status();
  };
  const { tools: answer } = tools(live);
  const first = await answer.call("look_at_page", {});
  assert.equal(first.isError, false);
  assert.match(first.text, /^The page could not be brought to the moment of the question: The session is closing\nAddress:/);
  broken = false;
  const second = await answer.call("act_on_page", { action: "press", value: "Enter", text: "Press Enter" });
  assert.equal(second.isError, false);
  assert.match(second.text, /^Done: Press Enter\./);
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

test("acts on the page with the fields of a do beat, and keeps a picture of the page after it", async () => {
  const live = new FakeLivePage();
  const { tools: answer, actions } = tools(live);
  const result = await answer.call("act_on_page", { action: "click", find: "role", role: "button", query: "Vote for Dark mode", text: "Vote for Dark mode" });
  assert.equal(result.isError, false);
  assert.match(result.text, /^Done: Vote for Dark mode\. The page is at http:\/\/localhost:4870\/\.\n\nAddress:/);
  assert.deepEqual(live.acted, [{ kind: "do", text: "Vote for Dark mode", action: "click", find: "role", role: "button", query: "Vote for Dark mode", value: "" }]);
  assert.deepEqual(live.calls, ["status", "restore 1", "act click", "screenshot", "look"]);
  assert.deepEqual(actions, [{ text: "Vote for Dark mode", picture: Buffer.from("picture 1") }]);
  const opened = await answer.call("act_on_page", { action: "goto", value: "/ideas?sort=new#top", text: "" });
  assert.match(opened.text, /^Done: goto \/ideas\?sort=new#top\. The page is at http:\/\/localhost:4870\/, which answered 200\./);
  assert.equal(live.acted[1]?.value, "/ideas?sort=new#top");
  live.failScreenshot = true;
  await answer.call("act_on_page", { action: "press", value: "Enter" });
  assert.deepEqual(
    actions.map((action) => action.picture?.toString() ?? null),
    ["picture 1", "picture 2", null],
  );
});

test("tells the copy first what an action could not really do, so it does not claim it", async () => {
  const live = new FakeLivePage();
  live.note = 'A script cannot open a native list of options, so nothing opened in the page. Do not say the list was opened.\nThe options of the list, in order:\n1. "Standard cleaning" [chosen now]';
  const { tools: answer } = tools(live);
  const acted = await answer.call("act_on_page", { action: "click", find: "label", query: "Kind of cleaning", text: "Opens the list" });
  assert.equal(acted.isError, false);
  assert.match(acted.text, /^Done: Opens the list\. The page is at [^\n]+\n\nWhat the last action could not do: A script cannot open a native list of options/);
  assert.match(acted.text, /1\. "Standard cleaning" \[chosen now\]\n\nAddress: /);
  live.note = null;
  const looked = await answer.call("look_at_page", {});
  assert.doesNotMatch(looked.text, /could not do/);
  const offered = TOOLS.find((tool) => tool.name === "act_on_page")?.description ?? "";
  assert.match(offered, /never say such a thing opened/);
});

test("keeps a goto on the product", async () => {
  const live = new FakeLivePage();
  const { tools: answer } = tools(live);
  const away = [
    "//127.0.0.1:4821/",
    "/\\127.0.0.1:4821/",
    "/\\/127.0.0.1:4821/",
    "/\t/127.0.0.1:4821/",
    " //127.0.0.1:4821/",
    "/.//127.0.0.1:4821/",
    "/..//127.0.0.1:4821/",
    "http://127.0.0.1:4821/",
    "https://localhost:4870/",
    "javascript:alert(1)",
    "ideas",
    "",
  ];
  for (const value of away) {
    const result = await answer.call("act_on_page", { action: "goto", value, text: "Open" });
    assert.equal(result.isError, true, `refuses ${JSON.stringify(value)}`);
    assert.match(result.text, /leads away from it/);
  }
  assert.deepEqual(live.acted, []);
  assert.equal(productPath("/a/../b?x=1", PRODUCT), "/b?x=1");
  assert.equal(productPath("/%2F%2Fevil.example/", PRODUCT), "/%2F%2Fevil.example/");
  assert.equal(productPath("/ideas", null), "/ideas");
  assert.throws(() => productPath("//evil.example/", null), /leads away/);
  for (const base of ["http://localhost:4870/", "http://127.0.0.1:39999/app/"]) {
    for (const value of ["/ideas", "/a/../b", "/%2F%2Fevil.example/"]) {
      assert.equal(new URL(productPath(value, PRODUCT), base).origin, new URL(base).origin);
    }
  }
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
