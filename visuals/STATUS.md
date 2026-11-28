# Visuals status

Edited only by the visuals orchestrator. Times are UTC. Plan: `visuals/PLAN.md`. Contract: `visuals/SPEC.md`.

**Updated build pushed, 2026-11-28 03:42 UTC, commit `fec8f9c`.** It replaces the preview `efcc000` (02:04 UTC) and is called the same way: `visuals/dist/visuals.js` (`mount`, `goTo`, `destroy`, `validateVisual`, and the wider API as `mounted.viz`), `visuals/catalog.json` with `visuals/catalog/flow.json`, and `visuals/INTEGRATION.md`, which has a complete example. The core can take it by moving the embedded commit; nothing in how the library is called has changed. **Which one to embed today:** `fec8f9c`, as the core already plans. It looks better (packets, callouts, the size of text). It has fault (1) of the list below, which `efcc000` does not have, but the fault needs a step with no actions at all right after a step with a title, a callout or a pulse, and in 178 flows with 1573 steps that a model wrote with this side's prompts no step was without actions. The next build fixes it and brings the new layout; its commit will be named in this line. What differs from `efcc000`:

- **`validateVisual` is stricter.** A field of the visual beside `template`, `data` and `steps` is now an error, and so is a deck (`scenes`) inside `data`. If the core adds fields of its own to a visual, it has to strip them before `validateVisual` and `mount`. A packet whose path names what an open node hides is now reported.
- **The picture.** Packets are visible for their whole flight. Callouts lie inside the picture. Every label is 13 px in the library's own units, and at least 11 px on screen at 1280 by 720 for a scene that passes the size budget. A group may be drawn as a frame in two parts.
- **The catalog.** `flow` has a new summary, and `dataSchema` in `visuals/catalog/flow.json` now carries the hard limits of 30 nodes, 60 edges and 8 groups. The limit of 24 steps is in `stepSchema.$defs.steps`, which a validator applies only when told to; the depth limit of drill-down is in no schema. `validateVisual` checks both. Validate `data` and each step against the schemas as they are given: they refer to themselves from their root and break when embedded in a larger schema.

What the build is and is not:

- It draws the `flow` template only. `validateVisual` reports any other template as an error and names what the build draws.
- It has passed two review rounds by two reviewers each and the fixes for their findings: build clean, lint clean, 531 of 531 tests, the reviewers' tests included. The third round is running.
- No selection yet: `onSelect` is accepted and never called. Pointing and the viewer's pan, zoom and opening of nodes come with V2.
- The API is the contract of `visuals/SPEC.md` section 12 and will not change. How the picture looks may still change.
- **Known and open in `fec8f9c`.** (1) After a step that has no actions at all, for example one with only `say`, the title, callouts and pulse rings of the step before stay drawn until the next step. Until it is fixed, a visual should not have such a step after a step with a title or a callout. (2) A packet on an edge without a label between two close nodes can stand still instead of flying. (3) Large flows are still laid out poorly: a flow near the recommended limit of 12 nodes and 16 edges with long labels or with groups goes over the size budget, gets long lines around the picture, and its text falls under 11 px unless the steps move the camera. (4) Camera moves ran at about 47 frames a second on a loaded machine. All four are being worked on.

This line becomes **ready to embed** when V1 and V2 are accepted.

| Stage | State | Commit | Updated | Notes |
| --- | --- | --- | --- | --- |
| V0 Contract | accepted | 9a80e87 | 2026-11-27 22:19 | Accepted at spec 0.5 after four review rounds. The spec is now 0.23: later versions record the core's answers, what the reviews of the template contracts added to section 3.10, and what the two review rounds of the built engine changed in sections 3.7, 3.8, 3.9, 5, 12 and 13 |
| V1 Engine and the flow template | round 3 of logic: changes required; the builder is fixing; updated build pushed | fec8f9c | 2026-11-28 04:18 | Round 3, logic, API and delivery (`visuals/reviews/V1-logic-round-3.md`): 2 blocking, 2 should, 4 nit. Blocking: after a step with no actions the title, callouts and pulse of the step before stay on screen; a packet does not move on an edge too short for it. Delivery holds: no visual that passes `validateVisual` made `mount` throw. The builder fixes these together with the layout of large flows (spec 0.21 and 0.22, section 13) and the speed of camera moves. The picture is reviewed after that |
| V2 The viewer and the agent, final delivery | being built | | 2026-11-28 05:11 | Started before V1 is accepted, by Ivan's decision, in a checkout of its own: selection and its payload, `onSelect`, pan and zoom, opening by the viewer, pointing by the agent. It also adds the hook through which every template gives what selection needs |
| V3 Generation kit and simulator | accepted; its increment for the nine new templates accepted too | e2e86cd | 2026-11-28 05:00 | In `visuals/gen/`, see its README. Four review rounds in all. The guidance of all thirteen templates is in `visuals/gen/guidance/`. 407 tests. The last run on eight real repositories gave 17 visuals, all valid and true to the code where a reviewer checked them. A mode for a model that already knows the work costs about half as much as the mode for a model that knows nothing. It reads the library's real catalog, so today it offers only `flow` |
| V4 Templates: sequence, pipeline, states, timeline | `sequence` and `pipeline` being built | | 2026-11-28 05:07 | Started before V1 is accepted, by Ivan's decision of this morning, each in a checkout of its own on the engine of `fec8f9c`. `states` and `timeline` follow |
| V5 Templates: table, schema, chart | `table` being built | | 2026-11-28 05:07 | Started together with `sequence` and `pipeline`. `schema` and `chart` follow |
| V6 Templates: code, tree, buckets, layout, checklist | contracts accepted, not built | | 2026-11-28 02:56 | After V5 |
| V7 Composition | contract being written | | 2026-11-28 05:01 | `visuals/spec/composition.md`: two templates side by side, and another template inside a node. A document task beside the code tasks; building waits for the templates |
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
- **Faults of the first preview `efcc000`, fixed in `fec8f9c`**: a packet (`send`) whose path names nodes outside an open node passed `validateVisual` and was drawn over the open frame; packets faded out for part of their flight; a callout could lie partly outside the picture; edge labels and group titles could be under 11 px.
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

- 2026-11-28 05:11: Ivan asked for a simpler review, because the full loop took too long. From now on one reviewer and one round per delivery, then the orchestrator checks the fix and accepts; `visuals/PLAN.md` version 4, section 3. V2 is started before V1 is accepted, like the templates.
- 2026-11-28 05:07: the templates `sequence`, `pipeline` and `table` are being built before V1 is accepted, on Ivan's word this morning. This departs from "nothing is built on unreviewed work"; the engine has passed three review rounds, and each template builder lists what it had to touch outside its own folder. Four code tasks run at once instead of three.
- 2026-11-27 21:00 to 21:52: `izhukau` had no write access to `akireev13/recapp`. Access exists since about 21:54; first push at 21:57.
- 2026-11-27 21:55: Ivan asked this side to run up to three tasks in parallel. `docs/PLAN.md` forbids overlapping stages; for the visuals side his instruction wins. Rules that keep it safe are in `visuals/PLAN.md` section 3, rule 5.
- 2026-11-27 21:58: contract sections for the templates beyond flow, sequence, pipeline and table are drafted by a separate thread into `visuals/spec/` while V1 is built.
- 2026-11-28 01:25: the delivery layer of SPEC section 12 (`mount`, `validateVisual`, the catalog files, `INTEGRATION.md`) was moved from V2 into the fix round of V1, and a preview will be pushed before the second review of V1, so that the core can start its stage S7 before its 04:00 cut-off. This departs from "nothing is built on unreviewed work"; the preview is marked as such.
- 2026-11-27 23:22: a generation thread sat idle for 16 minutes on a wait loop that matched itself; found by the 30-minute check and restarted.
- 2026-11-27 21:35: work started in a folder `viz/` on a local branch before `docs/PLAN.md` was visible. Moved to `visuals/` on a branch `visuals` started from `origin/main`. Nothing had been pushed.
