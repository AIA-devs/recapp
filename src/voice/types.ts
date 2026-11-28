export type AudioFormat = "mp3" | "wav";

export interface SpokenWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface SpokenAudio {
  audio: Buffer;
  format: AudioFormat;
  durationMs: number;
  words?: SpokenWord[];
}

export interface SpeakOptions {
  language?: string | null;
  signal?: AbortSignal;
}

export interface TranscribeOptions {
  mimeType: string;
  language?: string | null;
  keyTerms?: readonly string[];
  signal?: AbortSignal;
}

export interface Transcript {
  text: string;
  language: string | null;
}

export interface VoiceProvider {
  name: string;
  model: string;
  voiceId: string;
  speak(text: string, options?: SpeakOptions): Promise<SpokenAudio>;
  transcribe(audio: Buffer, options: TranscribeOptions): Promise<Transcript>;
}
