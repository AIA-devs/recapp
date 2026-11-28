import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { readFileSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sampleRecap } from "../ask/testing.js";
import type { Recap } from "../recap.js";
import { BRIDGE_LINES } from "./bridge.js";
import { fakeVoice } from "./fake.js";
import { refersTo } from "./route.js";
import { HEARD_KEPT, heardFolder } from "./heard.js";
import { THINKING_LINES } from "./thinking.js";
import { MAX_RECORDING_BYTES, recordingType, voiceRoutes } from "./routes.js";
import type { VoiceProvider } from "./types.js";

const servers: Server[] = [];
after(() => {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
});

async function setup(voice: () => Promise<VoiceProvider | null>, clock?: () => number, debug?: { home: string }, recap: Recap = sampleRecap(), more: Partial<Parameters<typeof voiceRoutes>[0]> = {}) {
  const routes = voiceRoutes({ store: { get: (id) => (id === "abcd1234" ? recap : null) }, voice, now: clock, debug: () => debug !== undefined, home: debug?.home, ...more });
  const server = createServer((req, res) => {
    void routes(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/recaps`;
  const send = (body: Uint8Array, type = "audio/wav", headers: Record<string, string> = {}) =>
    fetch(`${base}/abcd1234/voice/transcribe`, { method: "POST", headers: { "content-type": type, ...headers }, body: new Blob([new Uint8Array(body)]) });
  return { base, send };
}

const recording = new Uint8Array(2000).fill(1);

test("availability says which voice is set up", async () => {
  const { base } = await setup(async () => fakeVoice({}));
  assert.deepEqual(await (await fetch(`${base}/abcd1234/voice`)).json(), { provider: "fake", speak: true, transcribe: true });
  assert.equal((await fetch(`${base}/00000000/voice`)).status, 404);
  const none = await setup(async () => null);
  assert.deepEqual(await (await fetch(`${none.base}/abcd1234/voice`)).json(), { provider: null, speak: false, transcribe: false });
});

test("a recording is transcribed by the provider", async () => {
  const seen: { bytes: number; mimeType: string; language?: string | null; keyTerms?: readonly string[] }[] = [];
  const provider: VoiceProvider = {
    ...fakeVoice({}),
    async transcribe(audio, options) {
      seen.push({ bytes: audio.length, mimeType: options.mimeType, language: options.language, keyTerms: options.keyTerms });
      return { text: "  Why three votes?  ", language: "en" };
    },
  };
  const { send } = await setup(async () => provider);
  const response = await send(recording, "audio/webm;codecs=opus");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: "Why three votes?", language: "en" });
  assert.deepEqual(seen, [{ bytes: 2000, mimeType: "audio/webm", language: "en", keyTerms: ["Dark mode", "Where things stand", "Taking a vote back", "Voting on the idea board"] }]);
});

test("only the four recording types are taken", async () => {
  for (const type of ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "Audio/WAV; rate=16000"]) assert.ok(recordingType(type), type);
  for (const type of ["audio/mpeg", "application/json", "text/plain", "", undefined]) assert.equal(recordingType(type), null);
  const { send } = await setup(async () => fakeVoice({}));
  const response = await send(recording, "application/octet-stream");
  assert.equal(response.status, 415);
  assert.match(((await response.json()) as { error: string }).error, /audio\/webm, audio\/mp4, audio\/ogg, audio\/wav/);
});

test("a recording over 2 MB is refused, one of exactly 2 MB is taken", async () => {
  const { send } = await setup(async () => fakeVoice({}));
  assert.equal((await send(new Uint8Array(MAX_RECORDING_BYTES + 1))).status, 413);
  assert.equal((await send(new Uint8Array(MAX_RECORDING_BYTES).fill(1))).status, 200);
  assert.equal((await send(new Uint8Array(0))).status, 400);
});

test("without a voice service the answer is 409", async () => {
  const { send } = await setup(async () => null);
  const response = await send(recording);
  assert.equal(response.status, 409);
});

test("the thirteenth recording in a minute is refused, and a minute later one passes", async () => {
  let now = 1_000_000;
  const { send } = await setup(async () => fakeVoice({}), () => now);
  for (let index = 0; index < 12; index++) assert.equal((await send(recording)).status, 200);
  const refused = await send(recording);
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get("retry-after"), "60");
  now += 60_001;
  assert.equal((await send(recording)).status, 200);
});

test("requests that are refused for their form do not count against the limit", async () => {
  const { send } = await setup(async () => fakeVoice({}));
  for (let index = 0; index < 14; index++) assert.equal((await send(recording, "text/plain")).status, 415);
  assert.equal((await send(recording)).status, 200);
});

test("a failure of the provider is a 502 that does not carry its words", async () => {
  const provider: VoiceProvider = {
    ...fakeVoice({}),
    async transcribe() {
      throw new Error("ElevenLabs refused to transcribe: 401 invalid key sk_secret");
    },
  };
  const { send } = await setup(async () => provider);
  const response = await send(recording);
  assert.equal(response.status, 502);
  assert.doesNotMatch(JSON.stringify(await response.json()), /sk_secret|401/);
});

test("a request from another site is refused, other methods too", async () => {
  const { send, base } = await setup(async () => fakeVoice({}));
  assert.equal((await send(recording, "audio/wav", { origin: "http://evil.example" })).status, 403);
  assert.equal((await fetch(`${base}/abcd1234/voice/transcribe`)).status, 405);
});

test("the language of the recap goes to the provider", async () => {
  const languages: (string | null | undefined)[] = [];
  const provider: VoiceProvider = {
    ...fakeVoice({}),
    async transcribe(_audio, options) {
      languages.push(options.language);
      return { text: "Why?", language: "en" };
    },
  };
  const english = sampleRecap();
  english.options.language = "English";
  const { send } = await setup(async () => provider, undefined, undefined, english);
  assert.equal((await send(recording)).status, 200);
  assert.deepEqual(languages, ["en"]);
});

test("recordings are kept for examination only when asked for, the last ten of them", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-heard-"));
  try {
    const quiet = await setup(async () => fakeVoice({}));
    assert.equal((await quiet.send(recording)).status, 200);
    const { send } = await setup(async () => fakeVoice({}), undefined, { home });
    for (let index = 0; index < 12; index++) assert.equal((await send(recording)).status, 200);
    const files = await readdir(heardFolder(home));
    assert.equal(files.filter((file) => file.endsWith(".wav")).length, HEARD_KEPT);
    assert.equal(files.filter((file) => file.endsWith(".json")).length, HEARD_KEPT);
    const kept = JSON.parse(await readFile(join(heardFolder(home), files.filter((file) => file.endsWith(".json")).sort().pop() ?? ""), "utf8")) as Record<string, unknown>;
    assert.equal(kept.text, "What does this step change?");
    assert.equal(kept.bytes, 2000);
    assert.equal(kept.recapId, "abcd1234");
    assert.deepEqual(Object.keys(kept).sort(), ["asked", "at", "bytes", "error", "language", "mimeType", "recapId", "text"]);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("the lines that lead back to the show are spoken once in the recap's voice and kept with it", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-bridge-"));
  try {
    const recap = sampleRecap();
    recap.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
    const asked: string[] = [];
    let spokenTimes = 0;
    const saved: Recap[] = [];
    const voiceFor = async (voiceId: string): Promise<VoiceProvider> => {
      asked.push(voiceId);
      const voice = fakeVoice({}, voiceId);
      return {
        ...voice,
        async speak(text, options) {
          spokenTimes++;
          return voice.speak(text, options);
        },
      };
    };
    const { base } = await setup(async () => null, undefined, { home }, recap, { voiceFor, store: { get: (id) => (id === "abcd1234" ? recap : null), save: async (changed) => void saved.push(structuredClone(changed)) } });
    const first = (await (await fetch(`${base}/abcd1234/voice/bridge`)).json()) as { lines: { file: string; durationMs: number; text: string; words?: { text: string }[] }[] };
    assert.deepEqual(first.lines.map((line) => line.text), [...BRIDGE_LINES]);
    assert.ok(first.lines.every((line) => /^[a-f0-9]{64}\.wav$/.test(line.file) && line.durationMs > 0 && (line.words?.length ?? 0) > 0));
    assert.deepEqual(asked, ["river"]);
    assert.equal(spokenTimes, BRIDGE_LINES.length);
    assert.equal(saved.length, 1);
    assert.equal(saved[0]?.bridge?.voiceId, "river");
    assert.ok(first.lines.every((line) => refersTo(recap, [], line.file)));
    const second = (await (await fetch(`${base}/abcd1234/voice/bridge`)).json()) as typeof first;
    assert.deepEqual(second, first);
    assert.equal(spokenTimes, BRIDGE_LINES.length);
    recap.narration.voiceId = "brian";
    await fetch(`${base}/abcd1234/voice/bridge`);
    assert.deepEqual(asked, ["river", "brian"]);
    assert.equal(recap.bridge?.voiceId, "brian");
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("a recap without a narration, or in another language, gets no line and nothing is spoken", async () => {
  let asked = 0;
  const voiceFor = async () => {
    asked++;
    return fakeVoice({});
  };
  const silent = await setup(async () => null, undefined, undefined, sampleRecap(), { voiceFor });
  assert.deepEqual(await (await fetch(`${silent.base}/abcd1234/voice/bridge`)).json(), { lines: [] });
  const russian = sampleRecap();
  russian.options.language = "Russian";
  russian.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
  const other = await setup(async () => null, undefined, undefined, russian, { voiceFor });
  assert.deepEqual(await (await fetch(`${other.base}/abcd1234/voice/bridge`)).json(), { lines: [] });
  assert.equal(asked, 0);
  assert.equal((await fetch(`${other.base}/00000000/voice/bridge`)).status, 404);
});

function visualRecap(narrated: boolean): Recap {
  const recap = sampleRecap();
  const point = recap.presentation?.points[1];
  if (!point) throw new Error("The sample has no second point");
  point.scene = {
    visual: { template: "flow", data: { nodes: [{ id: "mailer", label: "Mailer" }, { id: "api", label: "Orders API", inside: { nodes: [{ id: "queue", label: "Queue" }] } }], edges: [{ from: "api", to: "mailer" }] }, steps: [{}] },
    stepMs: [800],
  };
  if (narrated) recap.narration = { provider: "fake", model: "tone", voiceId: "river", characters: 10, clips: [{ pointIndex: 0, beatIndex: 1, file: `${"a".repeat(64)}.wav`, durationMs: 900 }] };
  return recap;
}

test("the line on where the viewer went in the visual is made from the stored visual, spoken once in the narration's voice and kept", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-guide-"));
  try {
    const recap = visualRecap(true);
    const said: string[] = [];
    const saved: Recap[] = [];
    const voiceFor = async (voiceId: string): Promise<VoiceProvider> => {
      const voice = fakeVoice({}, voiceId);
      return {
        ...voice,
        async speak(text, options) {
          said.push(text);
          return voice.speak(text, options);
        },
      };
    };
    const { base } = await setup(async () => null, undefined, { home }, recap, { voiceFor, store: { get: (id) => (id === "abcd1234" ? recap : null), save: async (changed) => void saved.push(structuredClone(changed)) } });
    const ask = async (query: string) => (await (await fetch(`${base}/abcd1234/voice/guide?${query}`)).json()) as { line: { file: string; text: string; words?: unknown[] } | null };
    const inside = await ask("point=1&open=api");
    assert.equal(inside.line?.text, "We are inside Orders API. Ask what you want to know.");
    assert.ok(inside.line && /^[a-f0-9]{64}\.wav$/.test(inside.line.file) && (inside.line.words?.length ?? 0) > 0);
    assert.ok(refersTo(recap, [], inside.line.file));
    assert.equal((await ask("point=1&pick=queue")).line?.text, "You picked Queue. What do you want to know about it?");
    assert.equal((await ask("point=1&pick=api->mailer")).line?.text, "You picked Orders API to Mailer. What do you want to know about it?");
    assert.deepEqual(await ask("point=1&open=api"), inside);
    assert.equal(said.length, 3);
    assert.equal(saved.length, 3);
    assert.equal(saved[2]?.guide?.lines.length, 3);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("the line is refused for what is not in the visual, and not spoken without a narration", async () => {
  let asked = 0;
  const voiceFor = async () => {
    asked++;
    return fakeVoice({});
  };
  const { base } = await setup(async () => null, undefined, undefined, visualRecap(true), { voiceFor });
  for (const query of ["point=1&open=queue", "point=1&open=mailer", "point=1&pick=nowhere", "point=0&pick=mailer", "point=1", "point=1&open=api&pick=queue"]) {
    assert.equal((await fetch(`${base}/abcd1234/voice/guide?${query}`)).status, 400, query);
  }
  assert.equal((await fetch(`${base}/abcd1234/voice/guide?point=1&pick=mailer`, { method: "POST" })).status, 405);
  assert.equal((await fetch(`${base}/00000000/voice/guide?point=1&pick=mailer`)).status, 404);
  const silent = await setup(async () => null, undefined, undefined, visualRecap(false), { voiceFor });
  assert.deepEqual(await (await fetch(`${silent.base}/abcd1234/voice/guide?point=1&pick=mailer`)).json(), { line: null });
  assert.equal(asked, 0);
});

test("the lines said while the copy thinks are spoken once in the narration's voice, kept with the recap, and not without a narration", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-thinking-"));
  try {
    const recap = visualRecap(true);
    const said: string[] = [];
    const saved: Recap[] = [];
    const voiceFor = async (voiceId: string): Promise<VoiceProvider> => {
      const voice = fakeVoice({}, voiceId);
      return {
        ...voice,
        async speak(text, options) {
          said.push(text);
          return voice.speak(text, options);
        },
      };
    };
    const { base } = await setup(async () => null, undefined, { home }, recap, { voiceFor, store: { get: (id) => (id === "abcd1234" ? recap : null), save: async (changed) => void saved.push(structuredClone(changed)) } });
    const lines = async () => (await (await fetch(`${base}/abcd1234/voice/thinking`)).json()) as { lines: { file: string; text: string; words?: unknown[] }[] };
    const first = await lines();
    assert.deepEqual(
      first.lines.map((line) => line.text),
      [...THINKING_LINES],
    );
    assert.ok(first.lines.every((line) => /^[a-f0-9]{64}\.wav$/.test(line.file) && (line.words?.length ?? 0) > 0 && refersTo(recap, [], line.file)));
    assert.deepEqual(await lines(), first);
    assert.equal(said.length, THINKING_LINES.length);
    assert.equal(saved.length, 1);
    assert.equal((await fetch(`${base}/abcd1234/voice/thinking`, { method: "POST" })).status, 405);
    assert.equal((await fetch(`${base}/00000000/voice/thinking`)).status, 404);
    const silent = await setup(async () => null, undefined, undefined, visualRecap(false), { voiceFor });
    assert.deepEqual(await (await fetch(`${silent.base}/abcd1234/voice/thinking`)).json(), { lines: [] });
    assert.equal(said.length, THINKING_LINES.length);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("every line about the visuals is made once when the page asks for them all, and a click then takes its line from what was kept", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-guide-all-"));
  try {
    const recap = visualRecap(true);
    const said: string[] = [];
    const voiceFor = async (voiceId: string): Promise<VoiceProvider> => {
      const voice = fakeVoice({}, voiceId);
      return {
        ...voice,
        async speak(text, options) {
          said.push(text);
          return voice.speak(text, options);
        },
      };
    };
    const { base } = await setup(async () => null, undefined, { home }, recap, { voiceFor, store: { get: (id) => (id === "abcd1234" ? recap : null), save: async () => {} } });
    const all = (await (await fetch(`${base}/abcd1234/voice/guide`)).json()) as { lines: { text: string; file: string }[] };
    assert.deepEqual(
      all.lines.map((line) => line.text),
      ["You picked Mailer. What do you want to know about it?", "We are inside Orders API. Ask what you want to know.", "You picked Queue. What do you want to know about it?", "You picked Orders API to Mailer. What do you want to know about it?"],
    );
    assert.equal(said.length, 4);
    assert.deepEqual(await (await fetch(`${base}/abcd1234/voice/guide`)).json(), all);
    const picked = (await (await fetch(`${base}/abcd1234/voice/guide?point=1&pick=queue`)).json()) as { line: { file: string } };
    assert.equal(picked.line.file, all.lines[2]?.file);
    assert.equal(said.length, 4);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("a pick in a sequence or a table is said in a line the server works out from the stored visual with the library", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-guide-library-"));
  try {
    const visualOf = (template: string) => {
      const { example } = JSON.parse(readFileSync(new URL(`../../visuals/catalog/${template}.json`, import.meta.url), "utf8")) as { example: { data: Record<string, unknown>; steps: Record<string, unknown>[] } };
      return { visual: { template, data: example.data, steps: example.steps }, stepMs: example.steps.map(() => 800) };
    };
    const recap = visualRecap(true);
    const points = recap.presentation?.points ?? [];
    assert.ok(points[0] && points[1]);
    points[0].scene = visualOf("sequence") as never;
    points[1].scene = visualOf("table") as never;
    const { base } = await setup(async () => null, undefined, { home }, recap, { voiceFor: async (voiceId) => fakeVoice({}, voiceId), store: { get: (id) => (id === "abcd1234" ? recap : null), save: async () => {} } });
    const ask = async (query: string) => fetch(`${base}/abcd1234/voice/guide?${query}`);
    assert.equal(((await (await ask("point=0&pick=auth")).json()) as { line: { text: string } }).line.text, "You picked Auth service. What do you want to know about it?");
    assert.equal(((await (await ask("point=1&pick=orders.customer")).json()) as { line: { text: string } }).line.text, "You picked customer. What do you want to know about it?");
    assert.equal(((await (await ask("point=1&pick=orders%23r3")).json()) as { line: { text: string } }).line.text, "You picked orders row 3. What do you want to know about it?");
    assert.equal((await ask("point=0&pick=nobody")).status, 400);
    const all = (await (await fetch(`${base}/abcd1234/voice/guide`)).json()) as { lines: { text: string }[] };
    const texts = all.lines.map((line) => line.text);
    for (const text of ["You picked Auth service. What do you want to know about it?", "You picked orders row 3. What do you want to know about it?", "You picked orders row 2, total. What do you want to know about it?"]) assert.ok(texts.includes(text), text);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
