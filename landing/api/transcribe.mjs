// dist/ask/question.js
var RequestError = class extends Error {
	status;
	constructor(status, message) {
		super(message);
		this.status = status;
	}
};
// dist/voice/mp3.js
var BITRATES_V1_L3 = [
	0,
	32,
	40,
	48,
	56,
	64,
	80,
	96,
	112,
	128,
	160,
	192,
	224,
	256,
	320,
	0
];
var BITRATES_V2_L3 = [
	0,
	8,
	16,
	24,
	32,
	40,
	48,
	56,
	64,
	80,
	96,
	112,
	128,
	144,
	160,
	0
];
var SAMPLE_RATES = {
	3: [
		44100,
		48e3,
		32e3
	],
	2: [
		22050,
		24e3,
		16e3
	],
	0: [
		11025,
		12e3,
		8e3
	]
};
function tagLength(audio) {
	if (audio.length < 10 || audio.toString("latin1", 0, 3) !== "ID3") return 0;
	return 10 + ((audio[6] ?? 0) << 21 | (audio[7] ?? 0) << 14 | (audio[8] ?? 0) << 7 | (audio[9] ?? 0));
}
var INFO_TAGS = ["Xing", "Info"];
var INFO_SEARCH_BYTES = 40;
var ENCODER = /^[A-Za-z][A-Za-z0-9.]{3}/;
function gaplessSamples(frame) {
	const at = INFO_TAGS.map((tag) => frame.indexOf(tag, 4, "latin1")).find((index) => index !== -1 && index < INFO_SEARCH_BYTES);
	if (at === void 0 || at + 8 > frame.length) return null;
	const flags = frame.readUInt32BE(at + 4);
	let encoder = at + 8;
	if (flags & 1) encoder += 4;
	if (flags & 2) encoder += 4;
	if (flags & 4) encoder += 100;
	if (flags & 8) encoder += 4;
	if (encoder + 24 > frame.length || !ENCODER.test(frame.toString("latin1", encoder, encoder + 4))) return 0;
	const first = frame[encoder + 21] ?? 0;
	const middle = frame[encoder + 22] ?? 0;
	const last = frame[encoder + 23] ?? 0;
	return (first << 4 | middle >> 4) + ((middle & 15) << 8 | last);
}
function mp3DurationMs(audio) {
	let offset = tagLength(audio);
	let seconds = 0;
	let leading = true;
	while (offset + 4 <= audio.length) {
		const first = audio[offset] ?? 0;
		const second = audio[offset + 1] ?? 0;
		const third = audio[offset + 2] ?? 0;
		if (first !== 255 || (second & 224) !== 224) {
			offset += 1;
			continue;
		}
		const version = second >> 3 & 3;
		const layer = second >> 1 & 3;
		const sampleRate = SAMPLE_RATES[version]?.[third >> 2 & 3];
		const kilobits = (version === 3 ? BITRATES_V1_L3 : BITRATES_V2_L3)[third >> 4 & 15] ?? 0;
		if (layer !== 1 || !sampleRate || kilobits === 0) {
			offset += 1;
			continue;
		}
		const padding = third >> 1 & 1;
		const samples = version === 3 ? 1152 : 576;
		const size = Math.floor(samples / 8 * kilobits * 1e3 / sampleRate) + padding;
		if (size < 4) {
			offset += 1;
			continue;
		}
		const trimmed = leading ? gaplessSamples(audio.subarray(offset, offset + size)) : null;
		leading = false;
		if (trimmed === null) seconds += samples / sampleRate;
		else seconds -= trimmed / sampleRate;
		offset += size;
	}
	return Math.max(0, Math.round(seconds * 1e3));
}
// dist/voice/words.js
function wordsFromAlignment(alignment) {
	if (!alignment || !Array.isArray(alignment.characters)) return [];
	const words = [];
	let text = "";
	let startMs = 0;
	let endMs = 0;
	const close = () => {
		if (text !== "") words.push({
			text,
			startMs,
			endMs
		});
		text = "";
	};
	alignment.characters.forEach((character, index) => {
		if (/^\s$/u.test(character) || character === "") {
			close();
			return;
		}
		const start = Math.round((alignment.character_start_times_seconds[index] ?? 0) * 1e3);
		const end = Math.round((alignment.character_end_times_seconds[index] ?? 0) * 1e3);
		if (text === "") startMs = start;
		text += character;
		endMs = Math.max(endMs, end, start);
	});
	close();
	return words;
}
// dist/voice/elevenlabs.js
var API = "https://api.elevenlabs.io";
var OUTPUT_FORMAT = "mp3_44100_128";
var SPEAK_TIMEOUT_MS = 6e4;
var TRANSCRIBE_TIMEOUT_MS$1 = 6e4;
async function refusal(response, what) {
	const body = await response.text().catch(() => "");
	let reason = body.slice(0, 300);
	try {
		const parsed = JSON.parse(body);
		reason = typeof parsed.detail === "string" ? parsed.detail : parsed.detail?.message ?? reason;
	} catch {}
	return /* @__PURE__ */ new Error(`ElevenLabs refused ${what}: ${response.status} ${reason}`);
}
function limited(signal, ms) {
	const timeout = AbortSignal.timeout(ms);
	return signal ? AbortSignal.any([signal, timeout]) : timeout;
}
function elevenLabs(key, settings, api = API) {
	return {
		name: "elevenlabs",
		model: settings.model,
		voiceId: settings.voiceId,
		async speak(text, options = {}) {
			const body = {
				text,
				model_id: settings.model
			};
			if (options.language) body.language_code = options.language;
			const response = await fetch(`${api}/v1/text-to-speech/${encodeURIComponent(settings.voiceId)}/with-timestamps?output_format=${OUTPUT_FORMAT}`, {
				method: "POST",
				headers: {
					"xi-api-key": key,
					"content-type": "application/json"
				},
				body: JSON.stringify(body),
				signal: limited(options.signal, SPEAK_TIMEOUT_MS)
			});
			if (!response.ok) throw await refusal(response, "to speak");
			const parsed = await response.json();
			if (typeof parsed.audio_base64 !== "string") throw new Error("ElevenLabs answered without audio");
			const audio = Buffer.from(parsed.audio_base64, "base64");
			return {
				audio,
				format: "mp3",
				durationMs: mp3DurationMs(audio),
				words: wordsFromAlignment(parsed.alignment)
			};
		},
		async transcribe(audio, options) {
			const send = (keyTerms) => {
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
					signal: limited(options.signal, TRANSCRIBE_TIMEOUT_MS$1)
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
			const parsed = await response.json();
			return {
				text: typeof parsed.text === "string" ? parsed.text.trim() : "",
				language: typeof parsed.language_code === "string" ? parsed.language_code : null
			};
		}
	};
}
// dist/voice/recording.js
var MAX_RECORDING_BYTES = 2097152;
var RECORDING_TYPES = [
	"audio/webm",
	"audio/mp4",
	"audio/ogg",
	"audio/wav"
];
function recordingType(header) {
	const type = (header ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
	return RECORDING_TYPES.includes(type) ? type : null;
}
// dist/landing/functions/http.js
function elevenLabsApi(env) {
	return env.ELEVENLABS_BASE_URL?.trim().replace(/\/+$/, "") || void 0;
}
function jsonResponse(status, body) {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store"
		}
	});
}
async function limitedBody(request, limit, tooLarge) {
	const declared = Number(request.headers.get("content-length") ?? "");
	if (Number.isFinite(declared) && declared > limit) throw new RequestError(413, tooLarge);
	const chunks = [];
	let size = 0;
	if (request.body) {
		const reader = request.body.getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > limit) {
				await reader.cancel().catch(() => {});
				throw new RequestError(413, tooLarge);
			}
			chunks.push(value);
		}
	}
	const body = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		body.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return body;
}
// dist/landing/functions/transcribe.js
var TRANSCRIBE_TIMEOUT_MS = 25e3;
async function transcribe(request, data, env) {
	try {
		if (new URL(request.url, "http://localhost").searchParams.get("recap") !== data.recapId) throw new RequestError(404, "No such recap");
		if (request.method !== "POST") throw new RequestError(405, "Use POST");
		const mimeType = recordingType(request.headers.get("content-type"));
		if (!mimeType) throw new RequestError(415, `Send the recording as one of: ${RECORDING_TYPES.join(", ")}`);
		const audio = await limitedBody(request, MAX_RECORDING_BYTES, `The recording is larger than ${MAX_RECORDING_BYTES / 1024 / 1024} MB`);
		if (audio.byteLength === 0) throw new RequestError(400, "The recording is empty");
		const key = env.ELEVENLABS_API_KEY?.trim();
		if (!key) throw new RequestError(503, "RECAPP has no voice service set up, so it cannot transcribe speech");
		let transcript;
		try {
			transcript = await elevenLabs(key, data.voice, elevenLabsApi(env)).transcribe(Buffer.from(audio), {
				mimeType,
				language: data.language,
				keyTerms: data.keyTerms,
				signal: AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS)
			});
		} catch (error) {
			console.error("Transcribing a recording failed:", error instanceof Error ? error.message : String(error));
			throw new RequestError(502, "The voice service could not transcribe the recording");
		}
		return jsonResponse(200, {
			text: transcript.text.trim(),
			language: transcript.language
		});
	} catch (error) {
		if (error instanceof RequestError) return jsonResponse(error.status, { error: error.message });
		throw error;
	}
}
function transcribeHandler(data, env = process.env) {
	return { fetch: (request) => transcribe(request, data, env) };
}
// \0landing-function
var handlers = new Map([
	{
		"recapId": "687e5c68",
		"language": "en",
		"keyTerms": [
			"Overdue",
			"Search subject, customer or conversation",
			"Charged twice",
			"November box",
			".overdue-badge",
			"Your chat with Claude Code",
			"Your report",
			"The real app",
			"Ask for a change",
			"A picture you can open",
			"Your turn",
			"What was never tested?",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"What does it cost?",
			"How do I get it?",
			"Can I talk to it?",
			"I want",
			"Show me the late tickets",
			"Which tickets have no owner?",
			"What is Claude Code?",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "b3618249",
		"language": "en",
		"keyTerms": [
			"Charged twice",
			"November box",
			"Back to inbox",
			"Overdue",
			"Search subject, customer or conversation",
			".overdue-badge",
			"Your chat with Claude Code",
			"Your report",
			"The real app",
			"Ask for a change",
			"A picture you can open",
			"Your turn",
			"What was never tested?",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"What does it cost?",
			"How do I get it?",
			"Can I talk to it?",
			"I want",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "5f1be3a6",
		"language": "en",
		"keyTerms": [
			"Charged twice",
			"November box",
			"Back to inbox",
			"Overdue",
			"Search subject, customer or conversation",
			".overdue-badge",
			"Your chat with Claude Code",
			"Your report",
			"The real app",
			"Ask for a change",
			"A picture you can open",
			"Your turn",
			"What was never tested?",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"What does it cost?",
			"How do I get it?",
			"Can I talk to it?",
			"I want",
			"Show me the late tickets",
			"Which tickets have no owner?",
			"What is Claude Code?",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "9ed82f19",
		"language": "en",
		"keyTerms": [
			"Search subject, customer or conversation",
			"Charged twice",
			"November box",
			".overdue-badge",
			"Ask me anything",
			"What is this?",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"Can I talk to it?",
			"I want",
			"How do I get it?",
			"What does it cost?",
			"How will you make money?",
			"Why now?",
			"Who else does this?",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "7b3c1bc4",
		"language": "en",
		"keyTerms": [
			"Search subject, customer or conversation",
			"Charged twice",
			"November box",
			".overdue-badge",
			"Ask me anything",
			"What is this?",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"Can I talk to it?",
			"I want",
			"How do I get it?",
			"What does it cost?",
			"How will you make money?",
			"Why now?",
			"Who else does this?",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "668a5798",
		"language": "en",
		"keyTerms": [
			"Search subject, customer or conversation",
			".overdue-badge",
			"Charged twice",
			"November box",
			"Your recap",
			"Three requests",
			"The real app",
			"How the server does it",
			"Changes",
			"Ask me",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"Can I talk to it?",
			"How do I get it?",
			"What is this?",
			"I want",
			"What does it cost?",
			"Can I click the diagrams?",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "6861e210",
		"language": "en",
		"keyTerms": [
			"Charged twice",
			"November box",
			"Assignee",
			"Back to inbox",
			".overdue-badge",
			"What recapp is",
			"Your turn: the real app",
			"Your turn: the diagram",
			"Your turn: a change",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "d2612931",
		"language": "en",
		"keyTerms": [
			"Search subject, customer or conversation",
			"Charged twice",
			"November box",
			"Assignee",
			"Your chat with Claude Code",
			"Your recap",
			"The real app",
			"Whose ticket is it",
			"How the server does it",
			"That's recapp",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "cd434c07",
		"language": "en",
		"keyTerms": [
			"Search subject, customer or conversation",
			"Charged twice",
			"November box",
			"Assignee",
			"Back to inbox",
			"Overdue",
			"What recapp is",
			"Maya's report",
			"See it live",
			"Follow the money",
			"Your decision",
			"find any ticket",
			"an owner for each",
			"late tickets first"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "f264b99c",
		"language": "en",
		"keyTerms": [
			"Your recap",
			"Maya's inbox",
			"Ask for a change",
			"What came back",
			"How it works inside",
			"Now you",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	},
	{
		"recapId": "a4ccaf69",
		"language": "en",
		"keyTerms": [
			"Charged twice",
			"November box",
			"Overdue",
			"Search subject, customer or conversation",
			".overdue-badge",
			"Your chat with Claude Code",
			"Your report",
			"The real app",
			"Ask for a change",
			"What was never tested?",
			"Is this a video?",
			"How does it work?",
			"Who is it for?",
			"What does it cost?",
			"How do I get it?",
			"Can I talk to it?",
			"I want",
			"Show me the late tickets",
			"Which tickets have no owner?",
			"What is Claude Code?",
			"Hollow Oak support inbox",
			"search",
			"filters",
			"assignment and overdue marks"
		],
		"voice": {
			"voiceId": "SAz9YHcvj6GT2YYXdXww",
			"model": "eleven_flash_v2_5",
			"transcribeModel": "scribe_v3"
		}
	}
].map((data) => [data.recapId, transcribeHandler(data)]));
var first = handlers.values().next().value;
var pick = async (request) => new URL(request.url, "http://localhost").searchParams.get("recap");
var _landing_function_default = { fetch: async (request) => (handlers.get(await pick(request)) ?? first).fetch(request) };
export { _landing_function_default as default };
