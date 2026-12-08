import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, type Beat, type ChatPhase, type ChatScene, type Presentation, type Snapshot } from "../presentation.js";
import { CHAT_LEAVE_MS, chatAt, chatIntroOf, clockText, NO_CHAT, workedSeconds } from "./chat.js";
import { showOf } from "./frame.js";
import { introAt, introOf, NO_INTRO } from "./intro.js";
import { sampleShow, say, segmentOf } from "./testing.js";

const quiet = { kind: "none", source: "", caption: "" } as const;
const goto: Beat = { kind: "do", text: "Open the board", action: "goto", find: "", role: "", query: "", value: "/" };

const SCENE: ChatScene = {
  look: "terminal",
  agent: "Claude Code",
  project: "board",
  request: "Add a board",
  work: ["Read app.js", "Edit app.js", "Bash npm test"],
  worked: "Worked for 2m 30s",
  answer: "Done.\n\n- One\n- Two",
  command: "/recapp",
  hint: "Walk me through it",
  preparing: "Preparing your recap",
};

function phased(text: string, chat: ChatPhase, hold?: number): Beat {
  return { ...say(text), chat, ...(hold ? { hold } : {}) };
}

function chatShow(beats: Beat[], scene: ChatScene = SCENE) {
  const presentation: Presentation = {
    points: [
      { title: "Your chat", relatesTo: [], beats, visual: quiet, intro: true, chat: scene },
      { title: "The board", relatesTo: [], beats: [goto, say("Here it is.")], visual: quiet },
    ],
  };
  const snapshots: Snapshot[] = [{ id: 0, pointIndex: 1, beatIndex: 0, file: "0000.png", url: "http://localhost:4000/", status: 200, box: null, before: null }];
  return showOf({ presentation, timeline: buildTimeline(presentation, snapshots, [], []), snapshots, failures: [] });
}

const FULL = [phased("You asked me for a board, and I worked on it for a while.", "ask"), phased("I wrote you pages.", "answer", 900), phased("So you typed slash recapp.", "recapp")];

test("a show without a chat intro has no chat", () => {
  assert.equal(chatIntroOf(sampleShow()), null);
  assert.deepEqual(chatAt(null, 0), NO_CHAT);
});

test("the worked time is read from the scene and shown as a running clock", () => {
  assert.equal(workedSeconds("Worked for 4m 52s · 130 tool uses"), 292);
  assert.equal(workedSeconds("Worked for 1h 5m"), 3900);
  assert.equal(clockText(59.9), "59s");
  assert.equal(clockText(292), "4m 52s");
  assert.equal(clockText(3900), "1h 5m");
});

test("the chat intro types one sentence at a time beside the chat once the show has started, and keeps Play before it", () => {
  const show = chatShow(FULL);
  const intro = introOf(show);
  const typed = introAt(intro, 100, { loading: false, started: true });
  assert.equal(typed.side, true);
  assert.equal(typed.typing, true);
  assert.equal(typed.lines.length, 1);
  assert.equal(introAt(intro, 0, { loading: false, started: false }).centre, "play");
  assert.equal(introAt(intro, 0, { loading: false, started: false }).side, undefined);
});

test("the request is typed, then sent, then the work lines come one by one under a running clock", () => {
  const show = chatShow(FULL);
  const chat = chatIntroOf(show);
  assert.ok(chat);
  const ask = segmentOf(show, 0, 0);
  const typing = chatAt(chat, ask.start + 40);
  assert.equal(typing.shown, true);
  assert.equal(typing.requestSent, false);
  assert.ok(typing.draft.length > 0 && typing.draft.length < SCENE.request.length);
  const working = chatAt(chat, ask.start + (ask.end - ask.start) * 0.6);
  assert.equal(working.requestSent, true);
  assert.equal(working.draft, "");
  assert.ok(working.tools >= 1 && working.tools <= SCENE.work.length);
  assert.match(working.clock ?? "", /\d+s$/);
  assert.equal(working.answer, false);
  assert.equal(working.skipTo, chat.next);
});

test("the answer arrives with every work line and the worked time, and scrolls faster and faster to its end", () => {
  const show = chatShow(FULL);
  const chat = chatIntroOf(show);
  assert.ok(chat);
  const answer = segmentOf(show, 0, 1);
  const early = chatAt(chat, answer.start + 400);
  const middle = chatAt(chat, (answer.start + answer.end) / 2);
  const late = chatAt(chat, answer.end - 1);
  assert.equal(early.answer, true);
  assert.equal(early.worked, true);
  assert.equal(early.clock, null);
  assert.equal(early.tools, SCENE.work.length);
  assert.ok(early.scroll < middle.scroll && middle.scroll < late.scroll);
  assert.ok(middle.scroll < 0.5);
  assert.ok(late.scroll > 0.99);
});

test("the command is typed with its menu open, then sent, and the recap is prepared until the intro ends and fades", () => {
  const show = chatShow(FULL);
  const chat = chatIntroOf(show);
  assert.ok(chat);
  const recapp = segmentOf(show, 0, 2);
  const typing = chatAt(chat, recapp.start + 500);
  assert.equal(typing.menu, true);
  assert.ok(SCENE.command.startsWith(typing.draft) && typing.draft.startsWith("/"));
  assert.equal(typing.commandSent, false);
  const preparing = chatAt(chat, recapp.end);
  assert.equal(preparing.commandSent, true);
  assert.equal(preparing.menu, false);
  assert.ok((preparing.preparing ?? 0) > 0 && (preparing.preparing ?? 1) < 1);
  assert.equal(chatAt(chat, chat.end - 1).preparing, 1);
  const leaving = chatAt(chat, chat.end + CHAT_LEAVE_MS / 2);
  assert.equal(leaving.shown, true);
  assert.equal(leaving.skipTo, null);
  assert.ok(leaving.leave > 0.4 && leaving.leave < 0.6);
  assert.deepEqual(chatAt(chat, chat.end + CHAT_LEAVE_MS), NO_CHAT);
});

test("with a link in the scene, the preparing ends in the link, a pointer travels to it and presses it before the intro ends", () => {
  const show = chatShow([phased("I wrote you pages.", "answer"), phased("So the developer types slash recapp, and sends one link.", "recapp", 2200)], { ...SCENE, link: "recapp.space/r/{id}" });
  const chat = chatIntroOf(show);
  assert.ok(chat);
  const recapp = segmentOf(show, 0, 1);
  const preparing = chatAt(chat, recapp.start + 1800);
  assert.equal(preparing.commandSent, true);
  assert.equal(preparing.link, false);
  assert.ok((preparing.preparing ?? 0) > 0);
  assert.equal(preparing.pointer, null);
  const until = chat.end - CHAT_LEAVE_MS / 2;
  const shown = chatAt(chat, until - 350 - 900 - 300);
  assert.equal(shown.link, true);
  assert.equal(shown.preparing, null);
  assert.equal(shown.pointer, null);
  assert.equal(shown.pressed, false);
  const moving = chatAt(chat, until - 350 - 450);
  assert.ok((moving.pointer ?? 0) > 0.4 && (moving.pointer ?? 1) < 0.6);
  assert.equal(moving.pressed, false);
  const pressed = chatAt(chat, until - 100);
  assert.equal(pressed.pointer, 1);
  assert.equal(pressed.pressed, true);
  const leaving = chatAt(chat, chat.end + CHAT_LEAVE_MS / 2);
  assert.equal(leaving.link, true);
  assert.equal(leaving.pressed, true);
  assert.equal(chatAt(chatIntroOf(chatShow(FULL)), recapp.end).link, false);
});

test("an invitation waits with a button that runs the command at once, and the show runs it by itself after the wait", () => {
  const show = chatShow([phased("I wrote you pages.", "answer"), phased("Press the button.", "invite", 3000), phased("Here we go.", "recapp")]);
  const chat = chatIntroOf(show);
  assert.ok(chat);
  const invite = segmentOf(show, 0, 1);
  const recapp = segmentOf(show, 0, 2);
  const waiting = chatAt(chat, invite.end - 10);
  assert.equal(waiting.invite, true);
  assert.equal(waiting.runAt, recapp.start);
  assert.equal(waiting.requestSent, true);
  assert.equal(waiting.scroll, 1);
  assert.equal(chatAt(chat, recapp.start + 10).invite, false);
});

test("a hold lengthens a said line without a recording", () => {
  const plain = chatShow([phased("I wrote you pages.", "answer"), phased("Go.", "recapp")]);
  const held = chatShow([phased("I wrote you pages.", "answer", 900), phased("Go.", "recapp")]);
  const length = (show: ReturnType<typeof chatShow>) => segmentOf(show, 0, 0).end - segmentOf(show, 0, 0).start;
  assert.equal(length(held) - length(plain), 900);
});
