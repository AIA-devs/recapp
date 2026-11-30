import assert from "node:assert/strict";
import { test } from "node:test";
import { needFromPage, needFromRecording, NO_SIGN_IN, signedInSince, signInAddress, signInNotice, type SignInState } from "./signin.js";

const state = (change: Partial<SignInState>): SignInState => ({ ...NO_SIGN_IN, ...change });

test("nothing is said about a sign-in when the product never asked for one", () => {
  assert.equal(signInNotice(NO_SIGN_IN), null);
  assert.equal(needFromRecording(null), null);
  assert.equal(needFromPage("https://github.com/acme/app"), null);
});

test("a show recorded in front of a sign-in says so and offers to sign in", () => {
  const notice = signInNotice(state({ need: needFromRecording({ provider: "https://idp.example.com", page: "/auth/login" }) }));
  assert.match(notice?.text ?? "", /asks for a sign-in at https:\/\/idp\.example\.com, so the show was recorded without the pages behind it/);
  assert.deepEqual([notice?.action, notice?.label, notice?.dismissable], ["sign-in", "Sign in", true]);
  const own = signInNotice(state({ need: needFromRecording({ provider: null, page: "/login" }) }));
  assert.match(own?.text ?? "", /^The product asks for a sign-in, so the show was recorded/);
});

test("a live page that went to the identity provider says why it cannot be shown", () => {
  const need = needFromPage("https://idp.example.com/auth?client_id=spa&redirect_uri=x");
  assert.deepEqual(need, { provider: "https://idp.example.com", page: null, from: "page" });
  assert.match(signInNotice(state({ need }))?.text ?? "", /went to https:\/\/idp\.example\.com to sign you in, and that page cannot be shown inside the recap/);
  assert.equal(signInNotice(state({ need, hidden: true })), null);
});

test("while the person signs in, the notice says where and names an address the provider may refuse", () => {
  const own = signInNotice(state({ phase: "waiting", address: "http://localhost:3001", own: true }));
  assert.equal(own?.text, "Sign in in the window that opened. This page goes on by itself when you are back in the product.");
  assert.deepEqual([own?.action, own?.label], ["done", "I have signed in"]);
  const other = signInNotice(state({ phase: "waiting", address: "http://localhost:5150", own: false }));
  assert.match(other?.text ?? "", /The product is at http:\/\/localhost:5150 there, so the identity provider has to accept that address\.$/);
  assert.equal(signInNotice(state({ phase: "opening" }))?.busy, true);
  assert.match(signInNotice(state({ phase: "recording" }))?.text ?? "", /records the show again, signed in/);
  assert.deepEqual([signInNotice(state({ phase: "failed", error: "Pop-ups are blocked." }))?.text, signInNotice(state({ phase: "failed", error: "x" }))?.action], ["Pop-ups are blocked.", "sign-in"]);
});

test("a sign-in counts once RECAPP holds a session newer than the one before", () => {
  assert.equal(signedInSince(null, null), false);
  assert.equal(signedInSince(null, { at: "2026-11-30T10:00:00.000Z" }), true);
  assert.equal(signedInSince("2026-11-30T10:00:00.000Z", { at: "2026-11-30T10:00:00.000Z" }), false);
  assert.equal(signedInSince("2026-11-30T10:00:00.000Z", { at: "2026-11-30T10:04:00.000Z" }), true);
});

test("the window for the sign-in opens the product where the frame was", () => {
  assert.equal(signInAddress("http://localhost:3001", "/auth/login?next=%2F", "__recapp_signin"), "http://localhost:3001/auth/login?next=%2F&__recapp_signin=1");
  assert.equal(signInAddress("http://localhost:3001", null, "__recapp_signin"), "http://localhost:3001/?__recapp_signin=1");
});
