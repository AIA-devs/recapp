import { DETECTOR, type DetectorSettings } from "./detector.js";
import { Listener } from "./listener.js";

export const RATE = 48_000;
export const BLOCK = 1024;

export function samplesIn(ms: number): number {
  return Math.round((ms / 1000) * RATE);
}

export function msOf(samples: number): number {
  return (samples / RATE) * 1000;
}

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gaussian(next: () => number): number {
  return Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());
}

function rms(audio: Float32Array): number {
  let sum = 0;
  for (const sample of audio) sum += sample * sample;
  return Math.sqrt(sum / Math.max(1, audio.length));
}

function scaled(audio: Float32Array, dbfs: number): Float32Array {
  const factor = 10 ** (dbfs / 20) / Math.max(rms(audio), 1e-12);
  for (let index = 0; index < audio.length; index++) audio[index] = (audio[index] ?? 0) * factor;
  return audio;
}

export function pinkNoise(ms: number, dbfs: number, seed = 1): Float32Array {
  const next = random(seed);
  const audio = new Float32Array(samplesIn(ms));
  const b = [0, 0, 0, 0, 0, 0, 0];
  for (let index = 0; index < audio.length; index++) {
    const white = gaussian(next);
    b[0] = 0.99886 * (b[0] ?? 0) + white * 0.0555179;
    b[1] = 0.99332 * (b[1] ?? 0) + white * 0.0750759;
    b[2] = 0.969 * (b[2] ?? 0) + white * 0.153852;
    b[3] = 0.8665 * (b[3] ?? 0) + white * 0.3104856;
    b[4] = 0.55 * (b[4] ?? 0) + white * 0.5329522;
    b[5] = -0.7616 * (b[5] ?? 0) - white * 0.016898;
    audio[index] = (b[0] ?? 0) + (b[1] ?? 0) + (b[2] ?? 0) + (b[3] ?? 0) + (b[4] ?? 0) + (b[5] ?? 0) + (b[6] ?? 0) + white * 0.5362;
    b[6] = white * 0.115926;
  }
  return scaled(audio, dbfs);
}

export function brownNoise(ms: number, dbfs: number, seed = 2): Float32Array {
  const next = random(seed);
  const audio = new Float32Array(samplesIn(ms));
  let last = 0;
  for (let index = 0; index < audio.length; index++) {
    last = 0.998 * last + gaussian(next) * 0.05;
    audio[index] = last;
  }
  return scaled(audio, dbfs);
}

export function voice(ms: number, dbfs: number, seed = 7): Float32Array {
  const next = random(seed);
  const audio = new Float32Array(samplesIn(ms));
  const syllables: { from: number; to: number; loudness: number }[] = [];
  for (let at = 0; at < ms - 100; ) {
    const length = Math.min(120 + next() * 180, ms - at);
    syllables.push({ from: at, to: at + length, loudness: 0.5 + next() * 0.5 });
    at += length + (next() < 0.25 ? 60 + next() * 140 : 20 + next() * 40);
  }
  let phase = 0;
  for (let index = 0; index < audio.length; index++) {
    const seconds = index / RATE;
    const at = seconds * 1000;
    const syllable = syllables.find((candidate) => at >= candidate.from && at < candidate.to);
    if (!syllable) continue;
    const envelope = Math.sin((Math.PI * (at - syllable.from)) / (syllable.to - syllable.from)) * syllable.loudness;
    const pitch = 120 + 25 * Math.sin(2 * Math.PI * 1.1 * seconds);
    phase += (2 * Math.PI * pitch) / RATE;
    let sound = 0;
    for (let harmonic = 1; harmonic <= 24; harmonic++) {
      const frequency = pitch * harmonic;
      const formants = Math.exp(-((frequency - 600) ** 2) / 120_000) + 0.7 * Math.exp(-((frequency - 1300) ** 2) / 250_000) + 0.3 * Math.exp(-((frequency - 2500) ** 2) / 400_000);
      sound += formants * Math.sin(phase * harmonic);
    }
    audio[index] = sound * envelope;
  }
  const spoken = audio.filter((sample) => sample !== 0);
  const factor = 10 ** (dbfs / 20) / Math.max(rms(spoken), 1e-12);
  for (let index = 0; index < audio.length; index++) audio[index] = (audio[index] ?? 0) * factor;
  return audio;
}

export function tone(ms: number, level: number, hz = 1000): Float32Array {
  const audio = new Float32Array(samplesIn(ms));
  for (let index = 0; index < audio.length; index++) audio[index] = Math.SQRT2 * level * Math.sin((2 * Math.PI * hz * index) / RATE);
  return audio;
}

export function burst(ms: number, dbfs: number, seed = 11): Float32Array {
  const next = random(seed);
  const audio = new Float32Array(samplesIn(ms));
  for (let index = 0; index < audio.length; index++) audio[index] = gaussian(next) * Math.exp(-index / (audio.length / 3));
  return scaled(audio, dbfs);
}

export function joined(...parts: Float32Array[]): Float32Array {
  const audio = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    audio.set(part, offset);
    offset += part.length;
  }
  return audio;
}

export function mixed(bed: Float32Array, sound: Float32Array, atMs: number): Float32Array {
  const audio = bed.slice();
  const offset = samplesIn(atMs);
  for (let index = 0; index < sound.length && offset + index < audio.length; index++) audio[offset + index] = (audio[offset + index] ?? 0) + (sound[index] ?? 0);
  return audio;
}

export function soundEndMs(audio: Float32Array): number {
  let last = audio.length;
  while (last > 0 && Math.abs(audio[last - 1] ?? 0) < 1e-6) last--;
  return msOf(last);
}

export function gained(audio: Float32Array, fromMs: number, overMs: number, db: number): Float32Array {
  const out = audio.slice();
  const from = samplesIn(fromMs);
  const span = samplesIn(overMs);
  for (let index = from; index < out.length; index++) out[index] = (out[index] ?? 0) * 10 ** ((db * Math.min(1, (index - from) / span)) / 20);
  return out;
}

export interface Heard {
  type: "maybe" | "start" | "dropped" | "end";
  atMs: number;
  recordedMs: number | null;
}

export function heardIn(audio: Float32Array, options: { closeAtMs?: number; raisedUntilMs?: number; settings?: DetectorSettings } = {}): Heard[] {
  const heard: Heard[] = [];
  let now = 0;
  const listener = new Listener(
    RATE,
    (event) => {
      if (event.type !== "level") heard.push({ type: event.type, atMs: now, recordedMs: event.type === "end" ? msOf(event.samples.length) : null });
    },
    options.settings ?? DETECTOR,
  );
  listener.setOpen(true);
  for (let offset = 0; offset + BLOCK <= audio.length; offset += BLOCK) {
    now = msOf(offset + BLOCK);
    if (options.closeAtMs !== undefined && now >= options.closeAtMs) {
      listener.setOpen(false);
      break;
    }
    listener.feed(audio.subarray(offset, offset + BLOCK), now <= (options.raisedUntilMs ?? Number.NEGATIVE_INFINITY));
  }
  return heard;
}
