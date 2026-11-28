import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { catalogLocation, loadCatalog } from "../catalog.js";
import { gatherGitChanges } from "../context.js";
import { ClaudeCliModel } from "../model/claude-cli.js";
import { ReplayModel } from "../model/replay.js";
import type { Model } from "../model/types.js";
import { runPipeline, type PipelineOptions, type PipelineResult } from "../pipeline.js";
import { RunDir, type Manifest } from "../run.js";
import { writeReport } from "../sim/simulate.js";
import { STAGES, type WorkContext } from "../types.js";
import { createRunFolder } from "../util.js";
import { loadValidator } from "../validator.js";
import { catalogArg, formArg, main, numberArg, stageArg, userPath, validatorArg } from "./args.js";

const HELP = `Run the generation pipeline outside the simulator, or one stage of it.

npm run gen -- run --context <context.json> [--run <dir>]
npm run gen -- run --asked <text> --done <text> --repo <dir> --base <commit> --head <commit> [--run <dir>]
npm run gen -- stage <stage> --run <dir> [--visual <id>]
npm run gen -- status --run <dir>
npm run gen -- report --run <dir>

Stages in order: ${STAGES.join(", ")}. "stage" runs exactly one stage from the saved output of the stage before it,
and clears what later stages had written. "run" continues a run folder from the first stage that is not done.

  --context <file>      a WorkContext as JSON: asked, done, and optionally repo, files, diff, sources, commits, notes
  --from <stage>        with run: redo from this stage
  --to <stage>          with run: stop after this stage
  --model <id>, --effort <level>, --replay <run dir>, --form scene|visual, --validator auto|dist|src|stand-in, --catalog library|stand-in,
  --no-check, --concurrency <n>`;

async function buildContext(values: Record<string, string | boolean | undefined>): Promise<WorkContext | undefined> {
  if (typeof values.context === "string") return JSON.parse(await readFile(userPath(values.context), "utf8")) as WorkContext;
  if (typeof values.asked !== "string" || typeof values.done !== "string") return undefined;
  const context: WorkContext = { asked: values.asked, done: values.done };
  if (typeof values.repo === "string") {
    const root = userPath(values.repo);
    context.repo = { root };
    if (typeof values.base === "string" && typeof values.head === "string") {
      context.repo.base = values.base;
      context.repo.head = values.head;
      Object.assign(context, await gatherGitChanges(root, values.base, values.head));
    }
  }
  return context;
}

function printResult(result: PipelineResult): void {
  console.log(`ran: ${result.ran.join(", ") || "nothing"}`);
  for (const visual of result.visuals) {
    if (!visual.scene && !visual.visual) console.log(`${visual.id} (${visual.template}): not generated yet`);
    else console.log(`${visual.id} (${visual.template}): ${visual.valid ? "valid" : "invalid"}, ${visual.repairRounds} repair rounds, refs ${visual.refsOk ? "ok" : "broken"}${visual.sceneFile ? `, ${join(result.runDir, visual.sceneFile)}` : ""}`);
  }
  for (const failure of result.failures) console.log(`failed ${failure.stage}${failure.visual ? `/${failure.visual}` : ""}: ${failure.error}`);
}

void main(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      context: { type: "string" },
      asked: { type: "string" },
      done: { type: "string" },
      repo: { type: "string" },
      base: { type: "string" },
      head: { type: "string" },
      run: { type: "string" },
      visual: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      model: { type: "string" },
      effort: { type: "string" },
      replay: { type: "string" },
      form: { type: "string" },
      validator: { type: "string" },
      catalog: { type: "string" },
      "no-check": { type: "boolean" },
      concurrency: { type: "string" },
    },
  });
  const command = positionals[0];
  if (values.help || !command) {
    console.log(HELP);
    return values.help ? 0 : 2;
  }
  const runDir = values.run ? userPath(values.run) : null;
  if (command === "status" || command === "report") {
    if (!runDir) throw new Error(`${command} needs --run <dir>`);
    if (command === "report") {
      const result = await writeReport(runDir, null);
      console.log(`${result.summary}\n${result.reportHtml}\n${result.reportMarkdown}`);
      return result.exitCode;
    }
    const manifest = await new RunDir(runDir).readJson<Manifest>("run.json");
    for (const [stage, record] of Object.entries(manifest.stages)) console.log(`${stage}: ${record?.status}${record?.ms !== undefined ? `, ${Math.round(record.ms / 1000)} s` : ""}`);
    for (const [visual, records] of Object.entries(manifest.visuals)) {
      for (const [stage, record] of Object.entries(records)) console.log(`${stage}/${visual}: ${record?.status}${record?.error ? `: ${record.error}` : ""}`);
    }
    return 0;
  }
  let model: Model;
  if (values.replay) model = new ReplayModel(userPath(values.replay));
  else {
    const cli: ConstructorParameters<typeof ClaudeCliModel>[0] = {};
    if (values.model) cli.model = values.model;
    if (values.effort) cli.effort = values.effort;
    model = new ClaudeCliModel(cli);
  }
  const options: PipelineOptions = { runDir: runDir ?? (await createRunFolder(userPath(join("runs", "manual")))), model, log: (line) => console.log(line) };
  const form = formArg(values.form);
  if (form) options.form = form;
  options.validator = (await loadValidator(validatorArg(values.validator) ?? "auto")).validator;
  const catalog = catalogArg(values.catalog);
  if (catalog) options.catalog = await loadCatalog(catalogLocation(catalog));
  if (values["no-check"]) options.selfCheck = false;
  const concurrency = numberArg(values.concurrency, "concurrency");
  if (concurrency) options.concurrency = concurrency;
  const context = await buildContext(values);
  if (context) options.context = context;
  if (command === "run") {
    const from = stageArg(values.from);
    if (from) options.from = from;
    const to = stageArg(values.to);
    if (to) options.to = to;
    const result = await runPipeline(options);
    printResult(result);
    console.log(`run folder: ${options.runDir}`);
    return result.ok ? 0 : 1;
  }
  if (command === "stage") {
    const stage = stageArg(positionals[1]);
    if (!stage) throw new Error("stage needs a stage name");
    if (!runDir) throw new Error("stage needs --run <dir>");
    options.only = stage;
    if (values.visual) options.visuals = [values.visual];
    const result = await runPipeline(options);
    printResult(result);
    return result.failures.length === 0 ? 0 : 1;
  }
  console.log(HELP);
  return 2;
});
