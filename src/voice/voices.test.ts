import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { choiceRoutes } from "./choice-route.js";
import { voiceProvider } from "./config.js";
import { fakeDurationMs, fakeVoice } from "./fake.js";
import { chooseVoiceId, chosenVoiceId, DEFAULT_VOICE_ID, VOICE_FILE, VOICES } from "./voices.js";

const homes: string[] = [];
const servers: Server[] = [];

after(async () => {
  for (const server of servers) server.close();
  await Promise.all(homes.map((home) => rm(home, { recursive: true, force: true })));
});

async function home(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-voices-"));
  homes.push(dir);
  return dir;
}

const [brian, matilda, river] = VOICES;

test("three voices are offered, Brian first and by default", () => {
  assert.deepEqual(VOICES.map((voice) => voice.name), ["Brian", "Matilda", "River"]);
  assert.equal(DEFAULT_VOICE_ID, "nPczCjzI2devNBz1zQrb");
  assert.equal(brian?.id, DEFAULT_VOICE_ID);
});

test("the chosen voice is kept in the RECAPP home, and only an offered one", async () => {
  const dir = await home();
  assert.equal(await chosenVoiceId(dir), null);
  await chooseVoiceId(matilda?.id ?? "", dir);
  assert.equal(await chosenVoiceId(dir), matilda?.id);
  assert.deepEqual(JSON.parse(await readFile(join(dir, VOICE_FILE), "utf8")), { voiceId: matilda?.id });
  await assert.rejects(chooseVoiceId("someone-else", dir), /not offered/);
  await writeFile(join(dir, VOICE_FILE), JSON.stringify({ voiceId: "someone-else" }));
  assert.equal(await chosenVoiceId(dir), null);
  await writeFile(join(dir, VOICE_FILE), "not json");
  assert.equal(await chosenVoiceId(dir), null);
});

test("the voice comes from the environment first, then the file, then the default, on every call", async () => {
  const dir = await home();
  assert.equal((await voiceProvider({ RECAPP_VOICE: "fake" }, dir))?.voiceId, DEFAULT_VOICE_ID);
  await chooseVoiceId(river?.id ?? "", dir);
  assert.equal((await voiceProvider({ RECAPP_VOICE: "fake" }, dir))?.voiceId, river?.id);
  await writeFile(join(dir, "elevenlabs.key"), "key");
  assert.equal((await voiceProvider({}, dir))?.voiceId, river?.id);
  assert.equal((await voiceProvider({ RECAPP_VOICE_ID: "abc" }, dir))?.voiceId, "abc");
});

test("the fake voice speaks each offered voice differently", async () => {
  const text = "The same sentence in three voices.";
  const made = await Promise.all(VOICES.map((voice) => fakeVoice({}, voice.id).speak(text)));
  assert.equal(new Set(made.map((speech) => speech.audio.toString("base64"))).size, 3);
  assert.equal(new Set(made.map((speech) => speech.durationMs)).size, 3);
  assert.equal(made[0]?.durationMs, fakeDurationMs(text));
});

function serve(handler: ReturnType<typeof choiceRoutes>): Promise<string> {
  const server = createServer((req, res) => {
    void handler(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  servers.push(server);
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as { port: number }).port}`)));
}

test("the page reads the voices and saves one of them, and nothing else", async () => {
  const dir = await home();
  const base = await serve(choiceRoutes({ env: { RECAPP_VOICE: "fake" }, home: dir }));
  const read = await fetch(`${base}/api/voice`);
  assert.deepEqual(await read.json(), { provider: "fake", voiceId: DEFAULT_VOICE_ID, voices: VOICES });
  const put = (body: string, type = "application/json") => fetch(`${base}/api/voice`, { method: "PUT", headers: { "content-type": type }, body });
  const saved = await put(JSON.stringify({ voiceId: matilda?.id }));
  assert.equal(saved.status, 200);
  assert.equal(((await saved.json()) as { voiceId: string }).voiceId, matilda?.id);
  assert.equal(await chosenVoiceId(dir), matilda?.id);
  assert.equal((await put(JSON.stringify({ voiceId: "onwK4e9ZLuTAKqWW03F9" }))).status, 400);
  assert.equal((await put(JSON.stringify({}))).status, 400);
  assert.equal((await put("{")).status, 400);
  assert.equal((await put(JSON.stringify({ voiceId: river?.id }), "text/plain")).status, 415);
  assert.equal((await fetch(`${base}/api/voice`, { method: "POST" })).status, 405);
  assert.equal(await chosenVoiceId(dir), matilda?.id);
  const off = await serve(choiceRoutes({ env: { RECAPP_VOICE: "off" }, home: dir }));
  assert.equal(((await (await fetch(`${off}/api/voice`)).json()) as { provider: string | null }).provider, null);
});
