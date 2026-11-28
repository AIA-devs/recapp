import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";
import { elevenLabs } from "./elevenlabs.js";
import { fakeVoice } from "./fake.js";
import type { VoiceProvider } from "./types.js";

export const KEY_FILE = "elevenlabs.key";
export const DEFAULT_VOICE_ID = "onwK4e9ZLuTAKqWW03F9";
export const DEFAULT_SPEECH_MODEL = "eleven_flash_v2_5";
export const DEFAULT_TRANSCRIBE_MODEL = "scribe_v2";

export async function elevenLabsKey(env: NodeJS.ProcessEnv = process.env, home: string = recappHome()): Promise<string | null> {
  const fromEnv = env.ELEVENLABS_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const fromFile = await readFile(join(home, KEY_FILE), "utf8").catch(() => "");
  return fromFile.trim() || null;
}

export async function voiceProvider(env: NodeJS.ProcessEnv = process.env, home: string = recappHome()): Promise<VoiceProvider | null> {
  const wanted = (env.RECAPP_VOICE ?? "").trim().toLowerCase();
  if (wanted === "off") return null;
  if (wanted === "fake") return fakeVoice(env);
  const key = await elevenLabsKey(env, home);
  if (!key) return null;
  return elevenLabs(key, {
    voiceId: env.RECAPP_VOICE_ID?.trim() || DEFAULT_VOICE_ID,
    model: env.RECAPP_VOICE_MODEL?.trim() || DEFAULT_SPEECH_MODEL,
    transcribeModel: env.RECAPP_TRANSCRIBE_MODEL?.trim() || DEFAULT_TRANSCRIBE_MODEL,
  });
}
