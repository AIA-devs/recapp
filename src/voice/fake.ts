import type { VoiceProvider } from "./types.js";
import { DEFAULT_VOICE_ID, VOICES } from "./voices.js";
import { evenWords } from "./words.js";

const SAMPLE_RATE = 8000;
const TONE_HZ = 220;
const AMPLITUDE = 1200;
const BASE_MS = 350;
const MS_PER_CHARACTER = 55;
export const FAKE_TRANSCRIPT = "What does this step change?";

export function fakeDurationMs(text: string, voiceId: string = DEFAULT_VOICE_ID): number {
  const place = Math.max(0, VOICES.findIndex((voice) => voice.id === voiceId));
  return BASE_MS + text.trim().length * (MS_PER_CHARACTER + place * 5);
}

export function toneWav(durationMs: number, hz = TONE_HZ): Buffer {
  const samples = Math.max(1, Math.round((durationMs / 1000) * SAMPLE_RATE));
  const audio = Buffer.alloc(44 + samples * 2);
  audio.write("RIFF", 0, "latin1");
  audio.writeUInt32LE(36 + samples * 2, 4);
  audio.write("WAVEfmt ", 8, "latin1");
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(SAMPLE_RATE, 24);
  audio.writeUInt32LE(SAMPLE_RATE * 2, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36, "latin1");
  audio.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index += 1) {
    audio.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * index) / SAMPLE_RATE) * AMPLITUDE), 44 + index * 2);
  }
  return audio;
}

export function wavDurationMs(audio: Buffer): number {
  if (audio.length < 44 || audio.toString("latin1", 0, 4) !== "RIFF") return 0;
  const byteRate = audio.readUInt32LE(28);
  return byteRate === 0 ? 0 : Math.round(((audio.length - 44) / byteRate) * 1000);
}

export function fakeVoice(env: NodeJS.ProcessEnv = process.env, voiceId: string = DEFAULT_VOICE_ID): VoiceProvider {
  const place = Math.max(0, VOICES.findIndex((voice) => voice.id === voiceId));
  return {
    name: "fake",
    model: "tone",
    voiceId,
    async speak(text) {
      const durationMs = fakeDurationMs(text, voiceId);
      const audio = toneWav(durationMs, TONE_HZ + place * 55);
      const length = wavDurationMs(audio);
      return { audio, format: "wav", durationMs: length, words: evenWords(text, length) };
    },
    async transcribe() {
      return { text: env.RECAPP_FAKE_TRANSCRIPT?.trim() || FAKE_TRANSCRIPT, language: "en" };
    },
  };
}
