import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { embedOrigins, pageFramers, PUBLIC_URL_FILE, publicBaseUrl, resolvePublicUrl } from "./config.js";

test("the origins allowed to frame the player are read as a list and nothing is added without them", () => {
  assert.deepEqual(embedOrigins(undefined), []);
  assert.deepEqual(embedOrigins(""), []);
  assert.deepEqual(embedOrigins(" http://claude-box:4872 , https://recapp.example.test/landing/,http://claude-box:4872"), ["http://claude-box:4872", "https://recapp.example.test"]);
  assert.deepEqual(embedOrigins("claude-box:4872, javascript:alert(1), *, ftp://files.test"), []);
  assert.equal(pageFramers([]), null);
  assert.equal(pageFramers(["http://claude-box:4872"]), "frame-ancestors 'self' http://claude-box:4872");
});

test("the public address is remembered, so a process started later without RECAPP_PUBLIC_URL keeps it", async () => {
  const root = await mkdtemp(join(tmpdir(), "recapp-public-url-"));
  const home = join(root, "home");
  const file = join(home, PUBLIC_URL_FILE);
  try {
    assert.equal(await resolvePublicUrl(home, {}), null, "nothing set and nothing remembered");
    assert.equal(await resolvePublicUrl(home, { RECAPP_PUBLIC_URL: " http://100.80.53.88:4821/ " }), "http://100.80.53.88:4821");
    assert.equal(await readFile(file, "utf8"), "http://100.80.53.88:4821\n", "the home folder is created for it");
    assert.equal(await resolvePublicUrl(home, {}), "http://100.80.53.88:4821", "a later start without the variable, such as the one after recapp update");
    assert.equal(await resolvePublicUrl(home, { RECAPP_PUBLIC_URL: "https://recapp.example.test" }), "https://recapp.example.test", "the variable wins and replaces it");
    assert.equal(await resolvePublicUrl(home, {}), "https://recapp.example.test");
    assert.equal(await resolvePublicUrl(home, { RECAPP_PUBLIC_URL: "" }), null, "an empty variable forgets it");
    assert.equal(await resolvePublicUrl(home, {}), null);
    assert.equal(await resolvePublicUrl(home, { RECAPP_PUBLIC_URL: "not a url" }), "not a url", "an address that is not http or https is used as before");
    assert.equal(await resolvePublicUrl(home, {}), null, "but it is not remembered");
    await writeFile(file, "javascript:alert(1)\n");
    assert.equal(await resolvePublicUrl(home, {}), null, "a remembered value that is not an http or https address is ignored");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the printed base address is the public one when there is one, and this machine's otherwise", () => {
  assert.equal(publicBaseUrl("127.0.0.1", 4821, "http://100.80.53.88:4821/"), "http://100.80.53.88:4821");
  assert.equal(publicBaseUrl("127.0.0.1", 4821, null), "http://localhost:4821");
});
