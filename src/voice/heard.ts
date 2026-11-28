import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";
import { CACHE_FOLDER } from "./cache.js";

export const HEARD_FOLDER = "heard";
export const HEARD_KEPT = 10;
const EXTENSIONS: Record<string, string> = { "audio/wav": "wav", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a" };

export interface Heard {
  recapId: string;
  audio: Buffer;
  mimeType: string;
  text: string | null;
  error: string | null;
  language: string | null;
  asked: { language: string | null; keyTerms: string[]; provider: string };
}

export function debugging(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.RECAPP_VOICE_DEBUG?.trim() === "1";
}

export function heardFolder(home: string = recappHome()): string {
  return join(home, CACHE_FOLDER, HEARD_FOLDER);
}

export async function keepHeard(heard: Heard, home: string = recappHome(), now: Date = new Date()): Promise<string> {
  const folder = heardFolder(home);
  await mkdir(folder, { recursive: true });
  const name = `${now.toISOString().replace(/[:.]/g, "-")}-${heard.recapId}`;
  await writeFile(join(folder, `${name}.${EXTENSIONS[heard.mimeType] ?? "bin"}`), heard.audio);
  const { audio, ...rest } = heard;
  await writeFile(join(folder, `${name}.json`), JSON.stringify({ at: now.toISOString(), bytes: audio.length, ...rest }, null, 2));
  const names = [...new Set((await readdir(folder)).map((file) => file.replace(/\.[^.]+$/, "")))].sort();
  for (const old of names.slice(0, Math.max(0, names.length - HEARD_KEPT))) {
    for (const file of await readdir(folder)) if (file.startsWith(`${old}.`)) await rm(join(folder, file), { force: true });
  }
  return name;
}
