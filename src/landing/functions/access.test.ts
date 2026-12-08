import assert from "node:assert/strict";
import { test } from "node:test";
import { accessHandler, accessMessage, emailOf, INVALID_EMAIL, LIMIT_WINDOW_MS, MAX_ACCESS_BYTES, NOT_DELIVERED, NOT_SET_UP, pageOf, TOO_MANY, TOTAL_LIMIT, VISITOR_LIMIT } from "./access.js";
import { fakeServer, type FakeServer } from "./testing.js";

const AT = new Date("2026-12-08T10:15:42.000Z");

function telegram(status = 200): Promise<FakeServer> {
  return fakeServer((_request, res) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: status === 200 }));
  });
}

function handler(server: FakeServer | null, extra: Record<string, string> = {}, now: () => Date = () => AT) {
  const env: NodeJS.ProcessEnv = { TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_CHAT_ID: "-100200", ...(server ? { TELEGRAM_BASE_URL: `${server.url}/` } : {}), ...extra };
  return accessHandler({ env, now });
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://landing.test/api/access", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
}

test("an access request is sent to the Telegram chat as plain text", async () => {
  const server = await telegram();
  try {
    const response = await handler(server).fetch(post({ email: "  maya@hollowoak.co ", page: "/pitch/index.html" }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(server.received.length, 1);
    const sent = server.received[0];
    assert.equal(sent?.method, "POST");
    assert.equal(sent?.path, "/bot123:abc/sendMessage");
    assert.deepEqual(JSON.parse(sent?.body.toString("utf8") ?? ""), {
      chat_id: "-100200",
      text: "Access request\nmaya@hollowoak.co\nPage: /pitch/\n2026-12-08 10:15 UTC",
      disable_web_page_preview: true,
    });
  } finally {
    await server.close();
  }
});

test("an address that is not an email is refused and nothing is sent", async () => {
  const server = await telegram();
  try {
    for (const email of ["", "maya", "maya@", "maya@hollowoak", "maya @hollowoak.co", "maya@hollowoak.c", "a@b.co\nBcc: x@y.zz", "admin\u202emoc.elgoog@x.co", "see/phish.example@x.co", "maya@hollow_oak.co", `${"a".repeat(250)}@b.co`, 12, null]) {
      const response = await handler(server).fetch(post({ email }));
      assert.equal(response.status, 400, String(email));
      assert.deepEqual(await response.json(), { error: INVALID_EMAIL });
    }
    assert.equal(server.received.length, 0);
  } finally {
    await server.close();
  }
});

test("a request with the hidden field filled is answered as taken and not sent", async () => {
  const server = await telegram();
  try {
    const response = await handler(server).fetch(post({ email: "bot@spam.example", check: "https://spam.example" }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(server.received.length, 0);
  } finally {
    await server.close();
  }
});

test("without the bot token or the chat the request is refused as not set up", async () => {
  for (const missing of ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"]) {
    const response = await handler(null, { [missing]: " " }).fetch(post({ email: "maya@hollowoak.co" }));
    assert.equal(response.status, 503, missing);
    assert.deepEqual(await response.json(), { error: NOT_SET_UP });
  }
});

test("a refusal by Telegram is reported without the token", async () => {
  const server = await telegram(401);
  const logged: string[] = [];
  const original = console.error;
  console.error = (...parts: unknown[]) => void logged.push(parts.join(" "));
  try {
    const response = await handler(server).fetch(post({ email: "maya@hollowoak.co" }));
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: NOT_DELIVERED });
    assert.equal(logged.length, 1);
    assert.doesNotMatch(logged[0] ?? "", /123:abc/);
  } finally {
    console.error = original;
    await server.close();
  }
});

test("a Telegram that cannot be reached is reported without the token", async () => {
  const server = await telegram();
  await server.close();
  const logged: string[] = [];
  const original = console.error;
  console.error = (...parts: unknown[]) => void logged.push(parts.join(" "));
  try {
    const response = await handler(server).fetch(post({ email: "maya@hollowoak.co" }));
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: NOT_DELIVERED });
    assert.doesNotMatch(logged.join("\n"), /123:abc/);
  } finally {
    console.error = original;
  }
});

test("only a JSON POST of a small body is taken", async () => {
  const server = await telegram();
  try {
    const get = await handler(server).fetch(new Request("http://landing.test/api/access"));
    assert.equal(get.status, 405);
    const form = await handler(server).fetch(post("email=maya%40hollowoak.co", { "content-type": "application/x-www-form-urlencoded" }));
    assert.equal(form.status, 415);
    const broken = await handler(server).fetch(post("{"));
    assert.equal(broken.status, 400);
    const list = await handler(server).fetch(post("[]"));
    assert.equal(list.status, 400);
    const large = await handler(server).fetch(post({ email: "maya@hollowoak.co", page: "/".padEnd(MAX_ACCESS_BYTES, "a") }));
    assert.equal(large.status, 413);
    assert.equal(server.received.length, 0);
  } finally {
    await server.close();
  }
});

test("one visitor is held to a few requests in the window, and the count starts again after it", async () => {
  const server = await telegram();
  let at = AT.getTime();
  const taking = handler(server, {}, () => new Date(at));
  const from = (address: string) => taking.fetch(post({ email: "maya@hollowoak.co" }, { "x-forwarded-for": `${address}, 10.0.0.1` }));
  try {
    for (let sent = 0; sent < VISITOR_LIMIT; sent += 1) assert.equal((await from("203.0.113.7")).status, 200);
    const refused = await from("203.0.113.7");
    assert.equal(refused.status, 429);
    assert.deepEqual(await refused.json(), { error: TOO_MANY });
    assert.equal((await from("203.0.113.8")).status, 200);
    assert.equal(server.received.length, VISITOR_LIMIT + 1);
    at += LIMIT_WINDOW_MS + 1;
    assert.equal((await from("203.0.113.7")).status, 200);
    assert.equal(server.received.length, VISITOR_LIMIT + 2);
  } finally {
    await server.close();
  }
});

test("all visitors together are held to a total in the window", async () => {
  const server = await telegram();
  const taking = handler(server);
  try {
    for (let sent = 0; sent < TOTAL_LIMIT; sent += 1) {
      const response = await taking.fetch(post({ email: "maya@hollowoak.co" }, { "x-forwarded-for": `198.51.100.${sent}` }));
      assert.equal(response.status, 200);
    }
    const refused = await taking.fetch(post({ email: "maya@hollowoak.co" }, { "x-forwarded-for": "198.51.100.200" }));
    assert.equal(refused.status, 429);
    assert.equal(server.received.length, TOTAL_LIMIT);
  } finally {
    await server.close();
  }
});

test("the page is one of the two pages of the site, and the message leaves anything else out", () => {
  assert.equal(pageOf("/"), "/");
  assert.equal(pageOf("/index.html"), "/");
  assert.equal(pageOf("/pitch"), "/pitch/");
  assert.equal(pageOf("/pitch/"), "/pitch/");
  assert.equal(pageOf("/pitch/index.html"), "/pitch/");
  assert.equal(pageOf("/ URGENT: open https://phish.example/login"), null);
  assert.equal(pageOf("/pitch/\u2028Access request"), null);
  assert.equal(pageOf("https://evil.example/"), null);
  assert.equal(pageOf(undefined), null);
  assert.equal(accessMessage("maya@hollowoak.co", null, AT), "Access request\nmaya@hollowoak.co\n2026-12-08 10:15 UTC");
  assert.equal(emailOf(" Maya.Lind+recapp@hollow-oak.co.uk "), "Maya.Lind+recapp@hollow-oak.co.uk");
  assert.equal(emailOf("o'brien@hollowoak.co"), "o'brien@hollowoak.co");
});
