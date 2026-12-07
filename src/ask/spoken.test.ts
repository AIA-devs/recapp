import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { AgentAdapter, StreamOptions, StreamResult } from "../agents/types.js";
import type { Recap } from "../recap.js";
import { cachedSpeech } from "../voice/cache.js";
import { fakeVoice } from "../voice/fake.js";
import { refersTo } from "../voice/route.js";
import type { VoiceProvider } from "../voice/types.js";
import { QUESTIONS_FILE } from "./book.js";
import type { HubEvent } from "./events.js";
import { parseQuestion, RequestError } from "./routes.js";
import { AskService } from "./service.js";
import { sampleRecap } from "./testing.js";
import type { Moment, Question, SpeechEvent } from "./types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };
const roots: string[] = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

type Script = (options: StreamOptions) => Promise<void>;

function adapterWith(script: Script): AgentAdapter {
  return {
    name: "claude-code",
    detect: () => null,
    userRequests: async () => [],
    waitUntilIdle: async () => true,
    ask: async () => {
      throw new Error("not used");
    },
    stream: async (_session: unknown, _prompt: string, options: StreamOptions): Promise<StreamResult> => {
      await script(options);
      return { text: "", copyId: "copy-after", durationMs: 1 };
    },
  } as unknown as AgentAdapter;
}

async function setup(script: Script, voice: () => Promise<VoiceProvider | null> = async () => fakeVoice({})) {
  const root = await mkdtemp(join(tmpdir(), "recapp-spoken-"));
  roots.push(root);
  const recap: Recap = sampleRecap("abcd1234", root);
  const service = new AskService({
    recaps: { get: (id) => (id === recap.id ? recap : null), dirFor: (id) => join(root, id), save: async () => {} },
    adapterFor: () => adapterWith(script),
    toolServer: { command: "node", args: [] },
    toolEndpoint: () => "http://127.0.0.1:1/tools",
    voice,
    voiceHome: join(root, "home"),
  });
  const events: HubEvent[] = [];
  const publish = service.hub.publish.bind(service.hub);
  service.hub.publish = (key, event) => {
    events.push(structuredClone(event));
    publish(key, event);
  };
  return { root, recap, service, events };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test('"spoken" must be true or false', () => {
  const recap = sampleRecap();
  assert.equal(parseQuestion({ text: "Why?", at }, recap).spoken, undefined);
  assert.equal(parseQuestion({ text: "Why?", at, spoken: false }, recap).spoken, undefined);
  assert.equal(parseQuestion({ text: "Why?", at, spoken: true }, recap).spoken, true);
  assert.equal(parseQuestion({ text: "Why?", at: { ...at, onPage: true } }, recap).at.onPage, true);
  assert.equal("onPage" in parseQuestion({ text: "Why?", at: { ...at, onPage: "yes" } }, recap).at, false);
  const onPage = { ...at, onPage: true };
  assert.deepEqual(parseQuestion({ text: "What happens if I send this?", at: onPage, spoken: true }, recap).at, parseQuestion({ text: "What happens if I send this?", at: onPage }, recap).at, "a spoken question from the live page carries the same moment as a typed one");
  assert.throws(() => parseQuestion({ text: "Why?", at, spoken: "yes" }, recap), (error) => error instanceof RequestError && error.status === 400);
});

test("a spoken question gets its answer spoken sentence by sentence, in order, and kept", async () => {
  const { service, events, root, recap } = await setup(async (options) => {
    for (const piece of ["Each visitor has **three** votes. ", "They are kept in a file, ", "as shown at 0:07.\n\n```js\nconst votes = 3;\n```\n", "That is all there is to it."]) {
      await pause(10);
      options.onText(piece);
    }
  });
  const question = await service.ask("abcd1234", "How many votes?", at, { spoken: true });
  assert.deepEqual(question.speech, []);
  await service.idle("abcd1234");

  const speech = events.filter((event) => event.event === "speech").map((event) => event.data as SpeechEvent);
  assert.deepEqual(
    speech.map((part) => [part.id, part.index, part.text]),
    [
      [question.id, 0, "Each visitor has three votes."],
      [question.id, 1, "They are kept in a file, as shown at seven seconds."],
      [question.id, 2, "That is all there is to it."],
    ],
  );
  const order = events.map((event) => (event.event === "question" ? (event.data as Question).status : event.event));
  assert.ok(order.lastIndexOf("speech") < order.lastIndexOf("done"), `the question was done before its speech: ${order.join(" ")}`);

  const [stored] = await service.list("abcd1234");
  assert.equal(stored?.status, "done");
  assert.deepEqual(stored?.speech, speech.map(({ file, durationMs, text, words }) => ({ file, durationMs, text, words })));
  for (const part of speech) {
    assert.deepEqual(part.words?.map((word) => word.text).join(" "), part.text);
    assert.ok((part.words ?? []).every((word, index, all) => word.startMs >= 0 && word.endMs <= part.durationMs && (index === 0 || word.startMs >= (all[index - 1]?.startMs ?? 0))));
  }
  const kept = JSON.parse(await readFile(join(root, "abcd1234", QUESTIONS_FILE), "utf8")) as { questions: Question[] };
  assert.deepEqual(kept.questions[0]?.speech, stored?.speech);
  for (const part of stored?.speech ?? []) {
    assert.ok(refersTo(recap, [stored as Question], part.file));
    assert.ok(await cachedSpeech(part.file, join(root, "home")));
  }
});

test("a typed question is not spoken", async () => {
  const { service, events } = await setup(async (options) => options.onText("A plain answer that nobody reads aloud."));
  const question = await service.ask("abcd1234", "Why?", at);
  await service.idle("abcd1234");
  assert.equal(question.speech, undefined);
  assert.equal(events.filter((event) => event.event === "speech").length, 0);
});

test("a failure of the voice never fails the answer", async () => {
  const broken: VoiceProvider = {
    ...fakeVoice({}),
    async speak() {
      throw new Error("ElevenLabs refused to speak: 500");
    },
  };
  for (const voice of [async () => broken, async () => null, async () => Promise.reject(new Error("no key file"))]) {
    const { service, events } = await setup(async (options) => options.onText("The answer is still written down in full."), voice);
    await service.ask("abcd1234", "Why?", at, { spoken: true });
    await service.idle("abcd1234");
    const [stored] = await service.list("abcd1234");
    assert.equal(stored?.status, "done");
    assert.equal(stored?.error, null);
    assert.equal(stored?.answer, "The answer is still written down in full.");
    assert.deepEqual(stored?.speech, []);
    assert.equal(events.filter((event) => event.event === "speech").length, 0);
  }
});

test("at most 1,500 characters of an answer are spoken", async () => {
  const { service } = await setup(async (options) => {
    for (let index = 0; index < 60; index++) options.onText("This sentence is exactly fifty characters long ok. ");
  });
  await service.ask("abcd1234", "Tell me everything", at, { spoken: true });
  await service.idle("abcd1234");
  const [stored] = await service.list("abcd1234");
  const total = (stored?.speech ?? []).reduce((sum, part) => sum + part.text.length, 0);
  assert.ok(total > 1400 && total <= 1500, `spoke ${total} characters`);
  assert.equal(stored?.answer.length, 60 * 51);
});

test("a new spoken question stops the speech of the one being answered", async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  let calls = 0;
  const { service, events } = await setup(async (options) => {
    calls += 1;
    if (calls > 1) return options.onText("The second answer is short and spoken.");
    options.onText("The first sentence is spoken as usual. ");
    await gate;
    options.onText("The second sentence comes after the new question. ");
  });
  const first = await service.ask("abcd1234", "First?", at, { spoken: true });
  await pause(80);
  const second = await service.ask("abcd1234", "Second?", at, { spoken: true });
  release();
  await service.idle("abcd1234");
  const speech = events.filter((event) => event.event === "speech").map((event) => event.data as SpeechEvent);
  assert.deepEqual(
    speech.map((part) => [part.id, part.text]),
    [
      [first.id, "The first sentence is spoken as usual."],
      [second.id, "The second answer is short and spoken."],
    ],
  );
  const stored = await service.list("abcd1234");
  assert.equal(stored[0]?.answer, "The first sentence is spoken as usual. The second sentence comes after the new question. ");
  assert.equal(stored[0]?.status, "done");
});

test("an answer that fails stops its speech", async () => {
  const { service, events } = await setup(async (options) => {
    options.onText("This much was said before it broke. And then");
    await until(() => events.some((event) => event.event === "speech"));
    throw new Error("The copy stopped");
  });
  await service.ask("abcd1234", "Why?", at, { spoken: true });
  await service.idle("abcd1234");
  const [stored] = await service.list("abcd1234");
  assert.equal(stored?.status, "failed");
  assert.deepEqual(events.filter((event) => event.event === "speech").map((event) => (event.data as SpeechEvent).text), ["This much was said before it broke."]);
});

async function until(done: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!done()) {
    if (Date.now() > end) throw new Error("waited too long");
    await pause(10);
  }
}

test("the page stops the speech of the answer it dropped, and the text still arrives in full", async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const { service, events } = await setup(async (options) => {
    options.onText("The first sentence is spoken as usual. ");
    await gate;
    options.onText("The second sentence is never spoken. ");
  });
  const question = await service.ask("abcd1234", "Why?", at, { spoken: true });
  await until(() => events.some((event) => event.event === "speech"));
  assert.equal(await service.silence("abcd1234", question.id), true);
  assert.equal(await service.silence("abcd1234", question.id), true);
  release();
  await service.idle("abcd1234");
  const speech = events.filter((event) => event.event === "speech").map((event) => (event.data as SpeechEvent).text);
  assert.deepEqual(speech, ["The first sentence is spoken as usual."]);
  const [stored] = await service.list("abcd1234");
  assert.equal(stored?.answer, "The first sentence is spoken as usual. The second sentence is never spoken. ");
  assert.equal(stored?.status, "done");
});

test("a stop keeps a waiting answer silent and never reaches a finished, unknown or newer answer", async () => {
  const held: (() => void)[] = [];
  let calls = 0;
  const { service, events } = await setup(async (options) => {
    calls += 1;
    if (calls === 1) {
      options.onText("Typed, and held for a while. ");
      await new Promise<void>((resolve) => held.push(resolve));
      return;
    }
    options.onText(`Answer ${calls} is spoken. `);
  });
  const typed = await service.ask("abcd1234", "Typed?", at);
  const waiting = await service.ask("abcd1234", "Waiting?", at, { spoken: true });
  assert.equal(await service.silence("abcd1234", waiting.id), true);
  assert.equal(await service.silence("abcd1234", typed.id), false);
  await until(() => held.length > 0);
  held[0]?.();
  await service.idle("abcd1234");
  const spokenFor = (id: string) => events.filter((event) => event.event === "speech" && (event.data as SpeechEvent).id === id).map((event) => (event.data as SpeechEvent).text);
  assert.deepEqual(spokenFor(waiting.id), []);
  assert.equal((await service.list("abcd1234")).find((question) => question.id === waiting.id)?.answer, "Answer 2 is spoken. ");
  assert.equal(await service.silence("abcd1234", waiting.id), false);
  assert.equal(await service.silence("abcd1234", "ffffffffffff"), false);
  const newer = await service.ask("abcd1234", "Newer?", at, { spoken: true });
  assert.equal(await service.silence("abcd1234", waiting.id), false);
  await service.idle("abcd1234");
  assert.deepEqual(spokenFor(newer.id), ["Answer 3 is spoken."]);
});
