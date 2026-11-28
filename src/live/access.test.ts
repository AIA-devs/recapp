import assert from "node:assert/strict";
import type { IncomingMessage } from "node:http";
import { test } from "node:test";
import { accessProblem, knownHosts } from "./access.js";

function request(headers: Record<string, string>): IncomingMessage {
  return { headers } as unknown as IncomingMessage;
}

const known = knownHosts({}, "claude-box");

test("the machine's own names are known, with any port", () => {
  for (const host of ["localhost:4821", "127.0.0.1:4821", "[::1]:4821", "claude-box:4821", "CLAUDE-BOX:4821", "localhost"]) {
    assert.equal(accessProblem(request({ host }), known), null, host);
  }
});

test("a name RECAPP was not told about is refused, which stops a site that points its own name at this machine", () => {
  for (const host of ["attacker.example:4821", "localhost.attacker.example:4821", "127.0.0.1.attacker.example", "10.0.0.5:4821", "0.0.0.0:4821", ""]) {
    assert.match(accessProblem(request({ host }), known) ?? "", /does not answer to this address/, host);
  }
  assert.match(accessProblem(request({}), known) ?? "", /does not answer to this address/);
  assert.match(accessProblem(request({ host: "attacker.example:4821", origin: "http://attacker.example:4821" }), known) ?? "", /does not answer to this address/);
});

test("the configured public address and listening address are known", () => {
  const configured = knownHosts({ RECAPP_PUBLIC_URL: "https://recapp.team.example:8443/", RECAPP_HOST: "100.64.0.7" }, "claude-box");
  assert.equal(accessProblem(request({ host: "recapp.team.example:8443" }), configured), null);
  assert.equal(accessProblem(request({ host: "100.64.0.7:4821" }), configured), null);
  assert.match(accessProblem(request({ host: "other.team.example" }), configured) ?? "", /does not answer/);
});

test("listening on every address adds no name", () => {
  for (const host of ["0.0.0.0", "::"]) {
    const wide = knownHosts({ RECAPP_HOST: host }, "claude-box");
    assert.deepEqual([...wide].sort(), ["127.0.0.1", "[::1]", "claude-box", "localhost"]);
  }
  assert.ok(knownHosts({ RECAPP_HOST: "fd7a::1" }, "claude-box").has("[fd7a::1]"));
});

test("a request without an Origin is not from a web page and is let in", () => {
  assert.equal(accessProblem(request({ host: "claude-box:4821" }), known), null);
});

test("a page served by RECAPP itself is let in", () => {
  assert.equal(accessProblem(request({ host: "claude-box:4821", origin: "http://claude-box:4821" }), known), null);
  assert.equal(accessProblem(request({ host: "localhost:4821", origin: "http://localhost:4821" }), known), null);
});

test("a page from another site or port, or with a broken Origin, is refused", () => {
  for (const origin of ["http://elsewhere.example", "http://claude-box:3000", "http://localhost:4821", "null", ""]) {
    assert.match(accessProblem(request({ host: "claude-box:4821", origin }), known) ?? "", /Cross-site/, origin);
  }
});
