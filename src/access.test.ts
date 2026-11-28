import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer, request as httpRequest, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Access, FORWARDING_HEADERS, forwarded, fromThisMachine, hostName, KEY_FILE, loadKey, ownOrigin } from "./access.js";

const KEY = "a".repeat(64);
const COOKIE = "recapp_key_4821";
const roots: string[] = [];
const servers: Server[] = [];
after(async () => {
  servers.forEach((server) => server.close());
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

function request(headers: Record<string, string>, remoteAddress: string, localAddress = "127.0.0.1", method = "GET", url = "/"): IncomingMessage {
  return { headers, method, url, socket: { remoteAddress, localAddress } } as unknown as IncomingMessage;
}

const access = new Access({ key: KEY, listenHost: "0.0.0.0", port: 4821, machineName: "Claude-Box", publicUrl: null });

test("answers only for the names the process knows", () => {
  for (const host of ["localhost:4821", "127.0.0.1:4821", "[::1]:4821", "claude-box:4821", "CLAUDE-BOX", "localhost.", "localhost"]) {
    assert.equal(access.knownHost(host), true, host);
  }
  for (const host of [undefined, "", "evil.example:4821", "127.0.0.1.nip.io", "localhost.evil.example", "claude-box.evil.example", "100.111.31.16:4821", "user@localhost", "localhost/x"]) {
    assert.equal(access.knownHost(host), false, String(host));
  }
  const listening = new Access({ key: KEY, listenHost: "100.111.31.16", port: 4821, machineName: "box", publicUrl: "https://recapp.example.com/base" });
  assert.equal(listening.knownHost("100.111.31.16:4821"), true);
  assert.equal(listening.knownHost("recapp.example.com"), true);
  assert.equal(new Access({ key: KEY, listenHost: "fd7a::1", port: 4821, machineName: "box" }).knownHost("[fd7a::1]:4821"), true);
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

  assert.deepEqual(access.check(request({ host: "claude-box:4821", cookie: `theme=dark; ${COOKIE}=${KEY}` }, "100.90.1.2")), { allowed: true });
  assert.deepEqual(access.check(request({ host: "claude-box:4821", authorization: `Bearer ${KEY}` }, "100.90.1.2")), { allowed: true });
  assert.equal(access.check(request({ host: "claude-box:4821", cookie: `${COOKIE}=${"b".repeat(64)}` }, "100.90.1.2")).allowed, false);
  assert.equal(access.check(request({ host: "claude-box:4821", cookie: `recapp_key_4822=${KEY}` }, "100.90.1.2")).allowed, false);
  assert.equal(access.check(request({ host: "claude-box:4821", authorization: `Bearer ${KEY}x` }, "100.90.1.2")).allowed, false);
  assert.deepEqual(access.check(request({ host: "claude-box:4821" }, "100.90.1.2"), false), { allowed: true });

  const rebound = access.check(request({ host: "evil.example" }, "127.0.0.1"));
  assert.equal(rebound.allowed, false);
  assert.match(!rebound.allowed ? rebound.message : "", /does not answer for the address "evil\.example"/);
  assert.equal(access.check(request({ host: "evil.example", cookie: `${COOKIE}=${KEY}` }, "100.90.1.2"), false).allowed, false);
});

test("accepts the key among several cookies of the same name, so another server cannot lock the viewer out", () => {
  const shadowed = `${COOKIE}=${"c".repeat(64)}; ${COOKIE}=${KEY}`;
  assert.deepEqual(access.check(request({ host: "claude-box:4821", cookie: shadowed }, "100.90.1.2")), { allowed: true });
  assert.equal(access.cookieName, COOKIE);
  assert.equal(new Access({ key: KEY, listenHost: "127.0.0.1", port: 4900, machineName: "box" }).cookieName, "recapp_key_4900");
});

test("decides in one place what comes from this machine", () => {
  assert.equal(access.local(request({ host: "localhost:4821" }, "127.0.0.1")), true);
  assert.equal(access.local(request({ host: "claude-box:4821" }, "100.111.31.16", "100.111.31.16")), true);
  assert.equal(access.local(request({ host: "claude-box:4821" }, "100.90.1.2", "100.111.31.16")), false);
  for (const header of FORWARDING_HEADERS) {
    const proxied = request({ host: "127.0.0.1:4821", [header]: "203.0.113.9" }, "127.0.0.1");
    assert.equal(forwarded(proxied), true, header);
    assert.equal(access.local(proxied), false, header);
    assert.equal(access.check(proxied).allowed, false, header);
    assert.equal(access.check({ ...proxied, headers: { ...proxied.headers, cookie: `${COOKIE}=${KEY}` } } as IncomingMessage).allowed, true, header);
  }
  const proxied = new Access({ key: KEY, listenHost: "127.0.0.1", port: 4821, machineName: "box", publicUrl: "https://recapp.example.com" });
  assert.equal(proxied.local(request({ host: "recapp.example.com" }, "127.0.0.1")), false);
  assert.equal(proxied.check(request({ host: "recapp.example.com" }, "127.0.0.1")).allowed, false);
  assert.equal(proxied.check(request({ host: "recapp.example.com", cookie: `${COOKIE}=${KEY}` }, "127.0.0.1")).allowed, true);
  assert.equal(proxied.check(request({ host: "localhost:4821" }, "127.0.0.1")).allowed, true);
  assert.match(proxied.admission(new URL(`https://recapp.example.com/r/abcd1234?k=${KEY}`))?.cookie ?? "", /; Secure$/);
});

test("keeps starting and stopping to this machine, whatever key a request carries", () => {
  assert.deepEqual(access.localOnly(request({ host: "localhost:4821" }, "127.0.0.1")), { allowed: true });
  const refused = (req: IncomingMessage) => {
    const verdict = access.localOnly(req);
    return verdict.allowed ? "allowed" : verdict.message;
  };
  assert.match(refused(request({ host: "claude-box:4821", cookie: `${COOKIE}=${KEY}` }, "100.90.1.2")), /only available on the machine RECAPP runs on/);
  assert.match(refused(request({ host: "localhost:4821", "x-forwarded-for": "203.0.113.9", authorization: `Bearer ${KEY}` }, "127.0.0.1")), /only available on the machine/);
  assert.match(refused(request({ host: "localhost:4821", via: "1.1 nginx" }, "127.0.0.1")), /only available on the machine/);
  assert.match(refused(request({ host: "evil.example" }, "127.0.0.1")), /does not answer for the address/);
  assert.match(refused(request({ host: "localhost:4821", origin: "http://evil.example" }, "127.0.0.1")), /Cross-site requests are not accepted/);
  assert.equal(refused(request({ host: "localhost:4821", origin: "http://localhost:4821" }, "127.0.0.1")), "allowed");
  const proxied = new Access({ key: KEY, listenHost: "127.0.0.1", port: 4821, machineName: "box", publicUrl: "https://recapp.example.com" });
  assert.equal(proxied.localOnly(request({ host: "recapp.example.com", cookie: `${COOKIE}=${KEY}` }, "127.0.0.1")).allowed, false);
});

test("refuses a page from anywhere but RECAPP's own address, whatever key it carries", () => {
  const cookie = `${COOKIE}=${KEY}`;
  const refused = (headers: Record<string, string>, remoteAddress = "100.90.1.2", needsKey = true) => {
    const verdict = access.check(request(headers, remoteAddress, "100.111.31.16"), needsKey);
    return verdict.allowed ? "allowed" : verdict.message;
  };
  assert.equal(refused({ host: "claude-box:4821", cookie }), "allowed");
  assert.equal(refused({ host: "claude-box:4821", cookie, origin: "http://claude-box:4821" }), "allowed");
  assert.equal(refused({ host: "Claude-Box:4821", cookie, origin: "http://claude-box:4821" }), "allowed");
  assert.match(refused({ host: "claude-box:4821", cookie, origin: "http://claude-box:39001" }), /Cross-site/);
  assert.match(refused({ host: "claude-box:4821", cookie, origin: "http://claude-box" }), /Cross-site/);
  assert.match(refused({ host: "claude-box:4821", cookie, origin: "https://claude-box:4821.evil.example" }), /Cross-site/);
  assert.match(refused({ host: "claude-box:4821", cookie, origin: "http://evil.example" }), /Cross-site/);
  assert.match(refused({ host: "claude-box:4821", cookie, origin: "null" }), /Cross-site/);
  assert.match(refused({ host: "claude-box:4821", authorization: `Bearer ${KEY}`, origin: "http://claude-box:39001" }), /Cross-site/);
  assert.match(refused({ host: "localhost:4821", origin: "http://localhost:39001" }, "127.0.0.1"), /Cross-site/);
  assert.match(refused({ host: "localhost:4821", origin: "http://localhost:39001" }, "127.0.0.1", false), /Cross-site/);
  assert.equal(refused({ host: "localhost:4821", origin: "http://localhost:4821" }, "127.0.0.1"), "allowed");
});

test("refuses a request for data that a browser marks as coming from another page, and lets a link to a page through", () => {
  const cookie = `${COOKIE}=${KEY}`;
  const verdict = (site: string, needsKey: boolean) => access.check(request({ host: "localhost:4821", cookie, "sec-fetch-site": site }, "127.0.0.1"), needsKey).allowed;
  assert.equal(verdict("same-origin", true), true);
  assert.equal(verdict("none", true), true);
  assert.equal(verdict("same-site", true), false);
  assert.equal(verdict("cross-site", true), false);
  assert.equal(verdict("cross-site", false), true);
  assert.equal(verdict("same-site", false), true);
});

test("lets a viewer reach the product's own port from RECAPP's page, and nobody without the key", () => {
  const cookie = `${COOKIE}=${KEY}`;
  const framed = { host: "claude-box:39001", cookie, "sec-fetch-site": "same-site", "sec-fetch-dest": "iframe" };
  assert.deepEqual(access.viewer(request(framed, "100.90.1.2", "100.111.31.16")), { allowed: true });
  assert.equal(access.check(request(framed, "100.90.1.2", "100.111.31.16")).allowed, false);
  assert.equal(access.viewer(request({ host: "claude-box:39001" }, "100.90.1.2", "100.111.31.16")).allowed, false);
  assert.equal(access.viewer(request({ host: "localhost:39001" }, "127.0.0.1")).allowed, true);
  assert.equal(access.viewer(request({ host: "evil.example:39001", cookie }, "100.90.1.2", "100.111.31.16")).allowed, false);
});

test("takes a request's origin for its own only when it names the very address the request was sent to", () => {
  assert.equal(ownOrigin({ headers: { host: "claude-box:4821" } }), true);
  assert.equal(ownOrigin({ headers: { host: "claude-box:4821", origin: "http://claude-box:4821" } }), true);
  assert.equal(ownOrigin({ headers: { host: "recapp.example.com", origin: "https://recapp.example.com" } }), true);
  assert.equal(ownOrigin({ headers: { host: "claude-box:4821", origin: "http://claude-box:4822" } }), false);
  assert.equal(ownOrigin({ headers: { origin: "http://claude-box:4821" } }), false);
  assert.equal(ownOrigin({ headers: { host: "claude-box:4821", origin: "not an origin" } }), false);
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
  assert.deepEqual(access.admission(new URL(`http://claude-box:4821/r/abcd1234?t=5&k=${KEY}`)), {
    location: "/r/abcd1234?t=5",
    cookie: `${COOKIE}=${KEY}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`,
  });
  assert.equal(access.admission(new URL(`http://claude-box:4821/?k=${KEY}`))?.location, "/");
  assert.equal(access.admission(new URL(`http://claude-box:4821/r/abcd1234?k=${KEY}&debug=narration`))?.location, "/r/abcd1234?debug=narration");
  assert.equal(access.admission(new URL(`http://claude-box:4821/r/abcd1234?k=${"b".repeat(64)}`)), null);
  assert.equal(access.admission(new URL("http://claude-box:4821/r/abcd1234")), null);
  assert.equal(access.admission(new URL(`http://claude-box:4821/api/recaps?k=${KEY}`)), null);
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
  await chmod(join(home, KEY_FILE), 0o644);
  const replaced = await loadKey(home);
  assert.notEqual(replaced, first);
  assert.equal((await readFile(join(home, KEY_FILE), "utf8")).trim(), replaced);
  assert.equal((await stat(join(home, KEY_FILE))).mode & 0o777, 0o600);
  await chmod(join(home, KEY_FILE), 0o644);
  assert.equal(await loadKey(home), replaced);
  assert.equal((await stat(join(home, KEY_FILE))).mode & 0o777, 0o600);
});

test("guards a real server with only the request, and turns a key link into a cookie in one call", async () => {
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://recapp.local").pathname;
    const verdict = access.check(req, path.startsWith("/api/"));
    if (!verdict.allowed) {
      res.writeHead(verdict.status);
      res.end(verdict.message);
      return;
    }
    if (access.admit(req, res)) return;
    res.writeHead(200);
    res.end("ok");
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  const send = (path: string, headers: Record<string, string>) =>
    new Promise<{ status: number; headers: IncomingMessage["headers"] }>((resolve, reject) => {
      httpRequest({ host: "127.0.0.1", port, path, headers }, (res) => {
        res.resume();
        resolve({ status: res.statusCode ?? 0, headers: res.headers });
      })
        .on("error", reject)
        .end();
    });
  assert.equal((await send("/api/recaps", { host: `127.0.0.1:${port}` })).status, 200);
  assert.equal((await send("/api/recaps", { host: "evil.example" })).status, 403);
  assert.equal((await send("/api/recaps", { host: `127.0.0.1:${port}`, "x-forwarded-for": "203.0.113.9" })).status, 403);
  const admitted = await send(`/r/abcd1234?k=${KEY}`, { host: `127.0.0.1:${port}`, "x-forwarded-for": "203.0.113.9" });
  assert.equal(admitted.status, 303);
  assert.equal(admitted.headers.location, "/r/abcd1234");
  assert.match(String(admitted.headers["set-cookie"]), new RegExp(`^${COOKIE}=${KEY}; Path=/; HttpOnly; SameSite=Strict`));
  assert.equal((await send("/api/recaps", { host: `127.0.0.1:${port}`, "x-forwarded-for": "203.0.113.9", cookie: `${COOKIE}=${KEY}` })).status, 200);
  assert.equal((await send("/r/abcd1234", { host: `127.0.0.1:${port}` })).status, 200);
});
