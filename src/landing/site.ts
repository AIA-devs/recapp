import { spawn } from "node:child_process";
import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { SpokenPart } from "../ask/types.js";
import type { Timeline } from "../presentation.js";
import { imageFiles } from "../player/frame.js";
import { recordingFiles } from "../player/narration.js";
import type { Recap, RecapView } from "../recap.js";
import { BRIDGE_LINES, bridgeKept, bridgeSpoken } from "../voice/bridge.js";
import { CACHE_FOLDER, speechHash } from "../voice/cache.js";
import type { SpokenWord } from "../voice/types.js";
import { BRIDGE_FILE, DATA_FOLDER, DEMO_FOLDER, LIBRARY_PATH, RECAP_FILE, SNAPSHOTS_FOLDER, VOICE_FOLDER } from "./static/paths.js";

export const TOUR_STATE = "tour.json";
export const LANDING_FOLDER = "landing";
export const FUNCTIONS_FOLDER = "api";
export const BRIDGE_LANGUAGE = "en";
const SAFE_FILE = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
const RECAP_ID = /^[a-f0-9]{8}$/;

export class SiteError extends Error {}

export interface FunctionsOptions {
  home: string;
  recapId: string;
  repoRoot: string;
  outDir: string;
}

export type BuildFunctions = (options: FunctionsOptions) => Promise<string[]>;

export interface SiteOptions {
  home: string;
  recapId?: string | null;
  repoRoot: string;
  web?: (repoRoot: string) => Promise<void>;
  functions?: BuildFunctions | null;
  project?: string | null;
}

export interface Built {
  recapId: string;
  snapshots: number;
  recordings: number;
  bridge: number;
  functions: string[];
}

interface Copied {
  from: string;
  to: string;
}

export const VERCEL_CONFIG = {
  rewrites: [{ source: "/r/:id", destination: "/demo/index.html" }],
  functions: {
    "api/ask.mjs": { maxDuration: 120 },
    "api/transcribe.mjs": { maxDuration: 30 },
  },
};

export function landingConfig(recapId: string): string {
  return `window.RECAPP_LANDING = {\n  recappOrigin: window.location.origin,\n  tourRecapId: ${JSON.stringify(recapId)},\n  viewerKey: ""\n};\n`;
}

export async function tourRecapId(home: string): Promise<string> {
  const path = join(home, TOUR_STATE);
  const raw = await readFile(path, "utf8").catch(() => null);
  if (raw === null) throw new SiteError(`${path} is missing, so the recap to build is not known. Give it with --recap.`);
  let recapId: unknown;
  try {
    recapId = (JSON.parse(raw) as { recapId?: unknown }).recapId;
  } catch {
    throw new SiteError(`${path} is not valid JSON`);
  }
  if (typeof recapId !== "string" || !RECAP_ID.test(recapId)) throw new SiteError(`${path} names no recap`);
  return recapId;
}

async function present(path: string): Promise<boolean> {
  return stat(path).then(
    (info) => info.isFile(),
    () => false,
  );
}

function safeName(file: string, what: string): string {
  if (!SAFE_FILE.test(file)) throw new SiteError(`The recap refers to ${what} with an unsafe name: ${JSON.stringify(file)}`);
  return file;
}

type ReadyRecap = Recap & { timeline: Timeline };

async function readRecap(home: string, recapId: string): Promise<ReadyRecap> {
  const path = join(home, "recaps", recapId, RECAP_FILE);
  const raw = await readFile(path, "utf8").catch(() => null);
  if (raw === null) throw new SiteError(`The recap ${recapId} is not in ${home}: ${path} is missing`);
  let recap: Recap;
  try {
    recap = JSON.parse(raw) as Recap;
  } catch {
    throw new SiteError(`${path} is not valid JSON`);
  }
  if (recap.id !== recapId) throw new SiteError(`${path} holds the recap ${String(recap.id)}, not ${recapId}`);
  if (!recap.presentation || !recap.timeline || !recap.copyId) throw new SiteError(`The recap ${recapId} has no finished show to play`);
  const unfinished = recap.stages.filter((stage) => stage.status !== "done").map((stage) => `${stage.name} ${stage.status}`);
  if (unfinished.length > 0) throw new SiteError(`The recap ${recapId} is not ready: ${unfinished.join(", ")}`);
  return { ...recap, timeline: recap.timeline };
}

interface Sidecar {
  format: string;
  durationMs: number;
  words?: SpokenWord[];
}

async function bridgeLines(home: string, recap: Recap): Promise<SpokenPart[]> {
  const kept = bridgeKept(recap);
  if (kept) return kept.lines;
  const narration = recap.narration;
  if (!narration || !bridgeSpoken(recap)) return [];
  const provider = { name: narration.provider, model: narration.model, voiceId: narration.voiceId };
  const lines: SpokenPart[] = [];
  for (const text of BRIDGE_LINES) {
    const hash = speechHash(provider, text, BRIDGE_LANGUAGE);
    const path = join(home, CACHE_FOLDER, `${hash}.json`);
    const raw = await readFile(path, "utf8").catch(() => null);
    if (raw === null) throw new SiteError(`The line "${text}" that leads back to the show was never spoken: ${path} is missing`);
    let sidecar: Sidecar;
    try {
      sidecar = JSON.parse(raw) as Sidecar;
    } catch {
      throw new SiteError(`${path} is not valid JSON`);
    }
    if ((sidecar.format !== "mp3" && sidecar.format !== "wav") || typeof sidecar.durationMs !== "number") throw new SiteError(`${path} does not describe a recording`);
    const words = Array.isArray(sidecar.words) ? sidecar.words : [];
    lines.push({ file: `${hash}.${sidecar.format}`, durationMs: sidecar.durationMs, text, ...(words.length > 0 ? { words } : {}) });
  }
  return lines;
}

function viteBuild(repoRoot: string): Promise<void> {
  const vite = join(repoRoot, "node_modules", "vite", "bin", "vite.js");
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [vite, "build", "web", "--logLevel", "warn"], { cwd: repoRoot, env: { ...process.env, VITE_RECAPP_STATIC: "1" }, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) => (code === 0 ? resolve() : reject(new SiteError(`The static build of the player failed (${signal ?? `exit code ${code}`})`))));
  });
}

async function copyAll(copies: Copied[]): Promise<void> {
  for (const { from, to } of copies) {
    await mkdir(dirname(to), { recursive: true });
    await copyFile(from, to);
  }
}

export async function buildSite(options: SiteOptions): Promise<Built> {
  const { home, repoRoot } = options;
  const recapId = options.recapId ?? (await tourRecapId(home));
  if (!RECAP_ID.test(recapId)) throw new SiteError(`${JSON.stringify(recapId)} is not a recap id`);
  const recap = await readRecap(home, recapId);
  const landing = join(repoRoot, LANDING_FOLDER);
  const demo = join(landing, DEMO_FOLDER);
  const data = join(demo, DATA_FOLDER, recapId);
  const recapDir = join(home, "recaps", recapId);

  const library = join(repoRoot, "visuals", "dist", "visuals.js");
  const snapshots = imageFiles(recap.snapshots).map((file) => safeName(file, "a snapshot"));
  const recordings = recordingFiles(recap.timeline).map((file) => safeName(file, "a recording"));
  const bridge = await bridgeLines(home, recap);
  const voices = [...new Set([...recordings, ...bridge.map((line) => safeName(line.file, "a recording"))])];
  const copies: Copied[] = [
    { from: library, to: join(demo, LIBRARY_PATH) },
    ...snapshots.map((file) => ({ from: join(recapDir, SNAPSHOTS_FOLDER, file), to: join(data, SNAPSHOTS_FOLDER, file) })),
    ...voices.map((file) => ({ from: join(home, CACHE_FOLDER, file), to: join(data, VOICE_FOLDER, file) })),
  ];
  const missing: string[] = [];
  for (const { from } of copies) if (!(await present(from))) missing.push(from);
  if (missing.length > 0) throw new SiteError(`Files the show uses are missing:\n${missing.map((path) => `  ${path}`).join("\n")}`);

  await rm(demo, { recursive: true, force: true });
  if (options.functions) await rm(join(landing, FUNCTIONS_FOLDER), { recursive: true, force: true });
  await (options.web ?? viteBuild)(repoRoot);
  await copyAll(copies);
  const project = options.project?.trim() || basename(recap.session.cwd);
  const view: RecapView = { ...recap, session: { ...recap.session, sessionId: "", cwd: project }, status: "ready" };
  await writeFile(join(data, RECAP_FILE), `${JSON.stringify(view, null, 2)}\n`);
  await writeFile(join(data, BRIDGE_FILE), `${JSON.stringify({ lines: bridge }, null, 2)}\n`);
  const functions = options.functions ? await options.functions({ home, recapId, repoRoot, outDir: join(landing, FUNCTIONS_FOLDER) }) : [];
  await writeFile(join(landing, "vercel.json"), `${JSON.stringify(VERCEL_CONFIG, null, 2)}\n`);
  await writeFile(join(landing, "config.js"), landingConfig(recapId));
  return { recapId, snapshots: snapshots.length, recordings: recordings.length, bridge: bridge.length, functions };
}
