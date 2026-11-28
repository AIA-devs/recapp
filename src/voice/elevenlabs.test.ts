import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { elevenLabs } from "./elevenlabs.js";

const settings = { voiceId: "voice", model: "eleven_flash_v2_5", transcribeModel: "scribe_v3" };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function answering(...answers: { status: number; body: unknown }[]) {
  const forms: FormData[] = [];
  const headers: Headers[] = [];
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    forms.push(init?.body as FormData);
    headers.push(new Headers(init?.headers));
    const answer = answers[forms.length - 1] ?? answers[answers.length - 1];
    return new Response(JSON.stringify(answer?.body ?? {}), { status: answer?.status ?? 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { forms, headers };
}

test("a recording goes with the model, the language and the expected words", async () => {
  const { forms, headers } = answering({ status: 200, body: { text: " Why three votes? ", language_code: "en" } });
  const transcript = await elevenLabs("secret", settings).transcribe(Buffer.from("audio"), { mimeType: "audio/wav", language: "en", keyTerms: ["Idea board", "Dark mode"] });
  assert.deepEqual(transcript, { text: "Why three votes?", language: "en" });
  const form = forms[0] as FormData;
  assert.equal(form.get("model_id"), "scribe_v3");
  assert.equal(form.get("language_code"), "en");
  assert.equal(form.get("tag_audio_events"), "false");
  assert.deepEqual(form.getAll("keyterms"), ["Idea board", "Dark mode"]);
  assert.equal((form.get("file") as Blob).type, "audio/wav");
  assert.equal(headers[0]?.get("xi-api-key"), "secret");
});

test("without a language or expected words those fields are not sent", async () => {
  const { forms } = answering({ status: 200, body: { text: "Why?", language_code: "eng" } });
  await elevenLabs("secret", settings).transcribe(Buffer.from("audio"), { mimeType: "audio/wav" });
  assert.equal(forms[0]?.has("language_code"), false);
  assert.equal(forms[0]?.has("keyterms"), false);
});

test("when the service refuses the expected words the recording is sent once more without them", async () => {
  const { forms } = answering({ status: 422, body: { detail: { message: "keyterms are not supported" } } }, { status: 200, body: { text: "Why?", language_code: "en" } });
  const log = console.error;
  const logged: string[] = [];
  console.error = (...parts: unknown[]) => void logged.push(parts.join(" "));
  try {
    const transcript = await elevenLabs("secret", settings).transcribe(Buffer.from("audio"), { mimeType: "audio/wav", keyTerms: ["Idea board"] });
    assert.equal(transcript.text, "Why?");
  } finally {
    console.error = log;
  }
  assert.equal(forms.length, 2);
  assert.equal(forms[1]?.has("keyterms"), false);
  assert.equal(logged.length, 1);
  assert.doesNotMatch(logged[0] ?? "", /secret/);
});

test("a refusal that has nothing to do with the words is not tried again", async () => {
  const { forms } = answering({ status: 401, body: { detail: "invalid key" } });
  await assert.rejects(elevenLabs("secret", settings).transcribe(Buffer.from("audio"), { mimeType: "audio/wav", keyTerms: ["Idea board"] }), /401/);
  assert.equal(forms.length, 1);
});
