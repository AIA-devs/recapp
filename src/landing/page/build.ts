import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

interface PageScript {
  source: string;
  output: string;
}

const SCRIPTS: PageScript[] = [
  { source: "app.js", output: "app.js" },
  { source: "access.js", output: "access.js" },
  { source: "pitchDeck.js", output: join("pitch", "deck.js") },
  { source: "pitchPlayer.js", output: join("pitch", "player.js") },
];

const HERE = dirname(fileURLToPath(import.meta.url));
const ENTRY = "script";
const REGION = /^[ \t]*\/\/ \S*dist\/landing\/page\/\S+\.js\r?\n/gm;
const ROOT = resolve(HERE, "..", "..", "..");

async function bundle(script: PageScript, landingDir: string): Promise<string> {
  const file = resolve(landingDir, script.output);
  const outDir = await mkdtemp(join(tmpdir(), "recapp-page-"));
  try {
    await build({
      root: ROOT,
      configFile: false,
      envDir: false,
      publicDir: false,
      logLevel: "warn",
      build: {
        outDir,
        emptyOutDir: false,
        copyPublicDir: false,
        minify: false,
        sourcemap: false,
        target: "es2020",
        modulePreload: false,
        rolldownOptions: {
          input: { [ENTRY]: join(HERE, script.source) },
          output: { format: "iife", entryFileNames: "[name].js", codeSplitting: false },
        },
      },
    });
    await mkdir(dirname(file), { recursive: true });
    const code = await readFile(join(outDir, `${ENTRY}.js`), "utf8");
    await writeFile(file, code.replace(REGION, ""));
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
  return file;
}

export async function buildPageScripts(landingDir: string): Promise<string[]> {
  const files: string[] = [];
  for (const script of SCRIPTS) files.push(await bundle(script, landingDir));
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const file of await buildPageScripts(join(ROOT, "landing"))) console.log(file);
}
