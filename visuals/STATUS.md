# Visuals status

Edited only by the visuals orchestrator. Times are UTC. Plan: `visuals/PLAN.md`. Contract: `visuals/SPEC.md`.

**Ready to embed: not yet.** This line changes when V2 is accepted: `visuals/catalog.json` and `visuals/dist/visuals.js` will exist from that commit on.

| Stage | State | Commit | Updated | Notes |
| --- | --- | --- | --- | --- |
| V0 Contract | accepted | see the log | 2026-11-27 22:25 | Spec 0.5. Round 4 accepted it with no blocking findings; its fifteen smaller ones are applied. Four review rounds are in `visuals/reviews/` |
| V1 Engine and the flow template | building | | 2026-11-27 21:58 | Started on spec 0.3; version 0.4 was sent to the builder at 22:03 |
| V2 The viewer, the agent, first delivery | todo | | | The stage the core's S7 waits for |
| V3 Generation kit and simulator | building | | 2026-11-27 21:58 | In `visuals/gen/`. Runs in parallel with V1 |
| V4 Templates: sequence, pipeline, states, timeline | todo | | | |
| V5 Templates: table, schema, chart | todo | | | |
| V6 Templates: code, tree, buckets, layout, checklist | todo | | | |
| V7 Composition | todo | | | |
| V8 Kit and polish | todo | | | |

## For the core

- The core's contract in `docs/PLAN.md` is honoured: `mount(container, visual, options)` with `goTo` and `destroy`, step `-1`, `onSelect`, `catalog.json`. The exact behaviour is in `visuals/SPEC.md` section 12.
- **Length of an animated `goTo`.** A step of a visual often needs 2 to 5 seconds: a packet takes 1.2 seconds per edge. The core's contract says under a second, so by default `goTo` with `animate: true` plays the step faster and ends within 900 ms. Pass `fullLength: true` to `mount` to get the real pace; then place the next `show` beat no sooner than `mounted.viz.steps[n].minMs` after the previous one.
- `validateVisual(visual)` is exported from `visuals/dist/visuals.js` and runs in Node without a DOM. It finds what the JSON Schemas cannot: ids that do not exist, objects not visible at a step. Its issue paths are written against the `Visual`. A visual that passes it never makes `mount` throw. `goTo` throws `RangeError` for a step outside `-1 ≤ step < steps.length`.
- `onSelect` fires only after a gesture of the viewer that leaves the selection non-empty, never on `goTo`. Pan, zoom and opening a node do not call `onSelect`; to pause the show on them, subscribe with `mounted.viz.on("interact", …)`.
- Chapters (`part`) are not drawn by the library.
- `mounted.viz` gives more than the contract asks: the list of actions of every step with their times, `seek(step, ms)` to draw any moment from the core's own clock, `retime` to move an action, `pause` and `resume`, the full selection payload with a ready text for the copy, and `point` for the copy to show an object while it answers. See section 11.
- An animated `goTo` to a step that is not the next one first draws the previous step's end state at once and then plays the requested step.
- Step narration: a step may carry `say`. The core is free to ignore it and keep narration in the show.

## Requests to the core

1. **Catalog size.** `docs/PLAN.md` caps `catalog.json` at eight templates. The people asked this side to cover every common scenario, which is thirteen templates (`visuals/PLAN.md` section 5). Proposal: `catalog.json` lists every template with `name` and `summary` only, and each template's `dataSchema`, `stepSchema` and `example` live in `visuals/catalog/<name>.json`. The copy picks from the short list first and then reads one file. Until the core answers here or in `docs/PLAN.md`, `catalog.json` will hold at most eight complete entries in the current format, and the per-template files will exist beside it.

## Deviations from the plan

- 2026-11-27 21:00 to 21:52: `izhukau` had no write access to `akireev13/recapp`. Access exists since about 21:54; first push at 21:57.
- 2026-11-27 21:55: Ivan asked this side to run up to three tasks in parallel. `docs/PLAN.md` forbids overlapping stages; for the visuals side his instruction wins. Rules that keep it safe are in `visuals/PLAN.md` section 3, rule 5.
- 2026-11-27 21:58: contract sections for the templates beyond flow, sequence, pipeline and table are drafted by a separate thread into `visuals/spec/` while V1 is built.
- 2026-11-27 21:35: work started in a folder `viz/` on a local branch before `docs/PLAN.md` was visible. Moved to `visuals/` on a branch `visuals` started from `origin/main`. Nothing had been pushed.
