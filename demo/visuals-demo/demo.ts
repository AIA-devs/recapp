import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { withoutSessionVars } from "../../dist/env.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const CLI = join(ROOT, "dist", "cli.js");
const HOME = process.env.RECAPP_HOME ?? "/home/ivan_zhukau_work/.recapp-visuals-demo";
const PORT = Number(process.env.RECAPP_PORT ?? 4830);
const PUBLIC_URL = process.env.RECAPP_PUBLIC_URL ?? `http://100.70.248.69:${PORT}`;
// The live product frame gets a fixed port, so a laptop can reach it (Tailscale) or tunnel it next to 4830.
const EMBED_PORT = process.env.RECAPP_EMBED_PORT ?? String(PORT + 1);
const EMBED_ORIGINS = process.env.RECAPP_EMBED_ORIGINS ?? "http://100.70.248.69:4850,http://localhost:4850,http://127.0.0.1:4850";
const LIBRARY_BRANCH = process.env.VISUALS_BRANCH ?? "refs/heads/playground";
const LIBRARY_FILES = ["visuals/dist/visuals.js", "visuals/catalog.json"];

interface Scene {
  visual: { template: string; data: Record<string, unknown>; steps: Record<string, unknown>[] };
  stepMs: number[];
}

interface StoredRecap {
  id: string;
  brief?: { title?: string } | null;
  presentation?: { points: { title: string; scene?: Scene | null }[] } | null;
}

interface LibraryModule {
  validateVisual(visual: unknown): { ok: boolean; issues?: { path: string; message: string }[] };
  listSteps(scene: unknown): { minMs: number }[];
}

function env(): NodeJS.ProcessEnv {
  const clean = withoutSessionVars(process.env);
  for (const key of Object.keys(clean)) if (key.startsWith("RECAPP_")) delete clean[key];
  return { ...clean, RECAPP_HOME: HOME, RECAPP_PORT: String(PORT), RECAPP_HOST: "0.0.0.0", RECAPP_PUBLIC_URL: PUBLIC_URL, RECAPP_EMBED_PORT: EMBED_PORT, RECAPP_EMBED_ORIGINS: EMBED_ORIGINS };
}

async function healthy(): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: AbortSignal.timeout(1500) });
    return response.ok && ((await response.json()) as { name?: string }).name === "recapp";
  } catch {
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

function cli(args: string[]): void {
  const result = spawnSync(process.execPath, [CLI, ...args], { env: env(), stdio: "inherit" });
  if (result.status !== 0) throw new Error(`recapp ${args.join(" ")} failed`);
}

async function recapIds(): Promise<string[]> {
  const entries = await readdir(join(HOME, "recaps"), { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function readRecap(id: string): Promise<StoredRecap> {
  return JSON.parse(await readFile(join(HOME, "recaps", id, "recap.json"), "utf8")) as StoredRecap;
}

async function writeRecap(recap: StoredRecap): Promise<void> {
  const file = join(HOME, "recaps", recap.id, "recap.json");
  await writeFile(`${file}.tmp`, JSON.stringify(recap, null, 2) + "\n");
  await rename(`${file}.tmp`, file);
}

async function links(): Promise<void> {
  const key = (await readFile(join(HOME, "viewer-key"), "utf8")).trim();
  for (const id of await recapIds()) {
    const recap = await readRecap(id);
    console.log(`${recap.brief?.title ?? id}\n  ${PUBLIC_URL}/r/${id}?k=${key}\n  over an ssh tunnel, with the microphone: http://localhost:${PORT}/r/${id}`);
  }
}

async function start(): Promise<void> {
  if (!(await healthy())) {
    mkdirSync(HOME, { recursive: true });
    const log = openSync(join(HOME, "daemon.log"), "a");
    const child = spawn(process.execPath, [CLI, "serve"], { cwd: HOME, detached: true, stdio: ["ignore", log, log], env: env() });
    child.unref();
    const deadline = Date.now() + 15_000;
    while (!(await healthy())) {
      if (Date.now() > deadline) throw new Error(`RECAPP did not start on port ${PORT}. See ${join(HOME, "daemon.log")}`);
      await sleep(250);
    }
    console.log(`RECAPP is running on port ${PORT} with the home ${HOME}.`);
  } else {
    console.log(`RECAPP is already running on port ${PORT}.`);
  }
  await links();
}

async function stop(): Promise<void> {
  if (!(await healthy())) {
    console.log(`RECAPP is not running on port ${PORT}.`);
    return;
  }
  cli(["stop"]);
  const deadline = Date.now() + 20_000;
  while (await healthy()) {
    if (Date.now() > deadline) throw new Error(`RECAPP on port ${PORT} did not stop`);
    await sleep(250);
  }
}

function git(args: string[]): Buffer {
  return execFileSync("git", args, { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });
}

async function bringLibrary(): Promise<void> {
  const commit = git(["log", "-1", "--format=%h %cd %s", "--date=format:%Y-%m-%d %H:%M", LIBRARY_BRANCH, "--", "visuals/dist"]).toString().trim();
  const source = git(["log", "-1", "--format=%ct", LIBRARY_BRANCH, "--", "visuals/src"]).toString().trim();
  const built = git(["log", "-1", "--format=%ct", LIBRARY_BRANCH, "--", "visuals/dist"]).toString().trim();
  const catalog = git(["ls-tree", "--name-only", LIBRARY_BRANCH, "visuals/catalog/"]).toString().trim().split("\n").filter(Boolean);
  await mkdir(join(ROOT, "visuals", "catalog"), { recursive: true });
  for (const path of [...LIBRARY_FILES, ...catalog]) {
    await writeFile(join(ROOT, path), git(["show", `${LIBRARY_BRANCH}:${path}`]));
  }
  console.log(`Took the library build of ${LIBRARY_BRANCH} from commit ${commit}.`);
  if (Number(source) > Number(built)) {
    console.log(`Warning: ${LIBRARY_BRANCH} has changes in visuals/src committed after its last build of visuals/dist. Ask for a rebuild there (cd visuals && npm run build) and run this again.`);
  }
}

async function retime(): Promise<string[]> {
  const module = (await import(`${pathToFileURL(join(ROOT, "visuals", "dist", "visuals.js")).href}?t=${Date.now()}`)) as LibraryModule;
  const changed: string[] = [];
  for (const id of await recapIds()) {
    const recap = await readRecap(id);
    let dirty = false;
    recap.presentation?.points.forEach((point, index) => {
      const scene = point.scene;
      if (!scene) return;
      const checked = module.validateVisual(scene.visual);
      for (const issue of checked.issues ?? []) console.log(`Point ${index + 1} of ${id} does not pass validateVisual: ${issue.path}: ${issue.message}`);
      const stepMs = module.listSteps({ version: 1, ...scene.visual.data, template: scene.visual.template, steps: scene.visual.steps }).map((step) => Math.max(0, Math.ceil(step.minMs)));
      if (JSON.stringify(stepMs) !== JSON.stringify(scene.stepMs)) {
        console.log(`Point ${index + 1} of ${id}: the new library times its steps ${stepMs.join(", ")} ms instead of ${scene.stepMs.join(", ")} ms.`);
        scene.stepMs = stepMs;
        dirty = true;
      }
    });
    if (dirty) {
      await writeRecap(recap);
      changed.push(id);
    }
  }
  return changed;
}

async function updateLibrary(): Promise<void> {
  await bringLibrary();
  const running = await healthy();
  if (running) await stop();
  const changed = await retime();
  await start();
  for (const id of changed) {
    console.log(`Rebuilding the timeline of ${id} (the recordings come from the cache).`);
    cli(["narrate", id]);
  }
  console.log("Reload the recap page to draw with the new library.");
}

const commands: Record<string, () => Promise<void>> = {
  start,
  stop,
  restart: async () => {
    await stop();
    await start();
  },
  link: links,
  "update-library": updateLibrary,
  retime: async () => {
    const running = await healthy();
    if (running) await stop();
    const changed = await retime();
    await start();
    for (const id of changed) cli(["narrate", id]);
  },
};

const command = commands[process.argv[2] ?? ""];
if (!command) {
  console.error(`Usage: node --experimental-strip-types demo/visuals-demo/demo.ts <${Object.keys(commands).join("|")}>`);
  process.exit(1);
}
try {
  await command();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
