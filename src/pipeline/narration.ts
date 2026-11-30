import { buildTimeline, SHOW_PACE, type ClipWord, type Presentation } from "../presentation.js";
import type { Narration, NarrationClip, Recap } from "../recap.js";
import { spoken } from "../voice/cache.js";
import { voiceProvider, narrationProvider } from "../voice/config.js";
import { recordAllOwnLines } from "../voice/own.js";
import type { VoiceProvider } from "../voice/types.js";
import type { Stage } from "./index.js";
import type { Voice } from "./progress.js";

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

export const NO_VOICE = "No voice is set up, so the show plays with captions only. Put an ElevenLabs key into elevenlabs.key in the RECAPP home or into ELEVENLABS_API_KEY";

export async function addNarration(recap: Recap, options: VoiceOptions = {}): Promise<string> {
  const presentation = recap.presentation;
  if (!presentation || !recap.timeline) throw new Error("There is no show to narrate");
  const provider = options.provider === undefined ? await narrationProvider() : options.provider;
  if (!provider) {
    recap.narration ??= null;
    return NO_VOICE;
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

export interface Spoken {
  file: string;
  durationMs: number;
  words: ClipWord[];
}

export class Speaker implements Voice {
  readonly provider: string;
  readonly model: string;
  readonly voiceId: string;
  cached = 0;
  failure: string | null = null;
  private readonly made = new Map<string, Spoken>();
  private readonly language: string | null;

  constructor(
    private readonly service: VoiceProvider,
    language: string | null,
    private readonly options: { home?: string; signal?: AbortSignal } = {},
  ) {
    this.provider = service.name;
    this.model = service.model;
    this.voiceId = service.voiceId;
    this.language = languageCode(language);
  }

  lines(presentation: Presentation): Line[] {
    return linesToSay(presentation).lines;
  }

  clip(text: string): Spoken | null {
    return this.made.get(text) ?? null;
  }

  stopped(): boolean {
    return this.failure !== null;
  }

  missing(lines: readonly Line[]): string[] {
    return [...new Set(lines.map((line) => line.text))].filter((text) => !this.made.has(text));
  }

  async say(texts: readonly string[], onSpoken?: () => Promise<void> | void): Promise<void> {
    let next = 0;
    const work = async () => {
      while (next < texts.length && this.failure === null) {
        this.options.signal?.throwIfAborted();
        const text = texts[next++];
        if (text === undefined || this.made.has(text)) continue;
        const speech = await spoken(this.service, text, { language: this.language, signal: this.options.signal, home: this.options.home });
        if (speech.cached) this.cached++;
        this.made.set(text, { file: speech.file, durationMs: speech.durationMs, words: speech.words ?? [] });
        await onSpoken?.();
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(AT_ONCE, texts.length) }, work));
    } catch (error) {
      if (this.options.signal?.aborted) throw error;
      this.failure = message(error);
    }
  }

  narrated(presentation: Presentation): Narrated {
    const { lines, beyond } = linesToSay(presentation);
    const clips: NarrationClip[] = [];
    let characters = 0;
    for (const line of lines) {
      const clip = this.made.get(line.text);
      if (!clip) continue;
      clips.push({ pointIndex: line.pointIndex, beatIndex: line.beatIndex, ...clip });
      characters += line.text.length;
    }
    return { narration: { provider: this.provider, model: this.model, voiceId: this.voiceId, characters, clips }, cached: Math.min(this.cached, clips.length), beyond };
  }
}

export function stoppedNote(result: Narrated, failure: string): string {
  if (result.narration.clips.length === 0) return `The narration could not be spoken, so the show plays with captions only: ${failure}`;
  return `${narrationNote(result)}. The voice then stopped, so the rest of the show plays with captions only: ${failure}`;
}

export const narration: Stage = {
  name: "narration",
  optional: true,
  after: ["script"],

  async run(context) {
    const { recap, runtime } = context;
    const { progress } = runtime;
    const home = context.narrator?.home;
    const provider = context.narrator ? context.narrator.provider : await narrationProvider();
    if (!provider) {
      progress.speakWith(null);
      recap.narration ??= null;
      await context.note(NO_VOICE);
      return;
    }
    const speaker = new Speaker(provider, recap.options.language, { home, signal: context.signal });
    progress.speakWith(speaker);
    for (;;) {
      context.signal?.throwIfAborted();
      const presentation = recap.presentation;
      if (!presentation) throw new Error("There is no show to narrate");
      const lines = speaker.lines(presentation);
      const settled = progress.allRecordedAndDrawn();
      const missing = speaker.stopped() ? [] : speaker.missing(lines.filter((line) => settled || !progress.awaitsVisual(line.pointIndex)));
      if (missing.length > 0) {
        const total = new Set(lines.map((line) => line.text)).size;
        let made = total - speaker.missing(lines).length;
        await speaker.say(missing, async () => {
          made++;
          if (made % 5 === 0) await context.note(`Spoken ${made} of ${total}`);
          await progress.publish();
        });
        continue;
      }
      if (settled) break;
      await progress.change();
    }
    const presentation = recap.presentation;
    if (!presentation) throw new Error("There is no show to narrate");
    const result = speaker.narrated(presentation);
    if (result.narration.clips.length > 0) recap.narration = result.narration;
    else recap.narration ??= null;
    await progress.publish();
    if (speaker.failure !== null) {
      await context.note(stoppedNote(result, speaker.failure));
      return;
    }
    const light = context.narrator ? provider : ((await voiceProvider()) ?? provider);
    const own = await recordAllOwnLines(recap, light, { home, signal: context.signal }).catch((error: unknown) => {
      if (context.signal?.aborted) throw error;
      return message(error);
    });
    await context.note(`${narrationNote(result)}; ${typeof own === "string" ? `the agent's own lines could not be spoken: ${own}` : ownNote(own)}`);
  },
};
