import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { test } from "node:test";
import { insideProduct, mayOpenStream, sameSite } from "./access.js";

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

const PRODUCT = "http://localhost:4000";

test("paths of the product are opened on the product", () => {
  assert.equal(insideProduct("/", PRODUCT), "http://localhost:4000/");
  assert.equal(insideProduct("", PRODUCT), "http://localhost:4000/");
  assert.equal(insideProduct("/ideas?sort=top#first", PRODUCT), "http://localhost:4000/ideas?sort=top#first");
  assert.equal(insideProduct("settings", "http://localhost:4000/app/"), "http://localhost:4000/app/settings");
  assert.equal(insideProduct("http://localhost:4000/about", PRODUCT), "http://localhost:4000/about");
  assert.equal(insideProduct("/../../etc", PRODUCT), "http://localhost:4000/etc");
});

test("another host, port or scheme is refused, however it is written", () => {
  for (const value of [
    "http://127.0.0.1:4000/",
    "http://localhost:4821/api/shutdown",
    "http://localhost/",
    "https://localhost:4000/",
    "http://example.com/",
    "//127.0.0.1:1234/",
    "/\\127.0.0.1:1234/",
    "\\\\127.0.0.1:1234/",
    "/\t/127.0.0.1:1234/",
    " //127.0.0.1:1234/",
    "http:\\\\127.0.0.1:1234",
    "http://localhost:4000@127.0.0.1:1234/",
    "http://localhost:4000.example.com/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:text/html,hello",
    "about:blank",
    "view-source:http://localhost:4000/",
    "http://[::1]:4000/",
  ]) {
    assert.throws(() => insideProduct(value, PRODUCT), /only opens addresses of the product at http:\/\/localhost:4000/, value);
  }
});

test("an address that cannot be read is refused", () => {
  assert.throws(() => insideProduct("http://", PRODUCT), /only opens addresses of the product/);
});
