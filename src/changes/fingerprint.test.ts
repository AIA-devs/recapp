import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { projectFingerprint } from "./fingerprint.js";

const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function project(withGit: boolean): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-fingerprint-"));
  roots.push(root);
  await mkdir(join(root, "public"), { recursive: true });
  await mkdir(join(root, "data"), { recursive: true });
  await writeFile(join(root, "public", "styles.css"), ".post { background: purple; }\n");
  await writeFile(join(root, ".gitignore"), "data/\n");
  await writeFile(join(root, "data", "ideas.json"), "[]\n");
  if (withGit) {
    execFileSync("git", ["init", "-q", "-b", "main"], { cwd: root });
    execFileSync("git", ["add", "-A"], { cwd: root });
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "-qm", "start"], { cwd: root });
  }
  return root;
}

test("tells whether the project's files changed, leaving out what git ignores", async () => {
  const root = await project(true);
  const first = await projectFingerprint(root);
  assert.ok(first);
  assert.equal(await projectFingerprint(root), first);
  await writeFile(join(root, "data", "ideas.json"), '[{"votes":1}]\n');
  assert.equal(await projectFingerprint(root), first, "the product's ignored data does not count");
  await writeFile(join(root, "public", "styles.css"), ".post { background: green; }\n");
  const edited = await projectFingerprint(root);
  assert.notEqual(edited, first);
  await writeFile(join(root, "public", "new.css"), "a {}\n");
  assert.notEqual(await projectFingerprint(root), edited);
});

test("works in a folder that is not a git repository", async () => {
  const root = await project(false);
  const first = await projectFingerprint(root);
  assert.ok(first);
  const later = new Date(Date.now() + 5000);
  await utimes(join(root, "public", "styles.css"), later, later);
  assert.notEqual(await projectFingerprint(root), first);
});
