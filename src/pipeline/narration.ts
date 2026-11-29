import { buildTimeline, SHOW_PACE, type Presentation } from "../presentation.js";
import type { Narration, NarrationClip, Recap } from "../recap.js";
import { spoken } from "../voice/cache.js";
import { voiceProvider, narrationProvider } from "../voice/config.js";
import { recordAllOwnLines } from "../voice/own.js";
import type { VoiceProvider } from "../voice/types.js";
import type { Stage } from "./index.js";

export const MAX_NARRATION_CHARACTERS = 12_000;
const AT_ONCE = 2;

const LANGUAGES: Record<string, string> = {
  english: "en",
  russian: "ru",
  "русский": "ru",
  ukrainian: "uk",
  "українська": "uk",
  german: "de",
  deutsch: "de",
  french: "fr",
  "français": "fr",
  spanish: "es",
  "español": "es",
  italian: "it",
  italiano: "it",
  portuguese: "pt",
  "português": "pt",
  polish: "pl",
  polski: "pl",
  dutch: "nl",
  turkish: "tr",
  georgian: "ka",
  japanese: "ja",
  chinese: "zh",
  korean: "ko",
  hindi: "hi",
  arabic: "ar",
  czech: "cs",
  swedish: "sv",
};

export function languageCode(language: string | null): string | null {
  const wanted = (language ?? "").trim().toLowerCase();
  if (wanted === "") return null;
  const code = /^([a-z]{2})(?:[-_][a-z0-9]+)?$/.exec(wanted)?.[1];
  if (code) return code;
  return LANGUAGES[wanted] ?? null;
}

export function spokenText(text: string): string {
  return text
    .replace(/[`*]/g, "")
    .replace(/(^|[^\p{L}\p{N}_])_+|_+(?=$|[^\p{L}\p{N}_])/gu, "$1")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface Line {
  pointIndex: number;
  beatIndex: number;
  text: string;
}

export interface Lines {
  lines: Line[];
  characters: number;
  beyond: number;
}

export function linesToSay(presentation: Presentation, limit = MAX_NARRATION_CHARACTERS): Lines {
  const lines: Line[] = [];
  let characters = 0;
  let beyond = 0;
  presentation.points.forEach((point, pointIndex) => {
    point.beats.forEach((beat, beatIndex) => {
      const text = beat.asked ? "" : spokenText(beat.text);
      if (text === "") return;
      if (beyond > 0 || characters + text.length > limit) {
        beyond++;
        return;
      }
      characters += text.length;
      lines.push({ pointIndex, beatIndex, text });
    });
  });
  return { lines, characters, beyond };
}

export interface NarrateOptions {
  home?: string;
  signal?: AbortSignal;
  limit?: number;
  onProgress?: (done: number, total: number) => Promise<void> | void;
}

export interface Narrated {
  narration: Narration;
  cached: number;
  beyond: number;
}

export async function narrate(presentation: Presentation, language: string | null, provider: VoiceProvider, options: NarrateOptions = {}): Promise<Narrated> {
  const { lines, characters, beyond } = linesToSay(presentation, options.limit);
  const code = languageCode(language);
  const clips: (NarrationClip | null)[] = lines.map(() => null);
  let cached = 0;
  let done = 0;
  let next = 0;
  const work = async () => {
    while (next < lines.length) {
      options.signal?.throwIfAborted();
      const index = next++;
      const line = lines[index];
      if (!line) continue;
      const speech = await spoken(provider, line.text, { language: code, signal: options.signal, home: options.home });
      if (speech.cached) cached++;
      clips[index] = { pointIndex: line.pointIndex, beatIndex: line.beatIndex, file: speech.file, durationMs: speech.durationMs, words: speech.words ?? [] };
      done++;
      await options.onProgress?.(done, lines.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, lines.length) }, work));
  return {
    narration: {
      provider: provider.name,
      model: provider.model,
      voiceId: provider.voiceId,
      characters,
      clips: clips.filter((clip): clip is NarrationClip => clip !== null),
    },
    cached,
    beyond,
  };
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function narrationNote(result: Narrated): string {
  const { narration, cached, beyond } = result;
  const made = plural(narration.clips.length, "recording", "recordings");
  const from = `${cached} from the cache`;
  const spokenOut = `${narration.characters} characters spoken`;
  const rest = beyond > 0 ? `; ${plural(beyond, "line", "lines")} beyond ${MAX_NARRATION_CHARACTERS} characters play without voice` : "";
  return `${made}, ${from}, ${spokenOut}${rest}`;
}

export function ownNote(own: { made: number; characters: number }): string {
  return `${plural(own.made, "line", "lines")} of the agent's own recorded, ${own.characters} characters spoken`;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export interface VoiceOptions {
  provider?: VoiceProvider | null;
  home?: string;
  signal?: AbortSignal;
  note?: (text: string) => Promise<void>;
}

export async function addNarration(recap: Recap, options: VoiceOptions = {}): Promise<string> {
  const presentation = recap.presentation;
  if (!presentation || !recap.timeline) throw new Error("There is no show to narrate");
  const provider = options.provider === undefined ? await narrationProvider() : options.provider;
  if (!provider) {
    recap.narration ??= null;
    return "No voice is set up, so the show plays with captions only. Put an ElevenLabs key into elevenlabs.key in the RECAPP home or into ELEVENLABS_API_KEY";
  }
  try {
    const result = await narrate(presentation, recap.options.language, provider, {
      home: options.home,
      signal: options.signal,
      onProgress: (done, total) => (done === total || done % 5 === 0 ? options.note?.(`Spoken ${done} of ${total}`) : undefined),
    });
    recap.narration = result.narration;
    recap.timeline = buildTimeline(presentation, recap.snapshots, recap.failures, result.narration.clips, SHOW_PACE);
    const light = options.provider === undefined ? ((await voiceProvider()) ?? provider) : provider;
    const own = await recordAllOwnLines(recap, light, { home: options.home, signal: options.signal }).catch((error: unknown) => {
      if (options.signal?.aborted) throw error;
      return message(error);
    });
    return `${narrationNote(result)}; ${typeof own === "string" ? `the agent's own lines could not be spoken: ${own}` : ownNote(own)}`;
  } catch (error) {
    if (options.signal?.aborted) throw error;
    recap.narration ??= null;
    return `The narration could not be spoken, so the show plays with captions only: ${message(error)}`;
  }
}

export const narration: Stage = {
  name: "narration",
  optional: true,

  async run(context) {
    const note = await addNarration(context.recap, { signal: context.signal, note: context.note });
    await context.note(note);
  },
};
