import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { ACTION_REST_MS, actionLength } from "../player/pace.js";
import { buildTimeline, POINT_GAP_MS, SHOW_PACE, showLength, SPOKEN_PAD_MS, type Beat, type Presentation } from "../presentation.js";
import type { Recap } from "../recap.js";
import { fakeVoice } from "../voice/fake.js";
import type { SpeakOptions, VoiceProvider } from "../voice/types.js";
import { runtimeFor } from "./index.js";
import { addNarration, languageCode, linesToSay, MAX_NARRATION_CHARACTERS, narrate, narration, narrationNote, NO_VOICE, Speaker, spokenText, stoppedNote } from "./narration.js";

const homes: string[] = [];

after(async () => {
  await Promise.all(homes.map((home) => rm(home, { recursive: true, force: true })));
});

async function home(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-narration-"));
  homes.push(dir);
  return dir;
}

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const act = (text: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query: text, value: "" });
const none = { kind: "none", source: "", caption: "" } as const;

const presentation: Presentation = {
  points: [
    { title: "One", relatesTo: [1], beats: [say("Here is the **board**."), act("Vote"), say("It moved `up`.")], visual: none },
    { title: "Two", relatesTo: [1], beats: [act("Save"), say("Saved in _ideas_json_.")], visual: none },
  ],
};

function counting(fail = false): VoiceProvider & { calls: { text: string; language: string | null }[] } {
  const voice = fakeVoice({});
  const counted = {
    ...voice,
    calls: [] as { text: string; language: string | null }[],
    async speak(text: string, options: SpeakOptions = {}) {
      counted.calls.push({ text, language: options.language ?? null });
      if (fail) throw new Error("ElevenLabs refused to speak: 401 invalid");
      return voice.speak(text);
    },
  };
  return counted;
}

function recapOf(language: string | null = null): Recap {
  return {
    id: "0123abcd",
    createdAt: "2026-11-28T07:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: tmpdir() },
    options: { model: null, language, reset: false },
    stages: [],
    requests: [],
    brief: null,
    copyId: null,
    presentation: structuredClone(presentation),
    product: null,
    snapshots: [],
    failures: [],
    timeline: buildTimeline(presentation, [], []),
  };
}

test("what is spoken is the caption without formatting marks", () => {
  assert.equal(spokenText("Here is the **board** with `votes`."), "Here is the board with votes.");
  assert.equal(spokenText("Saved in _ideas_json_ and __bold__."), "Saved in ideas json and bold.");
  assert.equal(spokenText("  `*_`  "), "");
  assert.equal(spokenText("Мы сохранили *идеи*."), "Мы сохранили идеи.");
});

test("a language is passed on only as a two-letter code", () => {
  assert.equal(languageCode(null), null);
  assert.equal(languageCode(""), null);
  assert.equal(languageCode("ru"), "ru");
  assert.equal(languageCode("EN-us"), "en");
  assert.equal(languageCode("Russian"), "ru");
  assert.equal(languageCode("русский"), "ru");
  assert.equal(languageCode("the person's language"), null);
  assert.equal(languageCode("Klingon"), null);
});

test("say, do and show beats are spoken in their order, an action of an earlier recap with the label it has, and nothing beyond the limit", () => {
  const all = linesToSay(presentation);
  assert.deepEqual(
    all.lines.map((line) => [line.pointIndex, line.beatIndex, line.text]),
    [
      [0, 0, "Here is the board."],
      [0, 1, "Vote"],
      [0, 2, "It moved up."],
      [1, 0, "Save"],
      [1, 1, "Saved in ideas json."],
    ],
  );
  assert.equal(all.characters, "Here is the board.VoteIt moved up.SaveSaved in ideas json.".length);
  assert.equal(all.beyond, 0);
  const limited = linesToSay(presentation, 31);
  assert.equal(limited.lines.length, 2);
  assert.equal(limited.beyond, 3);
  const shown: Presentation = {
    points: [{ title: "Shown", relatesTo: [], beats: [say("Look."), { ...say("I send the vote to the server."), kind: "show", step: 0 }, { ...say(""), kind: "show", step: 1 }], visual: none }],
  };
  assert.deepEqual(
    linesToSay(shown).lines.map((line) => [line.beatIndex, line.text]),
    [
      [0, "Look."],
      [1, "I send the vote to the server."],
    ],
    "a step of a visual is said while it plays, and a step without text stays silent",
  );
  assert.equal(MAX_NARRATION_CHARACTERS, 12_000);
  const long: Presentation = { points: [{ title: "Long", relatesTo: [], beats: [say("x".repeat(7000)), say("y".repeat(7000)), say("z")], visual: none }] };
  const cut = linesToSay(long);
  assert.equal(cut.lines.length, 1);
  assert.equal(cut.beyond, 2, "what comes after the limit plays without voice, even when it would fit");
});

test("every say and do beat gets a recording, and a second time they all come from the cache", async () => {
  const dir = await home();
  const voice = counting();
  const first = await narrate(presentation, "Russian", voice, { home: dir });
  assert.equal(voice.calls.length, 5);
  assert.ok(voice.calls.every((call) => call.language === "ru"));
  assert.deepEqual(
    first.narration.clips.map((clip) => [clip.pointIndex, clip.beatIndex]),
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
    ],
  );
  assert.ok(first.narration.clips.every((clip) => /^[a-f0-9]{64}\.wav$/.test(clip.file) && clip.durationMs > 0));
  assert.equal(first.cached, 0);
  assert.equal(first.narration.provider, "fake");
  const second = await narrate(presentation, "Russian", voice, { home: dir });
  assert.equal(voice.calls.length, 5, "the same show prepared again makes no new recording");
  assert.equal(second.cached, 5);
  assert.deepEqual(second.narration.clips, first.narration.clips);
  assert.equal(narrationNote(second), `5 recordings, 5 from the cache, ${first.narration.characters} characters spoken`);
});

test("the timeline of a narrated recap follows the real lengths", async () => {
  const dir = await home();
  const recap = recapOf("en");
  const note = await addNarration(recap, { provider: counting(), home: dir });
  assert.match(note, /^5 recordings, 0 from the cache, \d+ characters spoken; 4 lines of the agent's own recorded, \d+ characters spoken$/);
  assert.equal(recap.guide?.lines.length ?? 0, 0, "no line is recorded to fill the wait for an answer");
  assert.equal(recap.bridge?.lines.length, 4);
  assert.match(await addNarration(recap, { provider: counting(), home: dir }), /; 0 lines of the agent's own recorded, 0 characters spoken$/);
  const clips = recap.narration?.clips ?? [];
  assert.equal(clips.length, 5);
  const segments = recap.timeline?.segments ?? [];
  const quick = (ms: number) => Math.round(ms / SHOW_PACE);
  assert.equal(recap.timeline?.pace, SHOW_PACE, "the show is timed at the pace it is played at");
  segments.forEach((segment, index) => {
    const clip = clips[index];
    const beat = presentation.points[segment.pointIndex]?.beats[segment.beatIndex];
    assert.ok(clip && beat);
    assert.deepEqual(segment.clip, { file: clip.file, durationMs: quick(clip.durationMs), words: clip.words?.map((word) => ({ ...word, startMs: quick(word.startMs), endMs: quick(word.endMs) })) });
    assert.ok((clip.words?.length ?? 0) > 0, "every recording carries its words");
    if (segment.kind === "say") assert.equal(segment.end - segment.start, quick(Math.ceil(clip.durationMs) + SPOKEN_PAD_MS));
    else assert.equal(segment.end - segment.start, quick(Math.max(actionLength(beat), Math.ceil(clip.durationMs) + ACTION_REST_MS)));
  });
  const total = segments.reduce((sum, segment) => sum + segment.end - segment.start, 0) + quick(POINT_GAP_MS);
  assert.equal(recap.timeline?.duration, total);
});

test("narrating a recap made before speaks the captions its steps already have and rebuilds the timeline", async () => {
  const dir = await home();
  const step = (index: number, text: string): Beat => ({ kind: "show", text, action: "", find: "", role: "", query: "", value: "", step: index });
  const scene = { visual: { template: "flow", data: { title: "T", nodes: [] }, steps: [{}, {}, {}] }, stepMs: [4700, 800, 900] };
  const drawn: Presentation = {
    points: [{ title: "Drawn", relatesTo: [], beats: [say("The sender delivers it."), step(0, "The sender delivers"), step(1, ""), step(2, "What this work added, from the outbox file to the sender and the gateway")], visual: none, scene }],
  };
  const recap = { ...recapOf(), presentation: structuredClone(drawn), timeline: buildTimeline(drawn, [], []) };
  await addNarration(recap, { provider: counting(), home: dir });
  const clips = recap.narration?.clips ?? [];
  assert.deepEqual(
    clips.map((clip) => clip.beatIndex),
    [0, 1, 3],
  );
  const segments = recap.timeline?.segments ?? [];
  const point = drawn.points[0];
  assert.ok(point);
  segments.slice(1).forEach((segment) => {
    const beat = point.beats[segment.beatIndex];
    assert.ok(beat);
    const clip = clips.find((candidate) => candidate.beatIndex === segment.beatIndex) ?? null;
    assert.equal(segment.end - segment.start, Math.round(showLength(point, beat, clip) / SHOW_PACE));
    assert.equal(segment.clip?.file, clip?.file);
  });
  const [, first, silent, long] = segments;
  assert.ok(first && silent && long);
  assert.equal(first.end - first.start, Math.round(4700 / SHOW_PACE), "a short caption leaves the animation its length, at the pace of the show");
  assert.equal(silent.clip, undefined, "a step without text stays silent");
  assert.ok(long.end - long.start > 900, "a long caption holds the picture until it is said");
});

test("without a voice, or when it fails, the show keeps its timing and the note says why", async () => {
  const dir = await home();
  const silent = recapOf();
  const before = structuredClone(silent.timeline);
  assert.match(await addNarration(silent, { provider: null, home: dir }), /No voice is set up/);
  assert.equal(silent.narration, null);
  assert.deepEqual(silent.timeline, before);

  const failing = recapOf();
  const note = await addNarration(failing, { provider: counting(true), home: dir });
  assert.match(note, /could not be spoken.*401 invalid/);
  assert.equal(failing.narration, null);
  assert.deepEqual(failing.timeline, before);
});

test("a narration that is redone and fails keeps the one that was there", async () => {
  const dir = await home();
  const recap = recapOf();
  await addNarration(recap, { provider: counting(), home: dir });
  const kept = structuredClone({ narration: recap.narration, timeline: recap.timeline });
  await addNarration(recap, { provider: counting(true), home: join(dir, "elsewhere") });
  assert.deepEqual({ narration: recap.narration, timeline: recap.timeline }, kept);
});

test("a question asked for the viewer is shown, never spoken", () => {
  const beat = (text: string, asked = false): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "", ...(asked ? { asked: true as const } : {}) });
  const presentation: Presentation = { points: [{ title: "Q", relatesTo: [], beats: [beat("Is it a video?", true), beat("No, it is the real app.")], visual: { kind: "none", source: "", caption: "" } }] };
  assert.deepEqual(
    linesToSay(presentation).lines.map((line) => [line.beatIndex, line.text]),
    [[1, "No, it is the real app."]],
  );
});

function preparingRecap(): Recap {
  return {
    ...recapOf(),
    stages: ["brief", "script", "visuals", "app", "snapshots", "narration"].map((name) => ({ name, status: "pending" as const, note: null, error: null, startedAt: null, finishedAt: null })),
    presentation: {
      points: [
        { title: "One", relatesTo: [1], beats: [say("Here is the board."), say("It works.")], visual: none, template: "" },
        { title: "Two", relatesTo: [1], beats: [say("Posting is limited.")], visual: none, template: "flow" },
      ],
    },
    timeline: null,
  };
}

test("a line is spoken once, however often it is asked for, and a voice that fails stops without throwing", async () => {
  const provider = counting();
  const speaker = new Speaker(provider, "English", { home: await home() });
  await speaker.say(["Here is the board.", "It works."]);
  await speaker.say(["It works.", "Posting is limited."]);
  assert.deepEqual(provider.calls.map((call) => call.text).sort(), ["Here is the board.", "It works.", "Posting is limited."]);
  assert.equal(provider.calls[0]?.language, "en");
  assert.ok(speaker.clip("It works."));
  assert.equal(speaker.clip("Never said."), null);
  assert.deepEqual(speaker.missing([{ pointIndex: 0, beatIndex: 0, text: "It works." }, { pointIndex: 0, beatIndex: 1, text: "New." }, { pointIndex: 1, beatIndex: 0, text: "New." }]), ["New."]);

  const failing = new Speaker(counting(true), null, { home: await home() });
  await failing.say(["Here is the board."]);
  assert.equal(failing.stopped(), true);
  assert.match(failing.failure ?? "", /401 invalid/);
  assert.match(stoppedNote(failing.narrated(presentation), failing.failure ?? ""), /^The narration could not be spoken, so the show plays with captions only: .*401 invalid/);
});

test("the narration speaks a point while the others are still prepared, and the first point can be played before the last is spoken", async () => {
  const recap = preparingRecap();
  const runtime = runtimeFor(recap, tmpdir());
  runtime.progress.showWritten();
  const provider = counting();
  const notes: string[] = [];
  const done = narration.run({ recap, adapter: {} as never, runtime, narrator: { provider, home: await home() }, note: async (text) => void notes.push(text) });
  while (provider.calls.length < 2) await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(provider.calls.map((call) => call.text).sort(), ["Here is the board.", "It works."], "the point that waits for its visual is not spoken yet");

  runtime.progress.pointRecorded(0);
  while (recap.timeline === null) {
    await runtime.progress.publish();
    await new Promise((resolve) => setImmediate(resolve));
  }
  const first = recap.timeline as NonNullable<Recap["timeline"]>;
  assert.equal(first.prepared, first.points[1]?.start);
  assert.equal(recap.narration?.clips.length, 2);

  const second = recap.presentation?.points[1];
  assert.ok(second);
  second.beats = [say("Posting is limited to three ideas a minute.")];
  runtime.progress.pointRecorded(1);
  runtime.progress.visualSettled(1);
  await done;
  const said = provider.calls.map((call) => call.text);
  assert.ok(said.includes("Posting is limited to three ideas a minute."));
  assert.ok(!said.includes("Posting is limited."), "the line the visual reworded was never spoken as it was before");
  assert.equal(recap.narration?.clips.length, 3);
  assert.equal(recap.timeline?.prepared, undefined);
  assert.equal(recap.timeline?.segments.filter((segment) => segment.clip).length, 3);
  assert.match(notes[notes.length - 1] ?? "", /^3 recordings, 0 from the cache, \d+ characters spoken; /);
});

test("without a voice the narration step says so at once and holds nothing back", async () => {
  const recap = preparingRecap();
  const runtime = runtimeFor(recap, tmpdir());
  runtime.progress.showWritten();
  const notes: string[] = [];
  await narration.run({ recap, adapter: {} as never, runtime, narrator: { provider: null }, note: async (text) => void notes.push(text) });
  assert.deepEqual(notes, [NO_VOICE]);
  assert.equal(recap.narration, null);
  runtime.progress.pointRecorded(0);
  await runtime.progress.publish();
  assert.ok(recap.timeline);
});
