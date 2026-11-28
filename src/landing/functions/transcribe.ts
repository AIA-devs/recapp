import { RequestError } from "../../ask/question.js";
import { elevenLabs } from "../../voice/elevenlabs.js";
import { MAX_RECORDING_BYTES, RECORDING_TYPES, recordingType } from "../../voice/recording.js";
import type { Transcript } from "../../voice/types.js";
import type { FunctionHandler, TranscribeData } from "./data.js";
import { elevenLabsApi, jsonResponse, limitedBody } from "./http.js";

export const TRANSCRIBE_TIMEOUT_MS = 25_000;

async function transcribe(request: Request, data: TranscribeData, env: NodeJS.ProcessEnv): Promise<Response> {
  try {
    const recapId = new URL(request.url, "http://localhost").searchParams.get("recap");
    if (recapId !== data.recapId) throw new RequestError(404, "No such recap");
    if (request.method !== "POST") throw new RequestError(405, "Use POST");
    const mimeType = recordingType(request.headers.get("content-type"));
    if (!mimeType) throw new RequestError(415, `Send the recording as one of: ${RECORDING_TYPES.join(", ")}`);
    const audio = await limitedBody(request, MAX_RECORDING_BYTES, `The recording is larger than ${MAX_RECORDING_BYTES / 1024 / 1024} MB`);
    if (audio.byteLength === 0) throw new RequestError(400, "The recording is empty");
    const key = env.ELEVENLABS_API_KEY?.trim();
    if (!key) throw new RequestError(503, "RECAPP has no voice service set up, so it cannot transcribe speech");
    let transcript: Transcript;
    try {
      transcript = await elevenLabs(key, data.voice, elevenLabsApi(env)).transcribe(Buffer.from(audio), {
        mimeType,
        language: data.language,
        keyTerms: data.keyTerms,
        signal: AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS),
      });
    } catch (error) {
      console.error("Transcribing a recording failed:", error instanceof Error ? error.message : String(error));
      throw new RequestError(502, "The voice service could not transcribe the recording");
    }
    return jsonResponse(200, { text: transcript.text.trim(), language: transcript.language });
  } catch (error) {
    if (error instanceof RequestError) return jsonResponse(error.status, { error: error.message });
    throw error;
  }
}

export function transcribeHandler(data: TranscribeData, env: NodeJS.ProcessEnv = process.env): FunctionHandler {
  return { fetch: (request) => transcribe(request, data, env) };
}
