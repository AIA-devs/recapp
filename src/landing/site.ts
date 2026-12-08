import { spawn } from "node:child_process";
import { copyFile, cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import type { SpokenPart } from "../ask/types.js";
import { driverSource } from "../embed/driver/source.js";
import { withDriver } from "../embed/proxy.js";
import { buildTimeline, SHOW_PACE, type Timeline } from "../presentation.js";
import { imageFiles } from "../player/frame.js";
import { recordingFiles } from "../player/narration.js";
import type { Recap, RecapView } from "../recap.js";
import { BRIDGE_LINES, bridgeKept, bridgeSpoken } from "../voice/bridge.js";
import { CACHE_FOLDER, speechHash } from "../voice/cache.js";
import type { SpokenWord } from "../voice/types.js";
import { libraryDescribe } from "../ask/visual.js";
import { keptOwnLines, guideTexts } from "../voice/own.js";
import { turnTexts } from "../turns.js";
import { STAGED_FILE, stagedQuestions, stagedTexts } from "../staged.js";
import { spoken } from "../voice/cache.js";
import { DEFAULT_TRANSCRIBE_MODEL, elevenLabsKey, speechModel, voiceProvider } from "../voice/config.js";
import { elevenLabs } from "../voice/elevenlabs.js";
import { fakeVoice } from "../voice/fake.js";
import type { VoiceProvider } from "../voice/types.js";
import { BRIDGE_FILE, LINES_FILE, DATA_FOLDER, DEMO_FOLDER, LIBRARY_PATH, RECAP_FILE, SNAPSHOTS_FOLDER, VOICE_FOLDER } from "./static/paths.js";
import type { Rewrite } from "./serve.js";

export const TOUR_STATE = "tour.json";
export const LANDING_FOLDER = "landing";
export const FUNCTIONS_FOLDER = "api";
export const BRIDGE_LANGUAGE = "en";
export const PRODUCT_FOLDER = "product";
export const PRODUCT_PATH = `/${PRODUCT_FOLDER}`;
export const PRODUCT_DRIVER = "__recapp/driver.js";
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

export interface ProductOptions {
  folder: string;
  storage?: string | null;
  rewrites?: Rewrite[];
}

export interface ExtraRecap {
  home: string;
  recapId?: string | null;
}

export const VIEWER_VOICE_ID = "XrExE9yKIg1WjnnlVkGX";

export interface StagedLines {
  agent: SpokenPart[];
  viewer: SpokenPart[];
  characters: number;
}

async function stagedSpeakers(recap: Recap, home: string, env: NodeJS.ProcessEnv): Promise<{ agent: VoiceProvider; viewer: VoiceProvider } | null> {
  const narration = speakerOf(recap);
  if (!narration || (recap.narration?.clips.length ?? 0) === 0) return null;
  const agent = await voiceProvider(narration.name === "fake" ? { ...env, RECAPP_VOICE: "fake" } : env, home);
  if (!agent || agent.name !== narration.name || agent.voiceId !== narration.voiceId) {
    throw new SiteError(`The staged conversation must be spoken by the voice of the show (${narration.name}, ${narration.voiceId}), but the voice set up now is ${agent ? `${agent.name}, ${agent.voiceId}` : "none"}. Set RECAPP_VOICE${narration.name === "fake" ? "=fake" : ""} to match the narration.`);
  }
  if (agent.name === "fake") return { agent, viewer: fakeVoice(env, VIEWER_VOICE_ID) };
  const key = await elevenLabsKey(env, home);
  if (!key) throw new SiteError("The staged viewer needs the ElevenLabs key");
  return { agent, viewer: elevenLabs(key, { voiceId: VIEWER_VOICE_ID, model: agent.model, transcribeModel: DEFAULT_TRANSCRIBE_MODEL }) };
}

export async function stagedLines(home: string, recap: Recap, env: NodeJS.ProcessEnv = process.env): Promise<StagedLines> {
  const texts = stagedTexts(recap.presentation);
  const lines: StagedLines = { agent: [], viewer: [], characters: 0 };
  if (texts.agent.length === 0 && texts.viewer.length === 0) return lines;
  const speakers = await stagedSpeakers(recap, home, env);
  if (!speakers) return lines;
  const say = async (provider: VoiceProvider, text: string): Promise<SpokenPart> => {
    const made = await spoken(provider, text, { language: BRIDGE_LANGUAGE, home });
    if (!made.cached && provider.name !== "fake") lines.characters += made.characters;
    return { file: made.file, durationMs: made.durationMs, text, ...(made.words && made.words.length > 0 ? { words: made.words } : {}) };
  };
  for (const text of texts.agent) lines.agent.push(await say(speakers.agent, text));
  for (const text of texts.viewer) lines.viewer.push(await say(speakers.viewer, text));
  return lines;
}

async function keptData(data: string, keep: string): Promise<string | null> {
  const names = await readdir(data).catch(() => [] as string[]);
  const others = names.filter((name) => RECAP_ID.test(name) && name !== keep);
  if (others.length === 0) return null;
  const aside = join(dirname(dirname(data)), `.kept-${process.pid}`);
  await rm(aside, { recursive: true, force: true });
  await mkdir(aside, { recursive: true });
  for (const name of others) await cp(join(data, name), join(aside, name), { recursive: true });
  return aside;
}

async function restoreData(aside: string | null, data: string): Promise<void> {
  if (!aside) return;
  for (const name of await readdir(aside)) {
    await rm(join(data, name), { recursive: true, force: true });
    await cp(join(aside, name), join(data, name), { recursive: true });
  }
  await rm(aside, { recursive: true, force: true });
}

export interface SiteOptions {
  home: string;
  recapId?: string | null;
  also?: ExtraRecap[];
  repoRoot: string;
  web?: (repoRoot: string, env: Record<string, string>) => Promise<void>;
  functions?: BuildFunctions | null;
  project?: string | null;
  product?: ProductOptions | null;
  keepRecaps?: boolean;
}

export interface Built {
  recapId: string;
  also: string[];
  snapshots: number;
  recordings: number;
  bridge: number;
  own: number;
  unspoken: string[];
  staged: number;
  stagedCharacters: number;
  functions: string[];
  pages: number;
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
    "api/access.mjs": { maxDuration: 15 },
  },
};

export function vercelConfig(rewrites: readonly Rewrite[] = []): typeof VERCEL_CONFIG {
  const product = rewrites.map((rewrite) => ({ source: PRODUCT_PATH + rewrite.source, destination: PRODUCT_PATH + rewrite.destination }));
  return { ...VERCEL_CONFIG, rewrites: [...VERCEL_CONFIG.rewrites, ...product] };
}

export function landingConfig(recapId: string, stages: readonly string[] = []): string {
  const listed = stages.length > 0 ? `,\n  stages: ${JSON.stringify(stages)}` : "";
  return `window.RECAPP_LANDING = {\n  recappOrigin: window.location.origin,\n  tourRecapId: ${JSON.stringify(recapId)},\n  viewerKey: ""${listed}\n};\n`;
}

function onlyAStage(recap: Recap): boolean {
  const points = recap.presentation?.points ?? [];
  const main = points.filter((point) => point.ask === undefined);
  return main.length > 0 && main.length < points.length && main.every((point) => point.beats.every((beat) => beat.outro === true));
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
  const timeline = recap.timeline.pace === undefined ? buildTimeline(recap.presentation, recap.snapshots, recap.failures, recap.narration?.clips ?? [], SHOW_PACE) : recap.timeline;
  return { ...recap, timeline };
}

interface Sidecar {
  format: string;
  durationMs: number;
  words?: SpokenWord[];
}

type Speaker = { name: string; model: string; voiceId: string };

async function cachedLine(home: string, provider: Speaker, text: string): Promise<SpokenPart | null> {
  const hash = speechHash(provider, text, BRIDGE_LANGUAGE);
  const path = join(home, CACHE_FOLDER, `${hash}.json`);
  const raw = await readFile(path, "utf8").catch(() => null);
  if (raw === null) return null;
  let sidecar: Sidecar;
  try {
    sidecar = JSON.parse(raw) as Sidecar;
  } catch {
    throw new SiteError(`${path} is not valid JSON`);
  }
  if ((sidecar.format !== "mp3" && sidecar.format !== "wav") || typeof sidecar.durationMs !== "number") throw new SiteError(`${path} does not describe a recording`);
  const words = Array.isArray(sidecar.words) ? sidecar.words : [];
  return { file: `${hash}.${sidecar.format}`, durationMs: sidecar.durationMs, text, ...(words.length > 0 ? { words } : {}) };
}

function speakerOf(recap: Recap): Speaker | null {
  const narration = recap.narration;
  return narration ? { name: narration.provider, model: narration.model, voiceId: narration.voiceId } : null;
}

function ownSpeakerOf(recap: Recap): Speaker | null {
  const speaker = speakerOf(recap);
  return speaker && speaker.name !== "fake" ? { ...speaker, model: speechModel() } : speaker;
}

async function bridgeLines(home: string, recap: Recap): Promise<SpokenPart[]> {
  const kept = bridgeKept(recap);
  if (kept) return kept.lines;
  const provider = ownSpeakerOf(recap);
  if (!provider || !bridgeSpoken(recap)) return [];
  const lines: SpokenPart[] = [];
  for (const text of BRIDGE_LINES) {
    const line = await cachedLine(home, provider, text);
    if (!line) throw new SiteError(`The line "${text}" that leads back to the show was never spoken: ${join(home, CACHE_FOLDER, `${speechHash(provider, text, BRIDGE_LANGUAGE)}.json`)} is missing`);
    lines.push(line);
  }
  return lines;
}

export interface OwnLines {
  guide: SpokenPart[];
  missing: string[];
}

export async function ownLines(home: string, recap: Recap): Promise<OwnLines> {
  const provider = ownSpeakerOf(recap);
  const found: OwnLines = { guide: [], missing: [] };
  if (!provider || (recap.narration?.clips.length ?? 0) === 0) return found;
  const take = async (texts: readonly string[], into: SpokenPart[]) => {
    const kept = keptOwnLines(recap, texts);
    for (const [index, text] of texts.entries()) {
      const line = kept[index] ?? (await cachedLine(home, provider, text));
      if (line) into.push(line);
      else found.missing.push(text);
    }
  };
  await take([...new Set([...guideTexts(recap.presentation, await libraryDescribe()), ...turnTexts(recap.presentation)])], found.guide);
  return found;
}

function viteBuild(repoRoot: string, env: Record<string, string>): Promise<void> {
  const vite = join(repoRoot, "node_modules", "vite", "bin", "vite.js");
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [vite, "build", "web", "--logLevel", "warn"], { cwd: repoRoot, env: { ...process.env, ...env, VITE_RECAPP_STATIC: "1" }, stdio: "inherit" });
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

async function placeProduct(product: ProductOptions, to: string): Promise<number> {
  await cp(product.folder, to, { recursive: true, dereference: true });
  let pages = 0;
  for (const entry of await readdir(to, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || extname(entry.name).toLowerCase() !== ".html") continue;
    const file = join(entry.parentPath, entry.name);
    await writeFile(file, withDriver(await readFile(file, "utf8"), null, `${PRODUCT_PATH}/${PRODUCT_DRIVER}`));
    pages++;
  }
  await mkdir(dirname(join(to, PRODUCT_DRIVER)), { recursive: true });
  await writeFile(join(to, PRODUCT_DRIVER), driverSource(null, { freshPrefixes: product.storage ? [product.storage] : [] }));
  return pages;
}

interface RecapFiles {
  recap: ReadyRecap;
  data: string;
  copies: Copied[];
  snapshots: string[];
  recordings: string[];
  bridge: SpokenPart[];
  own: OwnLines;
  staged: StagedLines;
}

async function recapFiles(home: string, recapId: string, demo: string, library: string | null): Promise<RecapFiles> {
  if (!RECAP_ID.test(recapId)) throw new SiteError(`${JSON.stringify(recapId)} is not a recap id`);
  const recap = await readRecap(home, recapId);
  const data = join(demo, DATA_FOLDER, recapId);
  const recapDir = join(home, "recaps", recapId);
  const snapshots = imageFiles(recap.snapshots).map((file) => safeName(file, "a snapshot"));
  const recordings = recordingFiles(recap.timeline).map((file) => safeName(file, "a recording"));
  const bridge = await bridgeLines(home, recap);
  const own = await ownLines(home, recap);
  const staged = await stagedLines(home, recap);
  const voices = [...new Set([...recordings, ...[...bridge, ...own.guide, ...staged.agent, ...staged.viewer].map((line) => safeName(line.file, "a recording"))])];
  const copies: Copied[] = [
    ...(library ? [{ from: library, to: join(demo, LIBRARY_PATH) }] : []),
    ...snapshots.map((file) => ({ from: join(recapDir, SNAPSHOTS_FOLDER, file), to: join(data, SNAPSHOTS_FOLDER, file) })),
    ...voices.map((file) => ({ from: join(home, CACHE_FOLDER, file), to: join(data, VOICE_FOLDER, file) })),
  ];
  const missing: string[] = [];
  for (const { from } of copies) if (!(await present(from))) missing.push(from);
  if (missing.length > 0) throw new SiteError(`Files the show of ${recapId} uses are missing:\n${missing.map((path) => `  ${path}`).join("\n")}`);
  return { recap, data, copies, snapshots, recordings, bridge, own, staged };
}

async function writeRecap(files: RecapFiles, project: string | null | undefined): Promise<void> {
  const { recap, data } = files;
  const name = project?.trim() || basename(recap.session.cwd);
  const view: RecapView = { ...recap, session: { ...recap.session, sessionId: "", cwd: name }, status: "ready" };
  await writeFile(join(data, RECAP_FILE), `${JSON.stringify(view, null, 2)}\n`);
  await writeFile(join(data, BRIDGE_FILE), `${JSON.stringify({ lines: files.bridge }, null, 2)}\n`);
  await writeFile(join(data, LINES_FILE), `${JSON.stringify({ guide: files.own.guide }, null, 2)}\n`);
  if (stagedQuestions(recap.presentation).length > 0) await writeFile(join(data, STAGED_FILE), `${JSON.stringify({ agent: files.staged.agent, viewer: files.staged.viewer }, null, 2)}\n`);
}

export async function buildSite(options: SiteOptions): Promise<Built> {
  const { home, repoRoot } = options;
  const recapId = options.recapId ?? (await tourRecapId(home));
  const landing = join(repoRoot, LANDING_FOLDER);
  const demo = join(landing, DEMO_FOLDER);
  const library = join(repoRoot, "visuals", "dist", "visuals.js");
  const main = await recapFiles(home, recapId, demo, library);
  const extras: RecapFiles[] = [];
  for (const extra of options.also ?? []) {
    const id = extra.recapId ?? (await tourRecapId(extra.home));
    if (id === recapId || extras.some((files) => files.recap.id === id)) continue;
    extras.push(await recapFiles(extra.home, id, demo, null));
  }
  const product = options.product ?? null;
  if (product && !(await present(join(product.folder, "index.html")))) throw new SiteError(`The product folder ${product.folder} has no index.html`);
  for (const rewrite of product?.rewrites ?? []) {
    if (!rewrite.source.startsWith("/") || !rewrite.destination.startsWith("/")) throw new SiteError(`A rewrite of the product must go from one path to another: ${rewrite.source} to ${rewrite.destination}`);
  }

  const aside = options.keepRecaps ? await keptData(join(demo, DATA_FOLDER), recapId) : null;
  await rm(demo, { recursive: true, force: true });
  await rm(join(landing, PRODUCT_FOLDER), { recursive: true, force: true });
  if (options.functions) await rm(join(landing, FUNCTIONS_FOLDER), { recursive: true, force: true });
  await (options.web ?? viteBuild)(repoRoot, { VITE_RECAPP_PRODUCT: product ? PRODUCT_PATH : "" });
  await restoreData(aside, join(demo, DATA_FOLDER));
  for (const files of [main, ...extras]) {
    await copyAll(files.copies);
    await writeRecap(files, options.project);
  }
  const pages = product ? await placeProduct(product, join(landing, PRODUCT_FOLDER)) : 0;
  const functions = options.functions ? await options.functions({ home, recapId, repoRoot, outDir: join(landing, FUNCTIONS_FOLDER) }) : [];
  await writeFile(join(landing, "vercel.json"), `${JSON.stringify(vercelConfig(product?.rewrites), null, 2)}\n`);
  await writeFile(join(landing, "config.js"), landingConfig(recapId, [main, ...extras].filter((files) => onlyAStage(files.recap)).map((files) => files.recap.id)));
  const { snapshots, recordings, bridge, own, staged } = main;
  return { recapId, also: extras.map((files) => files.recap.id), snapshots: snapshots.length, recordings: recordings.length, bridge: bridge.length, own: own.guide.length, unspoken: own.missing, staged: staged.agent.length + staged.viewer.length, stagedCharacters: staged.characters, functions, pages };
}
