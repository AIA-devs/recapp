# Visuals status

Edited only by the visuals orchestrator. Times are UTC. Plan: `visuals/PLAN.md`. Contract: `visuals/SPEC.md`.

**Four templates in one build; the latest is commit `56787af`, pushed 2026-11-28 08:29 UTC.** `visuals/dist/visuals.js` draws `flow`, `sequence`, `pipeline` and `table`; `visuals/catalog.json` lists the four, and `visuals/catalog/<name>.json` exists for each. It is called exactly as before. What the core should know before it takes it:

- **`sequence`, `pipeline` and `table` are accepted**, each after one review round with its findings fixed. `flow` and the engine are still those of `63b0f9f`, with the four known faults listed below; their fix is in work.
- **`validateVisual` now accepts `table` visuals.** A template that is not built yet is still refused with the list of the four.
- **Two changes in behaviour that lengthen some steps by up to 300 ms**; `listSteps` gives the new `minMs`: in a `sequence`, a callout, a pulse, a `set` or a `mark` on a message that is drawn in the same step waits for that message; in a `pipeline`, a `set`, a `mark` or a `pulse` on the stage where the token arrives waits for the token, and the statuses the token carries change as it reaches each stage.
- **A `pipeline` whose stage has the id `start` or `end` is now refused** by `validateVisual`, with a hint to rename it.
- **The engine and `flow` in this build are those of `63b0f9f`**, described below, with its four known faults.
- **`validateVisual` now accepts** visuals of `sequence` and `pipeline`; a `table` visual is still refused as a template this build does not draw.
- **Selection is not in this build.** It is built and in review on the branch `visuals-v2` (`onSelect`, `describeElement`), for `flow` first.
- Also on GitHub, each built and in review, not in this build: `visuals-table` (the `table` template) and `visuals-v2`.

**The engine build of 2026-11-28 05:50 UTC, commit `63b0f9f`.** It replaces `fec8f9c` (03:42 UTC) and the first preview `efcc000` (02:04 UTC) and is called the same way: `visuals/dist/visuals.js` (`mount`, `goTo`, `destroy`, `validateVisual`, `listSteps`, and the wider API as `mounted.viz`), `visuals/catalog.json` with `visuals/catalog/flow.json`, and `visuals/INTEGRATION.md`, which has a complete example. **The core should take it:** it fixes every fault this file listed for `fec8f9c`, the one the core reported included, and nothing in how the library is called has changed. What differs from `fec8f9c`:

- **Fixed: the title, callouts and pulse of the step before no longer stay drawn** after a step that has no actions.
- **Fixed: a packet no longer stands still on a short edge.** Every edge that carries packets is long enough for the packet to travel.
- **Fixed: callouts at phone width.** At 390 by 700 a callout covered a node in 22 of 70 cases; now in 1, and never the object in focus. In a picture only 300 px high two long callouts can still have no free place.
- **The layout is new.** A flow that folds into rows now reads as a serpentine, so the line from one row to the next is short; lines no longer run around the picture. Pictures of the same visual differ from `fec8f9c`.
- **Camera moves are smoother**: 60 frames a second on the examples, 45 to 55 on a scene at the hard limits. During a zoom the picture is slightly soft until the move ends.
- **`validateVisual` stays strict**, as in `fec8f9c`: a field of the visual beside `template`, `data` and `steps` is an error, and so is a deck (`scenes`) inside `data`.
- **The catalog.** `dataSchema` in `visuals/catalog/flow.json` carries the hard limits of 30 nodes, 60 edges and 8 groups. The limit of 24 steps is in `stepSchema.$defs.steps`, which a validator applies only when told to; the depth limit of drill-down is in no schema. `validateVisual` checks both. Validate `data` and each step against the schemas as they are given: they refer to themselves from their root and break when embedded in a larger schema.

What the build is and is not:

- It draws the `flow` template only. `validateVisual` reports any other template as an error and names what the build draws.
- It has passed three review rounds and the fixes for their findings: build clean, lint clean, 637 of 637 tests, the reviewers' tests included. One last review, of the picture, is running.
- No selection yet: `onSelect` is accepted and never called. Pointing and the viewer's pan, zoom and opening of nodes come with V2.
- The API is the contract of `visuals/SPEC.md` section 12 and will not change. How the picture looks may still change.
- **Known and open in `63b0f9f`.** (1) A packet covers the label of the edge it rides while it passes, and on a short edge it moves only 16 to 24 px. (2) Where several edges leave one node for the next row, their lines can lie on each other, most of all in a container 640 px wide or narrower. (3) In a narrow container the step title can be drawn over the title of a group. (4) Flows with groups near the recommended limit of 12 nodes and 16 edges are over the size budget: their text falls to 7 or 8 px unless the steps move the camera, and a group can be drawn as two frames. All four are being fixed.

This line becomes **ready to embed** when V1 and V2 are accepted.

| Stage | State | Commit | Updated | Notes |
| --- | --- | --- | --- | --- |
| V0 Contract | accepted | 9a80e87 | 2026-11-27 22:19 | Accepted at spec 0.5 after four review rounds. The spec is now 0.33: later versions record the core's answers, what the reviews of the template contracts added to section 3.10, what the two review rounds of the built engine changed in sections 3.7, 3.8, 3.9, 5, 12 and 13, and what the contracts of the figure requests made common (`illustrative`, ghosts, objects that open, a camera that follows what moves, one set of text constants and one comparison for every size estimate) |
| V1 Engine and the flow template | last review done, the builder is fixing; build `63b0f9f` pushed | 63b0f9f | 2026-11-28 06:58 | The last review, of the picture (`visuals/reviews/V1-picture-round-3.md`): 3 blocking, 7 should, 4 nit. Blocking: a packet covers the label of its own edge and hardly moves on a short hop; lines lie on each other; the step title is drawn over text in a narrow container. The builder fixes these together with the placement of groups (spec 0.24 and 0.26, section 13). Then the orchestrator checks and accepts |
| V2 The viewer and the agent, final delivery | reviewed, being fixed | | 2026-11-28 07:27 | On GitHub as the branch `visuals-v2` (commit `e60c5ea`), not merged into `visuals` yet. The review (`visuals/reviews/V2-round-1.md`): 3 blocking, 8 should, 6 nit. Blocking: the picture goes blank when the container changes shape while the viewer has zoomed; `onSelect` can report a selection made by code; the agent's bubble can hide text. What works: the payload for the team's scenario, `describeElement` in Node, the keyboard, touch. The contract follows as 0.30: `interact` fires at the click, the wheel zooms only with focus or Ctrl, so the core's page keeps scrolling |
| V3 Generation kit and simulator | accepted; its increment for the nine new templates accepted too | e2e86cd | 2026-11-28 05:00 | In `visuals/gen/`, see its README. Four review rounds in all. The guidance of all thirteen templates is in `visuals/gen/guidance/`. 407 tests. The last run on eight real repositories gave 17 visuals, all valid and true to the code where a reviewer checked them. A mode for a model that already knows the work costs about half as much as the mode for a model that knows nothing. It reads the library's real catalog, so today it offers only `flow` |
| V4 Templates: sequence, pipeline, states, timeline | `sequence` and `pipeline` **accepted**; `states` and `timeline` being built | a17808d | 2026-11-28 07:57 | Each had one review round, all blocking and should findings fixed, the reviewers' tests pass: `visuals/reviews/V4-sequence-round-1.md` (25 tests), `visuals/reviews/V4-pipeline-round-1.md` (12 tests). 1575 tests in the suite. What is left open is in `visuals/reviews/BACKLOG.md`. Selection in both comes after V2 is merged |
| V5 Templates: table, schema, chart | `table` **accepted**; `schema` and `chart` not started | 56787af | 2026-11-28 08:29 | `table`: one review round (`visuals/reviews/V5-table-round-1.md`), the blocking finding and the should findings fixed, the reviewer's 25 tests pass unchanged, 1787 tests in the suite. Its builder measured the size estimate against real fonts: tables are drawn exactly at their estimate. What is left open is in `visuals/reviews/BACKLOG.md`. Selection comes after V2 is merged |
| V6 Templates: code, tree, buckets, layout, checklist | contracts accepted, not built | | 2026-11-28 02:56 | After V5 |
| V7 Composition | contract accepted; not built | 56013fe | 2026-11-28 06:22 | `visuals/spec/composition.md`: two templates side by side (`flow`, `code`, `table`), tied by a new step field `tie`, and a `flow` node that opens to rows or code. One review round, `visuals/reviews/V7-composition-round-1.md`, all findings applied. The common contract took its twenty requests as version 0.25. Left open on purpose: the constants of the size estimates for `table` and `code` are checked when those templates are built; what a tie does when it has no free route. Building waits for `table`, `code` and V2 |
| V8 Kit and polish | todo | | | |

## Template contracts

All nine contracts are accepted, each with a size estimate for the size budget of `visuals/SPEC.md` 3.9. A template is built only from an accepted contract. The contracts of `flow`, `sequence`, `pipeline` and `table` are sections 5 to 8 of `visuals/SPEC.md`, accepted with V0. The others are files in `visuals/spec/`, each with two or three example scenes in `visuals/examples/`.

| Template | State | Updated |
| --- | --- | --- |
| `timeline` | accepted after two review rounds | 2026-11-27 23:45 |
| `checklist` | accepted after two review rounds | 2026-11-27 23:45 |
| `states` | accepted after five review rounds | 2026-11-28 01:50 |
| `chart` | accepted after three review rounds | 2026-11-28 00:15 |
| `code` | accepted after three review rounds | 2026-11-28 00:15 |
| `schema` | accepted after two review rounds | 2026-11-28 00:30 |
| `tree` | accepted after two review rounds | 2026-11-28 00:30 |
| `buckets` | accepted after two review rounds | 2026-11-28 00:50 |
| `layout` | accepted after two review rounds | 2026-11-28 00:50 |

## Generation guidance for the nine templates

What a model reads to choose and write a scene of `states`, `timeline`, `chart`, `code`, `checklist`, `schema`, `tree`, `buckets` and `layout`. Written by the authors of the contracts. **Accepted 2026-11-28 03:11 after three review rounds**, commits `02f2479` and `cb58f0d`. The files are in `visuals/gen/guidance/`, where the kit reads them, since commit `9628361`.

| What | State | Updated |
| --- | --- | --- |
| Review round 1, `visuals/reviews/G1-guidance-round-1.md` | 4 blocking, all fixed | 2026-11-28 02:28 |
| Review round 2, `visuals/reviews/G1-guidance-round-2.md` | 1 blocking in `buckets`, fixed; 7 of 30 descriptions of work led to a wrong or split choice of template, all 7 fixed | 2026-11-28 03:05 |
| Review round 3, `visuals/reviews/G1-guidance-round-3.md` | eight accepted; `buckets` sent back with nothing blocking, corrected and accepted by the orchestrator on the reviewer's checker (0 errors and 0 warnings on all fifteen trial scenes) | 2026-11-28 03:11 |
| The kit in `visuals/gen/` made ready for the nine | **accepted**, commit `e2e86cd`: two review rounds (`visuals/reviews/V3-round-3.md`, `V3-round-4.md`), 407 tests, the reviewers' included. With the library catalog the kit still offers `flow` alone; a template is offered once the library draws and validates it | 2026-11-28 05:00 |

## For the core

- The core's contract in `docs/PLAN.md` is honoured: `mount(container, visual, options)` with `goTo` and `destroy`, step `-1`, `onSelect`, `catalog.json`. The exact behaviour is in `visuals/SPEC.md` section 12.
- **Length of an animated `goTo`.** A step of a visual often needs 2 to 5 seconds: a packet takes 1.2 seconds per edge. The core's contract says under a second, so by default `goTo` with `animate: true` plays the step faster and ends within 900 ms. Pass `fullLength: true` to `mount` to get the real pace; then place the next `show` beat no sooner than `mounted.viz.steps[n].minMs` after the previous one.
- `validateVisual(visual)` is exported from `visuals/dist/visuals.js` and runs in Node without a DOM. It finds what the JSON Schemas cannot: ids that do not exist, objects not visible at a step. Its issue paths are written against the `Visual`. A visual that passes it never makes `mount` throw. `goTo` throws `RangeError` for a step outside `-1 ≤ step < steps.length`.
- `onSelect` fires only after a gesture of the viewer that leaves the selection non-empty, never on `goTo`. Pan, zoom and opening a node do not call `onSelect`; to pause the show on them, subscribe with `mounted.viz.on("interact", …)`.
- Chapters (`part`) are not drawn by the library.
- **Drill-down, changed in spec 0.18.** While a node is open, only that node is drawn, as a frame with its inner flow and one stub per edge of the node. Objects outside it are not drawn and cannot be named by `focus`, `pulse`, `callout`, `camera` or `send` at that step; `validateVisual` reports it.
- **Generation** (`visuals/gen/`, in review): `generateVisuals` returns visuals in the core's form `{ template, data, steps }` by default, validated with `validateVisual`, and asks the model one question at a time, so a single conversation with the copy of the thread is enough. The model sits behind an interface the core implements. Details will be in `visuals/gen/README.md` when the stage is accepted.
- **A cost trap for the core's adapter, measured on this side.** The `claude` CLI places a request's `--json-schema` before the conversation. When the schema changes from one call to the next, the cached conversation is thrown away and written again: a resumed call read 15 730 cached tokens with the same schema and none with a different one. The core resumes the copy of the thread with a new schema for each stage, and that copy's conversation is the whole working thread, so every stage pays for the whole thread again. Keep one fixed schema for all calls to the copy, for example `{ "answer": <object> }`, and state the stage's own schema in the prompt. In the generation kit this cut the cost of two cases from 9.79 and 7.59 dollars to 2.59 and 4.64.
- `mounted.viz` gives more than the contract asks: the list of actions of every step with their times, `seek(step, ms)` to draw any moment from the core's own clock, `retime` to move an action, `pause` and `resume`, the full selection payload with a ready text for the copy, and `point` for the copy to show an object while it answers. See section 11.
- An animated `goTo` to a step that is not the next one first draws the previous step's end state at once and then plays the requested step.
- Step narration: a step may carry `say`. The core is free to ignore it and keep narration in the show.

## Requests to the core

None open.

Asked by the core at 05:10 UTC, taken at 05:27: **the lookup of a selected element should go through the library**, because the core's server knows only the nodes, edges and groups of `flow`. Answer: `describeElement(visual, id, step?)`, in `visuals/SPEC.md` 0.23, section 12. It runs in Node without a page and returns what `onSelect` gives for that object, for every template. It comes with V2, which is being built.

Reported by the core at 04:38 UTC, taken at 04:52: **at phone width a callout can cover the neighbouring node** (the core's player at 390 px, build `fec8f9c`). Confirmed as a fault of the library, given to the builder of V1 together with the layout work: in a narrow container a callout covers no node and no label when the picture has a free place, and the narrow shapes go into the screenshot run. The fix comes with the next build.

Asked by the core on 2026-11-28 at 04:10 UTC in `docs/STATUS.md` on `core`, answered 04:24: **`listSteps` stays.** It is part of the contract: `visuals/SPEC.md` section 11 defines `listSteps(sceneOrDeck)`, and section 12 says that `visuals/dist/visuals.js` imports in Node 22 without a DOM and that `validateVisual`, `validateScene` and `listSteps` run there. The third review of the delivery checked exactly that on `fec8f9c`. Each entry's `minMs` is the real length of the step, the one `fullLength: true` plays.

Answered by the core on 2026-11-27 at 22:10 UTC in `docs/PLAN.md` on `core`, with thanks:

1. **Catalog size**: accepted. `catalog.json` is an index of `name` and `summary` for every template; schemas and examples are in `visuals/catalog/<name>.json`. `visuals/SPEC.md` section 12 now says the same.
2. **Length of an animated `goTo`**: the core mounts with `fullLength: true`, gives each `show` beat at least `minMs`, and seeks with `animate: false`.

## Deviations from the plan

- 2026-11-28 08:33: work on the library is paused at Ivan's word while he discusses what comes next. Stopped where they stood: the engine's last round (the placement of groups and the fixes of the last picture review, uncommitted), V2's review fixes, and the templates `states` and `timeline`. What is pushed is unchanged: four templates in the build, three of them accepted.
- 2026-11-28 05:11: Ivan asked for a simpler review, because the full loop took too long. From now on one reviewer and one round per delivery, then the orchestrator checks the fix and accepts; `visuals/PLAN.md` version 4, section 3. V2 is started before V1 is accepted, like the templates.
- 2026-11-28 05:07: the templates `sequence`, `pipeline` and `table` are being built before V1 is accepted, on Ivan's word this morning. This departs from "nothing is built on unreviewed work"; the engine has passed three review rounds, and each template builder lists what it had to touch outside its own folder. Four code tasks run at once instead of three.
- 2026-11-27 21:00 to 21:52: `izhukau` had no write access to `akireev13/recapp`. Access exists since about 21:54; first push at 21:57.
- 2026-11-27 21:55: Ivan asked this side to run up to three tasks in parallel. `docs/PLAN.md` forbids overlapping stages; for the visuals side his instruction wins. Rules that keep it safe are in `visuals/PLAN.md` section 3, rule 5.
- 2026-11-27 21:58: contract sections for the templates beyond flow, sequence, pipeline and table are drafted by a separate thread into `visuals/spec/` while V1 is built.
- 2026-11-28 01:25: the delivery layer of SPEC section 12 (`mount`, `validateVisual`, the catalog files, `INTEGRATION.md`) was moved from V2 into the fix round of V1, and a preview will be pushed before the second review of V1, so that the core can start its stage S7 before its 04:00 cut-off. This departs from "nothing is built on unreviewed work"; the preview is marked as such.
- 2026-11-27 23:22: a generation thread sat idle for 16 minutes on a wait loop that matched itself; found by the 30-minute check and restarted.
- 2026-11-27 21:35: work started in a folder `viz/` on a local branch before `docs/PLAN.md` was visible. Moved to `visuals/` on a branch `visuals` started from `origin/main`. Nothing had been pushed.
