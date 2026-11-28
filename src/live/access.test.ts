import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { test } from "node:test";
import { mayOpenStream, sameSite } from "./access.js";

function request(headers: Record<string, string>): IncomingMessage {
  return { headers } as unknown as IncomingMessage;
}

test("a request without an Origin is not from a web page and is let in", () => {
  assert.equal(sameSite(request({ host: "claude-box:4821" })), true);
  assert.equal(mayOpenStream(request({ host: "claude-box:4821" })), true);
});

test("a page served by RECAPP itself may connect", () => {
  assert.equal(mayOpenStream(request({ host: "claude-box:4821", origin: "http://claude-box:4821" })), true);
  assert.equal(mayOpenStream(request({ host: "localhost:4821", origin: "http://localhost:4821" })), true);
});

test("a page from another site, port or with a broken Origin may not", () => {
  assert.equal(mayOpenStream(request({ host: "claude-box:4821", origin: "http://elsewhere.example" })), false);
  assert.equal(mayOpenStream(request({ host: "claude-box:4821", origin: "http://claude-box:3000" })), false);
  assert.equal(mayOpenStream(request({ host: "claude-box:4821", origin: "null" })), false);
  assert.equal(mayOpenStream(request({ host: "claude-box:4821", origin: "" })), false);
  assert.equal(sameSite(request({ origin: "http://claude-box:4821" })), false);
});
