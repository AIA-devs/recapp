import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildAccess } from "./build.js";

const COMMITTED = resolve(fileURLToPath(new URL("../../../landing/api/access.mjs", import.meta.url)));

test("the access function is built as one file that Vercel can run, and the committed file is that build", async () => {
  const outDir = await mkdtemp(join(tmpdir(), "recapp-access-"));
  try {
    const file = await buildAccess(outDir);
    assert.equal(file, join(outDir, "access.mjs"));
    assert.equal(await readFile(file, "utf8"), await readFile(COMMITTED, "utf8"), "landing/api/access.mjs is not what its source builds; rebuild it");
    const built = (await import(pathToFileURL(file).href)) as { default: { fetch(request: Request): Promise<Response> } };
    const refused = await built.default.fetch(new Request("http://landing.test/api/access"));
    assert.equal(refused.status, 405);
    const invalid = await built.default.fetch(new Request("http://landing.test/api/access", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "maya" }) }));
    assert.equal(invalid.status, 400);
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
