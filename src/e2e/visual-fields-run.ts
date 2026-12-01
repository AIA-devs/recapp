import { closeSync, openSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { openLibrary } from "../visuals/library.js";
import { CLI, E2E_RUNS, USER_RECAPP_PORT } from "./paths.js";
import { childEnv, exitCode, freePort, installShutdown, RUN_ID, signalGroup, sleep, spawnOwned, stopOwnedProcesses, untrackGroup } from "./processes.js";
import { checkFieldVisuals, fieldRecaps, type FieldsTarget } from "./visual-fields-check.js";

const IDS: Record<string, string> = {
  flow: "f1e1d500",
  sequence: "f1e1d501",
  pipeline: "f1e1d502",
  table: "f1e1d503",
  anatomy: "f1e1d504",
  "branch-map": "f1e1d505",
  chart: "f1e1d506",
  checklist: "f1e1d507",
  formula: "f1e1d508",
  "graph-walk": "f1e1d509",
  range: "f1e1d50a",
  ruler: "f1e1d50b",
  states: "f1e1d50c",
  "threshold-rails": "f1e1d50d",
  timeline: "f1e1d50e",
  tree: "f1e1d50f",
};
const START_TIMEOUT_MS = 15_000;

installShutdown();

const runDir = join(E2E_RUNS, `${RUN_ID}-fields`);
const home = join(runDir, "home");
const screensDir = join(runDir, "screens");
const began = Date.now();

function log(line: string): void {
  console.log(`[${`${Math.round((Date.now() - began) / 1000)} s`.padStart(5)}] ${line}`);
}

async function health(port: number): Promise<number | null> {
  const answer = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) })
    .then((response) => response.json() as Promise<{ name?: string; pid?: unknown }>)
    .catch(() => null);
  return answer?.name === "recapp" && typeof answer.pid === "number" ? answer.pid : null;
}

async function main(): Promise<boolean> {
  await mkdir(home, { recursive: true });
  const library = await openLibrary();
  if (!library) throw new Error("The visuals library is not built in visuals/dist");
  const target: Omit<FieldsTarget, "url"> = { id: (template) => IDS[template] ?? "f1e1d5ff", cwd: home, generic: true };
  for (const { recap } of fieldRecaps(library, target)) {
    if (!recap) continue;
    await mkdir(join(home, "recaps", recap.id), { recursive: true });
    await writeFile(join(home, "recaps", recap.id, "recap.json"), JSON.stringify(recap, null, 2));
  }
  let port = await freePort();
  while (port === USER_RECAPP_PORT) port = await freePort();
  const logPath = join(runDir, "recapp.log");
  const output = openSync(logPath, "a");
  const child = (() => {
    try {
      return spawnOwned(process.execPath, [CLI, "serve"], { cwd: home, env: childEnv({ RECAPP_HOME: home, RECAPP_PORT: String(port), RECAPP_HOST: "127.0.0.1", RECAPP_VOICE: "fake" }), stdio: ["ignore", output, output] });
    } finally {
      closeSync(output);
    }
  })();
  let exited = false;
  child.once("exit", () => (exited = true));
  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while ((await health(port)) !== child.pid) {
      if (exited || Date.now() > deadline) throw new Error(`RECAPP did not start:\n${await readFile(logPath, "utf8").catch(() => "")}`);
      await sleep(200);
    }
    log(`RECAPP ${child.pid} on 127.0.0.1:${port}, RECAPP_HOME=${home}`);
    const summary = await checkFieldVisuals({ ...target, url: (id) => `http://127.0.0.1:${port}/r/${id}` }, library, screensDir, log);
    for (const warning of summary.warnings) log(`warning: ${warning}`);
    for (const problem of summary.problems) log(`PROBLEM: ${problem}`);
    log(`Screenshots in ${screensDir}`);
    return summary.problems.length === 0;
  } finally {
    await fetch(`http://127.0.0.1:${port}/api/shutdown`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(3000) }).catch(() => null);
    for (let waited = 0; !exited && waited < 5000; waited += 100) await sleep(100);
    if (!exited) signalGroup(child.pid, "SIGTERM");
    untrackGroup(child.pid);
    await stopOwnedProcesses();
  }
}

main().then(
  (ok) => {
    log(ok ? "Every step field plays" : "The step field check found problems");
    process.exitCode = exitCode(ok);
  },
  (error: unknown) => {
    console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
    process.exitCode = 1;
  },
);
