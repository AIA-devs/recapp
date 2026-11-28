import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";

const MAX_FILES = 100_000;
const SKIPPED = new Set([".git", "node_modules"]);

function git(cwd: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, timeout: 15_000, maxBuffer: 64 * 1024 * 1024 }, (error, stdout) => resolve(error ? null : stdout));
  });
}

async function walk(root: string): Promise<string[] | null> {
  const files: string[] = [];
  const pending = [root];
  while (pending.length > 0) {
    const dir = pending.pop() as string;
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIPPED.has(entry.name)) pending.push(join(dir, entry.name));
      } else if (entry.isFile()) {
        files.push(relative(root, join(dir, entry.name)));
        if (files.length > MAX_FILES) return null;
      }
    }
  }
  return files;
}

export async function projectFingerprint(cwd: string): Promise<string | null> {
  const listed = await git(cwd, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
  const files = listed === null ? await walk(cwd) : listed.split("\0").filter(Boolean);
  if (files === null || files.length > MAX_FILES) return null;
  const hash = createHash("sha256");
  hash.update(`${(await git(cwd, ["rev-parse", "HEAD"])) ?? ""}\n`);
  for (const file of [...files].sort()) {
    const info = await stat(join(cwd, file)).catch(() => null);
    hash.update(`${file}\0${info ? `${info.size}\0${info.mtimeMs}` : "gone"}\n`);
  }
  return hash.digest("hex");
}
