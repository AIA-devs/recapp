# Review: visuals V3 (generation kit), round 4: re-check of the fixes for round 3

Reviewer: independent; I wrote neither the kit nor the round-3 review. Checked: commit `b5d514e`, the fix `git diff 9628361 b5d514e -- visuals/gen`, against the eleven findings of `visuals/reviews/V3-round-3.md`, and nothing wider. The four `test/review3-*.test.ts` files are identical to the versions the round-3 reviewer left (compared with the checkpoints of 04:26 and 04:44).

What I ran:

- `npm ci` in `visuals/gen` and `visuals`. `npm test`: 28 files, 379 passed, 1 skipped (`review-sim`, which needs a run in `runs/`), all 119 round-3 tests included. With my files and the replays in `runs/`: 30 files, 407 passed, none skipped. `npm run typecheck` and `npm run lint` clean.
- The prompts as the model gets them, composed by `runPipeline` with a scripted model, in fresh mode, every stage forced (a repair and an improvement), for three catalogs: the library's (`flow`), the stand-in (four), and all thirteen built as the round-3 reviewer did.
- The two model runs the builder made after the fix, `runs/auth-pkce/latest` (`20261128-043251190Z-f1t9`) and `runs/perf-body-decoding/latest` (`20261128-043251191Z-acrc`), read-only, against the runs before the fix in the same folders (`…032641303Z-q22c`, `…033646955Z-slbj`). Both recorded the system prompt of `b5d514e` word for word.
- Switches of template with a stub model: 16 cases (section 2).
- The replay of the eight cases, each from its last model run, `--catalog stand-in`, validated and drawn with the committed `visuals/dist/visuals.js`.
- My tests, `test/review4-switch.test.ts` (17) and `test/review4-sources.test.ts` (10): all pass on `b5d514e`; 25 of the 27 fail on `9628361`.

## 1. The eleven

| # | Fixed by its meaning | Evidence |
|---|---|---|
| S1 | Yes | The five sentences in `timeline.md:11`, `states.md:51-52`, `code.md:47`, `schema.md:45` name no other template, and each still says what is wrong and what to do or avoid ("never invent durations"; states are values the code keeps; files and callers are not a code visual; a schema has no example values), true to the contracts. `offered.test.ts` now builds each template's doc from its own guidance file, so the hole of round-3 section 8 is closed |
| S2 | Yes | Composed prompts: in the library's and the stand-in catalog, no outline, objects, steps, repair or improvement prompt, and not the system prompt, offers an ask, a risk, a report, a measured number or an example item as an object. With all thirteen, the outline lists the four sources (`sourcesText`), the objects prompts of checklist, chart, timeline and buckets keep their own lines, and the steps prompts of chart and timeline keep "Numbers that the context does not give" and "Durations invented"; a `flow` in the same catalog gets none of them. Runs: before the fix, "The person's ask" (sequence participant), "Agent's report: which to use" (a table), "Ask: cheaper reads" and "Benchmark" (flow nodes); after the fix, none: the profile figure and the benchmark numbers now sit in the narration and in callouts on the `rawBody` group, both true to the report |
| S3 | Yes | `offeredOnly` compares with the planned template; an improvement to another offered template, valid by the stand-in, is refused in fresh and copy mode, scene and visual form (section 2) |
| S4 | Yes | `refs.ts` gives a field under an entity the id `<entity>.<field>`; `review3-refs` passes |
| N1 | Yes | `stateLayers` counts layers and states per layer by the breadth-first rule of states 7.1 (root `start` or the first state, all transitions, the unreached states as one extra layer); the README names the line ends as left to the library |
| N2 | Yes | "a depth of four below the roots" (tree), "below the root" (layout) |
| N3 | Yes | "Where a template differs:" is its own child line and is dropped with the flow-only catalog; the full set keeps it with its five lines |
| N4 | Yes | A round with the plan's template issue scores above every other; the draft is kept in a flow-only run and with an offered template (section 2) |
| N5 | Yes | The replay failure now carries the problems of the first answer |
| N6 | Yes | Not-offered sentence names only what the offered summaries name (checked on all thirteen summaries: no name in prose is missed) and gives the way out; packets only for `flow` in general, steps and improve; "up to about ten" gone; the `code` exception to "separate objects" added |
| N7 | Nothing to change in the kit, as proposed | The prompts are unchanged for it; `visuals/STATUS.md` at `b5d514e` carries no such sentence |

## 2. Switching template, once more

The stand-in catalog offers `flow` and `sequence`, and the sequence of the stand-in example is valid by the stand-in, so in these cases only the plan can refuse it. Planned `flow`, a scripted model, each case in fresh and copy mode and in the scene and the visual form:

| Case | Result |
|---|---|
| The improvement and all three improve-repairs answer the valid sequence | Every round gets the issue on `template` with the hint "Keep the template of the plan, "flow""; the improvement is thrown away; the final is the flow |
| The improvement is a sequence, the first improve-repair is the flow again | Taken; the final is the flow |
| An invalid draft, all three repairs answer the valid sequence | `validation.ok` false, the kept round is the draft, `validated` and `final` are the flow |
| An invalid draft, repair 1 a sequence, repair 2 a valid flow | Valid, the flow |

On `9628361` 16 of these 16 fail (the stub ignores the answer schema, which in fresh mode is the only guard the old code had).

## 3. Replay

All eight cases exit 0 with 17 visuals, all valid, all drawn. Six replay call for call. `api-created-at` and `frontend-time-format` need neither of the two repairs recorded for their flows, because the builder's head build estimated them at 122 and 115 label sizes wide and the committed build within the budget of 110: a difference of builds, not of the kit.

## 4. What is not clean

### N8. NIT: rule 1 of the system prompt now says facts come from the code alone

Where: `prompts/system.md:7`, "1. Facts come from the code." The fix shortened "Facts come from the code and the context". The rule's own last sentence ("If the context does not say it and you cannot read it in the code, leave it out"), RUBRIC T3, the narration rules and the performance-fix line ("Numbers only when the context gives them, such as a benchmark in the agent's report") all take the context as a source of facts, and the run after the fix rightly put the report's numbers into the narration of a flow. S2 needed only the sentences about objects. Proposed: "Facts come from the code and the context." and keep the rest of the rule as it is now.

Nothing else in the diff goes beyond the eleven: the changes to RUBRIC T1, the `ref` row and `objects.md` are parts of S2, and they hold, because the four templates keep their "no `ref`" lines.

## 5. Counts and verdict

- Findings: BLOCKING 0, SHOULD 0, NIT 1 (N8).
- The eleven: all fixed by their meaning; N7 needed no change in the kit.
- Tests: mine 27, all pass on `b5d514e`, 25 fail on `9628361`; the suite 407, all pass.

VERDICT: accept.
