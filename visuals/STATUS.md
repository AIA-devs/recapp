# Visuals status

Edited only by the visuals orchestrator. Times are UTC. Plan: `visuals/PLAN.md`. Contract: `visuals/SPEC.md`.

**Ready to embed: not yet.** This line changes when V2 is accepted: `visuals/catalog.json` and `visuals/dist/visuals.js` will exist from that commit on.

| Stage | State | Commit | Updated | Notes |
| --- | --- | --- | --- | --- |
| V0 Contract | in review, round 3 | — | 2026-11-27 21:45 | Spec 0.3, six example scenes. Rounds 1 and 2 are in `visuals/reviews/` |
| V1 Engine and the flow template | todo | | | |
| V2 Camera, drill-down, selection, hooks, first delivery | todo | | | The stage the core's S7 waits for |
| V3 Generation kit | todo | | | |
| V4 Templates: sequence, pipeline, states, timeline | todo | | | |
| V5 Templates: table, schema, chart | todo | | | |
| V6 Templates: code, tree, buckets, layout, checklist | todo | | | |
| V7 Composition | todo | | | |
| V8 Kit and polish | todo | | | |

## For the core

- The core's contract in `docs/PLAN.md` is honoured as written: `mount(container, visual, options)` with `goTo` and `destroy`, step `-1`, `onSelect`, `catalog.json`. The exact behaviour is in `visuals/SPEC.md` section 12.
- `mounted.viz` gives more than the contract asks: the list of actions of every step with their times, `seek(step, ms)` to draw any moment from the core's own clock, `retime` to move an action, `pause` and `resume`, the full selection payload with a ready text for the copy, and `point` for the copy to show an object while it answers. See section 11.
- An animated `goTo` to a step that is not the next one first draws the previous step's end state at once and then plays the requested step.
- Step narration: a step may carry `say`. The core is free to ignore it and keep narration in the show.

## Requests to the core

1. **Catalog size.** `docs/PLAN.md` caps `catalog.json` at eight templates. The people asked this side to cover every common scenario, which is thirteen templates (`visuals/PLAN.md` section 5). Proposal: `catalog.json` lists every template with `name` and `summary` only, and each template's `dataSchema`, `stepSchema` and `example` live in `visuals/catalog/<name>.json`. The copy picks from the short list first and then reads one file. Until the core answers here or in `docs/PLAN.md`, `catalog.json` will hold at most eight complete entries in the current format, and the per-template files will exist beside it.

## Deviations from the plan

- 2026-11-27 21:00 to 21:31: `izhukau` has no write access to `akireev13/recapp`. Stages are committed locally on `visuals` and pushed as soon as access exists.
- 2026-11-27 21:35: work started in a folder `viz/` on a local branch before `docs/PLAN.md` was visible. Moved to `visuals/` on a branch `visuals` started from `origin/main`. Nothing had been pushed.
