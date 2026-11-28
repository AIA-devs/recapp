import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";
import { mp3DurationMs } from "./mp3.js";
import type { AudioFormat, SpokenWord, VoiceProvider } from "./types.js";
import { evenWords } from "./words.js";

export const CACHE_FOLDER = "voice";
const HASH = /^[a-f0-9]{64}$/;
const FILE = /^([a-f0-9]{64})\.(mp3|wav)$/;

export interface CachedSpeech {
  hash: string;
  file: string;
  format: AudioFormat;
  durationMs: number;
  characters: number;
  cached: boolean;
  words?: SpokenWord[];
}

interface Stored {
  format: AudioFormat;
  durationMs: number;
  characters: number;
  words?: SpokenWord[];
  provider: string;
  model: string;
  voiceId: string;
  createdAt: string;
}

export interface SpokenOptions {
  language?: string | null;
  signal?: AbortSignal;
  home?: string;
}

export function speechHash(provider: Pick<VoiceProvider, "name" | "model" | "voiceId">, text: string, language: string | null = null): string {
  return createHash("sha256")
    .update(JSON.stringify([provider.name, provider.model, provider.voiceId, language ?? "", text]))
    .digest("hex");
}

function folder(home: string): string {
  return join(home, CACHE_FOLDER);
}

async function stored(hash: string, home: string): Promise<Stored | null> {
  const raw = await readFile(join(folder(home), `${hash}.json`), "utf8").catch(() => null);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Stored>;
    if ((parsed.format !== "mp3" && parsed.format !== "wav") || typeof parsed.durationMs !== "number") return null;
    const present = await stat(join(folder(home), `${hash}.${parsed.format}`)).then(
      (info) => info.isFile(),
      () => false,
    );
    return present ? (parsed as Stored) : null;
  } catch {
    return null;
  }
}

async function keptLength(hash: string, kept: Stored, home: string): Promise<number> {
  if (kept.format !== "mp3") return kept.durationMs;
  const audio = await readFile(join(folder(home), `${hash}.mp3`)).catch(() => null);
  return (audio && mp3DurationMs(audio)) || kept.durationMs;
}

const running = new Map<string, Promise<CachedSpeech>>();

async function make(provider: VoiceProvider, text: string, hash: string, options: SpokenOptions, home: string): Promise<CachedSpeech> {
  const kept = await stored(hash, home);
  if (kept && Array.isArray(kept.words)) {
    return { hash, file: `${hash}.${kept.format}`, format: kept.format, durationMs: await keptLength(hash, kept, home), characters: kept.characters, cached: true, words: kept.words };
  }
  const made = await provider.speak(text, { language: options.language ?? null, signal: options.signal });
  const words = made.words && made.words.length > 0 ? made.words : evenWords(text, made.durationMs);
  const dir = folder(home);
  await mkdir(dir, { recursive: true });
  const file = `${hash}.${made.format}`;
  const temporary = join(dir, `${hash}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, made.audio);
    await rename(temporary, join(dir, file));
  } finally {
    await rm(temporary, { force: true });
  }
  const record: Stored = {
    format: made.format,
    durationMs: made.durationMs,
    characters: text.length,
    provider: provider.name,
    model: provider.model,
    voiceId: provider.voiceId,
    createdAt: new Date().toISOString(),
    words,
  };
  await writeFile(join(dir, `${hash}.json`), JSON.stringify(record));
  return { hash, file, format: made.format, durationMs: made.durationMs, characters: text.length, cached: false, words };
}

export function spoken(provider: VoiceProvider, text: string, options: SpokenOptions = {}): Promise<CachedSpeech> {
  const home = options.home ?? recappHome();
  const hash = speechHash(provider, text, options.language ?? null);
  const key = `${home}\n${hash}`;
  const already = running.get(key);
  if (already) return already;
  const work = make(provider, text, hash, options, home).finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

export async function cachedSpeech(file: string, home: string = recappHome()): Promise<{ path: string; format: AudioFormat; durationMs: number } | null> {
  const match = FILE.exec(file);
  const hash = match?.[1];
  if (!hash || !HASH.test(hash)) return null;
  const kept = await stored(hash, home);
  if (!kept || kept.format !== match?.[2]) return null;
  return { path: join(folder(home), file), format: kept.format, durationMs: kept.durationMs };
}
