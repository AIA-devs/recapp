import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { fakeVoice } from "./fake.js";
import { MAX_RECORDING_BYTES, recordingType, voiceRoutes } from "./routes.js";
import type { VoiceProvider } from "./types.js";

const servers: Server[] = [];
after(() => {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
});

async function setup(voice: () => Promise<VoiceProvider | null>, clock?: () => number) {
  const routes = voiceRoutes({ store: { get: (id) => (id === "abcd1234" ? {} : null) }, voice, now: clock });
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
  const seen: { bytes: number; mimeType: string }[] = [];
  const provider: VoiceProvider = {
    ...fakeVoice({}),
    async transcribe(audio, options) {
      seen.push({ bytes: audio.length, mimeType: options.mimeType });
      return { text: "  Why three votes?  ", language: "en" };
    },
  };
  const { send } = await setup(async () => provider);
  const response = await send(recording, "audio/webm;codecs=opus");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: "Why three votes?", language: "en" });
  assert.deepEqual(seen, [{ bytes: 2000, mimeType: "audio/webm" }]);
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
