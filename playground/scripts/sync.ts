import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} to the folder to read from`);
  return value;
}

const RUNS = required("PLAYGROUND_RUNS");
const EXPORT = required("PLAYGROUND_EXPORT");
const GENERATED = here("../data/generated");
const MEDIA = here("../public/media");

type Json = Record<string, unknown>;

function readJson(path: string): Json {
  return JSON.parse(readFileSync(path, "utf8")) as Json;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function folders(path: string): string[] {
  return readdirSync(path)
    .filter((name) => statSync(join(path, name)).isDirectory())
    .sort();
}

function syncGenerated(): number {
  if (!existsSync(RUNS)) {
    console.log(`No generation runs at ${RUNS}; the committed copies stay as they are.`);
    return 0;
  }
  rmSync(GENERATED, { recursive: true, force: true });
  let count = 0;
  for (const name of folders(RUNS)) {
    const latest = join(RUNS, name, "latest");
    if (!existsSync(latest)) continue;
    const run = realpathSync(latest);
    const context = readJson(join(run, "context.json"));
    const target = join(GENERATED, name);
    mkdirSync(join(target, "visuals"), { recursive: true });
    const repo = (context["repo"] ?? {}) as Json;
    writeJson(join(target, "case.json"), {
      id: name,
      run: basename(run),
      asked: context["asked"] ?? "",
      done: context["done"] ?? "",
      repository: repo["url"] ?? "",
      change: repo["change"] ?? "",
      files: context["files"] ?? [],
      commits: context["commits"] ?? [],
    });
    cpSync(join(run, "outline.json"), join(target, "outline.json"));
    for (const visual of folders(join(run, "visuals"))) {
      const file = join(run, "visuals", visual, "final.visual.json");
      if (!existsSync(file)) continue;
      cpSync(file, join(target, "visuals", `${visual}.json`));
      count += 1;
    }
  }
  return count;
}

interface MediaFile {
  path: string;
  name: string;
  kind: "image" | "video" | "page";
  caption: string;
  bytes: number;
}

interface MediaFolder {
  path: string;
  title: string;
  note: string;
  files: MediaFile[];
}

const KINDS: Record<string, MediaFile["kind"]> = { ".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image", ".mp4": "video", ".webm": "video", ".html": "page" };

function captions(): Map<string, string> {
  const found = new Map<string, string>();
  const index = join(EXPORT, "01-product-pages", "index.md");
  if (existsSync(index)) {
    for (const line of readFileSync(index, "utf8").split("\n")) {
      const match = /^- `([^`]+)` — (.*)$/.exec(line);
      if (match?.[1] && match[2]) found.set(`01-product-pages/${match[1]}`, match[2]);
    }
  }
  return found;
}

function folderNotes(): Map<string, string> {
  const notes = new Map<string, string>();
  const readme = join(EXPORT, "README.md");
  if (!existsSync(readme)) return notes;
  for (const line of readFileSync(readme, "utf8").split("\n")) {
    const cells = line.split("|").map((cell) => cell.trim());
    const folder = /^`([^`]+)`/.exec(cells[1] ?? "")?.[1];
    if (!folder) continue;
    const text = cells.slice(2, -1).filter((cell) => cell !== "");
    notes.set(folder.replace(/ \(.*$/, ""), text.join(" · "));
  }
  return notes;
}

function walk(root: string, dir: string, out: string[]): string[] {
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(root, path, out);
    else out.push(relative(root, path));
  }
  return out;
}

function syncMedia(): number {
  if (!existsSync(EXPORT)) {
    console.log(`No export folder at ${EXPORT}; the gallery stays as it is.`);
    return 0;
  }
  rmSync(MEDIA, { recursive: true, force: true });
  mkdirSync(MEDIA, { recursive: true });
  cpSync(EXPORT, MEDIA, { recursive: true, filter: (source) => !basename(source).startsWith(".") });
  const known = captions();
  const notes = folderNotes();
  const byFolder = new Map<string, MediaFile[]>();
  for (const path of walk(MEDIA, MEDIA, [])) {
    const kind = KINDS[extname(path).toLowerCase()];
    if (!kind) continue;
    const folder = path.includes("/") ? path.replace(/\/[^/]+$/, "") : "";
    const list = byFolder.get(folder) ?? [];
    list.push({ path, name: basename(path), kind, caption: known.get(path) ?? "", bytes: statSync(join(MEDIA, path)).size });
    byFolder.set(folder, list);
  }
  const manifest: MediaFolder[] = [...byFolder.entries()].map(([path, files]) => {
    const top = path.split("/")[1] ?? "";
    return { path, title: path, note: notes.get(top) ?? "", files };
  });
  writeJson(join(MEDIA, "manifest.json"), { source: EXPORT, folders: manifest });
  return manifest.reduce((sum, folder) => sum + folder.files.length, 0);
}

console.log(`Generated visuals copied: ${String(syncGenerated())}`);
console.log(`Media files copied: ${String(syncMedia())}`);
