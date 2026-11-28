import { parseArgs } from "node:util";
import { listCases } from "../sim/cases.js";
import type { Theme } from "../sim/render.js";
import { simulateMany, type SimStage, type SimulateOptions } from "../sim/simulate.js";
import { catalogArg, formArg, main, numberArg, stageArg, userPath, validatorArg } from "./args.js";

const HELP = `Run simulator cases: gather the context from a real repository, generate visuals, validate and repair, render every step, write a report.

npm run sim -- <case> [<case> ...]       run these cases (folder names in cases/)
npm run sim -- --all                     run every case
npm run sim -- --list                    list the cases

  --model <id>          model for the claude CLI (default claude-opus-5-5)
  --effort <level>      effort for the claude CLI (low, medium, high, xhigh, max)
  --replay <run dir>    answer from the model calls recorded in an earlier run instead of the model
  --run <dir>           continue this run folder instead of starting a new one (one case)
  --from <stage>        redo from this stage: context, outline, objects, steps, validate, check, render
  --to <stage>          stop the generation after this stage
  --no-render           do not draw screenshots
  --require-render      fail when nothing could be drawn
  --themes <list>       light, dark or light,dark (default light)
  --library <file>      the visuals.js to draw with (default visuals/dist/visuals.js)
  --form <form>         scene or visual: the form the model repairs and the validator gates (default scene)
  --validator <which>   auto, dist, src, stand-in, or a visuals.js file (default auto)
  --catalog <which>     library or stand-in (default: the library's when visuals/catalog.json exists)
  --no-check            skip the self-check against the rubric
  --mode <mode>         fresh (default): the model knows nothing and every prompt carries the context;
                        copy: one claude conversation is first given the work, then answers every stage
                        with no context in the prompts, as a copy of the agent's thread would
  --concurrency <n>     visuals generated at once in one case (default 3)
  --parallel <n>        cases run at once (default 2)

Exit code: 0 when every visual is valid and nothing threw on the page, 1 otherwise, 2 on a usage error.`;

void main(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      all: { type: "boolean" },
      list: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      model: { type: "string" },
      effort: { type: "string" },
      replay: { type: "string" },
      run: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      "no-render": { type: "boolean" },
      "require-render": { type: "boolean" },
      themes: { type: "string" },
      library: { type: "string" },
      form: { type: "string" },
      validator: { type: "string" },
      catalog: { type: "string" },
      "no-check": { type: "boolean" },
      concurrency: { type: "string" },
      parallel: { type: "string" },
      mode: { type: "string" },
    },
  });
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const cases = await listCases();
  if (values.list) {
    console.log(cases.join("\n"));
    return 0;
  }
  const names = values.all ? cases : positionals;
  if (names.length === 0) {
    console.log(HELP);
    return 2;
  }
  const options: SimulateOptions & { parallel?: number } = { log: (line) => console.log(line) };
  if (values.model) options.modelName = values.model;
  if (values.effort) options.effort = values.effort;
  if (values.replay) options.replay = userPath(values.replay);
  if (values.run) options.runDir = userPath(values.run);
  const from = stageArg(values.from, ["render"]);
  if (from) options.from = from as SimStage;
  const to = stageArg(values.to);
  if (to) options.to = to;
  if (values["no-render"]) options.render = false;
  if (values["require-render"]) options.requireRender = true;
  if (values.themes) options.themes = values.themes.split(",").map((theme) => theme.trim()).filter((theme): theme is Theme => theme === "light" || theme === "dark");
  if (values.library) options.library = userPath(values.library);
  const form = formArg(values.form);
  if (form) options.form = form;
  const validator = validatorArg(values.validator);
  if (validator) options.validator = validator;
  const catalog = catalogArg(values.catalog);
  if (catalog) options.catalog = catalog;
  if (values["no-check"]) options.selfCheck = false;
  if (values.mode !== undefined) {
    if (values.mode !== "fresh" && values.mode !== "copy") throw new Error(`--mode is fresh or copy, not "${values.mode}"`);
    options.mode = values.mode;
  }
  const concurrency = numberArg(values.concurrency, "concurrency");
  if (concurrency) options.concurrency = concurrency;
  const parallel = numberArg(values.parallel, "parallel");
  if (parallel) options.parallel = parallel;
  const results = await simulateMany(names, options);
  console.log("");
  for (const result of results) {
    console.log(result.summary);
    for (const problem of result.problems) console.log(`  - ${problem}`);
    if (result.reportHtml) console.log(`  report: ${result.reportHtml}`);
    if (result.reportMarkdown) console.log(`          ${result.reportMarkdown}`);
  }
  return results.some((result) => result.exitCode !== 0) ? 1 : 0;
});
