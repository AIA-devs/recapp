import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import { SseReader } from "../ask/events.js";
import type { Question, SpeechEvent } from "../ask/types.js";
import { tokensOf } from "../player/words.js";
import { spoken } from "../voice/cache.js";
import { voiceProvider } from "../voice/config.js";
import { MAX_RECORDING_BYTES } from "../voice/routes.js";
import { uploadWav } from "../voice/wav.js";
import { sleep } from "./processes.js";

export const REAL_QUESTION = "In one short sentence, what does the vote button do?";
export const REAL_ANSWER_CHARACTERS = 150;
const MAX_CHARACTERS = 300;
const ANSWER_TIMEOUT_MS = 4 * 60_000;

export interface RealConversation {
  base: string;
  home: string;
  recapId: string;
  key: string;
  spent: number;
  logs: string[];
  log: (line: string) => void;
}

function plain(text: string): string[] {
  return tokensOf(text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, " "));
}

async function decoded(mp3: Buffer): Promise<{ samples: Float32Array; sampleRate: number }> {
  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const page = await browser.newPage();
    const heard = await page.evaluate(async (encoded) => {
      const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
      const context = new AudioContext();
      const audio = await context.decodeAudioData(bytes.buffer);
      const samples = audio.getChannelData(0);
      const raw = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
      let text = "";
      for (let index = 0; index < raw.length; index += 0x8000) text += String.fromCharCode(...raw.subarray(index, index + 0x8000));
      return { sampleRate: audio.sampleRate, samples: btoa(text) };
    }, mp3.toString("base64"));
    const raw = Buffer.from(heard.samples, "base64");
    return { samples: new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4)).slice(), sampleRate: heard.sampleRate };
  } finally {
    await browser.close();
  }
}

async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await filesUnder(path)));
    else found.push(path);
  }
  return found;
}

export async function checkRealConversation({ base, home, recapId, key, spent, logs, log }: RealConversation): Promise<string[]> {
  const problems: string[] = [];
  const provider = await voiceProvider({ ELEVENLABS_API_KEY: key }, home);
  if (!provider || provider.name !== "elevenlabs") return ["The real voice is not set up for the conversation check"];
  if (spent + REAL_QUESTION.length + REAL_ANSWER_CHARACTERS > MAX_CHARACTERS) return [`The real voice check would speak more than ${MAX_CHARACTERS} characters`];

  const asked = Date.now();
  const recording = await spoken(provider, REAL_QUESTION, { home });
  const words = recording.words ?? [];
  log(`voice: the question of ${REAL_QUESTION.length} characters was spoken in ${Date.now() - asked} ms: ${recording.durationMs} ms of speech, ${words.length} word times`);
  const wanted = plain(REAL_QUESTION);
  const timed = plain(words.map((word) => word.text).join(" "));
  if (timed.join(" ") !== wanted.join(" ")) problems.push(`The word times of the real recording read "${words.map((word) => word.text).join(" ")}", not the sentence that was spoken`);
  const ordered = words.every((word, index) => word.startMs >= 0 && word.endMs >= word.startMs && word.endMs <= recording.durationMs + 50 && (index === 0 || word.startMs >= (words[index - 1]?.startMs ?? 0)));
  const first = words[0];
  const last = words[words.length - 1];
  if (!ordered || !first || !last || first.startMs > 600 || last.endMs < recording.durationMs * 0.6) {
    problems.push(`The word times of the real recording do not span it in order: ${JSON.stringify(words)} over ${recording.durationMs} ms`);
  }
  log(`voice: word times ${words.map((word) => `${word.text}@${Math.round(word.startMs)}`).join(" ")}`);

  const mp3 = await readFile(join(home, "voice", recording.file));
  const heard = await decoded(mp3);
  const wav = uploadWav(heard.samples, heard.sampleRate, MAX_RECORDING_BYTES);
  const sent = Date.now();
  const response = await fetch(`${base}/api/recaps/${recapId}/voice/transcribe`, { method: "POST", headers: { "content-type": "audio/wav" }, body: new Blob([new Uint8Array(wav)]) });
  const transcript = (await response.json().catch(() => null)) as { text?: string; language?: string | null; error?: string } | null;
  if (response.status !== 200 || typeof transcript?.text !== "string") return [...problems, `The real recording was not transcribed: ${response.status} ${transcript?.error ?? ""}`];
  log(`voice: transcribed in ${Date.now() - sent} ms as "${transcript.text}" (${transcript.language})`);
  const got = new Set(plain(transcript.text));
  const share = wanted.filter((word) => got.has(word)).length / wanted.length;
  if (share < 0.8) problems.push(`The transcript "${transcript.text}" has only ${Math.round(share * 100)}% of the words of "${REAL_QUESTION}"`);

  const controller = new AbortController();
  const speech: SpeechEvent[] = [];
  const stream = await fetch(`${base}/api/recaps/${recapId}/events`, { signal: controller.signal });
  const reader = stream.body?.pipeThrough(new TextDecoderStream()).getReader();
  const sse = new SseReader();
  void (async () => {
    try {
      for (;;) {
        const chunk = await reader?.read();
        if (!chunk || chunk.done) return;
        for (const frame of sse.push(chunk.value)) if (frame.event === "speech") speech.push(JSON.parse(frame.data) as SpeechEvent);
      }
    } catch {
      return;
    }
  })();
  try {
    const posted = await fetch(`${base}/api/recaps/${recapId}/questions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: transcript.text, at: { time: 0, pointIndex: 0, beatIndex: 0, snapshotId: null }, spoken: true }),
    });
    const { id } = (await posted.json().catch(() => ({}))) as { id?: string };
    if (posted.status !== 201 || !id) return [...problems, `The transcribed question was not taken: ${posted.status}`];
    const deadline = Date.now() + ANSWER_TIMEOUT_MS;
    let question: Question | undefined;
    while (Date.now() < deadline) {
      question = ((await (await fetch(`${base}/api/recaps/${recapId}/questions`)).json()) as Question[]).find((candidate) => candidate.id === id);
      if (question?.status === "done" || question?.status === "failed") break;
      await sleep(500);
    }
    if (question?.status !== "done") return [...problems, `The question asked by the real voice was not answered: ${question?.status ?? "missing"} ${question?.error ?? ""}`];
    await sleep(300);
    const parts = speech.filter((part) => part.id === id);
    const characters = parts.reduce((sum, part) => sum + part.text.length, 0);
    log(`voice: answered "${question.answer.replace(/\s+/g, " ").slice(0, 200)}", ${parts.length} parts and ${characters} characters spoken`);
    if (parts.length === 0) problems.push("The answer to the real question was not spoken");
    if (characters > REAL_ANSWER_CHARACTERS) problems.push(`${characters} characters of the answer were spoken, more than the ${REAL_ANSWER_CHARACTERS} this check allows`);
    if (JSON.stringify(question.speech ?? []) !== JSON.stringify(parts.map(({ file, durationMs, text, words: said }) => ({ file, durationMs, text, words: said })))) problems.push("The speech kept with the question is not what the events carried");
    for (const part of parts) {
      const said = plain((part.words ?? []).map((word) => word.text).join(" ")).join(" ");
      if (!/\.mp3$/.test(part.file) || said !== plain(part.text).join(" ")) problems.push(`The part "${part.text}" is ${part.file} with the words "${said}"`);
    }
    const part = parts[0];
    if (part) {
      const served = await fetch(`${base}/api/recaps/${recapId}/voice/${part.file}`);
      if (served.status !== 200 || served.headers.get("content-type") !== "audio/mpeg") problems.push(`The recording of the answer was served ${served.status} ${served.headers.get("content-type")}`);
    }
    const total = spent + REAL_QUESTION.length + characters;
    log(`voice: ${total} characters spoken by the real voice in this run`);
    if (total > MAX_CHARACTERS) problems.push(`The real voice spoke ${total} characters in this run, more than ${MAX_CHARACTERS}`);
  } finally {
    controller.abort();
  }

  for (const path of [...(await filesUnder(home)), ...logs]) {
    const info = await stat(path).catch(() => null);
    if (!info || info.size > 20_000_000) continue;
    if ((await readFile(path)).includes(key)) problems.push(`The key was written to ${path}`);
  }
  return problems;
}
