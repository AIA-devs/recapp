# Review: visuals V3 (generation kit and simulator), round 1

Reviewer: independent. I did not write `visuals/gen/` and did not see the builder's reasoning. I read `visuals/PLAN.md` sections 1, 3, 5, 6 and V3, `visuals/SPEC.md` 0.12 in full, the section "Contract between core and visuals" of `docs/PLAN.md`, `visuals/gen/README.md`, `visuals/gen/RUBRIC.md`, all of `visuals/gen/src`, `prompts/`, `guidance/`, `stand-in/` and the tests.

What I ran:

- `npm test`: 85 tests, 84 pass. The one failure is `cases.test.ts`, which hard-codes six cases and fails as soon as my two cases exist (finding 17). Before my cases were added it passed.
- `npm run typecheck`: clean. There is no lint script in `visuals/gen`, and `visuals/eslint.config.js` ignores `gen/**`; forcing it with `npx eslint --no-ignore gen/src gen/test` from `visuals/` is clean.
- My tests, `visuals/gen/test/review-*.test.ts`: 33 tests, 26 fail on purpose. Each failing test states the behaviour I expect, so it passes once the finding is fixed. `npx vitest run test/review-*.test.ts`.
- The six builder runs in `visuals/gen/runs/<case>/latest/` (all `20261127-225451Z`), checked against the code in `~/.cache/recapp-visuals-cases/`.
- Two new cases, `cases/review-proxy-client-ip` (go-chi/chi #1214, a security fix in Go middleware) and `cases/review-cli-type-union` (sharkdp/fd #2100, filter logic in a Rust CLI), run with the real model: `runs/review-proxy-client-ip/20261127-233508Z`, `runs/review-cli-type-union/20261127-233508Z`. Both exit 0.
- A fresh rerun of `api-created-at`: `runs/api-created-at/review-rerun-20261127-233507Z` (run with `--run` so that `latest` still points at the builder's run). Exit 0.
- A script outside the repository that calls the pipeline the way the core would (point 6), on a build of the kit made into my scratch folder.

Paths in findings are relative to `visuals/gen/` unless they start with `visuals/`.

## 1. Findings

### F1. BLOCKING: a second call with the same run folder returns the visuals of the earlier work

Where: `src/pipeline.ts:181-187` (`wanted`), `src/pipeline.ts:275` (`storedContext`), `src/pipeline.ts:333` (`generateVisuals`), README "How the core calls it".

`runPipeline` skips every stage whose record in `run.json` is `done`. The `context` stage is one of them, so when the folder already holds a finished run, the `context` the caller passes is ignored: `context.json` is not rewritten, the outline is not redone, and the old visuals come back with `ok: true`. Nothing compares the new context with the stored one. The README's own example for the core is `runDir: join(recapHome, "visuals")`, and it never says the folder must be new for each piece of work. A core that keeps one home per thread and makes a new recap after more work (S6 in `docs/PLAN.md`: "When the work is finished, RECAPP offers a new recap") shows the old visuals for the new work, silently.

Reproduce: `npx vitest run test/review-pipeline.test.ts -t "earlier context"`. The second call passes a different `asked`; `context.json` keeps the first one and the result has the first outline's visual.

Fix should achieve: a call whose context differs from the stored one either starts the run over from `context` or fails with a message that names the folder; the README says which, and says that resume is for the same work only.

### F2. SHOULD: sequence, pipeline and table are gated by a stand-in that accepts SPEC errors and reports no size warnings

Where: `src/stand-in.ts`, `src/validator.ts:71-75` (`merge`), `src/sim/report.ts:103-104` (S6 automatic text).

Today the library draws only `flow`, so `withStandInFallback` judges every other template with the structural stand-in. Of the 17 final visuals I judged, 12 are sequence, pipeline or table. The stand-in:

- accepts what SPEC 3.4, 3.6, 3.9 and section 8 make validation errors: a label of 200 characters, a `say` of 900, `hide` of a message, `focus` on a message the cursor has not reached, a `badge` on a message, updating a row before the step that inserts it or after the step that deleted it, an inserted row with a cell for a column that does not exist;
- gives no warning for any recommended limit except the step count: not for `say` over 320, labels over 28, sublabels over 32, notes over 200, `ref` over 3 entries, `data` over 6, cell text over 24, callout text over 90;
- and `merge` throws away even the step-count warning, because when the stand-in finds no error it returns the library's result, which has only the "not drawn" warning.

Effect on this run: the report's V1 says "valid" and S6 says "1 warnings" (that one warning is "not drawn by this build") for every non-flow visual, while my audit finds 12 steps in `migration-uuid-ids/uuid-request-path`, `say` of 338 to 392 characters in four visuals, a 30-character message label, `ref` with 5 to 7 entries, `data` with 7 entries and cells up to 56 characters, none of them reported. None of the 17 visuals breaks a hard rule as far as I can check by hand, so no invalid visual got through this time; but the gate cannot tell.

Reproduce: `npx vitest run test/review-standin.test.ts` (11 tests, 10 fail; the one that passes shows the stand-in does warn about the step count before `merge` drops it).

Fix should achieve: the stand-in enforces the hard limits and the reference and visibility rules of SPEC 3.4 to 3.6 and section 8 for the three templates, warns at every recommended limit of 3.9, and `merge` keeps its warnings; the report says plainly when a template was judged by the stand-in only.

### F3. SHOULD: the self-check's improvement breaks the narration and size rules in 6 of 11 builder visuals, and no code notices

Where: `src/stages.ts:528-545` (the improvement is accepted when valid), `prompts/improve.md`, `guidance/general.md` "Narration".

The prompts say one to three sentences and at most 320 characters per `say`, and four to ten steps; `prompts/improve.md` repeats it. Every drafted visual kept these rules. The improvement then broke them in 6 of the 11 builder visuals, and was accepted because it was valid:

| Visual | Validated draft | After the improvement |
|---|---|---|
| auth-pkce/session-state-shape | 7 steps, all within the rules | 8 steps, step 8 is 362 characters |
| frontend-time-format/time-format-options | 6 steps, within | 7 steps, step 7 is 392 characters in four sentences |
| migration-uuid-ids/uuid-request-path | 10 steps, within | 12 steps, step 2 is 338 characters |
| worker-idle-shutdown/idle-shutdown-job-loss | 10 steps, within | step 9 is 367 characters |
| migration-uuid-ids/existing-rows-to-uuid | 9 steps, within | step 4 has four sentences |
| perf-body-decoding/string-body-read-path | 10 steps, within | step 7 has four sentences |

In most of them the improvement answered a C3 verdict by pasting the caveats of the agent's report into one closing step, which is also where S1 fails. These are RUBRIC S1, S4, S6 and F2 fails that a few lines of code can find; with F2 (no warnings from the stand-in) nothing reports them, and the self-check's verdicts in the report are about the version before (F4).

Reproduce: compare `visuals/<id>/validated.scene.json` with `final.scene.json` in those six run folders.

Fix should achieve: the kit counts sentences, characters, steps, callouts and label lengths itself, for every template, and treats a breach as an issue in the repair loop of both the draft and the improvement; an improvement that adds breaches is not kept.

### F4. SHOULD: the self-check judges each visual alone, so it fails C1 and C4 wrongly and the improvement duplicates other visuals

Where: `src/stages.ts:465-546` (`runCheck`), `prompts/check.md`.

The check prompt has the context, this visual's plan and `skipped`, but not the other visuals of the outline. C1 ("at least one visual shows how the work does what was asked") and C4 ("two visuals that tell the same thing") are properties of the set. In `migration-uuid-ids` the check of `uuid-request-path` failed C1 because the backfill of existing rows was only in a note, although `existing-rows-to-uuid` exists to show exactly that; the improvement then added two migration steps to the request sequence (steps 2 and 3), which now retells the first visual and pushed it to 12 steps. The same pressure makes each visual end with the report's caveats (F3).

Related, in the same function:

- The improvement replaces the visual when it is valid and breaks no more refs; it is never checked again. The report's "Model said" column then shows the verdicts about the earlier version: `review-proxy-client-ip/xff-peer-check` shows "T5 fail: nodes[6].note says walkXFF now runs only for trusted peers", but the final note already says the opposite.
- The check fails F1 and S2 for templates the library does not draw yet (`perf-body-decoding` both visuals, `uuid-request-path`), although the prompt says not to, and each such fail costs an improvement call that changes a visual for no reason.

Reproduce: `npx vitest run test/review-pipeline.test.ts -t "other visuals"`; and read `runs/migration-uuid-ids/latest/visuals/uuid-request-path/check.json`.

Fix should achieve: the check sees the outline and the other visuals (or C1 and C4 move to a set-level check); an improved visual is checked again or its verdicts are marked as being about the earlier version; template-is-placeholder verdicts do not trigger an improvement.

### F5. SHOULD: a self-check that judges one point, or none, counts as "no-fail"

Where: `src/stages.ts:450-458` (`parseVerdicts`), `:506-515`.

`parseVerdicts` keeps the verdicts the answer happens to contain. An answer with a verdict for T1 only, or an answer that is not an object at all, gives zero fails, so the outcome is `no-fail`, no improvement runs, and the report shows the visual as having passed its self-check. The schema does not require a verdict per point. The builder's own fixture `CHECK_PASS` relies on this.

Reproduce: `npx vitest run test/review-pipeline.test.ts -t "self-check"`.

Fix should achieve: a check that does not judge every model point is retried once and then recorded as incomplete, not as a pass.

### F6. SHOULD: nothing checks that a drawn flow can be read; one flow renders with text about 7 pixels high

Where: `guidance/flow.md`, `src/sim/render.ts`, `src/sim/report.ts`.

`frontend-time-format/time-format-path` lays nine nodes out as one chain to the right. At 1200×720 the camera fits the whole chain, and every label is about 7 pixels high for all ten steps (`shots/time-format-path/light/step-00-end.png`, `step-06-mid.png`, `dark/step-09-end.png`). No step uses `camera`. RUBRIC R2 fails, and nothing before a person looks at the screenshots notices: the guidance gives no width budget and says to use the camera "only when the picture is large", the self-check cannot see pictures, and the simulator measures nothing. The other flows (`api-created-at` both runs, `review-proxy-client-ip`) are readable. In `api-created-at` the edge label `response_model=ItemPublic` is broken mid-word ("ItemPu / blic") in `step-07-end.png` (R1).

Fix should achieve: the simulator records the scale the camera ends at, or the smallest rendered label height, for every step, and the report flags steps under a threshold; the flow guidance says when to use `direction: "down"` or a `camera` on the current hop for long chains. The mid-word break of an edge label is for the library.

### F7. SHOULD: the code reference check is wrong for removed code and weaker than RUBRIC T3

Where: `src/refs.ts:21-38` (`collectRefs`), `:88-96` (`readAt`), `:130` (the "near" test).

- A removed object is looked up at the commit before only when its file no longer exists at the new version. When the file still exists (the usual case: a removed function or call in a file that stays), the ref is checked against the new file and reported broken, and the repair is told to "fix" a correct ref. Test "looks up a removed function at the commit before" gets "Line 5 is past the end of lib/limit.js".
- Only `change: "removed"` counts. An object removed by a step's `mark`, which the flow guidance recommends ("or gets `mark` at the step where the story removes it"), and a row removed by `apply: delete`, are looked up at the new version.
- A line passes when it is within six lines of any occurrence of the last part of the symbol, or inside the block that starts at any occurrence. A call or an import counts as well as a definition, and the qualifier is dropped: `{ symbol: "Orders.toRow", line: 8 }` passes in a file with no `Orders` and only a call of `toRow`. RUBRIC T3 says "the definition of the thing or within six lines of it".

Positive: renamed files work as they should (old path broken for a changed object, found at the base for a removed one).

Reproduce: `npx vitest run test/review-refs.test.ts`.

Fix should achieve: refs of removed things (by `change`, by `mark`, by `apply`) are looked up at the base first; "near" means near a definition of the symbol, or the hint says the check is weaker than T3 and RUBRIC T3 says so.

### F8. SHOULD: broken code references do not change the exit code or `ok`

Where: `src/sim/simulate.ts:104-114`, `src/pipeline.ts:305`.

A visual that is valid but still has broken refs after three repair rounds gives `result.ok: true`, `result.json` `ok: true`, and exit code 0. The report's headline does count it, but `npm run sim` prints exit 0, and the README's core snippet (`if (visual.valid) show(visual.visual)`) shows it. A broken ref ends up in the selection payload the agent answers from.

Reproduce: `npx vitest run test/review-pipeline.test.ts -t "code reference is still broken"`.

Fix should achieve: broken refs make the simulator exit 1 (or a separate, documented code), and the README's core snippet checks `refsOk` or drops broken refs before showing.

### F9. SHOULD: the report is not enough to judge a visual without opening other files

Where: `src/sim/report.ts`.

What I had to look up elsewhere for every visual (section 5 answers in short):

- the objects: nodes, edges, participants, messages, stages, rows, with their `change`, `note`, `data` and `ref`, are only inside the collapsed "Final scene JSON"; I wrote a summariser to read them;
- the code at each ref: the table says "found" but shows no line of code, so T1, T2 and the second half of T3 need the repository open;
- for the 12 visuals of templates the library does not draw, the screenshots are placeholders, and the report gives no text rendering of the state at each step (which messages the cursor has drawn, the table after each `apply`, the pipeline cursor);
- what each repair round and the improvement changed: the model's `changes` list is required by the answer schema and then discarded (`src/stages.ts:336-337`, `:535-536`), so RUBRIC V2 ("what they changed") needs a diff of `draft`, `repair-n` and `final` files;
- validator warnings that the stand-in does not give (F2).

Reproduce: `npx vitest run test/review-pipeline.test.ts -t "changes the model says"`.

Fix should achieve: per visual, an objects table with marks and refs, the referenced source lines inline, a text state per step for undrawn templates, and the `changes` of every repair and improvement.

### F10. SHOULD: the core's form cannot replay the simulator's runs, and the visual form was never run by the builder

Where: `src/model/replay.ts`, `src/pipeline.ts:333` (`generateVisuals` defaults to `form: "visual"`), README "Replay".

All six builder runs are in the scene form. Replaying one through `generateVisuals` (the core's entry, form `visual`) fails: the recorded `improve/<id>` answers are scenes, they do not validate as visuals, the loop asks for `improve-repair/<id>/1`, and the replay has no such record (`check` stage failed for both visuals of `auth-pkce`). The README says replay works from "any earlier run folder". The same script in the scene form passes. Also, a call that failed is recorded with `answer.data: null`, and the replay returns `null` for it instead of failing the same way.

The visual form end to end with a real model works; see section 6.

Fix should achieve: the simulator can run in the visual form (it has `--form`) and the evaluation includes it; the replay refuses a folder recorded in another form with a clear message; a failed call replays as a failure.

### F11. SHOULD: two runs of the same case started in the same second write into one folder

Where: `src/util.ts:104` (`timestamp` has one-second resolution), `src/sim/simulate.ts:160`, `simulateMany` accepts the same name twice.

Two simulations of one case started together get the same `runs/<case>/<time>/`, so their `run.json`, model records and screenshots overwrite each other. They also share the checkout in `~/.cache/recapp-visuals-cases/<case>/`, where `ensureCheckout` runs `git checkout --force` and `git clean -fdx` while the other run's model may be reading it; with the same `head` that is harmless.

Reproduce: `npx vitest run test/review-sim.test.ts -t "own run folders"` (uses the builder's `auth-pkce` run as a replay and a temporary runs root).

Fix should achieve: a run folder name that cannot collide (milliseconds plus a suffix, or create it exclusively and retry).

### F12. SHOULD: when the library's catalog appears, templates the kit has no guidance for are offered without a word

Where: `src/catalog.ts:242-292`, `test/catalog.test.ts`.

`catalogLocation()` switches to `visuals/catalog.json` as soon as it exists. Every template in it is offered to the outline; one without `guidance/<name>.md` gets "(no guidance written for this template yet)" in each prompt section, and `catalog.missing` stays empty. The README says `catalog.test.ts` "fails until every template has all four sections", but every catalog test loads the stand-in location only, so with the library's catalog in place the suite stays green. V4 adds `states` and `timeline`, so this happens at the next stage. The switch itself works: a library-shaped template file with `$schema` and `definitions` gives answer schemas that compile and accept its example (`review-sim.test.ts`, passes).

Reproduce: `npx vitest run test/review-sim.test.ts -t "no guidance"`.

Fix should achieve: a template without guidance is either not offered or reported in `missing` and in the report's "Catalog" row, and a test runs against `catalogLocation()`.

### F13. SHOULD: the sequence guidance leads to a "before" and an "after" stacked on one time axis

Where: `guidance/sequence.md` ("show the two cases of a branch as two chapters of steps"), `guidance/general.md` ("Usually one visual with chapters Before and After, or a sequence ...").

A sequence's messages are one timeline and the cursor cannot skip, so a second chapter always draws below the first. `worker-idle-shutdown/idle-shutdown-job-loss` follows the advice: the fixed path (`raise-now`, `teardown-call`, `stop-sched-new`) is drawn after `lost`, as if the fix ran after the job was lost; seven old messages are set to `off` in step 7 to compensate. For a flow or a pipeline chapters work; for a sequence they do not.

Fix should achieve: the guidance says that before and after in a sequence are two visuals (or one sequence where only the removed and added messages differ), and the outline guidance says the same.

### F14. SHOULD: the prompts of one run add up to about a million characters, which a copy that keeps one conversation cannot hold

Where: README "How the core calls it" ("A copy that keeps one conversation must answer one request at a time").

Every prompt carries the rendered context. Measured on the model records: `review-proxy-client-ip` 9 calls, 975 000 characters, the largest 117 000; `frontend-time-format` 1 287 000, the largest 158 000. A copy of the thread that keeps one conversation receives all of them in sequence. The README suggests passing only `asked`, `done` and `repo.root`, but does not say why or what it costs: without the diff and the sources the model must find the change by reading files, and the ref check loses `changedFiles`.

Fix should achieve: the README gives the size per call and per run and says which mode the core should use; or the pipeline sends the full context once per conversation when told the model keeps one.

### F15. SHOULD: the README for the core is wrong or silent in several places

Where: README "How the core calls it". Details in section 6. In short: `dist/` must be built and is ignored by git; the build must stay inside `visuals/gen`; the validator falls back to the stand-in in plain Node; resume (F1); the replay and the form (F10); `result.failures` is not checked in the example; `GenerateOptions` has no `selfCheck`, `maxRepairRounds` or catalog choice; the ref check reads the working tree, not `head`.

Fix should achieve: the section can be followed by someone who has only the README and a checkout of `main`.

### F16. NIT: the claude answer parser fails on harmless trailing text and may take a stale line

Where: `src/model/claude-cli.ts:186-216`.

With `--json-schema` the CLI's `structured_output` is used, so this matters only on the fallback. `parseLoose` takes the first `{` to the last `}`, so `{"a":1}` followed by "Note: I left out {tests}." fails. `lastJsonLine` returns the last line that parses, so when the result line is cut off an earlier JSON line (any `{...}` the CLI printed before) is taken as the answer. A JSON string such as `"done"` is accepted as the answer to a request for an object. Prose followed by JSON, cut-off JSON and non-JSON behave correctly.

Reproduce: `npx vitest run test/review-cli.test.ts` (6 tests, 3 fail).

### F17. NIT: adding a case breaks the test suite

Where: `test/cases.test.ts:5-10`.

The test expects exactly six cases with six named kinds. The README's "Add a case" does not mention it. With my two cases the suite fails.

Fix should achieve: the test checks properties of every case (distinct kinds, valid repo URL, change URL on the repo), not their number.

### F18. NIT: smaller issues

- Resuming a run in another form fails in `check`: it reads `validated.visual.json`, which the scene-form `validate` did not write (`review-pipeline.test.ts -t "visual form that was started"`).
- `run.json` `calls` accumulate across resumes and redone stages, so "Model calls" and the cost in the report count discarded work; `model` is overwritten by the last invocation, so a run resumed with `--replay` reports the replay as its model.
- `runs/` is ignored by git, so the evidence for "the evaluation set passes the rubric twice in a row" is only on this machine.
- `visuals/gen` has no lint script and `visuals/eslint.config.js` ignores `gen/**`; PLAN section 3 asks for lint.
- `playwright` is a runtime dependency, so the core installs it to call `generateVisuals`.
- A case whose checkout fails writes no report; the problem is only printed. Acceptable, but the README says every run writes a report.
- `table` cells written as `null` to be filled later draw as an italic `null` at step −1 (`review-cli-type-union/type-union-results`, every "before" and "after" cell); the table guidance could say to leave such cells out.

## 2. The rubric per visual

17 visuals: 11 from the builder's six cases, 2 from my rerun of `api-created-at`, 2 from each of my cases. "n/a" means not judgeable: the library draws the template as a placeholder, so R1 to R4 and the picture half of S2 cannot be judged. V passes everywhere: every final visual is valid by the validator the run used (the stand-in for non-flow templates, see F2), repairs converged in at most one round, and no page threw.

| Case | Visual | Template | Truth | Coverage | Fit | Steps | Readability | Validity |
|---|---|---|---|---|---|---|---|---|
| api-created-at | created-at-stamp-and-sort | flow | pass | pass | pass | pass | fail: R1, edge label "response_model=ItemPublic" broken mid-word in step 8; a node cut by the frame top in step 4 | pass |
| api-created-at | existing-rows-after-migration | table | pass | pass | pass | pass | n/a | pass |
| auth-pkce | pkce-login-exchange | sequence | pass | pass | pass | fail: S6, message label of 30 characters, no warning | n/a | pass |
| auth-pkce | session-state-shape | table | pass | pass | pass | fail: S2, step 5 narrates the strategy, loaded and the token request, none of which is in the picture; S4/S6, step 8 is 362 characters | n/a | pass |
| frontend-time-format | time-format-path | flow | pass | pass | pass | fail: S1, step 3 tells the save path and the "not screen-verified, English only" caveat | fail: R2, nine nodes in one row, labels about 7 px in every step, no camera | pass |
| frontend-time-format | time-format-options | table | pass | pass | pass | fail: S1/S4/S6, step 7 packs three caveats into four sentences and 392 characters | n/a | pass |
| migration-uuid-ids | existing-rows-to-uuid | table | pass | pass | pass | fail: S4, step 4 has four sentences | n/a | pass |
| migration-uuid-ids | uuid-request-path | sequence | pass | fail: C4, steps 2 and 3 retell the backfill that visual 1 shows (added by the improvement, F4) | fail: F2, 12 steps | fail: S4/S6, step 2 is 338 characters | n/a | pass |
| perf-body-decoding | string-body-read-path | pipeline | pass | pass | pass | fail: S4, step 7 has four sentences | n/a | pass |
| perf-body-decoding | invalid-utf8-content-length | pipeline | pass | pass | pass | pass | n/a | pass |
| worker-idle-shutdown | idle-shutdown-job-loss | sequence | pass | pass | fail: F1, before and after on one time axis, the fix drawn below "job lost" (F13) | fail: S1/S4/S6, step 9 tells the outcome, the repro numbers and what was not tested in 367 characters | n/a | pass |
| api-created-at (rerun) | created-at-stamp-and-order | flow | pass | pass | pass | pass | pass | pass |
| api-created-at (rerun) | existing-rows-null-created-at | table | pass | pass | pass | pass | n/a | pass |
| review-proxy-client-ip | xff-peer-check | flow | pass | pass | pass | pass | pass | pass |
| review-proxy-client-ip | client-ip-options | table | pass | pass | pass | fail: S6, table label of 33 and cells up to 56 characters, no warning | n/a | pass |
| review-cli-type-union | symlink-through-type-filter | pipeline | pass | pass | pass | pass | n/a | pass |
| review-cli-type-union | type-union-results | table | pass | pass | pass | fail: S6, table label of 32 characters, no warning | n/a | pass |

Truth, in detail. I checked every object, connection, ref sample, mark and claim against the code at both commits. All 17 are true to the code. Notes that did not make a point fail:

- `worker-idle-shutdown`: every claim holds (the handler's `stop_scheduler` with `os.kill` and `join`, the scheduler's flag checked after `time.sleep(self.interval)` with interval 1, `BLPOP` through `Queue.lpop` for several queues and `BLMOVE` for one queue on Redis 6.2+, `dequeue_timeout = max(1, worker_ttl - 15)`, `teardown` order). Two marks are generous: `raise-now` is "changed" though the `raise` line is unchanged, and `sched-exit-old` is "removed" though the scheduler still exits, later, towards `teardown`.
- `auth-pkce`: the sequence is exactly the code's order. The table's cells `{ handle }` and `{ handle, verifier }` stand for the object rather than being values; readable, so not a fail. The model found a real gap the agent did not report (`options.state` skips the store, so no verifier is saved) and put it in `skipped`; it also found that `info.state` now leaks the verifier to the app, which is true.
- `frontend-time-format`: the model corrected the agent's report (the popover is rendered only by `ShareNav`); the table's values are the new tests' values.
- `api-created-at`: "PostgreSQL puts NULLs first in a descending sort" is true and important, but is a fact about PostgreSQL, not about the code or the report; see section 7, T5.
- `migration-uuid-ids`: the visual correctly says the migration sets no server default (the `default=` in `op.add_column` is client-side) and that `owner_id` is nullable after the upgrade, a real drift from the model's `nullable=False`; the "FastAPI resolves the dependency before validating the path" order is right.
- `perf-body-decoding`: the 3-byte body test, the 5 ≠ 3 count, 400 with `connection: close`, the 413 side of the same counter, the benchmark numbers: all supported.
- `review-proxy-client-ip`, `review-cli-type-union`: every claim checked, including two side effects the agent did not report (an unlisted load balancer in front of the server now becomes the client IP; directories, pipes, sockets and devices requested next to `executable` are no longer checked for the bit).

## 3. Point 3: as a show

Flow, from the screenshots. `api-created-at` (both runs) and `review-proxy-client-ip` can be followed while a narrator talks: one hop per step, focus on the hop, packets match the words, the drill-down into the models in `api-created-at` step 4 works. `frontend-time-format/time-format-path` cannot: the whole story happens in a strip a tenth of the frame high (F6). Steps with three packets on different edges (`review-proxy-client-ip` step 5, `api-created-at` step 8) move fast but each packet is named in the narration.

The other templates, from the scene files:

- `worker-idle-shutdown`: sequence is the right template for the race, but before and after belong in two sequences (F13). The cast is right; step 9 is three steps' worth of narration.
- `auth-pkce`: the sequence is the best visual of the set. The table of one session entry works because it is really "the shape of the stored data"; `schema` would fit it better when it exists.
- `frontend-time-format`: flow is right; the options table is a good second visual. A `timeline` would not fit; nothing is about time.
- `migration-uuid-ids`: the table is exactly right for the backfill. The request sequence is right but too long (F2, C4).
- `perf-body-decoding`: a pipeline fits the read path. The benchmark numbers are three callouts on one stage in the last step; a `chart` (before and after req/s) would carry them when it exists.
- `review-cli-type-union`: pipeline for a filter chain fits; the before and after table is clear.

Wrong template choices: only `worker-idle-shutdown` (a sequence for a before and after, which needs two sequences). Everything else fits the four templates offered.

## 4. Point 4: does it generalise

Prompts and guidance. The examples in `guidance/` are kept away from the six cases, as the README promises. The rules, however, follow the six cases closely: the "kinds of work" bullets of `general.md` are exactly the six kinds (bug fix, performance fix, data change, frontend-only), the narration rule about "a replacement character" comes from `perf-body-decoding`, "check every claim for each variant" from `auth-pkce`, and the check prompt's sentence about deleted rows from `migration-uuid-ids`. None of this is wrong for other work, and there is no guidance for kinds outside the set (a security check, a configuration flag, a refactor, a concurrency fix). NIT, no finding.

My two cases, in kinds and languages the builder did not use, came out true, on point, and within one repair round; the chi case is the strongest flow of the evaluation. The rerun of `api-created-at` produced the same two templates and the same two questions, with different object cuts (one node for both pages, a third table for the response) and equally true content. Variation between runs is in the details, not in the plan.

## 5. Point 5: the simulator and the report

Enough to judge a visual without opening anything else? No, see F9: I needed the objects (only in collapsed JSON), the code at the refs, a text state for each step of undrawn templates, the repair and improvement changes, and my own size audit.

The exit code tells the truth for invalid visuals, failed stages and page errors, and the README describes it correctly. It says 0 for valid visuals with broken refs (F8), for visuals that break the narration and size rules (F3), for a flow nobody can read (F6), and, by design and documented, when nothing could be drawn.

Console errors: yes. The page records console messages of type `error`, uncaught page errors and the library's `error` events, per theme, and any of them makes the visual fail and the exit code 1; the builder's `render.test.ts` covers this with the stub library. Console warnings are not recorded. The mount check runs `goTo` forward and back with `animate: false` only; it is skipped today because `visuals/dist/visuals.js` has no `mount` yet, and the report says so.

## 6. Point 6: calling the pipeline as the core would

I built the kit into my scratch folder with `tsc -p tsconfig.build.json --outDir`, next to a symlink of `visuals/dist`, and wrote a plain Node script that imports `dist/src/index.js` as the README shows.

- With `ReplayModel` on `runs/auth-pkce/latest` and the README's call (`form: "visual"`): `ok: false`, the `check` stage of both visuals failed with `No recorded answer for "improve-repair/<id>/1"` (F10). The same call with `form: "scene"`: `ok: true`, both visuals valid.
- With a model function of my own (a `claude -p` adapter written from the README's example: `${request.system}\n\n${request.prompt}`, `request.schema` as `--json-schema`, `request.cwd`), on the fd change, in the visual form: it works. `ok: true`, 9 calls answered one at a time, 12 minutes of model time, both visuals (a flow with a drill-down into `should_ignore`, and a before and after table) valid in the visual form, every ref found; the self-check failed T5 on both and both improvements were valid on their first draft. `final.visual.json` has exactly `template`, `data` and `steps`. I checked both against the code, as for the `review-cli-type-union` run: true, except that both tables carry `change: "added"`, though they stand for behaviour that existed before (T4). This is the first run of the visual form with a real model; F10 stays because the evaluation still never runs it. The run is in my scratch folder, not in the repository.

Where the README was wrong or silent:

1. `import ... from "../visuals/gen/dist/src/index.js"`: `dist/` is in `.gitignore`, so it does not exist in a checkout. The core must run `npm install` and `npm run build` in `visuals/gen`; the README mentions `npm run build` in the last bullet but not that the core has to run it, nor that `npm install` pulls Playwright.
2. The build must stay inside `visuals/gen`: `packageRoot()` looks for the `package.json` named `@recapp/visuals-gen` above the module, and `prompts/`, `guidance/`, `stand-in/` and `RUBRIC.md` are read from there. The README names prompts and guidance only. Copying `dist/` elsewhere fails with "Could not find the @recapp/visuals-gen package root".
3. In plain Node the validator is `visuals/dist/visuals.js` with the stand-in for other templates; `visuals/src/index.ts` is never used without a TypeScript loader. `result.validator` says which, but the README's snippet does not look.
4. Resume: the README does not say that a second call with the same `runDir` returns the first run's visuals (F1).
5. Replay: "any earlier run folder" is wrong for the core's form (F10).
6. The snippet ignores `result.failures` and `result.ok`; a failed stage is visible only there, `generateVisuals` never throws for one.
7. `GenerateOptions` has `model`, `runDir`, `context`, `form`, `validator`, `concurrency`, `log`; the README does not mention `log`, and the core cannot turn off the self-check (the most expensive part: an improvement and its repairs per failed visual), set the repair rounds, or choose the catalog.
8. `repo.root` "turns on the ref check", but the check and the gathered sources read the working tree, not `head`; the README does not say the tree must be at the change.
9. Size and cost per run are not given (F14). The builder's six runs cost $2.91 to $7.52 and 10 to 18 minutes of model time each.

## 7. Point 7: the rubric itself

Checkable: most points are, with the report plus the repository. Points that are not, or that passed visuals that were wrong:

- T3 says "within six lines of the definition"; the code accepts six lines from any occurrence (F7), and the "Automatic" column says "found" for refs that point at a call. The rubric should say what the automatic check proves and what the reviewer must still open.
- T5 forbids any fact not in the code, the diff, the report or the request. The most useful fact of `api-created-at` (PostgreSQL sorts NULLs first in a descending sort) and of `migration-uuid-ids` (`default=` in `add_column` is client-side) come from how a platform behaves. Read strictly, both fail T5 though both are true. T5 should allow facts about a named platform that the reviewer can confirm.
- T4 cannot be judged for marks that stand for a change of behaviour rather than of lines (`raise-now` in `worker-idle-shutdown`). It should say whether behaviour counts.
- C1 and C4 are about the set of visuals, but the rubric table is per visual and the self-check judges one visual at a time (F4).
- S2, R1 to R4 need a picture; for templates drawn as placeholders they cannot be judged, and the report does not mark them so.
- S6 relies on the validator's warnings, which the stand-in does not give (F2). Visuals with a 392-character `say` show "1 warnings" there; the rubric's own numbers (320, 28, three callouts) should be checked by code.
- V2 asks what the repairs changed; the report does not show it (F9).
- F2 says "about twelve nodes", the guidance says ten; one number.
- Visuals that passed a point while wrong: T3 "found" for refs that point at a call rather than a definition (F7); S6 "1 warnings" for 7 visuals over the recommended limits (F2); "Model said: pass" on S4 next to final visuals whose `say` runs to 338 to 392 characters, because the verdict is about the draft before the improvement (F3, F4).

## 8. Counts

BLOCKING 1 (F1), SHOULD 14 (F2 to F15), NIT 3 (F16 to F18).

VERDICT: changes required
