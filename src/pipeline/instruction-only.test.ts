import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentAdapter, AskOptions, AskResult } from "../agents/types.js";
import { sampleRecap } from "../ask/testing.js";
import { sampleMr, samplePr } from "../forge/testing.js";
import { BRIEF_SCHEMA, type Recap } from "../recap.js";
import { brief, BRIEF_ANSWER_SCHEMA, instructionOnly, instructionPrompt, NO_REQUESTS, ONLY_TOOL_TURNS, prompt, SHOW_FIELDS, WORK_FIELDS } from "./brief.js";
import { CODE_ONLY_COVERAGE, DEPTH, FOCUS_RUN, LINKS_ONLY_COVERAGE, prToolsPart, RUN_FROM_PROJECT, SEVERAL_LINKS, VOICE } from "./instruction.js";
import { runtimeFor } from "./index.js";
import { EXPLAINING_TELL, prompt as showPrompt } from "./script.js";

interface Asked {
  text: string;
  schema: object;
  options: AskOptions;
}

function emptyThread(asked: Asked[], answer: object = { ...sampleRecap().brief }, toolTurns = 0): AgentAdapter {
  return {
    name: "claude-code",
    detect: () => null,
    userRequests: async () => [],
    toolTurns: async () => toolTurns,
    waitUntilIdle: async () => true,
    ask: async <T>(_session: unknown, text: string, schema: object, options: AskOptions = {}): Promise<AskResult<T>> => {
      asked.push({ text, schema, options });
      return { data: answer as T, copyId: "fork-1", durationMs: 1 };
    },
    stream: async () => {
      throw new Error("not used");
    },
  };
}

function recapWith(scope: Recap["scope"]): Recap {
  const recap = sampleRecap();
  recap.brief = null;
  recap.requests = [];
  recap.scope = scope;
  return recap;
}

async function runBrief(recap: Recap, adapter: AgentAdapter): Promise<string[]> {
  const notes: string[] = [];
  await brief.run({ recap, adapter, runtime: runtimeFor(recap, "/tmp"), note: async (text: string) => void notes.push(text) });
  return notes;
}

const MR = sampleMr();

test("an empty thread started with a merge request link is recapped from the merge request, its instruction the one request", async () => {
  const text = `${MR.url}\n\nexplain the indexer in detail`;
  const recap = recapWith({ kind: "focus", text, prs: [MR], run: null });
  const asked: Asked[] = [];
  const notes = await runBrief(recap, emptyThread(asked));
  assert.equal(asked.length, 1);
  assert.deepEqual(recap.requests, [{ index: 1, text, timestamp: null }]);
  assert.equal(recap.fromInstruction, true);
  assert.ok(recap.brief, "the brief is made");
  assert.equal(asked[0]?.schema, BRIEF_SCHEMA, "nothing to sort out about who wrote what: there is one message");
  const sent = asked[0]?.text ?? "";
  assert.match(sent, /RECAPP is preparing a recap of one merge request for the person who started it/);
  assert.ok(sent.includes(`<instruction>\n${text}\n</instruction>`), "the instruction word for word");
  assert.ok(sent.includes(LINKS_ONLY_COVERAGE));
  assert.ok(!sent.includes(SEVERAL_LINKS), "one link has nothing to join or keep apart");
  assert.ok(!sent.includes(CODE_ONLY_COVERAGE));
  assert.ok(sent.includes(`Link: ${MR.url}`));
  assert.ok(sent.includes(prToolsPart()), "the copy explores the change with the tools");
  assert.ok(sent.includes(RUN_FROM_PROJECT));
  assert.ok(sent.includes(SHOW_FIELDS));
  assert.ok(!sent.includes(WORK_FIELDS), "no items per request of a thread that has none");
  assert.ok(sent.includes(DEPTH));
  assert.doesNotMatch(sent, /notWrittenByPerson|<user_messages>/);
  assert.match(notes.join("\n"), /The thread has nothing in it but \/recapp, so the recap is made from one merge request/);
});

test("several links without run are all in the brief: what makes the same feature is joined, the rest kept apart, each item marked", async () => {
  const pr = samplePr();
  const text = `${MR.url} ${pr.url}`;
  const recap = recapWith({ kind: "focus", text, prs: [MR, pr], run: null });
  const asked: Asked[] = [];
  const notes = await runBrief(recap, emptyThread(asked));
  const sent = asked[0]?.text ?? "";
  assert.match(sent, /RECAPP is preparing a recap of 2 pull requests/);
  assert.equal(sent.match(/<\/pull_request>/g)?.length, 2);
  assert.ok(sent.includes(`Link: ${MR.url}`) && sent.includes(`Link: ${pr.url}`));
  assert.ok(sent.includes(SEVERAL_LINKS));
  assert.match(LINKS_ONLY_COVERAGE, /the recap covers every linked change, all of it, and none is left out/);
  assert.match(SEVERAL_LINKS, /which of them make the same feature or fix.*Recap those together: one item per thing that work does.*beginning with the marks of every change it comes from, such as "!53, #12:"/s);
  assert.match(SEVERAL_LINKS, /Keep the others apart: each item belongs to one change and begins with its mark/);
  assert.match(SEVERAL_LINKS, /A set may hold both.*In the summary say which you joined, which you kept apart and why, and how they relate/s);
  assert.match(notes.join("\n"), /made from 2 pull requests: reading them/);
});

test("a thread with work and several links joins or keeps them apart the same way, and still recaps from the thread", () => {
  const scope = { kind: "focus" as const, text: `${MR.url} ${samplePr().url}`, prs: [MR, samplePr()], run: null };
  const sent = prompt([{ index: 1, text: "Index liquidity from pool events", timestamp: null }], null, scope);
  assert.ok(sent.includes(SEVERAL_LINKS));
  assert.match(sent, /the items are the requests from this thread that they carry out/);
  assert.ok(sent.includes(WORK_FIELDS));
  assert.ok(!sent.includes(LINKS_ONLY_COVERAGE));
  assert.ok(!prompt([{ index: 1, text: "x", timestamp: null }], null, { kind: "focus", text: MR.url, prs: [MR], run: null }).includes(SEVERAL_LINKS));
});

test("an empty thread with words and no link is a recap of the project's code as the words ask", async () => {
  const text = "explain how the indexer reads pool events, the API part short";
  const recap = recapWith({ kind: "focus", text, prs: [], run: null });
  const asked: Asked[] = [];
  const notes = await runBrief(recap, emptyThread(asked));
  assert.deepEqual(recap.requests, [{ index: 1, text, timestamp: null }]);
  const sent = asked[0]?.text ?? "";
  assert.equal(asked[0]?.schema, BRIEF_SCHEMA);
  assert.match(sent, /RECAPP is preparing a recap of the project in this folder, as their instruction asks/);
  assert.ok(sent.includes(`<instruction>\n${text}\n</instruction>`));
  assert.ok(sent.includes(CODE_ONLY_COVERAGE));
  assert.match(CODE_ONLY_COVERAGE, /the project in this folder as it is now, uncommitted changes included/);
  assert.ok(sent.includes(FOCUS_RUN), "logic with nothing to see is shown with diagrams");
  assert.ok(!sent.includes(LINKS_ONLY_COVERAGE) && !sent.includes(prToolsPart()) && !sent.includes("<pull_request>"));
  assert.ok(!sent.includes(WORK_FIELDS));
  assert.match(notes.join("\n"), /made from the project's code, as the words after \/recapp ask/);
});

test("with run, a recap made from links alone reads the merged folder", () => {
  const scope = { kind: "focus" as const, text: `run ${MR.url}`, prs: [MR], run: MR.url };
  const merge = { url: MR.url, top: "/home/me/.recapp/recaps/abcd1234/pr-53", dir: "/home/me/.recapp/recaps/abcd1234/pr-53", base: "main", commit: "c".repeat(40), alreadyMerged: true };
  const sent = instructionPrompt(scope, null, merge);
  assert.match(sent, /RECAPP put the code the merge request !53 makes into \/home\/me\/\.recapp\/recaps\/abcd1234\/pr-53: it is merged already/);
  assert.ok(!sent.includes(RUN_FROM_PROJECT));
});

test("a thread with requests keeps its own brief, with words, links or neither", () => {
  const asked = [{ index: 1, text: "Make the button green", timestamp: null }];
  assert.equal(instructionOnly(asked, { kind: "focus", text: MR.url, prs: [MR], run: null }), null);
  assert.equal(instructionOnly(asked, { kind: "focus", text: "only the login page", prs: [], run: null }), null);
  assert.equal(instructionOnly(asked, null), null);
  assert.equal(instructionOnly([], { kind: "focus", text: "  ", prs: [], run: null }), null);
  const thread = prompt(asked, null, { kind: "focus", text: MR.url, prs: [MR], run: null });
  assert.ok(thread.includes(WORK_FIELDS));
  assert.ok(!thread.includes(LINKS_ONLY_COVERAGE) && !thread.includes(CODE_ONLY_COVERAGE));
  assert.ok(!prompt(asked, null, { kind: "focus", text: "only the login page", prs: [], run: null }).includes(CODE_ONLY_COVERAGE));
  assert.ok(BRIEF_ANSWER_SCHEMA.required.includes("notWrittenByPerson"));
});

test("an empty thread with nothing after /recapp still fails, and says what to write", async () => {
  for (const scope of [null, { kind: "focus" as const, text: "", prs: [], run: null }]) {
    const asked: Asked[] = [];
    await assert.rejects(runBrief(recapWith(scope), emptyThread(asked)), { message: NO_REQUESTS });
    assert.equal(asked.length, 0);
  }
  assert.match(NO_REQUESTS, /write after \/recapp what to explain, a pull or merge request link, or both/);
});

test("a thread whose turns were all sent by tools is not taken for an empty one", async () => {
  const asked: Asked[] = [];
  const recap = recapWith({ kind: "focus", text: MR.url, prs: [MR], run: null });
  await assert.rejects(runBrief(recap, emptyThread(asked, undefined, 2)), { message: ONLY_TOOL_TURNS });
  assert.equal(asked.length, 0);
  assert.match(ONLY_TOOL_TURNS, /Start RECAPP from the thread where the work was asked for/);
});

test("the show of a recap made from the instruction alone explains the work, never claims it", () => {
  const run = sampleRecap().brief?.run;
  const scope = { kind: "focus" as const, text: MR.url, prs: [MR], run: null };
  const explained = showPrompt(null, run, scope, [], null, [], true);
  assert.ok(explained.includes(EXPLAINING_TELL));
  assert.ok(explained.includes(VOICE), "an explained show is told in the same voice");
  assert.match(EXPLAINING_TELL, /never as the one who built it or decided it/);
  assert.doesNotMatch(explained, /You did this work|what was decided without them/);
  const built = showPrompt(null, run, scope);
  assert.ok(!built.includes(EXPLAINING_TELL));
  assert.match(built, /You did this work and you are showing it to them/);
});

test("a recap made from a bare link is in the language of the change, and every item says what the code does", async () => {
  const mr = sampleMr({ title: "Индексация ликвидности по событиям пулов", body: "Индексатор читает события пулов и перепроверяет тихие пулы, чтобы ликвидность была свежей." });
  const recap = recapWith({ kind: "focus", text: mr.url, prs: [mr], run: null });
  await runBrief(recap, emptyThread([]));
  assert.equal(recap.language, "Russian");
  assert.match(LINKS_ONLY_COVERAGE, /"result" says what the code does now, in words a non-developer can follow/);
});

test("a recap of a thread with work is not marked as made from the instruction alone", async () => {
  const recap = recapWith({ kind: "focus", text: MR.url, prs: [MR], run: null });
  const adapter = { ...emptyThread([], { ...sampleRecap().brief, notWrittenByPerson: [] }), userRequests: async () => [{ index: 1, text: "Index liquidity from pool events", timestamp: "2026-12-01T00:00:00Z" }] };
  await runBrief(recap, adapter);
  assert.equal(recap.fromInstruction, false);
});
