import { SpeechCutter } from "../../voice/speech.js";
import type { SpokenWord, VoiceProvider } from "../../voice/types.js";

export interface SpokenPart {
  index: number;
  text: string;
  durationMs: number;
  words: SpokenWord[];
  audio: string;
}

export interface SpokenAnswerOptions {
  provider: VoiceProvider;
  signal: AbortSignal;
  limit: number;
  duration: number;
  onPart(part: SpokenPart): void;
  onFailure?(error: unknown): void;
}

export class SpokenAnswer {
  private readonly cutter: SpeechCutter;
  private chain: Promise<void> = Promise.resolve();
  private index = 0;

  constructor(private readonly options: SpokenAnswerOptions) {
    this.cutter = new SpeechCutter({ limit: options.limit, duration: options.duration });
  }

  push(delta: string): void {
    if (this.options.signal.aborted) return;
    for (const text of this.cutter.push(delta)) this.say(text);
  }

  end(): Promise<void> {
    if (!this.options.signal.aborted) for (const text of this.cutter.end()) this.say(text);
    return this.chain;
  }

  private say(text: string): void {
    const { provider, signal } = this.options;
    const made = Promise.resolve()
      .then(() => provider.speak(text, { language: null, signal }))
      .catch((error: unknown) => {
        if (!signal.aborted) this.options.onFailure?.(error);
        return null;
      });
    this.chain = this.chain.then(async () => {
      const spoken = await made;
      if (!spoken || signal.aborted) return;
      try {
        this.options.onPart({ index: this.index, text, durationMs: spoken.durationMs, words: spoken.words ?? [], audio: spoken.audio.toString("base64") });
        this.index += 1;
      } catch (error) {
        this.options.onFailure?.(error);
      }
    });
  }
}
