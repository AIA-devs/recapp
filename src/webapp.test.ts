import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { bundlePath } from "./visuals/library.js";
import { ASSET_CACHE, FILE_CACHE, libraryFile, PAGE_CACHE, WebAppMissing, webFile } from "./webapp.js";

let parent = "";
let root = "";

before(async () => {
  parent = await mkdtemp(join(tmpdir(), "recapp-web-"));
  root = join(parent, "web");
  await mkdir(join(root, "assets"), { recursive: true });
  await writeFile(join(root, "index.html"), "<!doctype html><title>RECAPP</title>");
  await writeFile(join(root, "assets", "index-Ab12Cd.js"), "export {};");
  await writeFile(join(root, "assets", "index-Ab12Cd.css"), "body{}");
  await writeFile(join(root, "assets", "font-Zz.woff2"), "font");
  await writeFile(join(root, "icon.svg"), "<svg/>");
  await writeFile(join(parent, "secret.txt"), "secret");
  await symlink(join(parent, "secret.txt"), join(root, "assets", "leak.js"));
  await symlink(parent, join(root, "outside"));
  await writeFile(join(root, "assets", "real.js"), "real");
  await symlink(join(root, "assets", "real.js"), join(root, "assets", "inside.js"));
});

after(async () => {
  await rm(parent, { recursive: true, force: true });
});

test("serves the page for the list and for any recap address, never cached", async () => {
  for (const path of ["/", "/index.html", "/r/0123abcd", "/r/anything/at/all"]) {
    const file = await webFile(root, path);
    assert.ok(file, path);
    assert.equal(file.type, "text/html; charset=utf-8");
    assert.equal(file.cache, PAGE_CACHE);
    assert.match(file.body.toString(), /<title>RECAPP<\/title>/);
  }
});

test("serves hashed assets with their type and a long cache", async () => {
  const script = await webFile(root, "/assets/index-Ab12Cd.js");
  assert.equal(script?.type, "text/javascript; charset=utf-8");
  assert.equal(script?.cache, ASSET_CACHE);
  assert.equal(script?.body.toString(), "export {};");
  assert.equal((await webFile(root, "/assets/index-Ab12Cd.css"))?.type, "text/css; charset=utf-8");
  assert.equal((await webFile(root, "/assets/font-Zz.woff2"))?.type, "font/woff2");
});

test("serves other files with their type and asks the browser to check them again", async () => {
  const icon = await webFile(root, "/icon.svg");
  assert.equal(icon?.type, "image/svg+xml");
  assert.equal(icon?.cache, FILE_CACHE);
});

test("answers nothing for missing files, folders and paths outside the app", async () => {
  for (const path of ["/assets/missing.js", "/assets", "/assets/", "/../secret.txt", "/%2e%2e/secret.txt", "/assets/%2e%2e/%2e%2e/secret.txt", "/%00", "/%E0%A4%A", "/..%5csecret.txt"]) {
    assert.equal(await webFile(root, path), null, path);
  }
});

test("does not follow symbolic links out of the app, but follows ones that stay inside", async () => {
  assert.equal(await webFile(root, "/assets/leak.js"), null);
  assert.equal(await webFile(root, "/outside/secret.txt"), null);
  assert.equal((await webFile(root, "/assets/inside.js"))?.body.toString(), "real");
});

test("says the app is not built when the page is missing", async () => {
  await assert.rejects(webFile(join(parent, "nothing"), "/r/0123abcd"), WebAppMissing);
});

test("serves the visuals library as a script the browser checks again", async () => {
  const file = await libraryFile(bundlePath());
  assert.equal(file?.type, "text/javascript; charset=utf-8");
  assert.equal(file?.cache, FILE_CACHE);
  assert.match(file?.body.toString("utf8") ?? "", /validateVisual/);
  assert.equal(await libraryFile(join(tmpdir(), "no-such-library", "visuals.js")), null);
});
