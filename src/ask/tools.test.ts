import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeLivePage, visualRecap } from "./testing.js";
import { allowedToolNames, AnswerTools, beatFrom, MAX_POINTED, NOT_AVAILABLE, POINTER_TEXT_CHARS, productPath, TOOLS, type PointedVisual, type PointingOutcome, type TakenAction, type ToolContext } from "./tools.js";
import type { Moment } from "./types.js";
import { libraryDescribe, showVisuals } from "./visual.js";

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
    ["look_at_page", "act_on_page", "point_at_moment", "point_at_visual", "continue_show", "start_recap", "record_change", "edit_change", "remove_change"],
  );
  assert.deepEqual(allowedToolNames(), ["mcp__recapp__look_at_page", "mcp__recapp__act_on_page", "mcp__recapp__point_at_moment", "mcp__recapp__point_at_visual", "mcp__recapp__continue_show", "mcp__recapp__start_recap", "mcp__recapp__record_change", "mcp__recapp__edit_change", "mcp__recapp__remove_change"]);
});

test("continue_show lets the show go on once the reply is said, and is refused where nobody can go on", async () => {
  let goneOn = 0;
  const answer = new AnswerTools({ live: null, at, duration: 9800, productUrl: PRODUCT, onAction: () => {}, onSeek: () => {}, onGoOn: () => void goneOn++ });
  const result = await answer.call("continue_show", {});
  assert.equal(result.isError, false);
  assert.match(result.text, /at most a word or two/);
  assert.equal(goneOn, 1);
  const { tools: without } = tools(null);
  assert.equal((await without.call("continue_show", {})).isError, true);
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
  assert.deepEqual(live.calls, ["restore 1", "look", "look"]);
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
  assert.deepEqual(live.calls, ["restore 1"]);
  release();
  await both;
  assert.equal(live.calls.indexOf("restored"), 1);
  assert.equal(live.calls.filter((call) => call.startsWith("restore ")).length, 1);
});

test("goes on with the page when it cannot be brought to the moment", async () => {
  const live = new FakeLivePage();
  live.restore = () => Promise.reject(new Error("The session is closing"));
  const { tools: answer } = tools(live);
  const first = await answer.call("look_at_page", {});
  assert.equal(first.isError, false);
  assert.match(first.text, /^The page could not be brought to the moment of the question: The session is closing\nAddress:/);
  const second = await answer.call("act_on_page", { action: "press", value: "Enter", text: "Press Enter" });
  assert.equal(second.isError, false);
  assert.match(second.text, /^Done: Press Enter\./);
});

test("leaves the page where it is when the question was asked at no snapshot of the show", async () => {
  const before = new FakeLivePage();
  await tools(before, { ...at, snapshotId: null }).tools.call("look_at_page", {});
  assert.deepEqual(before.calls, ["look"]);
});

test("acts on the page with the fields of a do beat, and keeps a picture of the page after it", async () => {
  const live = new FakeLivePage();
  const { tools: answer, actions } = tools(live);
  const result = await answer.call("act_on_page", { action: "click", find: "role", role: "button", query: "Vote for Dark mode", text: "Vote for Dark mode" });
  assert.equal(result.isError, false);
  assert.match(result.text, /^Done: Vote for Dark mode\. The page is at http:\/\/localhost:4870\/\.\n\nAddress:/);
  assert.deepEqual(live.acted, [{ kind: "do", text: "Vote for Dark mode", action: "click", find: "role", role: "button", query: "Vote for Dark mode", value: "" }]);
  assert.deepEqual(live.calls, ["restore 1", "act click", "screenshot", "look"]);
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

async function pointing(moment: Moment, outcome: (sent: PointedVisual) => PointingOutcome = (sent) => ({ call: 1, state: "pointed", applied: sent.ids, skipped: [] })) {
  const recap = visualRecap();
  const sent: PointedVisual[] = [];
  const context: ToolContext = {
    live: null,
    at: moment,
    duration: recap.timeline?.duration ?? 0,
    productUrl: PRODUCT,
    onAction: () => {},
    onSeek: () => {},
    visuals: showVisuals(recap.presentation, await libraryDescribe()),
    timeline: recap.timeline,
    onPointVisual: async (request) => {
      sent.push(request);
      return outcome(request);
    },
  };
  const segment = (pointIndex: number, step: number) => recap.timeline?.segments.find((candidate) => candidate.pointIndex === pointIndex && candidate.visualStep === step) ?? assert.fail("no such step in the show");
  return { answer: new AnswerTools(context), sent, segment };
}

const inVisual: Moment = { time: 9000, pointIndex: 1, beatIndex: 1, snapshotId: null, url: null };
const before: Moment = { time: 500, pointIndex: 0, beatIndex: 0, snapshotId: 0, url: "http://localhost:4870/" };

test("points at elements of the visual of the question's moment and says what the viewer sees", async () => {
  const { answer, sent } = await pointing(inVisual);
  assert.deepEqual(await answer.call("point_at_visual", { ids: ["limit"], text: "  Three votes\n a minute " }), {
    text: 'The viewer now sees the visual of point 2 zoomed in on "Rate limit" (limit), with the pointer saying "Three votes a minute".',
    isError: false,
  });
  assert.deepEqual(sent, [{ pointIndex: 1, ids: ["limit"], text: "Three votes a minute", time: 9000 }]);
  assert.deepEqual(await answer.call("point_at_visual", { ids: ["api", "api", " mail "] }), {
    text: 'The viewer now sees the visual of point 2 zoomed in on "Votes API" (api), "Mailer" (mail), with the pointer.',
    isError: false,
  });
  assert.deepEqual(sent[1], { pointIndex: 1, ids: ["api", "mail"], text: "", time: 9000 });
  const long = await answer.call("point_at_visual", { ids: ["api"], text: "x".repeat(300) });
  assert.equal(long.isError, false);
  assert.equal(sent[2]?.text.length, POINTER_TEXT_CHARS);
});

test("refuses ids the visual does not have and lists the ones it has", async () => {
  const { answer, sent } = await pointing(inVisual);
  const unknown = await answer.call("point_at_visual", { ids: ["rate-limit", "api"] });
  assert.equal(unknown.isError, true);
  assert.equal(
    unknown.text,
    'The visual of point 2 has no element "rate-limit". The elements of the visual of point 2: board ("Idea board"), api ("Votes API"), limit ("Rate limit"), store ("votes.json"), limit->store ("Rate limit → votes.json"), mail ("Mailer"), board->api ("vote"), notify ("notify"), server ("Server").',
  );
  const elsewhere = await answer.call("point_at_visual", { ids: ["limit"], point: 3 });
  assert.equal(elsewhere.isError, true);
  assert.match(elsewhere.text, /^The visual of point 3 has no element "limit"\. The elements of the visual of point 3: mail \("Mailer"\), inbox \("Inbox"\), mail->inbox /);
  const noVisual = await answer.call("point_at_visual", { ids: ["api"], point: 1 });
  assert.deepEqual(noVisual, { text: "Point 1 has no animated visual to point at. The points that have one: 2, 3.", isError: true });
  for (const ids of [undefined, [], "api", [7], [" "]]) {
    const bad = await answer.call("point_at_visual", { ids });
    assert.equal(bad.isError, true);
    assert.match(bad.text, /"ids" must be a list/);
  }
  const many = await answer.call("point_at_visual", { ids: ["board", "api", "limit", "store", "mail", "notify", "server"] });
  assert.deepEqual(many, { text: `Point at no more than ${MAX_POINTED} elements at once.`, isError: true });
  assert.equal((await answer.call("point_at_visual", { ids: ["api"], text: 5 })).isError, true);
  assert.deepEqual(sent, []);
});

test("finds the visual by its elements when the question was asked at a point without one, and brings the player there", async () => {
  const { answer, sent, segment } = await pointing(before);
  const result = await answer.call("point_at_visual", { ids: ["inbox"] });
  assert.equal(result.text, 'The viewer now sees the visual of point 3 zoomed in on "Inbox" (inbox), with the pointer.');
  assert.deepEqual(sent[0], { pointIndex: 2, ids: ["inbox"], text: "", time: segment(2, 0).start });
  await answer.call("point_at_visual", { ids: ["limit"] });
  assert.deepEqual(sent[1], { pointIndex: 1, ids: ["limit"], text: "", time: segment(1, 2).start });
  await answer.call("point_at_visual", { ids: ["mail"], point: 3 });
  assert.equal(sent[2]?.pointIndex, 2);
  const nowhere = await answer.call("point_at_visual", { ids: ["rate-limit"] });
  assert.equal(nowhere.isError, true);
  assert.match(nowhere.text, /^No visual of this show has an element "rate-limit"\. The elements of the visual of point 2: board .* The elements of the visual of point 3: mail /);
  assert.equal(sent.length, 3);
});

test("tells the copy what the page reported, never more", async () => {
  const told = async (outcome: (sent: PointedVisual) => PointingOutcome) => (await pointing(inVisual, outcome)).answer.call("point_at_visual", { ids: ["api", "mail"], text: "Here" });
  assert.deepEqual(await told(() => ({ call: 1, state: "pointed", applied: ["api"], skipped: [{ id: "mail", reason: "hidden" }] })), {
    text: 'The viewer now sees the visual of point 2 zoomed in on "Votes API" (api), with the pointer saying "Here". Not pointed at, because the picture does not draw it at that step: "Mailer" (mail).',
    isError: false,
  });
  assert.deepEqual(await told(() => ({ call: 1, state: "pointed", applied: [], skipped: [] })), {
    text: 'Nothing was pointed at: the picture does not draw "Votes API" (api), "Mailer" (mail) at the step the viewer sees.',
    isError: true,
  });
  assert.deepEqual(await told(() => ({ call: 1, state: "playing", applied: [], skipped: [] })), { text: "The viewer's show is playing again, so nothing was pointed at.", isError: true });
  assert.deepEqual(await told(() => ({ call: 1, state: "failed", applied: [], skipped: [] })), { text: "The viewer's page could not draw the visual of point 2, so nothing was pointed at.", isError: true });
  assert.deepEqual(await told(() => "unconfirmed"), {
    text: 'Sent to the viewer\'s page: the pointer on "Votes API" (api), "Mailer" (mail) in the visual of point 2. The page did not confirm that it is on the screen.',
    isError: false,
  });
  assert.deepEqual(await told(() => "no page"), { text: "No page of the viewer is open right now, so nothing was shown.", isError: true });
  assert.deepEqual(await told(() => "no answer"), { text: "The question is no longer being answered, so nothing was pointed at.", isError: true });
});

test("has nothing to point at in a show without a visual", async () => {
  const { tools: answer } = tools(null);
  assert.deepEqual(await answer.call("point_at_visual", { ids: ["api"] }), { text: "This show has no animated visual with elements that can be pointed at.", isError: true });
});

test("the copy is told when the viewer now sees inside what it pointed at, or inside the node it was in", async () => {
  const entered = await pointing(inVisual, (sent) => ({ call: 1, state: "pointed", applied: sent.ids, skipped: [], opened: "api" }));
  assert.deepEqual(await entered.answer.call("point_at_visual", { ids: ["api"] }), { text: 'The viewer now sees the inside of "Votes API" (api) in the visual of point 2, opened on the picture they are looking at.', isError: false });
  const nested = await pointing(inVisual, (sent) => ({ call: 1, state: "pointed", applied: sent.ids, skipped: [], opened: "api" }));
  const told = await nested.answer.call("point_at_visual", { ids: ["limit"] });
  assert.match(told.text, /^The viewer now sees the visual of point 2 with "Votes API" \(api\) opened, zoomed in on "Rate limit" \(limit\)/);
  assert.match(TOOLS.find((tool) => tool.name === "point_at_visual")?.description ?? "", /while it is on the screen, the player is not moved\. A single element that can be entered/);
});

test("start_recap passes what to explain on, and is refused where no recap of a part can be started", async () => {
  const asked: string[] = [];
  const answer = new AnswerTools({ live: null, at, duration: 9800, productUrl: PRODUCT, onAction: () => {}, onSeek: () => {}, onStartRecap: async (what) => (asked.push(what), { text: "started", isError: false }) });
  assert.deepEqual(await answer.call("start_recap", { what: "how the indexer handles a reorg, in short" }), { text: "started", isError: false });
  assert.deepEqual(asked, ["how the indexer handles a reorg, in short"]);
  const { tools: without } = tools(null);
  assert.equal((await without.call("start_recap", { what: "x" })).isError, true);
});
