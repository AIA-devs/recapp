import type { SpokenPart } from "../ask/types.js";
import { spoken, type CachedSpeech, type SpokenOptions } from "./cache.js";
import { SpeechCutter, type SpeechCutterOptions } from "./speech.js";
import type { VoiceProvider } from "./types.js";

export type Speak = (provider: VoiceProvider, text: string, options: SpokenOptions) => Promise<CachedSpeech>;

export interface AnswerSpeechOptions extends SpeechCutterOptions {
  provider: VoiceProvider;
  signal: AbortSignal;
  onPart(part: SpokenPart, index: number): void;
  onFailure?(error: unknown): void;
  speak?: Speak;
  home?: string;
}

export class AnswerSpeech {
  private readonly cutter: SpeechCutter;
  private chain: Promise<void> = Promise.resolve();
  private index = 0;
  private failed = false;

  constructor(private readonly options: AnswerSpeechOptions) {
    this.cutter = new SpeechCutter(options);
  }

  get characters(): number {
    return this.cutter.characters;
  }

  push(delta: string): void {
    if (this.options.signal.aborted) return;
    for (const sentence of this.cutter.push(delta)) this.say(sentence);
  }

  end(): Promise<void> {
    if (!this.options.signal.aborted) for (const sentence of this.cutter.end()) this.say(sentence);
    return this.chain;
  }

  private say(text: string): void {
    const { provider, signal, home } = this.options;
    const speak = this.options.speak ?? spoken;
    const made = Promise.resolve()
      .then(() => speak(provider, text, { language: null, signal, home }))
      .catch((error: unknown) => {
        if (!this.failed && !signal.aborted) this.options.onFailure?.(error);
        this.failed = true;
        return null;
      });
    this.chain = this.chain.then(async () => {
      const recording = await made;
      if (!recording || signal.aborted) return;
      const part: SpokenPart = { file: recording.file, durationMs: recording.durationMs, text, ...(recording.words && recording.words.length > 0 ? { words: recording.words } : {}) };
      try {
        this.options.onPart(part, this.index);
        this.index += 1;
      } catch (error) {
        this.options.onFailure?.(error);
      }
    });
  }
}
