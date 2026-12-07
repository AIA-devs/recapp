import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import { buildPageScripts } from "./build.js";

const LANDING = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "landing");
const SCRIPTS = ["app.js", "access.js", join("pitch", "deck.js"), join("pitch", "player.js")];

test("the page scripts are built from the sources and match the committed files", async () => {
  const folder = await mkdtemp(join(tmpdir(), "recapp-page-scripts-"));
  try {
    const made = await buildPageScripts(folder);
    assert.deepEqual(made.map((file) => relative(folder, file)), SCRIPTS);
    for (const name of SCRIPTS) {
      const built = await readFile(join(folder, name), "utf8");
      const committed = await readFile(join(LANDING, name), "utf8");
      assert.equal(built, committed, `${name} is out of date, run npm run landing:scripts`);
      new Script(built, { filename: name });
      assert.doesNotMatch(built, /^\s*(import|export)\s/m, name);
      assert.doesNotMatch(built, /sourceMappingURL/, name);
      assert.match(built, /^\(function\(\) \{/, name);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
