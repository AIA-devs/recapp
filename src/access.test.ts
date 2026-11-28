import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer, get, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Access, fromThisMachine, hostName, KEY_COOKIE, KEY_FILE, loadKey } from "./access.js";

const KEY = "a".repeat(64);
const roots: string[] = [];
const servers: Server[] = [];
after(async () => {
  servers.forEach((server) => server.close());
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

function request(headers: Record<string, string>, remoteAddress: string, localAddress = "127.0.0.1"): IncomingMessage {
  return { headers, socket: { remoteAddress, localAddress } } as unknown as IncomingMessage;
}

const access = new Access({ key: KEY, listenHost: "0.0.0.0", machineName: "Claude-Box", publicUrl: null });

test("answers only for the names the process knows", () => {
  for (const host of ["localhost:4821", "127.0.0.1:4821", "[::1]:4821", "claude-box:4821", "CLAUDE-BOX", "localhost.", "localhost"]) {
    assert.equal(access.knownHost(host), true, host);
  }
  for (const host of [undefined, "", "evil.example:4821", "127.0.0.1.nip.io", "localhost.evil.example", "claude-box.evil.example", "100.111.31.16:4821", "user@localhost", "localhost/x"]) {
    assert.equal(access.knownHost(host), false, String(host));
  }
  const listening = new Access({ key: KEY, listenHost: "100.111.31.16", machineName: "box", publicUrl: "https://recapp.example.com/base" });
  assert.equal(listening.knownHost("100.111.31.16:4821"), true);
  assert.equal(listening.knownHost("recapp.example.com"), true);
  assert.equal(new Access({ key: KEY, listenHost: "fd7a::1", machineName: "box" }).knownHost("[fd7a::1]:4821"), true);
  assert.equal(hostName("[::1]:4821"), "[::1]");
});

test("lets this machine in without the key, and asks another for it", () => {
  assert.deepEqual(access.check(request({ host: "localhost:4821" }, "127.0.0.1")), { allowed: true });
  assert.deepEqual(access.check(request({ host: "localhost:4821" }, "::ffff:127.0.0.1")), { allowed: true });
  assert.deepEqual(access.check(request({ host: "claude-box:4821" }, "100.111.31.16", "100.111.31.16")), { allowed: true });

  const remote = access.check(request({ host: "claude-box:4821" }, "100.90.1.2", "100.111.31.16"));
  assert.equal(remote.allowed, false);
  assert.equal(!remote.allowed && remote.status, 403);
  assert.match(!remote.allowed ? remote.message : "", /needs its viewer key\. Open the link that recapp start printed/);

  assert.deepEqual(access.check(request({ host: "claude-box:4821", cookie: `theme=dark; ${KEY_COOKIE}=${KEY}` }, "100.90.1.2")), { allowed: true });
  assert.deepEqual(access.check(request({ host: "claude-box:4821", authorization: `Bearer ${KEY}` }, "100.90.1.2")), { allowed: true });
  assert.equal(access.check(request({ host: "claude-box:4821", cookie: `${KEY_COOKIE}=${"b".repeat(64)}` }, "100.90.1.2")).allowed, false);
  assert.equal(access.check(request({ host: "claude-box:4821", authorization: `Bearer ${KEY}x` }, "100.90.1.2")).allowed, false);
  assert.deepEqual(access.check(request({ host: "claude-box:4821" }, "100.90.1.2"), false), { allowed: true });

  const rebound = access.check(request({ host: "evil.example" }, "127.0.0.1"));
  assert.equal(rebound.allowed, false);
  assert.match(!rebound.allowed ? rebound.message : "", /does not answer for the address "evil\.example"/);
  assert.equal(access.check(request({ host: "evil.example", cookie: `${KEY_COOKIE}=${KEY}` }, "100.90.1.2"), false).allowed, false);
});

test("asks for the key when the public address is used, even through a proxy on this machine", () => {
  const proxied = new Access({ key: KEY, listenHost: "127.0.0.1", machineName: "box", publicUrl: "https://recapp.example.com" });
  assert.equal(proxied.check(request({ host: "recapp.example.com" }, "127.0.0.1")).allowed, false);
  assert.equal(proxied.check(request({ host: "recapp.example.com", cookie: `${KEY_COOKIE}=${KEY}` }, "127.0.0.1")).allowed, true);
  assert.equal(proxied.check(request({ host: "localhost:4821" }, "127.0.0.1")).allowed, true);
  assert.match(proxied.admit(new URL(`https://recapp.example.com/r/abcd1234?k=${KEY}`))?.cookie ?? "", /; Secure$/);
});

test("knows which connections come from this machine", () => {
  assert.equal(fromThisMachine({ remoteAddress: "127.0.0.1" }), true);
  assert.equal(fromThisMachine({ remoteAddress: "127.4.5.6" }), true);
  assert.equal(fromThisMachine({ remoteAddress: "::1" }), true);
  assert.equal(fromThisMachine({ remoteAddress: "::ffff:127.0.0.1" }), true);
  assert.equal(fromThisMachine({ remoteAddress: "100.111.31.16", localAddress: "100.111.31.16" }), true);
  assert.equal(fromThisMachine({ remoteAddress: "100.90.1.2", localAddress: "100.111.31.16" }), false);
  assert.equal(fromThisMachine({ remoteAddress: "::ffff:10.0.0.2", localAddress: "::ffff:10.0.0.1" }), false);
  assert.equal(fromThisMachine({}), false);
});

test("turns the key in a link into a cookie and drops it from the address", () => {
  const link = access.link("http://claude-box:4821/r/abcd1234");
  assert.equal(link, `http://claude-box:4821/r/abcd1234?k=${KEY}`);
  const admitted = access.admit(new URL(`http://claude-box:4821/r/abcd1234?t=5&k=${KEY}`));
  assert.deepEqual(admitted, {
    location: "/r/abcd1234?t=5",
    cookie: `${KEY_COOKIE}=${KEY}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`,
  });
  assert.equal(access.admit(new URL(`http://claude-box:4821/r/abcd1234?k=${"b".repeat(64)}`)), null);
  assert.equal(access.admit(new URL("http://claude-box:4821/r/abcd1234")), null);
});

test("makes the viewer key once and keeps it private", async () => {
  const home = await mkdtemp(join(tmpdir(), "recapp-access-"));
  roots.push(home);
  const first = await loadKey(home);
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(await loadKey(home), first);
  assert.equal((await stat(join(home, KEY_FILE))).mode & 0o777, 0o600);
  const [a, b] = await Promise.all([loadKey(join(home, "fresh")), loadKey(join(home, "fresh"))]);
  assert.equal(a, b);
  await writeFile(join(home, KEY_FILE), "broken");
  const replaced = await loadKey(home);
  assert.notEqual(replaced, first);
  assert.equal((await readFile(join(home, KEY_FILE), "utf8")).trim(), replaced);
});

test("can guard any server's requests the same way", async () => {
  const server = createServer((req, res) => {
    const verdict = access.check(req);
    res.writeHead(verdict.allowed ? 200 : verdict.status);
    res.end(verdict.allowed ? "ok" : verdict.message);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  const status = (host: string) =>
    new Promise<number>((resolve, reject) => {
      get({ host: "127.0.0.1", port, path: "/api/recaps", headers: { host } }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      }).on("error", reject);
    });
  assert.equal(await status(`127.0.0.1:${port}`), 200);
  assert.equal(await status(`localhost:${port}`), 200);
  assert.equal(await status("evil.example"), 403);
});
