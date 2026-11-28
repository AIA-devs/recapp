import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";

export interface OfferedVoice {
  id: string;
  name: string;
}

export const VOICES: readonly OfferedVoice[] = [
  { id: "nPczCjzI2devNBz1zQrb", name: "Brian" },
  { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda" },
  { id: "SAz9YHcvj6GT2YYXdXww", name: "River" },
];

export const DEFAULT_VOICE_ID = "nPczCjzI2devNBz1zQrb";
export const VOICE_FILE = "voice.json";

export function offered(voiceId: unknown): voiceId is string {
  return typeof voiceId === "string" && VOICES.some((voice) => voice.id === voiceId);
}

export async function chosenVoiceId(home: string = recappHome()): Promise<string | null> {
  const raw = await readFile(join(home, VOICE_FILE), "utf8").catch(() => null);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as { voiceId?: unknown };
    return offered(parsed.voiceId) ? parsed.voiceId : null;
  } catch {
    return null;
  }
}

export async function chooseVoiceId(voiceId: string, home: string = recappHome()): Promise<void> {
  if (!offered(voiceId)) throw new Error("That voice is not offered");
  await mkdir(home, { recursive: true });
  const temporary = join(home, `${VOICE_FILE}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, `${JSON.stringify({ voiceId })}\n`);
    await rename(temporary, join(home, VOICE_FILE));
  } finally {
    await rm(temporary, { force: true });
  }
}
