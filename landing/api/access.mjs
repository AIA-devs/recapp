// dist/ask/question.js
var RequestError = class extends Error {
	status;
	constructor(status, message) {
		super(message);
		this.status = status;
	}
};
// dist/landing/functions/http.js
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
// dist/landing/functions/access.js
var MAX_ACCESS_BYTES = 4096;
var ACCESS_TIMEOUT_MS = 8e3;
var LIMIT_WINDOW_MS = 6e5;
var INVALID_EMAIL = "Check the email address.";
var NOT_SET_UP = "Access requests cannot be taken on this page right now.";
var NOT_DELIVERED = "The request did not go through. Try again in a minute.";
var TOO_MANY = "Too many requests. Try again later.";
var EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
var HOME_PAGE = /^\/(index\.html)?$/;
var PITCH_PAGE = /^\/pitch(\/(index\.html)?)?$/;
function emailOf(raw) {
	if (typeof raw !== "string") return null;
	const email = raw.trim();
	if (email.length === 0 || email.length > 254 || !EMAIL.test(email)) return null;
	return email;
}
function pageOf(raw) {
	if (typeof raw !== "string") return null;
	if (HOME_PAGE.test(raw)) return "/";
	if (PITCH_PAGE.test(raw)) return "/pitch/";
	return null;
}
function visitorOf(given) {
	return given.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || given.headers.get("x-real-ip")?.trim() || "unknown";
}
function take(taken, visitor, at) {
	const from = at - LIMIT_WINDOW_MS;
	taken.all = taken.all.filter((time) => time > from);
	for (const [key, times] of taken.visitors) {
		const kept = times.filter((time) => time > from);
		if (kept.length > 0) taken.visitors.set(key, kept);
		else taken.visitors.delete(key);
	}
	const mine = taken.visitors.get(visitor) ?? [];
	if (mine.length >= 5 || taken.all.length >= 30) return false;
	taken.visitors.set(visitor, [...mine, at]);
	taken.all.push(at);
	return true;
}
function accessMessage(email, page, at) {
	const time = `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
	return [
		"Access request",
		email,
		...page ? [`Page: ${page}`] : [],
		time
	].join("\n");
}
function telegramApi(env) {
	return env.TELEGRAM_BASE_URL?.trim().replace(/\/+$/, "") || "https://api.telegram.org";
}
async function deliver(env, text) {
	const token = env.TELEGRAM_BOT_TOKEN?.trim();
	const chat = env.TELEGRAM_CHAT_ID?.trim();
	if (!token || !chat) throw new RequestError(503, NOT_SET_UP);
	let status;
	try {
		const response = await fetch(`${telegramApi(env)}/bot${token}/sendMessage`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				chat_id: chat,
				text,
				disable_web_page_preview: true
			}),
			signal: AbortSignal.timeout(ACCESS_TIMEOUT_MS)
		});
		status = response.status;
		await response.body?.cancel().catch(() => {});
	} catch (error) {
		console.error("Sending an access request to Telegram failed:", error instanceof Error ? error.name : "unknown error");
		throw new RequestError(502, NOT_DELIVERED);
	}
	if (status < 200 || status >= 300) {
		console.error(`Telegram answered an access request with status ${status}`);
		throw new RequestError(502, NOT_DELIVERED);
	}
}
async function request(given, env, now, taken) {
	try {
		if (given.method !== "POST") throw new RequestError(405, "Use POST");
		if (!(given.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) throw new RequestError(415, "Send the request as JSON");
		const raw = await limitedBody(given, MAX_ACCESS_BYTES, "The request is too large");
		let body;
		try {
			const parsed = JSON.parse(new TextDecoder().decode(raw));
			if (typeof parsed !== "object" || parsed === null) throw new Error("not an object");
			body = parsed;
		} catch {
			throw new RequestError(400, "The request is not valid JSON");
		}
		const email = emailOf(body.email);
		if (!email) throw new RequestError(400, INVALID_EMAIL);
		if (typeof body.check === "string" && body.check.trim() !== "") return jsonResponse(200, { ok: true });
		const at = now();
		if (!take(taken, visitorOf(given), at.getTime())) throw new RequestError(429, TOO_MANY);
		await deliver(env, accessMessage(email, pageOf(body.page), at));
		return jsonResponse(200, { ok: true });
	} catch (error) {
		if (error instanceof RequestError) return jsonResponse(error.status, { error: error.message });
		throw error;
	}
}
function accessHandler(options = {}) {
	const env = options.env ?? process.env;
	const now = options.now ?? (() => /* @__PURE__ */ new Date());
	const taken = {
		visitors: /* @__PURE__ */ new Map(),
		all: []
	};
	return { fetch: (given) => request(given, env, now, taken) };
}
// \0landing-function
var _landing_function_default = accessHandler();
export { _landing_function_default as default };
