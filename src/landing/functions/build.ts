import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type Plugin } from "vite";
import { showVisuals, type Describe } from "../../ask/visual.js";
import type { Recap } from "../../recap.js";
import { knowledgeText, type KnowledgeFile } from "../../tour/knowledge.js";
import { loadTour } from "../../tour/show.js";
import { bundlePath } from "../../visuals/library.js";
import { DEFAULT_SPEECH_MODEL, DEFAULT_TRANSCRIBE_MODEL, DEFAULT_VOICE_ID } from "../../voice/config.js";
import { recapLanguage } from "../../voice/language.js";
import { keyTerms } from "../../voice/vocabulary.js";
import type { AskData, TranscribeData } from "./data.js";

export interface FunctionsOptions {
  home: string;
  recapId: string;
  repoRoot: string;
  outDir: string;
  knowledge?: string[];
  also?: OtherRecap[];
}

export interface OtherRecap {
  home: string;
  recapId: string;
  knowledge: string[];
}

export interface FunctionData {
  ask: AskData;
  transcribe: TranscribeData;
}

export const TOUR_SHOW = join("landing", "demos", "wip-board", "show.json");
const ENTRY = "\0landing-function";
const MODULE_MARK = /^\/\/ \S+\.(?:[cm]?js|json)\r?\n/gm;
const HANDLERS = {
  ask: { module: "ask.js", factory: "askHandler" },
  transcribe: { module: "transcribe.js", factory: "transcribeHandler" },
} as const;
const ACCESS = { module: "access.js", factory: "accessHandler" } as const;

async function readRecap(home: string, recapId: string): Promise<Recap> {
  const file = join(home, "recaps", recapId, "recap.json");
  const source = await readFile(file, "utf8").catch(() => null);
  if (source === null) throw new Error(`There is no recap at ${file}`);
  let recap: Recap;
  try {
    recap = JSON.parse(source) as Recap;
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (recap.id !== recapId) throw new Error(`${file} holds the recap ${String(recap.id)}, not ${recapId}`);
  if (!recap.presentation || !recap.timeline) throw new Error(`The recap ${recapId} has no recorded show`);
  return recap;
}

async function knowledgeFiles(repoRoot: string, given: string[] | undefined): Promise<KnowledgeFile[]> {
  const paths = given && given.length > 0 ? given : (await loadTour(join(repoRoot, TOUR_SHOW))).knowledge;
  const files: KnowledgeFile[] = [];
  for (const path of paths.map((name) => resolve(repoRoot, name))) {
    const source = await readFile(path, "utf8").catch(() => null);
    if (source === null) throw new Error(`The file ${path} cannot be read`);
    const inside = relative(repoRoot, path);
    if (inside.startsWith("..") || isAbsolute(inside)) throw new Error(`The tour's document ${path} is outside the repository`);
    files.push({ name: inside.split("\\").join("/"), text: knowledgeText(inside, source) });
  }
  return files;
}

async function describer(repoRoot: string): Promise<Describe> {
  const file = bundlePath(join(repoRoot, "visuals"));
  const library = (await import(pathToFileURL(file).href).catch((error: unknown) => {
    throw new Error(`The visuals library ${file} cannot be loaded: ${error instanceof Error ? error.message : String(error)}`);
  })) as { describeElement?: unknown };
  if (typeof library.describeElement !== "function") throw new Error(`The visuals library ${file} has no describeElement`);
  return library.describeElement as Describe;
}

export async function functionData(options: Omit<FunctionsOptions, "outDir">): Promise<FunctionData> {
  const recap = await readRecap(options.home, options.recapId);
  const voice = { voiceId: recap.narration?.voiceId || DEFAULT_VOICE_ID, model: DEFAULT_SPEECH_MODEL, transcribeModel: DEFAULT_TRANSCRIBE_MODEL };
  const show = { presentation: recap.presentation, timeline: recap.timeline, failures: recap.failures, snapshots: recap.snapshots };
  return {
    ask: { recapId: recap.id, show, visuals: showVisuals(recap.presentation, await describer(options.repoRoot)), knowledge: await knowledgeFiles(options.repoRoot, options.knowledge), voice },
    transcribe: { recapId: recap.id, language: recapLanguage(recap), keyTerms: keyTerms(recap), voice },
  };
}

function entry(code: string): Plugin {
  return {
    name: "landing-function-entry",
    resolveId: (id) => (id === ENTRY ? ENTRY : null),
    load: (id) => (id === ENTRY ? code : null),
  };
}

const PICKS = {
  ask: "async (request) => { try { const body = await request.clone().json(); return typeof body?.recapId === \"string\" ? body.recapId : null; } catch { return null; } }",
  transcribe: "async (request) => new URL(request.url, \"http://localhost\").searchParams.get(\"recap\")",
} as const;

function handlerCode(name: keyof typeof HANDLERS, data: unknown[]): string {
  const handler = HANDLERS[name];
  const module = fileURLToPath(new URL(handler.module, import.meta.url));
  const imported = `import { ${handler.factory} } from ${JSON.stringify(module)};\n`;
  if (data.length === 1) return `${imported}export default ${handler.factory}(${JSON.stringify(data[0])});\n`;
  return `${imported}const handlers = new Map(${JSON.stringify(data)}.map((data) => [data.recapId, ${handler.factory}(data)]));
const first = handlers.values().next().value;
const pick = ${PICKS[name]};
export default { fetch: async (request) => (handlers.get(await pick(request)) ?? first).fetch(request) };
`;
}

function accessCode(): string {
  const module = fileURLToPath(new URL(ACCESS.module, import.meta.url));
  return `import { ${ACCESS.factory} } from ${JSON.stringify(module)};\nexport default ${ACCESS.factory}();\n`;
}

async function bundle(name: string, code: string, outDir: string): Promise<string> {
  await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    logLevel: "warn",
    plugins: [entry(code)],
    ssr: { noExternal: true, target: "node" },
    build: {
      ssr: true,
      outDir,
      emptyOutDir: false,
      copyPublicDir: false,
      minify: false,
      sourcemap: false,
      target: "node20",
      rolldownOptions: {
        input: { [name]: ENTRY },
        output: { format: "es", entryFileNames: "[name].mjs", codeSplitting: false },
      },
    },
  });
  const file = join(outDir, `${name}.mjs`);
  await writeFile(file, (await readFile(file, "utf8")).replace(MODULE_MARK, ""));
  return file;
}

export async function buildFunctions(options: FunctionsOptions): Promise<string[]> {
  const main = await functionData(options);
  const others = [];
  for (const other of options.also ?? []) others.push(await functionData({ home: other.home, recapId: other.recapId, repoRoot: options.repoRoot, knowledge: other.knowledge }));
  const all = [main, ...others];
  const outDir = resolve(options.outDir);
  return [
    await bundle("ask", handlerCode("ask", all.map((data) => data.ask)), outDir),
    await bundle("transcribe", handlerCode("transcribe", all.map((data) => data.transcribe)), outDir),
    await buildAccess(outDir),
  ];
}

export function buildAccess(outDir: string): Promise<string> {
  return bundle("access", accessCode(), resolve(outDir));
}
