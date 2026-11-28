import assert from "node:assert/strict";
import { test } from "node:test";
import { initialVoice, listening, micProblem, NOTHING_HEARD, RESUME_AFTER_MS, serviceProblem, statusLine, voiceStep, type VoiceEffect, type VoiceEvent, type VoiceState } from "./view.js";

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

function ready(preferences: { handsFree?: boolean; muted?: boolean } = {}): VoiceState {
  return play(initialVoice(preferences), { type: "service", service: "ready" }, { type: "mic", mic: "ready" }).state;
}

test("it is hands-free by default and opens the microphone once both sides are ready", () => {
  const first = voiceStep(initialVoice(), { type: "service", service: "ready" });
  assert.deepEqual(first.effects, []);
  const second = voiceStep(first.state, { type: "mic", mic: "ready" });
  assert.deepEqual(second.effects, [{ type: "listen", open: true, held: false }]);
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
  assert.equal(RESUME_AFTER_MS, 2000);

  const resumed = voiceStep(finished.state, { type: "resume" });
  assert.deepEqual(resumed.effects, [{ type: "backToShow" }]);
  assert.equal(resumed.state.phase, "idle");
  assert.equal(resumed.state.said, "What does this step change?");
});

test("an empty transcript asks nothing, says so, and lets the show go on", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" });
  const empty = voiceStep(state, { type: "transcript", turn: 1, text: "   " });
  assert.equal(empty.state.phase, "idle");
  assert.equal(empty.state.note, NOTHING_HEARD);
  assert.deepEqual(empty.effects, [{ type: "resumeIn", ms: RESUME_AFTER_MS }]);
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

test("words said while an earlier recording is still being written down are asked too", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "speechStart" });
  assert.equal(state.turn, 2);
  const stale = voiceStep(state, { type: "transcript", turn: 1, text: "The first question" });
  assert.deepEqual(stale.effects, [{ type: "ask", turn: 1, text: "The first question" }]);
  assert.equal(stale.state.phase, "hearing");
  assert.equal(stale.state.said, "");
  assert.deepEqual(voiceStep(stale.state, { type: "asked", turn: 1, id: "q1" }).state.questionId, null);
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

test("with hands-free off the microphone listens only while it is held", () => {
  const off = voiceStep(ready(), { type: "handsFree", on: false });
  assert.deepEqual(off.effects, [{ type: "listen", open: false, held: false }]);
  assert.equal(statusLine(off.state).text, "Hold the microphone or the V key and speak.");
  const held = voiceStep(off.state, { type: "hold" });
  assert.deepEqual(held.effects, [{ type: "listen", open: false, held: true }]);
  assert.deepEqual(voiceStep(held.state, { type: "hold" }).effects, []);
  const released = voiceStep(held.state, { type: "release" });
  assert.deepEqual(released.effects, [{ type: "listen", open: false, held: false }]);
  assert.deepEqual(voiceStep(ready(), { type: "hold" }).effects, []);
});

test("mute closes the microphone in both modes", () => {
  const muted = voiceStep(ready(), { type: "mute", on: true });
  assert.deepEqual(muted.effects, [{ type: "listen", open: false, held: false }]);
  assert.equal(statusLine(muted.state).text, "The microphone is muted.");
  assert.deepEqual(voiceStep(play(muted.state, { type: "handsFree", on: false }).state, { type: "hold" }).effects, []);
  assert.deepEqual(voiceStep(muted.state, { type: "mute", on: false }).effects, [{ type: "listen", open: true, held: false }]);
});

test("a sound that was too short lets the show go on", () => {
  const hearing = voiceStep(ready(), { type: "speechStart" }).state;
  const dropped = voiceStep(hearing, { type: "speechDropped" });
  assert.equal(dropped.state.phase, "idle");
  assert.deepEqual(dropped.effects, [{ type: "resumeIn", ms: RESUME_AFTER_MS }]);
  assert.deepEqual(voiceStep(ready(), { type: "speechDropped" }).effects, []);
});

test("when the viewer goes back to the show the answer stops and nothing resumes later", () => {
  const { state } = play(ready(), { type: "speechStart" }, { type: "speechEnd" }, { type: "transcript", turn: 1, text: "Why?" }, { type: "asked", turn: 1, id: "q1" }, { type: "answerStarted", id: "q1" });
  const playing = voiceStep(state, { type: "showPlaying" });
  assert.deepEqual(playing.effects, [{ type: "cancelResume" }, { type: "stopAnswer" }]);
  assert.equal(playing.state.phase, "idle");
  assert.deepEqual(voiceStep(playing.state, { type: "answerFinished", id: "q1", failed: false, moved: false }).effects, []);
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
