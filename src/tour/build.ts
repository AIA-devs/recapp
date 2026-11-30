import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { stopAllApps } from "../app.js";
import { runPipeline, stages } from "../pipeline/index.js";
import { closeAllRecorders } from "../recorder.js";
import { RecapStore } from "../store.js";
import { openLibrary } from "../visuals/library.js";
import { tourAdapter } from "./adapter.js";
import { builtProblems, visualProblems } from "./checks.js";
import { forkCopy, knowledgeSession, knowledgeText, type KnowledgeFile } from "./session.js";
import { loadTour, TourError } from "./show.js";

export const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));
export const TOUR_STATE = "tour.json";

interface TourState {
  recapId: string;
  sessionId: string;
  copyId: string;
  builtAt: string;
  duration: number;
}

async function readState(home: string): Promise<TourState | null> {
  const raw = await readFile(join(home, TOUR_STATE), "utf8").catch(() => null);
  if (raw === null) return null;
  try {
    const state = JSON.parse(raw) as Partial<TourState>;
    return typeof state.recapId === "string" ? (state as TourState) : null;
  } catch {
    return null;
  }
}

async function writeState(home: string, state: TourState): Promise<void> {
  const target = join(home, TOUR_STATE);
  await writeFile(`${target}.tmp`, JSON.stringify(state, null, 2));
  await rename(`${target}.tmp`, target);
}

async function knowledgeFiles(paths: string[]): Promise<KnowledgeFile[]> {
  const files: KnowledgeFile[] = [];
  for (const path of paths) {
    const source = await readFile(path, "utf8").catch(() => null);
    if (source === null) throw new TourError(`The file ${path} cannot be read`);
    const inside = relative(ROOT, path);
    const name = inside.startsWith("..") || isAbsolute(inside) ? basename(path) : inside;
    files.push({ name, text: knowledgeText(name, source) });
  }
  return files;
}

function seconds(ms: number): string {
  const whole = Math.round(ms / 1000);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

async function build(): Promise<number> {
  const { values } = parseArgs({
    options: {
      home: { type: "string" },
      show: { type: "string", default: join(ROOT, "landing", "demos", "wip-board", "show.json") },
      brief: { type: "string", multiple: true, default: [] },
      model: { type: "string", default: "sonnet" },
      "fresh-session": { type: "boolean", default: false },
      session: { type: "string" },
      "session-cwd": { type: "string" },
      new: { type: "boolean", default: false },
    },
  });
  const home = resolve(values.home ?? process.env.RECAPP_HOME ?? join(ROOT, ".recapp", "tour"));
  process.env.RECAPP_HOME = home;
  await mkdir(home, { recursive: true });
  const model = values.model.trim() === "" ? null : values.model.trim();

  const tour = await loadTour(resolve(values.show));
  const library = await openLibrary();
  if (!library) throw new TourError("The visuals library is not built: visuals/dist/visuals.js is missing");
  const checked = visualProblems(tour, library);
  for (const warning of checked.warnings) console.log(`warning: ${warning}`);
  if (checked.problems.length > 0) throw new TourError(`The visuals of the show do not pass the library's check:\n${checked.problems.map((line) => `  ${line}`).join("\n")}`);

  const files = await knowledgeFiles([...tour.knowledge.map((path) => join(ROOT, path)), ...values.brief.map((path) => resolve(path))]);
  console.log(`The copy knows ${files.map((file) => file.name).join(", ")}`);
  if (values.session && !values["session-cwd"]) throw new TourError("--session needs --session-cwd, the folder the thread ran in");
  const { session, reused } = values.session
    ? { session: { agent: "claude-code" as const, sessionId: values.session, cwd: resolve(values["session-cwd"] ?? ROOT) }, reused: true }
    : await knowledgeSession({ home, cwd: ROOT, files, model, fresh: values["fresh-session"] });
  console.log(`${reused ? "Reusing" : "Started"} the session ${session.sessionId} in ${session.cwd}`);
  const copyId = await forkCopy(session, model);
  console.log(`The copy that answers questions: ${copyId}`);

  const before = values.new ? null : await readState(home);
  const store = new RecapStore(join(home, "recaps"));
  const keep = before ? before.recapId : undefined;
  if (keep) await rm(store.dirFor(keep), { recursive: true, force: true });
  const recap = store.create(session, { model, language: tour.language, reset: false }, stages.map((stage) => stage.name), keep);
  recap.workdir = ROOT;
  await store.save(recap);
  const seen = new Map<string, string>();
  await runPipeline(recap, tourAdapter(tour, copyId), store.dirFor(recap.id), async (updated) => {
    for (const stage of updated.stages) {
      const line = `${stage.status}${stage.note ? `: ${stage.note}` : ""}${stage.error ? ` (${stage.error})` : ""}`;
      if (stage.status !== "pending" && seen.get(stage.name) !== line) console.log(`  ${stage.name} ${line}`);
      seen.set(stage.name, line);
    }
    await store.save(updated);
  });

  const problems = builtProblems(recap, tour);
  if (problems.length > 0) {
    console.error(`The tour recap ${recap.id} is not complete:\n${problems.map((line) => `  ${line}`).join("\n")}`);
    return 1;
  }
  const duration = recap.timeline?.duration ?? 0;
  await writeState(home, { recapId: recap.id, sessionId: session.sessionId, copyId, builtAt: new Date().toISOString(), duration });
  const lengths = (recap.timeline?.points ?? []).map((point, index) => `${index + 1}. ${recap.presentation?.points[index]?.title ?? ""} ${seconds(point.end - point.start)}`);
  const cli = join(ROOT, "dist", "cli.js");
  const built = await stat(cli).then(
    () => true,
    () => false,
  );
  console.log(`
Tour ready: recap ${recap.id} in ${home}, ${seconds(duration)} long, ${recap.narration?.clips.length ?? 0} recordings, ${recap.snapshots.length} snapshots.
${lengths.map((line) => `  ${line}`).join("\n")}

Serve it with change requests kept for the team${built ? "" : " (run npm run build first)"}:
  RECAPP_HOME=${home} RECAPP_CHANGES=collect RECAPP_PORT=<port> node ${cli} serve
Open /r/${recap.id}. A RECAPP already serving this home has to be restarted to show the new build.`);
  return 0;
}

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (stopping) process.exit(1);
    stopping = true;
    void Promise.allSettled([closeAllRecorders(), stopAllApps()]).then(() => process.exit(1));
  });
}

build()
  .catch((error: unknown) => {
    console.error(error instanceof TourError ? error.message : error instanceof Error ? (error.stack ?? error.message) : String(error));
    return 1;
  })
  .then(async (code) => {
    await Promise.allSettled([closeAllRecorders(), stopAllApps()]);
    process.exit(code);
  });
