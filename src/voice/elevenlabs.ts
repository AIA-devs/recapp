import { mp3DurationMs } from "./mp3.js";
import type { VoiceProvider } from "./types.js";
import { wordsFromAlignment, type Alignment } from "./words.js";

const API = "https://api.elevenlabs.io";
const OUTPUT_FORMAT = "mp3_44100_128";
const SPEAK_TIMEOUT_MS = 60_000;
const TRANSCRIBE_TIMEOUT_MS = 60_000;

export interface ElevenLabsSettings {
  voiceId: string;
  model: string;
  transcribeModel: string;
}

async function refusal(response: Response, what: string): Promise<Error> {
  const body = await response.text().catch(() => "");
  let reason = body.slice(0, 300);
  try {
    const parsed = JSON.parse(body) as { detail?: { message?: string } | string };
    reason = typeof parsed.detail === "string" ? parsed.detail : (parsed.detail?.message ?? reason);
  } catch {}
  return new Error(`ElevenLabs refused ${what}: ${response.status} ${reason}`);
}

function limited(signal: AbortSignal | undefined, ms: number): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export function elevenLabs(key: string, settings: ElevenLabsSettings, api: string = API): VoiceProvider {
  return {
    name: "elevenlabs",
    model: settings.model,
    voiceId: settings.voiceId,

    async speak(text, options = {}) {
      const body: Record<string, unknown> = { text, model_id: settings.model };
      if (options.language) body.language_code = options.language;
      const response = await fetch(`${api}/v1/text-to-speech/${encodeURIComponent(settings.voiceId)}/with-timestamps?output_format=${OUTPUT_FORMAT}`, {
        method: "POST",
        headers: { "xi-api-key": key, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: limited(options.signal, SPEAK_TIMEOUT_MS),
      });
      if (!response.ok) throw await refusal(response, "to speak");
      const parsed = (await response.json()) as { audio_base64?: unknown; alignment?: Alignment | null };
      if (typeof parsed.audio_base64 !== "string") throw new Error("ElevenLabs answered without audio");
      const audio = Buffer.from(parsed.audio_base64, "base64");
      return { audio, format: "mp3", durationMs: mp3DurationMs(audio), words: wordsFromAlignment(parsed.alignment) };
    },

    async transcribe(audio, options) {
      const send = (keyTerms: readonly string[]) => {
        const form = new FormData();
        form.append("model_id", settings.transcribeModel);
        form.append("tag_audio_events", "false");
        if (options.language) form.append("language_code", options.language);
        for (const term of keyTerms) form.append("keyterms", term);
        form.append("file", new Blob([new Uint8Array(audio)], { type: options.mimeType }), "speech");
        return fetch(`${api}/v1/speech-to-text`, {
          method: "POST",
          headers: { "xi-api-key": key },
          body: form,
          signal: limited(options.signal, TRANSCRIBE_TIMEOUT_MS),
        });
      };
      const keyTerms = options.keyTerms ?? [];
      let response = await send(keyTerms);
      if (!response.ok && keyTerms.length > 0 && response.status >= 400 && response.status < 500 && response.status !== 401 && response.status !== 429) {
        const first = await refusal(response, "to transcribe with the expected words");
        console.error(`${first.message}; trying once more without them`);
        response = await send([]);
      }
      if (!response.ok) throw await refusal(response, "to transcribe");
      const parsed = (await response.json()) as { text?: unknown; language_code?: unknown };
      return { text: typeof parsed.text === "string" ? parsed.text.trim() : "", language: typeof parsed.language_code === "string" ? parsed.language_code : null };
    },
  };
}
