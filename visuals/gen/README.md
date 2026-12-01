# Visuals generation kit and simulator

This package composes RECAPP visuals with a language model, in parts, and checks the result on real repositories. It holds:

- the **pipeline**: context → outline → objects → steps → validation with repair → self-check with one improvement, with the model behind an interface, in two modes: for a model that knows nothing (`fresh`) and for a copy of the coding agent's thread, which knows the work (`copy`);
- the **prompts** (`prompts/`) and the **guidance** the model reads (`guidance/`): how to cut work into visuals and steps, per template, with good and bad examples;
- two **model backends**: the local `claude` CLI in print mode (one process per request, or one conversation), and a replay of recorded answers;
- the **simulator**: runs a case on a real public repository end to end, draws every step in headless Chromium, measures how readable each step is, and writes a report;
- the **rubric** a reviewer judges a generated visual by (`RUBRIC.md`);
- the **evaluation set** (`cases/`): real merged changes, each a different kind of work;
- a **validate** command for a scene written by hand.

Contract: `visuals/SPEC.md`. Plan: `visuals/PLAN.md`, stage V3.

## Setup

```sh
cd visuals/gen
npm install          # .npmrc sets legacy-peer-deps: npm 10 fails on vitest's optional peers otherwise
npm run browser      # headless Chromium for the simulator's screenshots, once per machine
```

The package has no runtime dependencies. Playwright, Vitest, tsx, Ajv and TypeScript are development dependencies: the build, the simulator and the tests need them; the built pipeline does not.

The simulator calls `claude` from `PATH` (or `RECAPP_CLAUDE_BIN`). It runs it with `--safe-mode`, read-only tools (Read, Grep, Glob) and no MCP servers, in the checked-out repository.

## Run a case

```sh
npm run sim -- --list                     # the cases
npm run sim -- worker-idle-shutdown       # one case
npm run sim -- --all --parallel 4         # every case, four at a time
```

A run:

1. clones the case's repository shallowly into `~/.cache/recapp-visuals-cases/<case>/` (or `RECAPP_CASES_CACHE`) and checks out the change; two runs of one case in one command take turns at the checkout;
2. gathers the context: what was asked, what the agent reported, the changed files, the diff without lock files, the changed sources with line numbers, the commit messages;
3. runs the pipeline with the model, three visuals at a time;
4. draws every step with `visuals/dist/visuals.js`: the picture before the first step, and for each step the middle of its run (`seek(n, minMs / 2)`) and its end state (`seek(n, minMs)`). For every end state, in a frame of 1280 by 720, it measures the camera's scale and the smallest node label, and flags a step whose smallest label is under 11 px (SPEC section 13, "Readable at a glance"). Then it mounts the visual with `mount`, when the build has it, and goes through every step with `goTo`. Console errors, thrown errors and the library's `error` events are recorded, and every call into the page has a time limit (60 s for `createViz` and `ready`, 15 s for a `seek`), so a build that hangs fails the visual with a clear error instead of stopping the run. When the library's build was just rebuilt, rerun with `--from render` before looking for a fault in the scene;
5. writes `report.html`, one self-contained file with the screenshots inside, and its Markdown twin `report.md`. A case whose checkout fails gets a short report that says why.

Every run gets its own folder, `runs/<case>/<time>-<suffix>/`, created exclusively, so two runs started together never share one; `runs/<case>/latest` points at the newest. `runs/` is not kept in git. The command prints the report paths.

Exit code 0 means every visual is valid, every code reference is found, and nothing threw on the page. 1 means a visual is invalid after repair, a code reference is still broken after repair, a stage failed, or the page threw. 2 is a usage error. Limits broken, labels too small to read, a visual the core cannot mount with this build, and a failed self-check are listed in the report's notes for the reviewer; they do not change the exit code.

When `visuals/dist/visuals.js` does not exist yet, nothing is drawn and the report says so; the run still exits 0 unless `--require-render` is given. The report then still shows each step's length and actions when the library's `listSteps` can be loaded. Redraw a finished run without asking the model again:

```sh
npm run sim -- worker-idle-shutdown --run runs/worker-idle-shutdown/latest --from render --themes light,dark
```

Useful options (`npm run sim -- --help` lists all):

| Option | Meaning |
|---|---|
| `--model <id>`, `--effort <level>` | Model and effort of the `claude` CLI. Default `claude-opus-5-5`, the CLI's default effort |
| `--mode fresh\|copy` | `fresh` (default): one `claude` process per request, every prompt carries the context. `copy`: one `claude` conversation is first given the work as a briefing, then answers every stage with no context in the prompts, the way a copy of the agent's thread does in the product |
| `--replay <run dir>` | Answer from the model calls recorded in an earlier run, with no model. The run must be in the same form |
| `--run <dir>` | Continue that run folder; stages already done are not asked again. The folder must hold the same case |
| `--from <stage>`, `--to <stage>` | Redo from a stage, stop after a stage. Stages: `context`, `outline`, `objects`, `steps`, `validate`, `check`, and `render` for the simulator |
| `--form scene\|visual` | Which form the model repairs and which validator function gates it (see below) |
| `--library <file>` | Draw with another `visuals.js`, such as `test/fixtures/stub-visuals.js` to try the renderer |
| `--catalog library\|stand-in` | Which catalog to offer. Default: the library's as soon as `visuals/catalog.json` exists. `stand-in` offers the four hand-written templates, for example to replay a run recorded before the library had a catalog |
| `--no-check` | Skip the self-check |

## Read a report

The report has the case (request, the agent's report, the files, the diff), the run (models, validator, the templates offered and why others were not, form, model calls and cost, discarded calls of redone stages counted apart), the outline, and for each visual:

- a line with its validity, repair rounds, self-check outcome, code references and limits, and a note when it was judged by the structural stand-in because the library does not check that template yet;
- its **objects**: type, id, label, change mark, note, data, and every code reference with the source line it points at;
- its **steps**: narration next to the screenshots, or, for a template the library draws only as a placeholder, the state at the end of each step as text (the messages the cursor has drawn, the stages and their statuses, the tables after each change); the fields, the action schedule, the run length and the readability of each step;
- its **validation**: every round with its issues, broken references, limits broken, and what the model says it changed; the same for the improvement, with the reason when the improvement was thrown away;
- the model's **self-check**, marked as being about the version before the improvement when there was one;
- the **rubric** with the automatic facts filled in and empty **Verdict** and **Notes** cells for the reviewer (editable in the HTML; empty columns in the Markdown).

## The pipeline

| Stage | Model call | Reads | Writes |
|---|---|---|---|
| `context` | none | the `WorkContext` given by the caller | `context.json`, `context.md` (what a fresh model sees) |
| `outline` | `outline` | the work, the catalog index, the general guidance | `outline.json`: at most four visuals, each with template, question, purpose, what it must show, its objects and beats; plus what is left out |
| `objects` | `objects/<id>` per visual | the work, the outline, one template file, its guidance | `visuals/<id>/objects.json`: title, summary and the template's content |
| `steps` | `steps/<id>` | the work, the visual's plan, its objects and their ids, the step schema, guidance | `visuals/<id>/steps.json` |
| `validate` | `repair/<id>/<n>`, up to three | objects and steps | `draft.<form>.json`, `repair-<n>.<form>.json`, `validation.json`, `validated.<form>.json`, `refs.json` |
| `check` | `check/<id>` (and `check/<id>/retry`), then `improve/<id>` and `improve-repair/<id>/<n>` when a point fails | the validated visual, the other visuals of the outline, `RUBRIC.md` | `check.json`, `final.scene.json`, `final.visual.json`, `final.refs.json` |

Every model call is saved as `model/<key>.json` with its system text, prompt, schema and answer, or its error. `run.json` holds the status, time and number of calls of every stage; `result.json` the outcome per visual.

- **Validation** runs the library's validator, counts the limits of SPEC 3.9 and the kit's own rule of one to three sentences per `say`, and, when the work has a repository, checks every `ref`: the file exists (at the commit before the change for an object removed by `change`, by a step's `mark` or by a table's `apply`; at the new version otherwise), the symbol is defined there (a definition, an assignment or a quoted name, not a call or an import), a qualified symbol's owner occurs in the file or its path, and the line is at that definition or inside its body. Errors, broken references and broken limits go to the repair with their paths and hints, along with what the model said it changed last time. The loop stops when all three are clean, after three repairs, or when a repair call fails, and keeps the best round: valid first, then the fewest broken references, then the fewest broken limits.
- **Self-check**: the model judges the visual against the points of `RUBRIC.md` marked `model`, seeing the other visuals of the outline so that coverage and padding are judged for the set. A check that leaves points out is asked once more; one that still does not judge every point is recorded as failed, not as a pass. When a point fails the model writes one improved version, which is validated and repaired the same way, and kept only when it is valid, breaks no more references than the version before and has no limit breach the version before did not have (a trade of one breach for another is thrown away). An improvement that changes nothing is recorded as "the improvement changed nothing", never as improved. The model's verdicts are in the report for information only.
- **Run one stage** from the saved output of the stage before it: `npm run gen -- stage steps --run <dir> [--visual <id>]`. Running a stage clears what later stages of the same visual wrote; `npm run gen -- run --run <dir>` then continues from there. A stage whose input is missing fails and names the file it needs. In copy mode a stage whose input was written by an earlier run (a new conversation, which never saw it) gets that input in its prompt: the steps stage then carries the plan and the objects instead of "the objects you wrote in your last answer".
- **Resume** is for the same piece of work only. Running again on a folder skips the stages that are done; `--from <stage>` redoes from there. A call that gives a run folder a context for other work (another request, report or change) fails at once, names the folder and changes nothing in it: give each piece of work its own folder, or delete the old one to start over.
- **Replay**: `ReplayModel` answers from a folder of recorded calls, such as an earlier run folder recorded in the same form. It refuses a folder recorded in the other form, because the repair and improvement calls of one form do not fit the other, and a call that failed when it was recorded fails again when replayed.

### Two modes

| Mode | The model | What the prompts carry | Use it for |
|---|---|---|---|
| `fresh` | knows nothing; each request may go to a new process | the whole context (request, report, files, diff, changed sources with line numbers) in every prompt, and every guidance block every time | the simulator, and any model call without memory |
| `copy` | a copy of the coding agent's thread, or any model that keeps one conversation and already knows the work | no context at all. The first request says in two sentences what the task is and tells the model to rely on what it knows and to check the code with its tools; it carries the system rules. Later requests carry only what their stage adds: a guidance block, a schema or an example is sent the first time it is needed and later named as given earlier | the core |

In copy mode the requests must reach the model one at a time and in order, so the pipeline answers them one at a time whatever `concurrency` says.

Measured sizes are in the section "Sizes" below.

### Validator and catalog sources

`loadValidator()` takes the library's `validateScene` and `validateVisual` from `visuals/dist/visuals.js`, or else from `visuals/src/index.ts` when a TypeScript loader is running (the CLI commands and the tests run under one), or else uses the structural stand-in in `src/stand-in.ts`. In plain Node, as the core runs it, the source files are never used: it is the built library or the stand-in. When the library has no `validateVisual`, the kit derives it from `validateScene`, and, as SPEC section 12 requires for the core's form, a template the build does not draw is an error there, while `validateScene` passes it with a warning.

The stand-in checks fields, types, enums, ids, that every named id exists, the hard and recommended limits of SPEC 3.9, show and hide of messages, a message named before the cursor reaches it, patch keys by object type, and the order of inserts, updates and deletes in a table. It is not the library's validator: it does not check visibility through containers or anything about timing. When the library warns that it does not check a template yet, the stand-in's issues and warnings are added for that template, marked "(structural stand-in)", and the report says the visual was judged by the stand-in. The report and `run.json` name the validator used. `--validator dist|src|stand-in` forces one, and `--validator <file>.js` takes `validateScene` and `validateVisual` from that build, such as a copy of the committed `visuals.js` while the library is being rebuilt.

`catalogLocation()` is the one place that decides where the catalog comes from: the library's `visuals/catalog.json` and `visuals/catalog/<name>.json` as soon as `visuals/catalog.json` exists, otherwise the hand-written stand-ins of the same shape in `stand-in/`. The outline stage sees only the name and summary of every template offered; the objects and steps stages see one template file (its `dataSchema`, `stepSchema` and example) plus this kit's guidance for it. `dataSchema` is also the structured-output schema of the objects stage, and `stepSchema` that of the steps stage. A template is offered to the outline only when the catalog in use lists it and this kit has guidance for it, and, in the core's form, only when the library's build can draw it; the run's log and report name the templates left out and why.

The kit knows twenty templates: `flow`, `sequence`, `pipeline`, `table`, `states`, `timeline`, `chart`, `code`, `checklist`, `schema`, `tree`, `buckets`, `layout`, `graph-walk`, `anatomy`, `range`, `threshold-rails`, `ruler`, `formula` and `branch-map`. Each has `guidance/<name>.md`, and its `## Summary` section is the one source of the summary: the catalog carries the same text, and `catalog.test.ts` fails for a template of the library's or the stand-in catalog whose summary differs from its guidance file. The kit never offers more than the catalog in use lists, and nothing it writes into a prompt leads the model to another template:

- `guidance/general.md` writes every rule that holds for one template on a line of its own that names that template. The outline gets "Choosing visuals" without the lines of templates that are not offered; the objects and steps stages get "Objects", "Steps" and "Narration" with only the lines of the visual's own template.
- The outline lists the offered templates with their summaries. When those summaries name templates the catalog does not offer, the outline names exactly those as not available, and says to leave such a part out, name it in `skipped` and tell the rest with the templates listed.
- The guidance files of the templates name no other template outside their `## Summary`, which only the outline shows; `offered.test.ts` checks every section of every guidance file.
- Objects that are not code (the asks and risks of a `checklist`, the measured numbers of a `chart` and the times of a `timeline`, the example items of `buckets`) are named only on those templates' own lines. The generic text speaks of code and the outside systems it talks to, so a request, a report or a benchmark is never offered as an object to a template that has no place for it.
- A repair or an improvement must keep the template of the plan; one that answers another template, offered or not, gets an issue on `template` and goes back to the repair loop, and a round in another template is never the one kept.
- The sizes in the outline prompt, the limits in the objects and improvement prompts, the fields that may prepare hidden objects in the steps and repair prompts, and what shows where the story is in the steps prompt come from `src/templates.ts`, per template.
- The outline's answer schema lists only the offered templates, and an outline that names another is asked again, then fails with the problems of the first answer in its message.

The kit has no validator of its own for the nine newer templates. A template enters the catalog when the library draws and validates it; until then the kit knows how to write it but does not offer it. `src/objects.ts` knows the objects of all thirteen, with the derived ids their contracts give (`<from>-><to>` for transitions, relations and edges without an id, `<series>.<category>` for chart values, `<ask>-><work>` for checklist links, `<entity>.<field>` for schema fields), and never offers a `code` line by its derived number: steps name only the ids the author gave. `src/limits.ts` counts the recommended and hard limits of each contract's Limits section, the layers of a `states` picture and the states in one layer included, which follow from the breadth-first walk of states 7.1. It leaves two kinds to the library's warnings: every size estimate, which the size-budget warning carries, and the line ends on one side of a state (states 11), which depend on the layout. `nine-templates.test.ts` checks both on every scene of the nine in `visuals/examples/` and on the trial scenes of the guidance review, kept in `test/fixtures/trials/`.

### Scene or visual

The pipeline writes every visual in both forms: `final.scene.json` for `createViz`, and `final.visual.json` (`{ template, data, steps }`) for the core's `mount`. `form` decides which form the model sees during repair and improvement, and which validator function gates it: `validateScene` for `scene`, `validateVisual` for `visual`, whose issue paths read `data.nodes[2].group`. `result.json` records whether both forms validate alike. A run can be continued in the other form: the check stage converts the validated visual.

## How the core calls it

1. Build the kit once in the checkout, and keep it there: the prompts, guidance, stand-in catalog and rubric are read from `visuals/gen/` at run time, found by its `package.json`, so `dist/` cannot be copied elsewhere.

   ```sh
   cd visuals/gen && npm install && npm run build
   ```

   The build needs the development dependencies (TypeScript and Node's types). `npm install` brings the Playwright package too, but not a browser; only the simulator needs one (`npm run browser`). `dist/` is not kept in git.

2. Give the copy of the thread to the kit as a `Model`. The copy keeps one conversation, so use `mode: "copy"` (the default of `generateVisuals`): the prompts then carry no context, the copy answers from what it knows and reads the code with its own tools.

   In the snippet, `adapter` stands for the core's own way to send one prompt to the copy and get its structured answer back, `session` for the copy's conversation and `copyId` for whatever the core uses to tell its copies apart. With the `claude` CLI the copy is a fork of the agent's session: the first request runs `claude -p --resume <agent session> --fork-session --output-format json --json-schema <request.schema>`, which answers in a new session, and every later request of the run resumes that new session with `--resume <copy session>`. One conversation answers every request of a run. A run that is resumed later, or a stage run alone, may use a new copy: the kit then puts the inputs that copy never saw into the prompts (see "Run one stage").

   ```ts
   import { join } from "node:path";
   import { generateVisuals, type Model } from "../visuals/gen/dist/src/index.js";

   const model: Model = {
     name: "recapp-copy",
     async ask(request) {
       const prompt = request.system ? `${request.system}\n\n${request.prompt}` : request.prompt;
       const answer = await adapter.ask(session, prompt, request.schema, { copyId });
       return { data: answer.data, durationMs: answer.durationMs };
     },
   };

   const result = await generateVisuals({
     model,
     runDir: join(recapHome, "visuals", recapId),
     context: { asked, done, repo: { root: projectDir, base, head } },
   });

   if (result.failures.length > 0) log(result.failures);
   for (const visual of result.visuals) {
     if (visual.valid && visual.refsOk) show(visual.visual);
   }
   ```

- **A folder per piece of work.** `runDir` is resumed when it holds the same work and refused when it holds other work (see "Resume"). A new recap of new work needs a new folder.
- **Requests.** `request.schema` is a JSON Schema for the answer; the core's adapter passes it as `--json-schema`. In copy mode it is the same small schema for every request, `{ "answer": <object> }` (see "Sizes" for why), and the stage's own schema is text in the prompt: the kit unwraps `answer` itself and checks the shape of every answer. An answer without the field its stage needs (an outline without `visuals`, a repair without `fixed`, an improvement without `improved`, a check that leaves points out) is asked once more with a note that it could not be used; a second unusable answer fails the stage or ends the repair rounds, and is never taken as an answer. `request.system` is set on the first request only in copy mode, and is empty after it. `request.key` names the question (`outline`, `objects/<id>`, `repair/<id>/1` …). `request.cwd` is the repository root from the context; the copy already works there.
- **The context.** `asked` and `done` are required. `repo.root` turns on the reference check, which reads the working tree, so the tree must be at the change (`head`); `repo.base` lets it find references to removed code; without it, the references of removed objects are marked not checked (`unchecked: true`, `ok: true`) instead of broken, and are not sent to the repair. In copy mode nothing else is needed. In fresh mode, `gatherGitChanges(root, base, head)` fills `files`, `diff`, `sources` and `commits`, and the prompts carry them; the reference check also uses `files` to mark which references are in the diff.
- **The result.** `generateVisuals` never throws for a failed stage: check `result.failures` and `result.ok`. Each of `result.visuals` has `visual` (the core's `Visual`), `scene`, `valid`, `refsOk`, `issues`, `warnings`, `breaches` (limits broken), `selfCheck`, `question`. Show a visual only when `valid` and `refsOk`; a broken reference would reach the selection payload the copy answers from. `result.validator` names the validator used: in plain Node it is `visuals/dist/visuals.js` with the stand-in for templates the build does not check, or the stand-in alone before the library is built.
- **Options.** `form` (`"visual"` by default), `mode` (`"copy"` by default; `"fresh"` for a model without memory), `selfCheck` (default `true`; turning it off saves the check, the improvement and its repairs, the most expensive part), `maxRepairRounds` (default 3), `catalog` (default `loadCatalog()`), `validator`, `concurrency` (ignored in copy mode), `callTimeoutMs` (no limit by default), `log` (one line per event).
- **Time limits.** The kit sets no time limit on a model call unless `callTimeoutMs` is given; a call of the core's adapter that never returns makes `generateVisuals` wait for ever. Time out in the adapter, or pass `callTimeoutMs`: a call over the limit fails its stage with "the model call <key> did not finish within …" (the kit cannot stop the adapter's work, so the adapter should still stop its own process). The CLI backend of the simulator stops a call after 20 minutes.
- **Replay** works only from a run recorded in the same form; the simulator records in the scene form unless `--form visual` is given.

## Sizes

Characters of prompt and system text sent per call and per run, measured on the runs of 2026-11-28. Copy mode does not count the briefing the simulator gives the conversation first: in the product that is the thread itself.

| Case | Mode | Visuals | Calls | Characters per run | Largest call | Median call | Cost | Model time |
|---|---|---|---|---|---|---|---|---|
| api-created-at | fresh | 2 | 12 | 715 000 | 84 000 | 69 000 | $4.98 | 16 min |
| auth-pkce | fresh | 2 | 12 | 1 059 000 | 120 000 | 111 000 | $5.83 | 16 min |
| frontend-time-format | fresh | 2 | 11 | 1 340 000 | 158 000 | 140 000 | $7.80 | 15 min |
| migration-uuid-ids | fresh | 2 | 11 | 831 000 | 103 000 | 90 000 | $5.54 | 17 min |
| perf-body-decoding | fresh | 2 | 12 | 774 000 | 90 000 | 76 000 | $5.44 | 18 min |
| review-cli-type-union | fresh | 2 | 10 | 701 000 | 82 000 | 78 000 | $5.37 | 16 min |
| review-proxy-client-ip | fresh | 2 | 9 | 874 000 | 116 000 | 106 000 | $5.53 | 13 min |
| worker-idle-shutdown | fresh | 2 | 11 | 584 000 | 67 000 | 62 000 | $5.15 | 16 min |
| api-created-at | copy | 2 | 10 | 186 000 | 32 000 | 18 000 | $2.59 | 8 min |
| worker-idle-shutdown | copy | 3 | 15 | 254 000 | 30 000 | 18 000 | $4.64 | 15 min |

In fresh mode most of each prompt is the context (the diff and the changed sources with line numbers), and the largest call is the self-check, which carries the context, the rubric and the visual. In copy mode the largest calls are the repair, check and improvement, which carry the visual itself (20 000 to 30 000 characters); everything else is sent once per conversation. The simulator's briefing for copy mode was 47 000 and 37 000 characters.

The conversation of a copy keeps growing: by the last call of the worker case the model reread 374 000 tokens of conversation from its prompt cache. Two things keep that affordable:

- **One answer schema for every request.** The `claude` CLI puts the `--json-schema` of a request among the request's tool definitions, before the conversation, so a schema that changes from call to call invalidates the cached conversation: measured, a resumed call with the same schema read 15 730 tokens from the cache, one with another schema read none and wrote 15 899 again. In copy mode the pipeline therefore gives every request the same schema, `{ "answer": <object> }`, and states the stage's own schema in the prompt, once per distinct schema. With per-stage schemas the same two cases cost $9.79 and $7.59, almost every call rewriting the whole conversation into the cache; with the fixed schema, $2.59 and $4.64. A core that resumes a copy with `--json-schema` per call should keep that schema fixed too.
- **The cost the CLI reports in a resumed session is a running total.** The kit's backend records the difference per call; a caller that sums `total_cost_usd` over calls counts the same cost many times.

## Validate a scene written by hand

```sh
npm run validate -- path/to/scene.json
npm run validate -- path/to/visual.json --repo ~/project --base <commit before the change>
npm run validate -- scene.json --json
```

It finds the form from the shape, prints every issue with its path and hint, and with `--repo` checks every code reference too. Exit code 1 when anything is wrong.

## Add a case

1. Pick a merged change in a small public repository, of a kind of work the set does not have yet: `cases.test.ts` requires every case to have its own `kind`. Note the full hash of the commit before (`base`) and after (`head`); for a squash merge, `base` is the merge commit's parent.
2. Create `cases/<name>/case.json`:

   ```json
   {
     "name": "worker-idle-shutdown",
     "kind": "queue or background worker",
     "repo": "https://github.com/rq/rq",
     "change": { "title": "Fix job loss during idle worker shutdown", "url": "https://github.com/rq/rq/pull/2535", "base": "<40 hex>", "head": "<40 hex>", "depth": 2 },
     "asked": "What the person asked, in their words.",
     "done": "What the agent reported, such as the pull request's description."
   }
   ```

   `depth` is how many commits behind `head` are fetched, enough to reach `base` for the commit log.

3. Run it: `npm run sim -- <name>`. Keep the checkouts small: the eight current ones take about 50 MB.

## Add a template

When the library adds a template, it lists it in `visuals/catalog.json` and writes `visuals/catalog/<name>.json`, with the summary of the template's guidance file word for word. As long as `visuals/catalog.json` exists, the stand-ins in `stand-in/` are not read unless `--catalog stand-in` asks for them, so a template the library's catalog does not list is not offered, whatever `stand-in/` holds. From this kit's side a template needs `guidance/<name>.md` with the sections `## Summary`, `## Objects` (what the content holds and how to choose it), `## Steps` (the template's own step fields and how to cut a story into steps), `## Mistakes` and `## Good and bad`, its line in "Pick the template by the question" in `guidance/general.md` and any other line there that only it needs, its entry in `src/templates.ts`, its objects in `src/objects.ts` and its limits in `src/limits.ts`. The thirteen older templates have all of these; the seven newer ones (`graph-walk`, `anatomy`, `range`, `threshold-rails`, `ruler`, `formula` and `branch-map`) have the guidance, the line in `general.md` and the entry in `src/templates.ts`, and the kit reads their objects and counts their limits in the general way until `src/objects.ts` and `src/limits.ts` learn them. Until the guidance file exists the template is not offered to the outline, and the run says so. `catalog.test.ts` fails while a template of the catalog in use has no guidance, and while a guidance file lacks one of the five sections. Keep the examples away from the evaluation cases, so the evaluation does not test the prompt against its own answer. Then add a case whose work suits the template and run it.

## Tests

```sh
npm test            # vitest, no model needed: the pipeline runs on recorded or scripted answers
npm run typecheck
npm run lint        # the library's eslint rules over this package
```

The renderer tests run headless Chromium against `test/fixtures/stub-visuals.js`, a stand-in of the library's API, and are skipped when Chromium cannot start. The tests named `review-*` were written by the stage's reviewer.
