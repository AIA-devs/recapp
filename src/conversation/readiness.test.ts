import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { test } from "node:test";
import { Access } from "../access.js";
import { sampleSource } from "../player/testing.js";
import { CROSS_SITE, crossSite, DENIED, DENIED_FIELD, readinessOf, refusalOf } from "./readiness.js";

const source = sampleSource();
const ready = { status: "ready" as const, copyId: "copy-1", presentation: source.presentation, timeline: source.timeline };

test("a recap with a show and a copy is ready once its show is loaded", () => {
  assert.deepEqual(readinessOf(ready, true, false), { ready: true });
  assert.deepEqual(readinessOf({ ...ready, status: "preparing" }, true, false), { ready: true });
  assert.deepEqual(readinessOf(ready, false, false), { ready: false, reason: "The show is loading." });
});

test("a recap without a show is not ready, and says whether it is still coming", () => {
  assert.deepEqual(readinessOf({ ...ready, status: "preparing", presentation: null, timeline: null }, false, false), { ready: false, reason: "You can ask once the show is ready." });
  assert.deepEqual(readinessOf({ ...ready, status: "failed", timeline: null }, false, false), {
    ready: false,
    reason: "This recap could not be prepared, so there is no show to ask about.",
  });
  assert.deepEqual(readinessOf({ ...ready, timeline: { ...source.timeline, segments: [] } }, true, false), { ready: false, reason: "You can ask once the show is ready." });
});

test("a recap with no copy of the thread cannot take questions", () => {
  assert.deepEqual(readinessOf({ ...ready, copyId: null }, true, false), { ready: false, reason: "This recap has no copy of the thread to answer questions." });
});

test("a page RECAPP refused cannot ask, whatever the recap", () => {
  assert.deepEqual(readinessOf(ready, true, true), { ready: false, reason: DENIED_FIELD });
});

test("says why a question was refused, in the server's words when it gave them", () => {
  assert.equal(refusalOf(429, "8 questions are already waiting."), "8 questions are already waiting.");
  assert.equal(refusalOf(429, undefined), "Too many questions are waiting. Ask again when one of them is answered.");
  assert.equal(refusalOf(409, "The recap is still being prepared."), "The recap is still being prepared.");
  assert.equal(refusalOf(409, "  "), "The recap is not ready for questions yet.");
  assert.equal(refusalOf(403, "From another machine, RECAPP needs its viewer key."), DENIED);
  assert.equal(refusalOf(404, "No such recap"), "This recap is no longer kept by RECAPP.");
  assert.equal(refusalOf(500, "disk full"), "RECAPP could not take the question: disk full");
  assert.equal(refusalOf(502, null), "RECAPP could not take the question.");
  assert.equal(refusalOf(400, 'The question needs a "text"'), 'The question needs a "text"');
  assert.equal(refusalOf(418, 42), "RECAPP refused the question (418).");
});

test("tells a cross-site refusal from a missing key or an unknown address, in the server's own words", () => {
  const access = new Access({ key: "b".repeat(64), listenHost: "127.0.0.1", port: 4821, machineName: "box", publicUrl: null });
  const message = (verdict: ReturnType<Access["check"]>) => (verdict.allowed ? "" : verdict.message);
  const request = (headers: Record<string, string>, remoteAddress: string) => ({ headers, method: "POST", url: "/", socket: { remoteAddress, localAddress: "127.0.0.1" } }) as unknown as IncomingMessage;
  const missingKey = message(access.check(request({ host: "box:4821" }, "100.90.1.2")));
  const unknownHost = message(access.check(request({ host: "rebound.example" }, "127.0.0.1")));
  const otherSite = message(access.localOnly(request({ host: "localhost:4821", origin: "http://evil.example" }, "127.0.0.1")));
  assert.notEqual(missingKey, "");
  assert.notEqual(unknownHost, "");
  assert.notEqual(otherSite, "");
  assert.equal(crossSite(missingKey), false);
  assert.equal(crossSite(unknownHost), false);
  assert.equal(crossSite(otherSite), true);
  assert.equal(crossSite(undefined), false);
  assert.equal(refusalOf(403, otherSite), CROSS_SITE);
  assert.equal(refusalOf(403, missingKey), DENIED);
  assert.equal(refusalOf(403, unknownHost), DENIED);
});
