import assert from "node:assert/strict";
import { test } from "node:test";
import type { Brief } from "../recap.js";
import { BRIEF_ANSWER_SCHEMA, beginning, messageList, onlyPerson, prompt, SIGN_IN_FIELD } from "./brief.js";

const pasted = `[27/11/2026, 20:23:37] Kote: Team members:\n\n${"Konstantine said the demo has to run offline. ".repeat(250)}`;

test("shows a long message by its beginning only", () => {
  const shown = beginning(pasted);
  assert.ok(shown.length < 360, `shown ${shown.length} characters`);
  assert.ok(shown.startsWith("[27/11/2026, 20:23:37] Kote: Team members: Konstantine said"));
  const rest = Number(/\[…(\d+) more characters\]$/.exec(shown)?.[1]);
  const flat = pasted.replace(/\s+/g, " ").trim();
  assert.equal(shown.length - ` […${rest} more characters]`.length + rest, flat.length);
});

test("asks only for the decisions that matter to them, so a small change may have none", () => {
  const text = prompt([{ index: 1, text: "Add spoon to the list", timestamp: null }], null);
  assert.match(text, /- decisions: choices that were made without asking them and that matter to them, each with the reason\. These are what they most need to hear about\. Leave out choices too small to matter: a small change may have none\./);
});

test("shows a short message whole", () => {
  assert.equal(beginning("Make the button\n  blue"), "Make the button blue");
});

test("cuts a word only when there is no space to cut at", () => {
  assert.equal(beginning("x".repeat(400), 300), `${"x".repeat(300)} […100 more characters]`);
});

test("lists every message with its number and keeps the prompt short", () => {
  const requests = [
    { index: 1, text: pasted, timestamp: null },
    { index: 2, text: "Ну че там все в порядке? Работа идет", timestamp: null },
    { index: 7, text: pasted, timestamp: null },
  ];
  const list = messageList(requests);
  assert.match(list, /^\[1\] \[27\/11\/2026/);
  assert.match(list, /\n\n\[2\] Ну че там все в порядке\? Работа идет\n\n\[7\] /);
  const text = prompt(requests, null);
  assert.ok(text.length < 9500, `the prompt is ${text.length} characters for ${pasted.length * 2} characters of messages`);
  assert.match(text, /notWrittenByPerson/);
});

test("gives whole, up to a limit, the messages from before the thread was compacted", () => {
  const short = "We decided:\n1. local\n2. open source";
  const list = messageList([
    { index: 1, text: short, timestamp: null, summarized: true },
    { index: 2, text: pasted, timestamp: null, summarized: true },
    { index: 3, text: pasted, timestamp: null },
  ]);
  const [first, second, third] = list.split(/\n\n(?=\[\d+\] )/);
  assert.equal(first, `[1] ${short}`);
  assert.equal(second, `[2] ${pasted.trim().slice(0, 4000).trimEnd()} […${pasted.trim().length - 4000} more characters]`);
  assert.equal(third, `[3] ${beginning(pasted)}`);
});

test("gives the summarized messages one budget, filled from the newest backwards", () => {
  const long = (index: number) => ({ index, text: `${index}: ${"word ".repeat(1000)}`, timestamp: null, summarized: true });
  const requests = [long(1), long(2), long(3), { index: 4, text: pasted, timestamp: null }];
  const list = messageList(requests, 300, 9000);
  const parts = list.split(/\n\n(?=\[\d+\] )/);
  assert.equal(parts.length, 4);
  assert.ok((parts[0]?.length ?? 0) < 400 && (parts[1]?.length ?? 0) > 4000 && (parts[2]?.length ?? 0) > 4000, parts.map((part) => part.length).join(","));
  assert.ok((parts[3]?.length ?? 0) < 400);
  const many = Array.from({ length: 300 }, (_, index) => long(index + 1));
  assert.ok(messageList(many).length < 70_000 + 300 * 400, `${messageList(many).length} characters`);
});

test("asks how to sign the product in with a test account of the development environment, and never production", () => {
  const text = prompt([{ index: 1, text: "Make the portal fit phones", timestamp: null }], null);
  assert.ok(text.includes(SIGN_IN_FIELD));
  assert.match(SIGN_IN_FIELD, /never leave the show on the sign-in page because an account is missing/);
  assert.match(SIGN_IN_FIELD, /creates the account when it is missing and leaves it when it is there, so it can run again and again/);
  assert.match(SIGN_IN_FIELD, /as RECAPP_<NAME>=<value>/);
  assert.match(SIGN_IN_FIELD, /Write a password or token only as \{\{NAME\}\}/);
  assert.match(SIGN_IN_FIELD, /Only ever the development environment this thread used/);
  assert.match(SIGN_IN_FIELD, /Never production, never a staging environment real people use, never a real person's account or password/);
  const run = BRIEF_ANSWER_SCHEMA.properties.run;
  assert.ok((run.required as readonly string[]).includes("signIn"));
  assert.deepEqual(run.properties.signIn.properties.steps.items.properties.action.enum, ["goto", "click", "fill", "press", "select", "cookie", "storage"]);
});

test("asks for the list of messages the person did not write before the brief", () => {
  assert.equal(BRIEF_ANSWER_SCHEMA.required[0], "notWrittenByPerson");
  assert.deepEqual(Object.keys(BRIEF_ANSWER_SCHEMA.properties)[0], "notWrittenByPerson");
  assert.ok(BRIEF_ANSWER_SCHEMA.required.includes("items"));
});

test("takes the messages the person did not write, and the items only they asked for, out of the brief", () => {
  const brief: Brief = {
    title: "t",
    summary: "s",
    items: [
      { request: "Voting", sourceMessages: [1, 4], status: "done", result: "r", evidence: "e" },
      { request: "Review", sourceMessages: [4], status: "done", result: "r", evidence: "e" },
      { request: "Unnamed", sourceMessages: [], status: "done", result: "r", evidence: "e" },
    ],
    decisions: [],
    run: { kind: "none", install: "", start: "", url: "", portEnv: "", reset: "", notes: "" },
    demo: [{ title: "Vote", shows: [4, 2], steps: [] }],
    questions: [],
    risks: [],
  };
  const cleaned = onlyPerson(brief, [4]);
  assert.deepEqual(
    cleaned.items.map((item) => [item.request, item.sourceMessages]),
    [
      ["Voting", [1]],
      ["Unnamed", []],
    ],
  );
  assert.deepEqual(cleaned.demo[0]?.shows, [2]);
  assert.deepEqual(brief.items[0]?.sourceMessages, [1, 4]);
});
