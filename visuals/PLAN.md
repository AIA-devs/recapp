# Visuals library: build plan

The plan of the visuals side of RECAPP. The shared rules for both agents are in `docs/PLAN.md` on `main`; this file adds what concerns only the visuals library. The visuals orchestrator owns it. Every builder and reviewer thread reads it first. The 30-minute check compares the real state against it.

Version 4, 2026-11-28 05:11 UTC. Version 4 follows Ivan's decisions of the morning of 2026-11-28: the templates and V2 start before V1 is accepted, and the review is one round by one reviewer (section 3, rules 3 to 5). Version 3, 2026-11-27 21:57 UTC. Version 2 followed the answers of the people (section 10). Version 3 adds parallel work and the simulator, both asked for by Ivan at 21:55.

## 1. Goal

A library that turns a short declarative description (JSON) into an animated 2D picture that explains how a piece of work behaves: services and what travels between them, call order, processes, states, data, numbers, code, files, screens. A narrator moves it step by step. The camera zooms and pans to direct attention, and zooming into an object reveals what is inside it. The viewer can select any object and ask about it, and the agent sees exactly what is selected.

The library also carries everything a model needs to write such descriptions well: the catalog of templates, the prompts, the code that generates a visual in stages, and the checks that tell the model what to fix.

## 2. Scope

In scope:

- the scene format and its validation;
- templates for every common thing people explain after agent work, see section 5;
- step-by-step animation driven by time, with instant jump to any step and any moment inside a step;
- camera moves and drill-down into objects;
- selection of objects and the description of the selection for the agent;
- the delivery files the core reads, `visuals/catalog.json` and `visuals/dist/visuals.js`, and the richer API behind them;
- the generation kit: prompts, staged generation code, repair loop, evaluation on real repositories;
- a playground page used for demos and visual review.

Out of scope, owned by the core: the player and its timeline, voice, the show script, where on the timeline each animation is placed, questions and answers, change requests, the recap of the night, the landing page.

## 3. Working rules

From the team discussions of 2026-11-27 and from `docs/PLAN.md`. Not optional.

1. **One orchestrator.** It plans, decides, accepts stages and talks to the people. It writes the contract itself. It does not write stage code, except trivial fixes.
2. **One thread per task.** Each task is built in its own new thread. The thread reports to the orchestrator and asks it when a contract question is unclear instead of guessing.
3. **One review after every finished part.** Changed on 2026-11-28 at Ivan's word: the full loop of the night, two reviewers and round after round until a clean verdict, took too long. Now one reviewer thread per delivery, one round, with no access to the builder's reasoning. It covers the code and the picture together:
   - reads the code for what makes a picture false, a throw, a broken promise to the core, or a fault a viewer would see;
   - writes tests only for the rules it suspects most, a few dozen and not a full suite, and runs the whole test suite;
   - takes screenshots of the examples in both themes and in a narrow container, and looks at them.
4. **Findings go back to the thread that wrote the code, once.** After the fix the orchestrator checks by itself: the reviewer's tests pass and are unchanged, the whole suite passes, and it has looked at the screenshots. Then it accepts. A second reviewer is called only when the first found a blocking fault in what tests cannot check, the picture, and the orchestrator cannot judge the fix itself. Small findings do not go back: the builder fixes them in passing or they are listed in `visuals/reviews/BACKLOG.md` for V8. Documents, that is contracts and guidance, get one review round, and the orchestrator decides what stays disputed. The price is known: every round of the night found real faults, so some will now show later.
5. **As many tasks that build or test code as the machine carries**, builders and reviewers counted together: 15 GB and four cores, about five; a new one starts only with 3 GB of memory available. Tasks that only write or review documents run beside them. Since the morning of 2026-11-28, at Ivan's word, a task may start on work that has been reviewed but is not accepted yet: the templates and V2 are built on the engine of `fec8f9c`. What keeps it from turning into a mess:
   - every builder works in a checkout of its own, commits to its own branch, and lists every file it touched outside its own folder;
   - the orchestrator merges each branch into `visuals`, runs the whole suite on the result, and pushes;
   - parallel tasks own different folders, listed in each task's brief;
   - when the engine changes under a template, its builder merges the new `visuals` into its branch.
6. **Push after every accepted stage** to the branch `visuals`, then update `visuals/STATUS.md`.
7. **Models.** Every builder and reviewer runs on Claude Opus 5.5 at effort xhigh. Fable only for the orchestrator.
8. **Code.** TypeScript, strict. No code comments. English only. Tests for logic.
9. **No deadline and no usage limit** for this side: a stage is done when it is right. Order of stages is the order of priority.
10. **Paths.** This side touches only `visuals/`. Reviews of the core's work go to `docs/reviews/<stage>.md` on the `visuals` branch.

## 4. Technical decisions

Fixed so that threads do not reopen them. Change only through the orchestrator.

- A separate package in `visuals/` with its own `package.json`. npm, Node 22. Built with Vite in library mode.
- `visuals/dist/visuals.js` is one ES module for the browser, needs no bundler, makes no network requests, and is committed, because the core loads it as a file.
- The core has no UI framework. It mounts into any DOM element.
- Rendering in SVG: sharp text, real DOM events for selection, theming through CSS variables.
- Layout is automatic. The author of a scene never writes coordinates. It is computed once for the whole scene, so objects do not jump between steps.
- A step is a state: the picture for step N is a pure function of the scene and N.
- Animation is a pure function of time: the picture at t milliseconds into step N depends only on the scene, N and t. The library can run its own clock or be driven frame by frame from outside. This is what lets the core place animations on its timeline and seek inside them.
- Colour: three neutral tones from white to black and one accent hue. Meaning is carried by shape, line style, fill pattern, weight and glyphs, never by a second hue. Light and dark themes are both built from these four.
- Motion respects `prefers-reduced-motion`.
- Tests with Vitest. Visual checks with Playwright screenshots, command `npm run shots`.

## 5. What people explain, and the template for it

| What needs explaining | Template |
|---|---|
| How a request or a piece of data travels through services, queues, databases | `flow` |
| What is inside one service or component, shown by zooming into it | `flow` with drill-down |
| Who calls whom and in what order: protocols, auth, retries | `sequence` |
| A process in stages: CI, a background job, a data pipeline, a rollout | `pipeline` |
| The life of one thing: order statuses, connection states, modes of a screen | `states` |
| When things happen and how long they take: sequential against parallel, a request waterfall, a schedule | `timeline` |
| Rows before and after: migrations, backfills, comparison of options | `table` |
| The shape of the data: tables, fields, relations | `schema` |
| Numbers before and after: speed, size, cost, coverage | `chart` |
| The key piece of code and what changed in it | `code` |
| Files and modules touched, a component tree, a call tree | `tree` |
| Things that pile up and move: queues, caches, rate windows, batches | `buckets` |
| The structure of a screen: regions, components, what changed on the page | `layout` |
| What was asked and what was done, open risks, a summary | `checklist` |

Every template follows the common rules of `visuals/SPEC.md`: the same step fields, marks, camera, selection and look.

## 6. Delivery to the core

The core's contract in `docs/PLAN.md` is honoured, with the deviations listed in `visuals/SPEC.md` section 12:

- `visuals/catalog.json` with `name`, `summary`, `dataSchema`, `stepSchema`, `example` per template;
- `visuals/dist/visuals.js` exporting `mount(container, visual, options)` with `goTo(step, { animate })` and `destroy()`, step `-1` being the state before the first step, and `onSelect` receiving at least `{ id, label }`.

On top of that the same module exports the richer API of `visuals/SPEC.md`: time-driven playback, camera, pointing, the full selection payload, validation with repair hints.

Agreed with the core on 2026-11-27 at 22:10 UTC (`docs/PLAN.md` on `core`): `catalog.json` is an index that lists every template with `name` and `summary` only, and each template's schemas and example live in `visuals/catalog/<name>.json`. The model first picks from the short list, then gets the one file it needs. The limit of eight templates is dropped. The core mounts with `fullLength: true`, gives each `show` beat at least the step's `minMs`, and seeks with `animate: false`.

## 7. Stages

A stage is accepted when every point of its definition holds, a reviewer has no blocking findings, the tests pass, and the orchestrator has checked the screenshots.

### V0. Contract

Owner: orchestrator. `visuals/SPEC.md` with the common rules and the templates `flow`, `sequence`, `pipeline` and `table`, example scenes, reviewed by an independent reviewer until accepted. The contract of every other template is a file `visuals/spec/<name>.md`, written under SPEC 3.10 by a separate thread, reviewed the same way, and accepted before the template is built.

### V1. Engine and the flow template

- Package scaffold, build to one ES module, tests, lint, `npm run shots`.
- Validation with errors that say where and how to fix. The structural part comes from a schema library that can emit JSON Schema, so the types, the strict rejection of unknown fields and the catalog schemas have one source. Cross-reference checks are written by hand.
- State computation for any step, with unit tests for jumping in any order. Unit tests also cover what the examples do not use: a hidden group, parallel edges with explicit ids, `label` and `sublabel` patches.
- The time-driven animation engine: every change of a step is an action with a start and a duration, a frame at any moment is computable, with unit tests that do not need a browser.
- The playback API of `visuals/SPEC.md` section 11 on the library's clock: `viz.steps` with `actions` and `minMs`, `listSteps`, `setStep`, `next`, `prev`, `seek`, `pause`, `resume`, `setRate` and `retime`. Unit tests compare `listSteps` with the hand-computed schedules of `visuals/reviews/V0-round-4.md` section 2.
- The `flow` template in full: every node kind, groups, edges, automatic layout, appear and disappear, focus, statuses, badges, change marks, packets, callouts, and the camera and drill-down as far as steps drive them (`camera` and `open`).
- Unit tests also cover `inside` at depth 2 with a group, a hidden inner node, and a step that sets `open` and `camera` together.
- Both themes in the four-tone palette.
- Playground: example picker, step controls, a scrubber inside the step, theme switch.
- Done when every flow example plays correctly forward, backward, by random jumps and by scrubbing, at 60 fps on a scene at the hard limits of the spec.

### V2. The viewer and the agent, final delivery

The thin delivery layer (`mount`, `validateVisual`, the catalog files, `INTEGRATION.md`) was moved into V1 on 2026-11-28 so that the core can embed before its 04:00 UTC cut-off; V2 completes it with selection.

- The viewer's view: pan, zoom, opening and closing nodes, hover notes, keyboard.
- Selection and its payload, pointing by the agent, `fit`.
- Unit tests cover opening and closing by the viewer and selection of inner objects.
- `visuals/catalog.json`, `visuals/dist/visuals.js` with `mount` as the core expects, `visuals/INTEGRATION.md` with a complete example.
- `goTo` with the rate of `visuals/SPEC.md` section 12 and `fullLength`, and `validateVisual` running in Node 22 without a DOM.
- Done when the scenario from the team discussion works (two databases and an arrow, select one, the payload names it, its role and its connections), drill-down works on an example, a page that uses only `mount`, `goTo` and `destroy` plays an example, and a page that drives an example only through `seek` from its own clock draws the same frames as the library's own playback.
- After acceptance `visuals/STATUS.md` says **ready to embed**. This is the stage the core's S7 waits for.

### V3. Generation kit and simulator

Lives in `visuals/gen/` with its own `package.json`. Starts together with V1, because its first half needs only the contract.

- **The simulator**: one command runs a case from start to end. A case is a real repository at a real change plus what was asked. The simulator gathers the context, runs the generation in stages, validates and repairs, renders every step of every visual to screenshots in a headless browser, and writes a report a reviewer can judge: the outline, each visual with its screenshots and narration side by side, the validation log, the rubric to fill in. Reviewers of every later stage use it to check that generated visuals are correct.

- The catalog as the model sees it: when to use which template, how to cut a piece of work into scenes and steps, good and bad examples.
- Generation in stages, as code with the model behind an interface: outline of the visuals for a piece of work, then the objects of one visual, then its steps, then validation and repair from the issues, then a self-check against a rubric. Each stage can be run and inspected alone.
- A command that validates a scene file and prints the issues, for an agent that writes scenes by hand.
- Evaluation on real work: for several real repositories and tasks a fresh agent runs the generation, the result is rendered, and a reviewer judges it against the rubric and says what to improve. Failures are fixed in the prompts, the catalog or the validator, never by hand in the output.
- Done when the evaluation set passes the rubric twice in a row.

### V4 to V6. Templates

One task per template, in this order. Each task delivers the template, its section in the spec, its catalog entry, its generation prompt, its examples and its evaluation case.

- V4: `sequence`, `pipeline`, `states`, `timeline`. Unit tests cover `mark` on a message.
- V5: `table`, `schema`, `chart`. Unit tests cover `removeColumn`.
- V6: `code`, `tree`, `buckets`, `layout`, `checklist`.

### V7. Composition

- Two templates side by side in one scene, with steps that address both: code next to a diagram, a table next to a flow.
- Drill-down into an object that holds a different template: zoom into a database and see its rows, zoom into a service and see its code.

### V8. Kit and polish

React wrapper, a standalone page for iframe embedding, a performance pass, an accessibility pass, a gallery of every template.

### After the last stage, or when blocked

Review the core's latest pushed stage into `docs/reviews/<stage>.md`, and help the core embed.

## 8. Push and status protocol

- Branch `visuals`, started from `main`. Only files under `visuals/`, plus `docs/reviews/` for reviews of the core.
- Before each push: `git fetch`, then merge `origin/main` when it has moved. Never force-push.
- `visuals/STATUS.md` holds the stage table (stage, state, commit, date, notes), the line "ready to embed", requests to the core, and deviations from this plan.
- Reviews of this side's own stages are saved as `visuals/reviews/<stage>-round-<n>.md`.
- The core's status is read with `git show origin/core:docs/STATUS.md`.

## 9. The 30-minute check

Every 30 minutes the orchestrator is woken and verifies:

1. at most three tasks that build or test code run at once, and every task builds only on accepted work or on the contract;
2. nothing is built on a task that has not passed its review;
3. every accepted stage has its review files and a commit, pushed when access allows;
4. the active thread is alive and moving, not waiting on a question nobody answered;
5. every thread was started on Opus 5.5 at xhigh;
6. `visuals/STATUS.md` matches reality;
7. what the core has pushed since the last check, and whether it asks anything of this side or has answered a request.

A deviation is fixed at once and noted in `visuals/STATUS.md`.

## 10. Decisions

Answered by Ivan and Andrei on 2026-11-27.

- The method of work is section 3. There is no separate document.
- Builders and reviewers run on Opus 5.5 at xhigh.
- This side pushes to its own branch.
- Each side keeps its own status file. Reviews of the other side are files.
- The platform is written in TypeScript.
- Raw discussion texts are not pushed.
- Templates must cover every common scenario. Order does not matter, nothing is cut.
- Everything is 2D. The camera zooms and pans to direct attention. Zooming into an object reveals its parts.
- The current focus is generation, animation and the whole flow of composing a visual in parts.
- Colour: three neutral tones from white to black and one accent.
- Visuals are composed by the core's narrating copy, with the prompts, structure and code written by this side.
- Reviewers write and run tests. Generation prompts are tested on real repositories.
- The timeline and the placement of animations on it belong to the core. This side provides the hooks.
- Threads run with full access.
- No usage limit and no deadline for this side.
- The recap of the night is the core's job.

## 11. Open points

- Write access for `izhukau` exists since about 21:54 UTC. Before that, stages were committed locally only.
- `docs/PLAN.md` says "no AI attribution in commits". Commits on this side carry a co-author line by the standing instruction of this environment. Ivan was asked twice and told that without an answer the line stays; he granted push access without answering, so the line stays until he says otherwise.
