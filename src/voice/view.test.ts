import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITY_LABELS, conversationCaption, hintFor, NOT_CAUGHT, notedLine, initialVoice, listening, micBadge, micProblem, micSign, NOTHING_HEARD, RESUME_AFTER_MS, serviceProblem, statusLine, storedVoice, voiceStep, type VoiceEffect, type VoiceEvent, type VoiceState } from "./view.js";

function play(state: VoiceState, ...events: VoiceEvent[]): { state: VoiceState; effects: VoiceEffect[] } {
  const effects: VoiceEffect[] = [];
  let current = state;
  for (const event of events) {
    const step = voiceStep(current, event);
    current = step.state;
    effects.push(...step.effects);
  }
  return { state: current, effects };
}

function ready(preferences: { muted?: boolean } = {}): VoiceState {
  return play(initialVoice(preferences), { type: "service", service: "ready" }, { type: "mic", mic: "ready" }).state;
}

test("unmuted, the microphone listens all the time once both sides are ready", () => {
  const first = voiceStep(initialVoice(), { type: "service", service: "ready" });
  assert.deepEqual(first.effects, []);
  const second = voiceStep(first.state, { type: "mic", mic: "ready" });
  assert.deepEqual(second.effects, [{ type: "listen", open: true }]);
  assert.equal(listening(second.state), true);
  assert.equal(statusLine(second.state).text, "Listening. Just ask.");
});

test("speech pauses the show at once, stops an answer and becomes a spoken question", () => {
  const started = voiceStep(ready(), { type: "speechStart" });
  assert.equal(started.state.phase, "hearing");
  assert.deepEqual(started.effects, [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn: 1 }]);
  assert.equal(statusLine(started.state).text, "Hearing you…");

  const ended = voiceStep(started.state, { type: "speechEnd" });
  assert.equal(ended.state.phase, "transcribing");
  assert.deepEqual(ended.effects, [{ type: "transcribe", turn: 1 }]);

  const heard = voiceStep(ended.state, { type: "transcript", turn: 1, text: "  What does this step change?  " });
  assert.equal(heard.state.phase, "thinking");
  assert.equal(heard.state.said, "What does this step change?");
  assert.deepEqual(heard.effects, [{ type: "ask", turn: 1, text: "What does this step change?" }]);
  assert.equal(statusLine(heard.state).text, "Thinking…");

  const answering = play(heard.state, { type: "asked", turn: 1, id: "q1" }, { type: "answerStarted", id: "q1" });
  assert.equal(answering.state.questionId, "q1");
  assert.equal(answering.state.phase, "answering");
  assert.equal(statusLine(answering.state).text, "Answering…");

  const finished = voiceStep(answering.state, { type: "answerFinished", id: "q1", failed: false, moved: false });
  assert.equal(finished.state.phase, "answered");
  assert.deepEqual(finished.effects, [{ type: "resumeIn", ms: RESUME_AFTER_MS }]);
  assert.equal(RESUME_AFTER_MS, 1500);

  const resumed = voiceStep(finished.state, { type: "resume" });
  assert.deepEqual(resumed.effects, [{ type: "backToShow", exact: false }]);
  assert.equal(resumed.state.phase, "idle");
  assert.equal(resumed.state.said, "What does this step change?");
});

test("an empty transcript asks nothing, says so, and lets the show go on", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" });
  const empty = voiceStep(state, { type: "transcript", turn: 1, text: "   " });
  assert.equal(empty.state.phase, "idle");
  assert.equal(empty.state.note, NOTHING_HEARD);
  assert.deepEqual(empty.effects, [{ type: "backToShow", exact: true }]);
  assert.equal(statusLine(empty.state).text, NOTHING_HEARD);
});

test("speaking while an answer plays stops it and starts a new question", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "First" }, { type: "asked", turn: 1, id: "q1" }, { type: "answerStarted", id: "q1" });
  const again = voiceStep(state, { type: "speechStart" });
  assert.equal(again.state.turn, 2);
  assert.equal(again.state.said, "");
  assert.equal(again.state.questionId, null);
  assert.deepEqual(again.effects, [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn: 2 }]);
  const late = voiceStep(again.state, { type: "answerFinished", id: "q1", failed: false, moved: false });
  assert.deepEqual(late.effects, []);
  assert.equal(late.state.phase, "hearing");
});

test("speaking again after the answer cancels going on with the show", () => {
  const { state } = play(
    ready(),
    { type: "speechStart" },
    { type: "speechEnd" },
    { type: "transcript", turn: 1, text: "First" },
    { type: "asked", turn: 1, id: "q1" },
    { type: "answerFinished", id: "q1", failed: false, moved: false },
  );
  const again = voiceStep(state, { type: "speechStart" });
  assert.equal(again.effects[0]?.type, "cancelResume");
  assert.deepEqual(voiceStep(again.state, { type: "resume" }).effects, []);
});

test("the show does not go on by itself when the copy moved the viewer or the answer failed", () => {
  const asked = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Show me" }, { type: "asked", turn: 1, id: "q1" }).state;
  const moved = voiceStep(asked, { type: "answerFinished", id: "q1", failed: false, moved: true });
  assert.deepEqual(moved.effects, []);
  assert.equal(moved.state.phase, "idle");
  assert.equal(statusLine(moved.state).text, "Listening. Just ask.");
  const failed = voiceStep(asked, { type: "answerFinished", id: "q1", failed: true, moved: false });
  assert.deepEqual(failed.effects, []);
  assert.equal(failed.state.phase, "idle");
});

test("words of a turn that later speech took over are not asked: only the latest turn becomes a question", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "speechStart" });
  assert.equal(state.turn, 2);
  const stale = voiceStep(state, { type: "transcript", turn: 1, text: "Skywalker, have you lost your mind? He is the Sith Lord." });
  assert.deepEqual(stale.effects, []);
  assert.equal(stale.state.phase, "hearing");
  assert.equal(stale.state.said, "");
  const latest = play(stale.state, { type: "speechEnd" }, { type: "transcript", turn: 2, text: "I, I know what it's like." });
  assert.deepEqual(latest.effects, [{ type: "transcribe", turn: 2 }, { type: "ask", turn: 2, text: "I, I know what it's like." }]);
  assert.equal(latest.state.said, "I, I know what it's like.");
  assert.equal(latest.state.held, "");
});

test("a film's lines one after another make one question, not a chain", () => {
  const lines = ["Skywalker, have you lost your mind?", "He is the Sith Lord.", "I, I know what it's like."];
  const events: VoiceEvent[] = [{ type: "speechStart" }, { type: "speechEnd" }];
  for (let turn = 2; turn <= lines.length; turn++) events.push({ type: "speechStart" }, { type: "transcript", turn: turn - 1, text: lines[turn - 2] ?? "" }, { type: "speechEnd" });
  events.push({ type: "transcript", turn: lines.length, text: lines[lines.length - 1] ?? "" });
  const { effects } = play(ready(), ...events);
  assert.deepEqual(
    effects.filter((effect) => effect.type === "ask"),
    [{ type: "ask", turn: 3, text: "I, I know what it's like." }],
  );
});

test("when the speech that took over turns out to be nothing, the words before it are asked after all", () => {
  const held = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "speechStart" }, { type: "transcript", turn: 1, text: "What does the reset clear?" }).state;
  assert.equal(held.held, "What does the reset clear?");
  for (const nothing of ["", "Hmm.", "(cough)"]) {
    const step = play(held, { type: "speechEnd" }, { type: "transcript", turn: 2, text: nothing });
    assert.deepEqual(step.effects, [{ type: "transcribe", turn: 2 }, { type: "ask", turn: 2, text: "What does the reset clear?" }]);
    assert.equal(step.state.phase, "thinking");
    assert.equal(step.state.said, "What does the reset clear?");
    assert.equal(step.state.note, null);
    assert.equal(step.state.held, "");
  }
  const short = voiceStep(held, { type: "speechDropped" });
  assert.deepEqual(short.effects, [{ type: "ask", turn: 2, text: "What does the reset clear?" }]);
  const command = play(held, { type: "speechEnd" }, { type: "transcript", turn: 2, text: "Go on" });
  assert.deepEqual(command.effects, [{ type: "transcribe", turn: 2 }, { type: "goOn" }]);
  assert.equal(command.state.held, "");
  const failed = play(held, { type: "speechEnd" }, { type: "transcribeFailed", turn: 2, reason: "The voice service could not transcribe the recording" });
  assert.equal(failed.state.held, "");
  assert.deepEqual(failed.effects, [{ type: "transcribe", turn: 2 }]);
});

test("words of an older turn that arrive once the newer one was settled are dropped", () => {
  const asked = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 2, text: "Why three votes?" }).state;
  const late = voiceStep(asked, { type: "transcript", turn: 1, text: "What does the reset clear?" });
  assert.deepEqual(late.effects, []);
  assert.equal(late.state.held, "");
  const settled = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 2, text: "" }).state;
  assert.equal(settled.phase, "idle");
  const after = voiceStep(settled, { type: "transcript", turn: 1, text: "What does the reset clear?" });
  assert.deepEqual(after.effects, []);
  assert.equal(after.state.phase, "idle");
});

test("a transcript of only filler sounds or sound tags asks nothing and lets the show go on", () => {
  const transcribing = play(ready(), { type: "speechStart" }, { type: "speechEnd" }).state;
  for (const text of ["Hmm.", "Uh-huh.", "(music)", "..."]) {
    const step = voiceStep(transcribing, { type: "transcript", turn: 1, text });
    assert.deepEqual(step.effects, [{ type: "backToShow", exact: true }], text);
    assert.equal(step.state.note, NOTHING_HEARD);
    assert.equal(step.state.said, "");
    assert.equal(hintFor(transcribing, step.state), NOT_CAUGHT);
  }
  assert.deepEqual(voiceStep(transcribing, { type: "transcript", turn: 1, text: "Hmm, why three votes?" }).effects, [{ type: "ask", turn: 1, text: "Hmm, why three votes?" }]);
});

test("faults of transcribing and asking are shown and nothing is asked", () => {
  const transcribing = play(ready(), { type: "speechStart" }, { type: "speechEnd" }).state;
  const failed = voiceStep(transcribing, { type: "transcribeFailed", turn: 1, reason: "The voice service could not transcribe the recording" });
  assert.equal(failed.state.phase, "idle");
  assert.deepEqual(statusLine(failed.state), { text: "The voice service could not transcribe the recording", tone: "bad" });
  const thinking = voiceStep(transcribing, { type: "transcript", turn: 1, text: "Why?" }).state;
  const refused = voiceStep(thinking, { type: "askFailed", turn: 1, reason: "Too many questions are waiting." });
  assert.equal(refused.state.note, "Too many questions are waiting.");
  assert.equal(refused.state.phase, "idle");
});

test("muted and unmuted are the only two states: mute closes the microphone, unmute opens it again", () => {
  const muted = voiceStep(ready(), { type: "mute", on: true });
  assert.deepEqual(muted.effects, [{ type: "listen", open: false }]);
  assert.equal(listening(muted.state), false);
  assert.equal(statusLine(muted.state).text, "The microphone is muted.");
  assert.deepEqual(voiceStep(muted.state, { type: "mute", on: true }).effects, []);
  const unmuted = voiceStep(muted.state, { type: "mute", on: false });
  assert.deepEqual(unmuted.effects, [{ type: "listen", open: true }]);
  assert.equal(listening(unmuted.state), true);
  assert.equal(statusLine(unmuted.state).text, "Listening. Just ask.");
  assert.deepEqual(micBadge(unmuted.state), { text: "Listening", look: "listening", problem: false });
  const heard = play(unmuted.state, { type: "speechStart" }, { type: "speechEnd" });
  assert.equal(heard.state.phase, "transcribing");
  assert.deepEqual(heard.effects.at(-1), { type: "transcribe", turn: 1 });
});

test("a microphone muted before it opened stays closed until it is unmuted", () => {
  const muted = ready({ muted: true });
  assert.equal(listening(muted), false);
  assert.deepEqual(micBadge(muted), { text: "Muted", look: "muted", problem: false });
  assert.deepEqual(voiceStep(muted, { type: "mute", on: false }).effects, [{ type: "listen", open: true }]);
});

test("only muted is kept between visits, and an old hands-free choice is ignored", () => {
  assert.deepEqual(storedVoice(null), { muted: false });
  assert.deepEqual(storedVoice('{"muted":true}'), { muted: true });
  assert.deepEqual(storedVoice('{"handsFree":true,"muted":true}'), { muted: true });
  assert.deepEqual(storedVoice('{"handsFree":false,"muted":false}'), { muted: false });
  assert.deepEqual(storedVoice('{"handsFree":false}'), { muted: false });
  assert.deepEqual(storedVoice("not json"), { muted: false });
  assert.deepEqual(storedVoice("null"), { muted: false });
  const old = play(initialVoice(storedVoice('{"handsFree":false}')), { type: "service", service: "ready" }, { type: "mic", mic: "ready" });
  assert.deepEqual(old.effects, [{ type: "listen", open: true }]);
  assert.deepEqual(micBadge(old.state), { text: "Listening", look: "listening", problem: false });
  assert.equal(statusLine(old.state).text, "Listening. Just ask.");
});

test("a sound that was too short lets the show go on", () => {
  const hearing = voiceStep(ready(), { type: "speechStart" }).state;
  const dropped = voiceStep(hearing, { type: "speechDropped" });
  assert.equal(dropped.state.phase, "idle");
  assert.deepEqual(dropped.effects, [{ type: "backToShow", exact: true }]);
  assert.deepEqual(voiceStep(ready(), { type: "speechDropped" }).effects, []);
});

test("when the viewer goes back to the show the answer stops and nothing resumes later", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why?" }, { type: "asked", turn: 1, id: "q1" }, { type: "answerStarted", id: "q1" });
  const playing = voiceStep(state, { type: "showPlaying" });
  assert.deepEqual(playing.effects, [{ type: "cancelResume" }, { type: "stopAnswer" }]);
  assert.equal(playing.state.phase, "idle");
  assert.equal(playing.state.said, "");
  assert.equal(playing.state.questionId, null);
  assert.equal(conversationCaption({ state: playing.state, saying: null, question: null }), null);
  assert.deepEqual(voiceStep(playing.state, { type: "answerFinished", id: "q1", failed: false, moved: false }).effects, []);
});

test("when the way back to the show begins, the answer and the thinking line are silenced at once, and the way back is not cancelled", () => {
  const asked = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why?" }, { type: "asked", turn: 1, id: "q1" }).state;
  for (const state of [asked, voiceStep(asked, { type: "answerStarted", id: "q1" }).state]) {
    const going = voiceStep(state, { type: "goingOn" });
    assert.deepEqual(going.effects, [{ type: "cancelResume" }, { type: "silence" }]);
    assert.equal(going.state.phase, "idle");
    assert.equal(going.state.questionId, null);
    assert.deepEqual(voiceStep(going.state, { type: "answerStarted", id: "q1" }), { state: going.state, effects: [] });
    assert.deepEqual(voiceStep(going.state, { type: "answerFinished", id: "q1", failed: false, moved: false }), { state: going.state, effects: [] });
    assert.deepEqual(voiceStep(going.state, { type: "asked", turn: 1, id: "q1" }), { state: going.state, effects: [] });
  }
});

test("a way back that begins while the viewer is still speaking leaves the turn alone", () => {
  const hearing = voiceStep(ready(), { type: "speechStart" }).state;
  assert.deepEqual(voiceStep(hearing, { type: "goingOn" }), { state: hearing, effects: [{ type: "cancelResume" }] });
});

test("a question asked while the show plays takes the show away first, so the narration stops before anything is said", () => {
  const started = voiceStep(ready(), { type: "speechStart" });
  assert.deepEqual(started.effects, [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn: 1 }]);
});

test("without a microphone or a voice service the view says what is wrong and what to do", () => {
  for (const mic of ["insecure", "unsupported", "denied", "missing", "failed"] as const) {
    const state = play(initialVoice(), { type: "service", service: "ready" }, { type: "mic", mic }).state;
    const problem = micProblem(mic);
    assert.ok(problem);
    assert.equal(statusLine(state).text, problem.title);
    assert.equal(statusLine(state).tone, "bad");
    assert.match(problem.advice, /text panels/);
    assert.equal(listening(state), false);
  }
  const insecure = micProblem("insecure")?.advice ?? "";
  assert.match(insecure, /https/);
  assert.match(insecure, /localhost through an ssh tunnel/);
  assert.match(insecure, /unsafely-treat-insecure-origin-as-secure/);
  assert.equal(micProblem("ready"), null);
  const off = voiceStep(initialVoice(), { type: "service", service: "off" }).state;
  assert.equal(statusLine(off).text, serviceProblem("off")?.title);
  assert.match(serviceProblem("off")?.advice ?? "", /elevenlabs\.key/);
  assert.equal(statusLine(initialVoice()).text, "Opening the microphone…");
});

test("under the stage there is always one text: the viewer's words, then the sentence being spoken", () => {
  const idle = ready();
  assert.equal(conversationCaption({ state: idle, saying: null, question: null }), null);
  const hearing = voiceStep(idle, { type: "speechStart" }).state;
  assert.deepEqual(conversationCaption({ state: hearing, saying: null, question: null }), { kind: "hearing", text: "" });
  const thinking = play(hearing, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why three votes?" }, { type: "asked", turn: 1, id: "q1" }).state;
  const answering = { status: "answering", answer: "Because", error: null, speech: [] };
  assert.deepEqual(conversationCaption({ state: thinking, saying: null, question: answering }), { kind: "said", text: "Why three votes?" });
  assert.deepEqual(conversationCaption({ state: thinking, saying: "Because the board is small.", question: answering }), { kind: "answer", text: "Because the board is small." });
  const done = { status: "done", answer: "Because the board is small. It was asked for.", error: null, speech: [{}, {}] };
  assert.deepEqual(conversationCaption({ state: thinking, saying: "It was asked for.", question: done }), { kind: "answer", text: "It was asked for." });
});

test("a few words that ask the show to go on are not sent to the copy: the show goes on", () => {
  const hearing = play(ready(), { type: "speechStart" }, { type: "speechEnd" });
  const command = voiceStep(hearing.state, { type: "transcript", turn: 1, text: "Okay, let's continue." });
  assert.equal(command.state.phase, "idle");
  assert.equal(command.state.questionId, null);
  assert.deepEqual(command.effects, [{ type: "goOn" }]);
  const question = voiceStep(hearing.state, { type: "transcript", turn: 1, text: "How does it continue after a failed send?" });
  assert.equal(question.state.phase, "thinking");
  assert.deepEqual(question.effects, [{ type: "ask", turn: 1, text: "How does it continue after a failed send?" }]);
  const later = play(hearing.state, { type: "speechStart" });
  assert.deepEqual(voiceStep(later.state, { type: "transcript", turn: 1, text: "Go on" }).effects, []);
});

test("an answer in which the copy let the show go on goes on as soon as it has been said", () => {
  const thinking = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Enough about this, carry on with the story" }, { type: "asked", turn: 1, id: "q1" }).state;
  const done = voiceStep(thinking, { type: "answerFinished", id: "q1", failed: false, moved: false, goOn: true });
  assert.equal(done.state.phase, "idle");
  assert.deepEqual(done.effects, [{ type: "goOn" }]);
  assert.deepEqual(voiceStep(thinking, { type: "answerFinished", id: "q1", failed: true, moved: false, goOn: true }).effects, []);
});

test("the agent's line while it thinks takes the place of the viewer's words before the question has an id", () => {
  const sent = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why three votes?" }).state;
  assert.equal(sent.questionId, null);
  assert.deepEqual(conversationCaption({ state: sent, saying: "One moment, let me think about that.", question: null }), { kind: "answer", text: "One moment, let me think about that." });
  assert.deepEqual(conversationCaption({ state: sent, saying: null, question: null }), { kind: "said", text: "Why three votes?" });
  const failed = voiceStep(sent, { type: "asked", turn: 1, id: "q1" }).state;
  assert.deepEqual(conversationCaption({ state: failed, saying: "One moment, let me think about that.", question: { status: "failed", answer: "", error: "The copy stopped", speech: [] } }), { kind: "note", text: "The answer failed. The copy stopped" });
});

test("an answer that could not be spoken is shown whole, a failed one says why, a fault is a note", () => {
  const thinking = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why?" }, { type: "asked", turn: 1, id: "q1" }).state;
  assert.deepEqual(conversationCaption({ state: thinking, saying: null, question: { status: "done", answer: " Because. ", error: null, speech: [] } }), { kind: "answer", text: "Because." });
  assert.deepEqual(conversationCaption({ state: thinking, saying: null, question: { status: "failed", answer: "", error: "The copy stopped", speech: [] } }), { kind: "note", text: "The answer failed. The copy stopped" });
  const empty = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "" }).state;
  assert.deepEqual(conversationCaption({ state: empty, saying: null, question: null }), { kind: "note", text: NOTHING_HEARD });
});

test("the small microphone says in a word or two what is happening", () => {
  const idle = ready();
  assert.deepEqual(micBadge(idle), { text: "Listening", look: "listening", problem: false });
  assert.equal(micBadge(voiceStep(idle, { type: "speechStart" }).state).text, "Hearing you");
  const thinking = play(idle, { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why?" }, { type: "asked", turn: 1, id: "q1" }).state;
  assert.equal(micBadge(thinking).text, "Thinking");
  assert.equal(micBadge(voiceStep(thinking, { type: "answerStarted", id: "q1" }).state).text, "Answering");
  assert.deepEqual(micBadge(voiceStep(idle, { type: "mute", on: true }).state), { text: "Muted", look: "muted", problem: false });
  assert.deepEqual(micBadge(voiceStep(idle, { type: "mic", mic: "insecure" }).state), { text: "No microphone", look: "off", problem: true });
  assert.deepEqual(micBadge(voiceStep(initialVoice(), { type: "service", service: "off" }).state), { text: "No voice", look: "off", problem: true });
  assert.equal(micBadge(initialVoice()).text, "Opening…");
  assert.equal(micBadge(idle, false).look, "off");
});

test("the microphone in the bar names its own state: listening, muted, or unavailable, each with its own look", () => {
  const idle = ready();
  assert.deepEqual(micSign(idle), { text: "Listening", look: "listening" });
  const hearing = voiceStep(idle, { type: "speechStart" }).state;
  assert.deepEqual(micSign(hearing), { text: "Listening", look: "listening" });
  const thinking = play(hearing, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why?" }).state;
  assert.deepEqual(micSign(thinking), { text: "Listening", look: "listening" });
  const muted = voiceStep(idle, { type: "mute", on: true }).state;
  assert.deepEqual(micSign(muted), { text: "Muted", look: "muted" });
  assert.deepEqual(micSign(voiceStep(muted, { type: "mic", mic: "starting" }).state), { text: "Muted", look: "muted" });
  assert.deepEqual(micSign(initialVoice({ muted: true })), { text: "Muted", look: "muted" });
  for (const mic of ["insecure", "unsupported", "denied", "missing", "failed"] as const) {
    assert.deepEqual(micSign(voiceStep(idle, { type: "mic", mic }).state), { text: "No mic", look: "unavailable" }, mic);
  }
  assert.deepEqual(micSign(voiceStep(initialVoice(), { type: "service", service: "off" }).state), { text: "No voice", look: "unavailable" });
  assert.deepEqual(micSign(voiceStep(initialVoice({ muted: true }), { type: "service", service: "unreachable" }).state), { text: "No voice", look: "unavailable" });
  assert.deepEqual(micSign(initialVoice()), { text: "Opening…", look: "off" });
  assert.deepEqual(micSign(voiceStep(idle, { type: "mic", mic: "blocked" }).state), { text: "Off", look: "off" });
  assert.deepEqual(micSign(idle, false), { text: "Off", look: "off" });
});

test("while the copy uses a tool the label says what it is doing, from the start of the call", () => {
  const thinking = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Make it blue" }, { type: "asked", turn: 1, id: "q1" }).state;
  assert.equal(micBadge(thinking, true, "change").text, "Writing down your change");
  assert.equal(micBadge(thinking, true, "page").text, "Trying it on the page");
  assert.equal(micBadge(thinking, true, "code").text, "Checking the code");
  assert.equal(micBadge(thinking, true, "thinking").text, "Thinking");
  assert.equal(micBadge(thinking, true, null).text, "Thinking");
  const answering = voiceStep(thinking, { type: "answerStarted", id: "q1" }).state;
  assert.equal(micBadge(answering, true, "change").text, "Writing down your change");
  assert.equal(micBadge(answering, true, null).text, "Answering");
  assert.equal(micBadge(ready(), true, "change").text, "Listening");
  assert.equal(micBadge(play(ready(), { type: "speechStart" }, { type: "speechEnd" }).state).text, "Transcribing");
  assert.equal(micBadge(thinking, true, "visual").text, "Showing it on the diagram");
  assert.equal(micBadge(thinking, true, "edit").text, "Updating your change");
  assert.equal(micBadge(thinking, true, "remove").text, "Removing your change");
  assert.equal(Object.keys(ACTIVITY_LABELS).length, 7);
});

test("a recorded change shows in the line for a moment, before the sentence being spoken", () => {
  const thinking = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Make it blue" }, { type: "asked", turn: 1, id: "q1" }).state;
  const question = { status: "answering", answer: "Noted.", error: null, speech: [{}] };
  assert.deepEqual(conversationCaption({ state: thinking, saying: "Noted.", noted: "Make the vote button blue", question }), { kind: "note", text: "Noted: Make the vote button blue" });
  assert.deepEqual(conversationCaption({ state: thinking, saying: "Noted.", noted: null, question }), { kind: "answer", text: "Noted." });
  const hearing = voiceStep(thinking, { type: "speechStart" }).state;
  assert.deepEqual(conversationCaption({ state: hearing, saying: null, noted: "Make the vote button blue", question: null }), { kind: "hearing", text: "" });
});

test("the note of a recorded change is its first sentence, cut at a word when it is long", () => {
  assert.equal(notedLine("Please make the vote buttons green. Understood: on the idea board, change the colour of the vote buttons."), "Noted: Please make the vote buttons green.");
  assert.equal(notedLine("Make it blue\nand larger"), "Noted: Make it blue");
  const long = notedLine(`Change ${"the very long name of a thing ".repeat(8)}`);
  assert.ok(long.length <= 120 && long.endsWith("…") && !long.endsWith(" …"), long);
});

test("when nothing was caught the microphone says so for a moment, also after the show went on", () => {
  const transcribing = play(ready(), { type: "speechStart" }, { type: "speechEnd" }).state;
  const empty = voiceStep(transcribing, { type: "transcript", turn: 1, text: "" }).state;
  assert.equal(hintFor(transcribing, empty), NOT_CAUGHT);
  const playing = voiceStep(empty, { type: "showPlaying" }).state;
  assert.equal(playing.note, null);
  assert.equal(hintFor(empty, playing), null);
  assert.equal(micBadge(playing, true, null, NOT_CAUGHT).text, "Did not catch that");
  assert.equal(micBadge(playing, true, null, null).text, "Listening");
  assert.equal(micBadge(voiceStep(playing, { type: "speechStart" }).state, true, null, NOT_CAUGHT).text, "Hearing you");
  assert.equal(micBadge(voiceStep(playing, { type: "mute", on: true }).state, true, null, NOT_CAUGHT).text, "Muted");
  const hearing = voiceStep(ready(), { type: "speechStart" }).state;
  assert.equal(hintFor(hearing, voiceStep(hearing, { type: "speechDropped" }).state), NOT_CAUGHT);
  const thinking = voiceStep(transcribing, { type: "transcript", turn: 1, text: "Why?" }).state;
  assert.equal(hintFor(thinking, voiceStep(thinking, { type: "askFailed", turn: 1, reason: "Too many questions are waiting." }).state), null);
});

test("touching the visual after an answer keeps the show where it is, and only then", () => {
  const { state, effects } = play(
    ready(),
    { type: "speechStart" },
    { type: "speechEnd" },
    { type: "transcript", turn: 1, text: "First" },
    { type: "asked", turn: 1, id: "q1" },
    { type: "answerFinished", id: "q1", failed: false, moved: false },
  );
  assert.ok(effects.some((effect) => effect.type === "resumeIn"));
  const stayed = voiceStep(state, { type: "stay" });
  assert.deepEqual(stayed.effects, [{ type: "cancelResume" }]);
  assert.equal(stayed.state.phase, "idle");
  assert.equal(stayed.state.questionId, "q1");
  const thinking = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "First" }).state;
  assert.deepEqual(voiceStep(thinking, { type: "stay" }), { state: thinking, effects: [] });
  assert.deepEqual(voiceStep(ready(), { type: "stay" }).effects, []);
});

test("a typed staged question pauses the show and is asked at once, and a staged voice the show cuts off asks nothing", () => {
  const typed = voiceStep(ready(), { type: "typed", text: " Can it show names? " });
  assert.equal(typed.state.phase, "thinking");
  assert.equal(typed.state.said, "Can it show names?");
  assert.deepEqual(typed.effects, [{ type: "cancelResume" }, { type: "stopAnswer" }, { type: "leaveShow", turn: 1 }, { type: "ask", turn: 1, text: "Can it show names?" }]);

  const hearing = voiceStep(ready(), { type: "speechStart" });
  const stopped = voiceStep(hearing.state, { type: "stagedStopped" });
  assert.equal(stopped.state.phase, "idle");
  assert.deepEqual(stopped.effects, []);
  assert.deepEqual(voiceStep(typed.state, { type: "stagedStopped" }).state, typed.state);
});
