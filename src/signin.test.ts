import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { SessionStore, sessionKey } from "./signin-store.js";
import { cookiesOf, isEmpty, looksLikeLoginPage, mappedHost, pageSession, postedSession, renewedBy, savedFrom, shownOrigin, signInProvider, signInWords, type ProductSession } from "./signin.js";

const SAVED: ProductSession = { origin: "http://localhost:3001", savedAt: "2026-11-30T10:00:00.000Z", cookies: { sid: "a" }, local: { theme: "dark" }, session: { "oidc.user:idp:spa": "old" } };

test("an address that asks an identity provider to sign someone in is told apart from any other address outside the product", () => {
  assert.equal(signInProvider("https://keycloak.example.com/realms/acme/protocol/openid-connect/auth?client_id=spa&redirect_uri=http%3A%2F%2Flocalhost%3A3001%2Fcallback&response_type=code"), "https://keycloak.example.com");
  assert.equal(signInProvider("https://idp.example.com/sso?SAMLRequest=abc"), "https://idp.example.com");
  assert.equal(signInProvider("https://login.example.com/"), "https://login.example.com");
  assert.equal(signInProvider("http://localhost:8080/oauth2/authorize"), "http://localhost:8080");
  assert.equal(signInProvider("https://github.com/acme/app"), null);
  assert.equal(signInProvider("https://docs.example.com/guides/authors"), null);
  assert.equal(signInProvider("mailto:someone@example.com"), null);
  assert.equal(signInProvider("not an address"), null);
});

test("a login page of the product is known by its address", () => {
  assert.equal(looksLikeLoginPage("http://localhost:3001/auth/login"), true);
  assert.equal(looksLikeLoginPage("/sign-in?next=%2F"), true);
  assert.equal(looksLikeLoginPage("http://localhost:3001/blog/login-flows-explained"), false);
  assert.equal(looksLikeLoginPage("http://localhost:3001/lockers"), false);
});

test("the sign-in is named by its provider, or by the product's own page when there is none", () => {
  assert.equal(signInWords({ provider: "https://idp.example.com", page: "/" }), "The product asked for a sign-in at https://idp.example.com");
  assert.equal(signInWords({ provider: null, page: "/auth/login" }), "The product asked for a sign-in on its page /auth/login");
});

test("the session a page sends is kept with the browser's cookies, without RECAPP's own", () => {
  assert.deepEqual(cookiesOf("a=1; recapp_key_4821=secret; b=x=y", /^recapp_/), { a: "1", b: "x=y" });
  const posted = postedSession({ local: { theme: "dark", __recapp_session: "x" }, session: { token: "t", __recapp_signin: "back" }, cookie: "seen=1" }, "http://localhost:3001", "sid=abc; recapp_key_4821=secret", /^recapp_/);
  assert.deepEqual(posted, { origin: "http://localhost:3001", cookies: { seen: "1", sid: "abc" }, local: { theme: "dark" }, session: { token: "t" }, update: false });
  assert.equal(postedSession({ local: { a: 1 }, session: {} }, "http://localhost:3001", undefined), null);
  assert.equal(postedSession({ local: {}, session: [] }, "http://localhost:3001", undefined), null);
  assert.equal(postedSession("text", "http://localhost:3001", undefined), null);
  assert.equal(isEmpty({ local: {}, session: {}, cookies: {} }), true);
  assert.equal(isEmpty({ local: {}, session: { token: "t" }, cookies: {} }), false);
});

test("a renewed token replaces the kept one, and nothing else of the page is added", () => {
  const posted = { origin: "http://127.0.0.1:5150", cookies: { other: "1" }, local: { theme: "dark", draft: "text" }, session: { "oidc.user:idp:spa": "new" }, update: true };
  const renewed = renewedBy(SAVED, posted, new Date("2026-11-30T10:05:00.000Z"));
  assert.deepEqual(renewed, { ...SAVED, savedAt: "2026-11-30T10:05:00.000Z", session: { "oidc.user:idp:spa": "new" } });
  assert.equal(renewedBy(SAVED, { ...posted, session: { "oidc.user:idp:spa": "old" } }), null);
  assert.equal(savedFrom(posted, new Date("2026-11-30T10:05:00.000Z")).origin, "http://127.0.0.1:5150");
  assert.deepEqual(pageSession(SAVED), { at: SAVED.savedAt, local: SAVED.local, session: SAVED.session });
  assert.equal(pageSession(null), null);
});

test("the show is recorded at the address the sign-in happened at, mapped onto where the product really runs", () => {
  assert.equal(shownOrigin(SAVED, "http://localhost:40123/"), "http://localhost:3001");
  assert.equal(shownOrigin(null, "http://localhost:40123/"), "http://localhost:40123");
  assert.equal(shownOrigin({ origin: "https://app.example.com" }, "http://localhost:40123/"), "http://localhost:40123");
  assert.equal(mappedHost("http://localhost:3001", "http://localhost:40123/"), "MAP localhost:3001 127.0.0.1:40123");
  assert.equal(mappedHost("http://claude-box:5150", "http://127.0.0.1:40123/"), "MAP claude-box:5150 127.0.0.1:40123");
  assert.equal(mappedHost("http://localhost:3001", "http://localhost:3001/"), null);
});

test("a sign-in is kept per project and address, in a file only the person can read", async () => {
  const dir = await mkdtemp(join(tmpdir(), "recapp-signin-"));
  try {
    const store = new SessionStore(join(dir, "signin"));
    const key = sessionKey("/home/me/app", "http://localhost:3001/");
    assert.equal(key, sessionKey("/home/me/app", "http://localhost:3001/lockers"));
    assert.notEqual(key, sessionKey("/home/me/other", "http://localhost:3001/"));
    assert.equal(await store.read(key), null);
    await store.write(key, SAVED);
    assert.deepEqual(await store.read(key), SAVED);
    assert.equal((await stat(join(dir, "signin", `${key}.json`))).mode & 0o777, 0o600);
    await store.remove(key);
    assert.equal(await store.read(key), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
