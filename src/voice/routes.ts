import type { IncomingMessage, ServerResponse } from "node:http";
import type { SpokenPart } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { BRIDGE_LINES, bridgeKept, bridgeSpoken } from "./bridge.js";
import { spoken } from "./cache.js";
import { guideTargetOf, guideTextOf, keptGuideLine, withGuideLine } from "./guide.js";
import { voiceProvider } from "./config.js";
import { debugging, keepHeard } from "./heard.js";
import { recapLanguage } from "./language.js";
import { SlidingLimit } from "./limit.js";
import { THINKING_LINES } from "./thinking.js";
import type { VoiceProvider } from "./types.js";
import { keyTerms } from "./vocabulary.js";

export const MAX_RECORDING_BYTES = 2 * 1024 * 1024;
export const TRANSCRIPTIONS_PER_MINUTE = 12;
export const RECORDING_TYPES = ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav"] as const;
const DRAIN_LIMIT_BYTES = 16 * 1024 * 1024;
const TRANSCRIBE_TIMEOUT_MS = 45_000;
const VOICE = /^\/api\/recaps\/([a-f0-9]{8})\/voice$/;
const TRANSCRIBE = /^\/api\/recaps\/([a-f0-9]{8})\/voice\/transcribe$/;
const BRIDGE = /^\/api\/recaps\/([a-f0-9]{8})\/voice\/bridge$/;
const GUIDE = /^\/api\/recaps\/([a-f0-9]{8})\/voice\/guide$/;
const THINKING = /^\/api\/recaps\/([a-f0-9]{8})\/voice\/thinking$/;

export interface Availability {
  provider: string | null;
  speak: boolean;
  transcribe: boolean;
}

export interface VoiceRoutesOptions {
  store: { get(id: string): Recap | null; save?(recap: Recap): Promise<void> };
  voiceFor?: (voiceId: string) => Promise<VoiceProvider | null>;
  debug?: () => boolean;
  home?: string;
  voice?: () => Promise<VoiceProvider | null>;
  perMinute?: number;
  now?: () => number;
}

class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(body));
}

export function recordingType(header: string | undefined): string | null {
  const type = (header ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  return (RECORDING_TYPES as readonly string[]).includes(type) ? type : null;
}

function requireSameOrigin(req: IncomingMessage): void {
  const origin = req.headers.origin;
  if (origin === undefined) return;
  const sameHost = URL.canParse(origin) && new URL(origin).host === req.headers.host;
  if (!sameHost) throw new Refusal(403, "Cross-site requests are not accepted");
}

async function recordingOf(req: IncomingMessage): Promise<Buffer> {
  const declared = Number(req.headers["content-length"] ?? "0");
  const tooLarge = new Refusal(413, `The recording is larger than ${MAX_RECORDING_BYTES / 1024 / 1024} MB`);
  if (Number.isFinite(declared) && declared > MAX_RECORDING_BYTES) {
    req.resume();
    throw tooLarge;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > DRAIN_LIMIT_BYTES) {
      req.destroy();
      throw tooLarge;
    }
    if (size <= MAX_RECORDING_BYTES) chunks.push(buffer);
  }
  if (size > MAX_RECORDING_BYTES) throw tooLarge;
  if (size === 0) throw new Refusal(400, "The recording is empty");
  return Buffer.concat(chunks);
}

export type VoiceRoutes = (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;

export function voiceRoutes(options: VoiceRoutesOptions): VoiceRoutes {
  const provider = options.voice ?? (() => voiceProvider());
  const limit = new SlidingLimit(options.perMinute ?? TRANSCRIPTIONS_PER_MINUTE, 60_000);
  const now = options.now ?? Date.now;

  async function ownLines(recap: Recap, texts: readonly string[], what: string): Promise<SpokenPart[]> {
    const narration = recap.narration;
    if (!narration || narration.clips.length === 0) return [];
    const owner = { provider: narration.provider, voiceId: narration.voiceId };
    const kept = texts.map((text) => keptGuideLine(recap.guide, owner, text));
    if (kept.every((line) => line !== null)) return kept as SpokenPart[];
    const voice = await (options.voiceFor ?? ((voiceId: string) => voiceProvider({ ...process.env, RECAPP_VOICE_ID: voiceId })))(narration.voiceId).catch(() => null);
    if (!voice || voice.name !== narration.provider) return [];
    try {
      const lines: SpokenPart[] = [];
      for (const [index, text] of texts.entries()) {
        const found = kept[index];
        if (found) {
          lines.push(found);
          continue;
        }
        const made = await spoken(voice, text, { language: "en", home: options.home });
        const line = { file: made.file, durationMs: made.durationMs, text, ...(made.words && made.words.length > 0 ? { words: made.words } : {}) };
        recap.guide = withGuideLine(recap.guide, owner, line);
        lines.push(line);
      }
      await options.store.save?.(recap);
      return lines;
    } catch (error) {
      console.error(`${what} of recap ${recap.id} could not be spoken:`, error instanceof Error ? error.message : error);
      return [];
    }
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const address = new URL(req.url ?? "/", "http://recapp.local");
    const path = address.pathname;
    const method = req.method ?? "GET";

    const availability = VOICE.exec(path);
    if (availability) {
      if (!options.store.get(availability[1] ?? "")) throw new Refusal(404, "No such recap");
      if (method !== "GET") throw new Refusal(405, "Use GET");
      const voice = await provider().catch(() => null);
      const body: Availability = { provider: voice?.name ?? null, speak: voice !== null, transcribe: voice !== null };
      sendJson(res, 200, body);
      return true;
    }

    const bridge = BRIDGE.exec(path);
    if (bridge) {
      const recap = options.store.get(bridge[1] ?? "");
      if (!recap) throw new Refusal(404, "No such recap");
      if (method !== "GET") throw new Refusal(405, "Use GET");
      const narration = recap.narration;
      if (!narration || !bridgeSpoken(recap)) {
        sendJson(res, 200, { lines: [] });
        return true;
      }
      const kept = bridgeKept(recap);
      if (kept) {
        sendJson(res, 200, { lines: kept.lines });
        return true;
      }
      const voice = await (options.voiceFor ?? ((voiceId: string) => voiceProvider({ ...process.env, RECAPP_VOICE_ID: voiceId })))(narration.voiceId).catch(() => null);
      if (!voice || voice.name !== narration.provider) {
        sendJson(res, 200, { lines: [] });
        return true;
      }
      try {
        const lines = [];
        for (const text of BRIDGE_LINES) {
          const made = await spoken(voice, text, { language: "en", home: options.home });
          lines.push({ file: made.file, durationMs: made.durationMs, text, ...(made.words && made.words.length > 0 ? { words: made.words } : {}) });
        }
        recap.bridge = { provider: voice.name, voiceId: narration.voiceId, lines };
        await options.store.save?.(recap);
        sendJson(res, 200, { lines });
      } catch (error) {
        console.error(`The lines that lead back to the show of recap ${recap.id} could not be spoken:`, error instanceof Error ? error.message : error);
        sendJson(res, 200, { lines: [] });
      }
      return true;
    }

    const guide = GUIDE.exec(path);
    if (guide) {
      const recap = options.store.get(guide[1] ?? "");
      if (!recap) throw new Refusal(404, "No such recap");
      if (method !== "GET") throw new Refusal(405, "Use GET");
      const asked = guideTargetOf(address.searchParams);
      if (!asked) throw new Refusal(400, 'Name a "point" and either the "open" nodes or the "pick"ed element');
      const text = guideTextOf(recap.presentation?.points[asked.pointIndex]?.scene?.visual.data, asked.target);
      if (text === null) throw new Refusal(400, "That is not in the visual of that point");
      sendJson(res, 200, { line: await ownLines(recap, [text], "A line about the visual").then((lines) => lines[0] ?? null) });
      return true;
    }

    const thinking = THINKING.exec(path);
    if (thinking) {
      const recap = options.store.get(thinking[1] ?? "");
      if (!recap) throw new Refusal(404, "No such recap");
      if (method !== "GET") throw new Refusal(405, "Use GET");
      sendJson(res, 200, { lines: await ownLines(recap, THINKING_LINES, "The lines said while the copy thinks") });
      return true;
    }

    const transcribe = TRANSCRIBE.exec(path);
    if (transcribe) {
      const recapId = transcribe[1] ?? "";
      const recap = options.store.get(recapId);
      if (!recap) throw new Refusal(404, "No such recap");
      if (method !== "POST") throw new Refusal(405, "Use POST");
      requireSameOrigin(req);
      const mimeType = recordingType(req.headers["content-type"]);
      if (!mimeType) {
        req.resume();
        throw new Refusal(415, `Send the recording as one of: ${RECORDING_TYPES.join(", ")}`);
      }
      const audio = await recordingOf(req);
      const voice = await provider().catch(() => null);
      if (!voice) throw new Refusal(409, "RECAPP has no voice service set up, so it cannot transcribe speech");
      if (!limit.take(recapId, now())) {
        const wait = Math.ceil(limit.waitMs(recapId, now()) / 1000);
        res.setHeader("retry-after", String(Math.max(1, wait)));
        throw new Refusal(429, `More than ${limit.limit} recordings in a minute. Wait ${Math.max(1, wait)} s and speak again.`);
      }
      const language = recapLanguage(recap);
      const expected = keyTerms(recap);
      const keep = (text: string | null, error: string | null, heard: string | null) => {
        if (!(options.debug ?? debugging)()) return Promise.resolve();
        return keepHeard({ recapId, audio, mimeType, text, error, language: heard, asked: { language, keyTerms: expected, provider: voice.name } }, options.home).then(
          () => {},
          (failure: unknown) => console.error("Could not keep a recording for examination:", failure instanceof Error ? failure.message : failure),
        );
      };
      let transcript;
      try {
        transcript = await voice.transcribe(audio, { mimeType, language, keyTerms: expected, signal: AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS) });
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        console.error(`Transcribing a recording of recap ${recapId} failed:`, reason);
        await keep(null, reason, null);
        throw new Refusal(502, "The voice service could not transcribe the recording");
      }
      await keep(transcript.text.trim(), null, transcript.language);
      sendJson(res, 200, { text: transcript.text.trim(), language: transcript.language });
      return true;
    }

    return false;
  }

  return async (req, res) => {
    try {
      return await route(req, res);
    } catch (error) {
      const status = error instanceof Refusal ? error.status : 500;
      if (status === 500) console.error(error);
      if (res.headersSent) res.end();
      else sendJson(res, status, { error: error instanceof Error ? error.message : String(error) });
      return true;
    }
  };
}
