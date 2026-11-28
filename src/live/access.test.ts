import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { test } from "node:test";
import { Access } from "../access.js";
import { accessProblem } from "./access.js";

const KEY = "a".repeat(64);
const COOKIE = "recapp_key_4821";
const gate = new Access({ key: KEY, listenHost: "127.0.0.1", port: 4821, machineName: "claude-box" });

function request(headers: Record<string, string>, remoteAddress = "127.0.0.1"): IncomingMessage {
  return { headers, socket: { remoteAddress, localAddress: "127.0.0.1" } } as unknown as IncomingMessage;
}

test("this machine reaches the live page by any of its own names without the key", () => {
  for (const host of ["localhost:4821", "127.0.0.1:4821", "claude-box:4821", "CLAUDE-BOX:4821"]) {
    assert.equal(accessProblem(request({ host }), gate), null, host);
  }
});

test("a name RECAPP was not told about is refused, which stops a site that points its own name at this machine", () => {
  for (const host of ["attacker.example:4821", "localhost.attacker.example:4821", "10.0.0.5:4821", ""]) {
    assert.match(accessProblem(request({ host }), gate) ?? "", /does not answer for the address/, host);
  }
});

test("from another machine, or through a proxy, the live page needs the viewer key", () => {
  const forwarded = { host: "127.0.0.1:4821", "x-forwarded-for": "203.0.113.9" };
  assert.match(accessProblem(request(forwarded), gate) ?? "", /needs its viewer key/);
  assert.match(accessProblem(request({ host: "claude-box:4821" }, "100.64.0.7"), gate) ?? "", /needs its viewer key/);
  assert.equal(accessProblem(request({ ...forwarded, cookie: `${COOKIE}=${KEY}` }), gate), null);
  assert.equal(accessProblem(request({ host: "claude-box:4821", authorization: `Bearer ${KEY}` }, "100.64.0.7"), gate), null);
  assert.match(accessProblem(request({ ...forwarded, cookie: `${COOKIE}=${"b".repeat(64)}` }), gate) ?? "", /needs its viewer key/);
});

test("putting the live page to sleep stays on this machine, even with the key", () => {
  assert.equal(accessProblem(request({ host: "127.0.0.1:4821" }), gate, "this machine"), null);
  const remote = request({ host: "claude-box:4821", cookie: `${COOKIE}=${KEY}` }, "100.64.0.7");
  assert.equal(accessProblem(remote, gate), null);
  assert.match(accessProblem(remote, gate, "this machine") ?? "", /only available on the machine/);
});

test("a page served by RECAPP itself is let in, a page from another site or port is refused", () => {
  assert.equal(accessProblem(request({ host: "claude-box:4821", origin: "http://claude-box:4821" }), gate), null);
  for (const origin of ["http://elsewhere.example", "http://claude-box:3000", "null", ""]) {
    assert.match(accessProblem(request({ host: "claude-box:4821", origin }), gate) ?? "", /Cross-site/, origin);
    assert.match(accessProblem(request({ host: "claude-box:4821", origin }), gate, "this machine") ?? "", /Cross-site/, origin);
  }
});
