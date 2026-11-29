import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";
import { elevenLabs } from "./elevenlabs.js";
import { fakeVoice } from "./fake.js";
import type { VoiceProvider } from "./types.js";
import { chosenVoiceId, DEFAULT_VOICE_ID } from "./voices.js";

export const KEY_FILE = "elevenlabs.key";
export { DEFAULT_VOICE_ID };
export const DEFAULT_SPEECH_MODEL = "eleven_flash_v2_5";
export const DEFAULT_NARRATION_MODEL = "eleven_v4";
export const DEFAULT_TRANSCRIBE_MODEL = "scribe_v3";

export async function elevenLabsKey(env: NodeJS.ProcessEnv = process.env, home: string = recappHome()): Promise<string | null> {
  const fromEnv = env.ELEVENLABS_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const fromFile = await readFile(join(home, KEY_FILE), "utf8").catch(() => "");
  return fromFile.trim() || null;
}

export async function voiceId(env: NodeJS.ProcessEnv = process.env, home: string = recappHome()): Promise<string> {
  return env.RECAPP_VOICE_ID?.trim() || (await chosenVoiceId(home)) || DEFAULT_VOICE_ID;
}

export function speechModel(env: NodeJS.ProcessEnv = process.env): string {
  return env.RECAPP_VOICE_MODEL?.trim() || DEFAULT_SPEECH_MODEL;
}

export function narrationModel(env: NodeJS.ProcessEnv = process.env): string {
  return env.RECAPP_NARRATION_MODEL?.trim() || DEFAULT_NARRATION_MODEL;
}

export function narrationProvider(env: NodeJS.ProcessEnv = process.env, home: string = recappHome()): Promise<VoiceProvider | null> {
  return voiceProvider({ ...env, RECAPP_VOICE_MODEL: narrationModel(env) }, home);
}

export async function voiceProvider(env: NodeJS.ProcessEnv = process.env, home: string = recappHome()): Promise<VoiceProvider | null> {
  const wanted = (env.RECAPP_VOICE ?? "").trim().toLowerCase();
  if (wanted === "off") return null;
  if (wanted === "fake") return fakeVoice(env, await voiceId(env, home));
  const key = await elevenLabsKey(env, home);
  if (!key) return null;
  return elevenLabs(key, {
    voiceId: await voiceId(env, home),
    model: speechModel(env),
    transcribeModel: env.RECAPP_TRANSCRIBE_MODEL?.trim() || DEFAULT_TRANSCRIBE_MODEL,
  });
}
