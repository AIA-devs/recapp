import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { DEFAULT_SPEECH_MODEL, DEFAULT_VOICE_ID, elevenLabsKey, KEY_FILE, voiceProvider } from "./config.js";

const homes: string[] = [];

after(async () => {
  await Promise.all(homes.map((home) => rm(home, { recursive: true, force: true })));
});

async function home(key?: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-voice-config-"));
  homes.push(dir);
  if (key !== undefined) await writeFile(join(dir, KEY_FILE), key);
  return dir;
}

test("the key comes from the environment first, then from the file in the RECAPP home", async () => {
  assert.equal(await elevenLabsKey({ ELEVENLABS_API_KEY: " from-env " }, await home("from-file\n")), "from-env");
  assert.equal(await elevenLabsKey({}, await home("from-file\n")), "from-file");
  assert.equal(await elevenLabsKey({}, await home()), null);
  assert.equal(await elevenLabsKey({}, await home("  \n")), null);
});

test("without a key there is no voice, and voice can be turned off or faked", async () => {
  assert.equal(await voiceProvider({}, await home()), null);
  assert.equal(await voiceProvider({ RECAPP_VOICE: "off" }, await home("key")), null);
  assert.equal((await voiceProvider({ RECAPP_VOICE: "fake" }, await home()))?.name, "fake");
});

test("with a key the voice is ElevenLabs, with the default voice and model unless others are named", async () => {
  const standard = await voiceProvider({}, await home("key"));
  assert.deepEqual([standard?.name, standard?.voiceId, standard?.model], ["elevenlabs", DEFAULT_VOICE_ID, DEFAULT_SPEECH_MODEL]);
  const chosen = await voiceProvider({ RECAPP_VOICE_ID: "abc", RECAPP_VOICE_MODEL: "eleven_v3" }, await home("key"));
  assert.deepEqual([chosen?.voiceId, chosen?.model], ["abc", "eleven_v3"]);
});
