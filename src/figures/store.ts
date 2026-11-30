import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { grown, INDEX_FILE, readIndex } from "./figure-index.js";
import { figureMarkdown, seenBefore, seenLine } from "./markdown.js";
import type { FigureRequest } from "./request.js";

export interface SaveResult {
  saved: string[];
  failed: { slug: string; reason: string }[];
}

const queues = new Map<string, Promise<void>>();
let writes = 0;

function serial<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(task);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  queues.set(key, tail);
  void tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key);
  });
  return run;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function writeAtomic(path: string, content: string): Promise<void> {
  const temporary = `${path}.${process.pid}.${++writes}.tmp`;
  try {
    await writeFile(temporary, content);
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

async function readIfThere(path: string): Promise<string | null> {
  return readFile(path, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

async function saveOne(dir: string, request: FigureRequest, date: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  await serial(join(dir, request.slug), async () => {
    const entry = grown((await readIndex(dir))[request.slug], request, date);
    const markdown = join(dir, `${request.slug}.md`);
    const seen = [...seenBefore(await readIfThere(markdown)), seenLine(request, date)];
    await writeAtomic(join(dir, `${request.slug}.json`), `${JSON.stringify(request, null, 2)}\n`);
    await writeAtomic(markdown, figureMarkdown(request, entry, seen));
    await serial(join(dir, INDEX_FILE), async () => {
      const index = await readIndex(dir);
      index[request.slug] = entry;
      await writeAtomic(join(dir, INDEX_FILE), `${JSON.stringify(index, null, 2)}\n`);
    });
  });
}

export async function saveFigureRequests(dir: string, requests: readonly FigureRequest[], date: string): Promise<SaveResult> {
  const result: SaveResult = { saved: [], failed: [] };
  for (const request of requests) {
    try {
      await saveOne(dir, request, date);
      result.saved.push(request.slug);
    } catch (error) {
      result.failed.push({ slug: request.slug, reason: message(error) });
    }
  }
  return result;
}

async function namesIn(dir: string): Promise<string[]> {
  try {
    return await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function exportFigures(from: string, to: string): Promise<string[]> {
  const names = (await namesIn(from)).filter((name) => name.endsWith(".md") || name.endsWith(".json")).sort();
  if (names.length === 0) return [];
  await mkdir(to, { recursive: true });
  for (const name of names) await copyFile(join(from, name), join(to, name));
  return names;
}
