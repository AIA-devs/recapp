# Review: visuals V3 (generation kit and simulator), round 2

Reviewer: independent. I wrote neither `visuals/gen/` nor the first review, and did not see the builder's reasoning. I read `visuals/PLAN.md` sections 1, 3, 5, 6 and V3, `visuals/SPEC.md` 0.19 sections 3, 5, 12 and 13, the section "Contract between core and visuals" of `docs/PLAN.md`, `visuals/gen/README.md`, `visuals/gen/RUBRIC.md`, `visuals/reviews/V3-round-1.md`, all of `visuals/gen/src`, the prompts and the guidance.

What I ran:

- `npm test` before adding my files: 18 files, 136 tests, all pass. `npm run typecheck` and `npm run lint` (now a script of the package): clean, also with my files.
- The first reviewer's tests, `test/review-*.test.ts`: 33 tests, all pass now. Their count and names match what round 1 reports (6 + 11 + 4 + 5 + 7), the file times of four of the five files are from before round 1 was written, and `review-sim.test.ts` differs only in its import line, as the builder says. No assertion was weakened as far as the findings describe them.
- My tests, `test/review2-*.test.ts`: 15 tests, 9 fail on purpose. Each failing test states the behaviour I expect. With them `npm test` reports 151 tests, 9 failed. Run them alone with `npx vitest run test/review2-*.test.ts`.
- The final fresh-mode run of each of the eight cases, and the two copy-mode runs of the builder, checked against the code at both commits in `~/.cache/recapp-visuals-cases/`.
- One case in copy mode myself: `runs/auth-pkce/review2-copy-20261128-014220Z` (`npm run sim -- auth-pkce --mode copy --run … --themes light,dark`, so `latest` still points at the builder's run). Exit 0, 12 calls, $4.20, 14 minutes of model time.
- A two-call experiment with the `claude` CLI (Haiku 5.5, CLI 2.1.326) on the prompt cache and the system prompt of a resumed session (section 4).
- A script that calls the pipeline as the core would, following only the README, built from a scratch copy of the package (section 6).

Paths are relative to `visuals/gen/` unless they start with `visuals/`.

## 1. The findings of round 1

| # | Round 1 | Now | Evidence |
|---|---|---|---|
| F1 | BLOCKING: a reused run folder returns the old visuals | Resolved | `otherWork` (`src/pipeline.ts:323`) compares a fingerprint of the work with `context.json` and refuses before anything is written, naming the folder; README "Resume" and "A folder per piece of work" say it. Review test passes. My tests: a context that differs only in key order resumes; one that differs only in whitespace inside the report is refused (N3, harmless). |
| F2 | SHOULD: stand-in accepts SPEC errors, no size warnings | Resolved | `review-standin` 11 of 11 pass; stand-in warnings are kept, marked "(structural stand-in)"; the report says when a visual was judged by the stand-in. The extra rule checks are the accepted gap. |
| F3 | SHOULD: improvement breaks narration and size rules | Resolved, one gap | `src/limits.ts` counts every limit of SPEC 3.9 plus sentences for every template; breaches go to the repair of the draft and of the improvement; an improvement with more breaches is thrown away. All 23 final visuals I looked at are within every limit the kit counted. Gap: the comparison is by count, so an improvement that fixes one breach and adds another is kept (N1). |
| F4 | SHOULD: self-check judges each visual alone | Resolved | The check and improve prompts carry the other visuals and `skipped`; verdicts are marked as being about the version before the improvement. In the 23 final self-checks no point failed because the library draws a placeholder. |
| F5 | SHOULD: partial self-check counts as no-fail | Resolved | Asked once more, then recorded as `incomplete`; review tests pass; all 23 final self-checks judged every point. |
| F6 | SHOULD: nothing checks that a flow can be read | Resolved | `measure()` in `src/sim/render.ts:162`; the report flags steps under 11 px in its notes and in R2; `guidance/flow.md` "Keep it readable". The measurement is right (section 5). |
| F7 | SHOULD: reference check wrong for removed code, weaker than T3 | Partly resolved | Removed by `change`, by a step's `mark` and by `apply` are looked up at the commit before, also for parts inside a removed node and for renamed files (review tests 5 of 5, my tests pass). "Near" now means near a definition. But a call written at the start of a line still counts as a definition, which RUBRIC T3 says it does not, and a qualified symbol is not tied to its owner (N2). |
| F8 | SHOULD: broken refs do not change exit or `ok` | Resolved | Broken refs are a problem of the report (exit 1) and make `result.ok` false; the README's core snippet checks `refsOk`. |
| F9 | SHOULD: report not enough to judge | Resolved | Objects table with the source line of every ref, a text state per step for undrawn templates, the model's changes for every repair round and for the improvement. I judged the sequences and tables of this round from the report and the code alone. |
| F10 | SHOULD: core's form cannot replay, visual form never run | Accepted gap | Not reported. The replay now refuses a recording in the other form with a clear message and replays a failed call as a failure (seen from the core script, section 6). |
| F11 | SHOULD: two runs share a folder | Resolved | `createRunFolder` (`src/util.ts:111`): milliseconds plus a suffix, created exclusively. Review test passes. |
| F12 | SHOULD: templates without guidance offered silently | Resolved | Not offered, named in `run.json` and the report; `catalog.test.ts` now loads `catalogLocation()`. |
| F13 | SHOULD: before and after on one sequence axis | Resolved, one slip | `guidance/sequence.md` and `guidance/general.md` say two sequences; `worker-idle-shutdown` now has two in both modes. The "Good" example in `guidance/general.md:28` still tells the opposite (N6). |
| F14 | SHOULD: a million characters per run for a copy | Resolved | Copy mode sends no context; the README has sizes per run and per call and the fixed answer schema, whose effect I confirmed (section 4). Copy mode brings two new problems (S1, S2) and a small one (N5). |
| F15 | SHOULD: README for the core wrong or silent | Mostly resolved | I could build and call the kit from the README alone. What is still missing is in section 6. |
| F16 | NIT: CLI answer parser | Resolved | `review-cli` 6 of 6 pass. |
| F17 | NIT: adding a case breaks the suite | Resolved | `cases.test.ts` checks properties; passes with eight cases. |
| F18 | NIT: smaller issues | Resolved but one | Resume in the other form works; calls of redone stages are counted apart; every model of a resumed run is listed; lint script; Playwright is a dev dependency; a failed checkout writes a short report; the table guidance says to leave a later-filled cell out instead of writing `null`. Still true: `runs/` is not in git, so the evidence of the evaluation is only on this machine (the README says so). |

## 2. Findings

No finding is blocking: every visual I judged is true to the code, and none of the problems below lets an invalid visual or a broken reference through.

### S1. SHOULD: in copy mode the steps stage relies on a conversation that a resumed run does not have

Where: `src/stages.ts:484-486` (`runSteps` in copy mode), `src/sim/simulate.ts:236` (every copy-mode simulation briefs a new conversation, also with `--run`), README "Resume", "Run one stage" and "A folder per piece of work".

In copy mode the steps prompt says only "The visual `<id>` of your plan." and "The objects you wrote in your last answer.", plus the list of ids and labels. That holds within one uninterrupted run, where `steps/<id>` follows `objects/<id>` in the same conversation. It does not hold when a run is resumed after a failure or interruption, or when one stage is run alone, because then the model is a new conversation: the simulator briefs a new one on every invocation, and a core that resumes a folder after a crash will have a new copy of the thread. That model never saw the plan (question, purpose, `mustShow`, beats) or the objects (kinds, notes, refs, edges), yet it is told they are its last answer. The README presents resume and single stages as supported in general and says nothing about this. The other stages are not affected: they carry the visual's JSON, and the blocks sent once are sent again in a new run, because `sent` starts empty.

Reproduce: `npx vitest run test/review2-pipeline.test.ts -t "resumed with a new conversation"`. The run stops after `objects`, then resumes with a new model; the steps prompt holds neither the beats nor the objects.

Fix should achieve: in copy mode, a stage whose input was produced by an earlier call that this pipeline run did not make itself gets that input in its prompt (the plan and the objects for `steps`); or the README says that a copy-mode folder resumes only with the same conversation, and the simulator keeps the session of a run so that `--run` can continue it.

### S2. SHOULD: in copy mode an answer that ignores the stage's shape is taken silently

Where: `src/pipeline.ts:54` (`unwrap`), `src/stages.ts:401` (`candidate = data.fixed ?? candidate`), `src/stages.ts:639` (`improvedData.improved ?? candidate`), `src/stages.ts:649`.

With the fixed schema, the CLI enforces only `{ "answer": <object> }`; the stage's own schema is text in the prompt, and the kit has no JSON Schema check at run time. Outline, objects, steps and the self-check notice a wrong shape and ask again. The repair and the improvement do not:

- a repair answer without `fixed` (for example the scene itself, which is an easy slip because the prompt shows the scene) keeps the unrepaired visual, records no changes and asks again with the same prompt until the rounds run out;
- an improvement answer without `improved` validates the unchanged visual and records outcome `improved`, so the report says "self-check failed …; improved once" for a visual nobody changed, while the failed verdicts are labelled as being about "the version before the improvement".

No invalid visual gets through, and all repair and improvement answers in the three copy-mode runs had the right shape. But the report can claim a fix that did not happen, and the core's own adapter may not enforce even the envelope.

Reproduce: `npx vitest run test/review2-pipeline.test.ts -t "ignores the shape"` (two tests).

Fix should achieve: a repair or improvement answer without its field is treated as unusable: asked once more with the "could not be used" note, as the other stages do, and then logged as a failed round; an improvement that changes nothing is never recorded as `improved`.

### N1. NIT: an improvement that trades one breach for another is kept

Where: `src/stages.ts:646`. The rule compares counts. An improvement that fixes a 30-character label and adds a four-sentence `say` has one breach, as before, and is kept. The README describes it as a count ("no more limits"); round 1 asked that "an improvement that adds breaches is not kept". No final visual of this round has a breach. Reproduce: `npx vitest run test/review2-pipeline.test.ts -t "adds a new one"`. Fix should achieve: an improvement is thrown away when it adds a breach the version before did not have, or RUBRIC S6 and the README say that only the number counts.

### N2. NIT: the reference check counts a call as a definition and does not tie a qualified symbol to its owner

Where: `src/refs.ts:119-127` (the first pattern accepts any line that starts with the name, so `toRow(order)` and Go's `walkXFF(r.Header[…], …)` are "definitions"), `src/refs.ts:195-201` (the owner only has to occur somewhere in the file). `{ symbol: "Writer.handle" }` on the line of `Reader.handle` passes. RUBRIC T3 says the check proves "a definition … not just a call or an import"; the owner part it describes correctly. Reproduce: `npx vitest run test/review2-refs.test.ts` (2 of these fail; the test of Python, Go and JavaScript definitions passes, so the patterns do find real definitions). Fix should achieve: a bare name followed by `(` is a definition only with a definition keyword or an opening `{` or `:` at the end of the line; a qualified symbol's definition lies inside its owner's block; or RUBRIC T3 says what the check really proves.

### N3. NIT: whitespace inside the request or the report counts as other work

Where: `src/pipeline.ts:313-320`. `trim()` only; a report that differs in line endings or a doubled space is refused as another piece of work. It fails safe (a refusal, not old visuals). Reproduce: `npx vitest run test/review2-pipeline.test.ts -t "line endings"`. Fix should achieve: runs of whitespace and line endings are normalised before the comparison.

### N4. NIT: references to removed code: the shown line can be from the wrong side, and without `repo.base` a correct reference is "broken"

Where: `src/refs.ts:237-262`. A removed object is tried at the commit before first, and any line inside the symbol's body passes. In `worker-idle-shutdown/idle-shutdown-job-loss` (final fresh run) the removed message `join` refers to `stop_scheduler` line 1277 meaning the new file (`self.scheduler._process.join()`); the check accepts it at the commit before, where line 1277 is `except OSError:`, and the report shows that line next to the object. RUBRIC T3 tells the reviewer to read exactly that line. Separately, when the caller gives no `repo.base` (the README calls it optional), a correct reference to removed code is reported broken and the repair is told to change it (`review2-refs -t "commit before is not known"`). Fix should achieve: for a removed object, prefer the side where the line is at the definition or the statement, and show which side was used; without a base, mark such references as not checked instead of broken.

### N5. NIT: copy mode marks a block as given before the call that carries it has succeeded

Where: `src/pipeline.ts:388-393` and every `env.once(...)` in `src/stages.ts`. The key is recorded when the prompt is built. If that call fails (a timeout kills the CLI, for example), later prompts say "(as given earlier in this conversation)" for guidance or an answer schema that may never have reached the conversation. Reproduce: `npx vitest run test/review2-pipeline.test.ts -t "sends a block again"`. Fix should achieve: keys are committed only when the call returns an answer.

### N6. NIT: the "Good" plan example contradicts the sequence rule

Where: `guidance/general.md:28`. The example is one `sequence` that walks through the double charge "and then the fixed exchange in which the retry carries the same idempotency key", which is the before-and-after on one time axis that the bullet two lines above (and F13) rules out. The runs followed the rule, not the example. Fix should achieve: an example that matches the rule (two sequences, or one in which the fixed messages are marked added in place).

### N7. NIT: smaller things for the core

- The replay refusal tells an API caller to "Replay them with --form scene" (`src/pipeline.ts:370`); the core passes `form: "scene"`.
- The kit puts no time limit on a model call; a core adapter that hangs makes `generateVisuals` hang. The README does not say that the adapter must time out itself (the CLI backend has 20 minutes).

## 3. The rubric per visual

"n/a" for readability means the library draws the template as a placeholder, so R1 to R4 and the picture half of S2 cannot be judged; for those I used the report's text state of each step. Readability values are the simulator's smallest node label at the end of each step at 1280 by 720.

New in kind since round 1: `migration-uuid-ids` (sequence → flow), `perf-body-decoding` (two pipelines → flow and table), `review-cli-type-union` (pipeline → flow), `worker-idle-shutdown` (one sequence → two). One visual of my choice from each other case. Then every visual of the three copy-mode runs, and the two visuals of my core script (section 6).

| Run | Visual | Template | Truth | Coverage | Fit | Steps | Readability | Validity |
|---|---|---|---|---|---|---|---|---|
| worker-idle-shutdown, fresh `…010814386Z-u69h` | idle-shutdown-job-loss | sequence | pass | pass | pass | pass | n/a | pass |
| same | idle-shutdown-fixed | sequence | pass | pass | pass | pass | n/a | pass |
| migration-uuid-ids, fresh `…005816643Z-8pky` | uuid-api-request | flow | pass | pass | pass | pass | fail: R2, labels 9.0 px at every step (flagged) | pass |
| perf-body-decoding, fresh `…010702061Z-bv60` | string-body-read | flow | pass | pass | pass | pass | fail: R2, 10.8 px at every step (flagged) | pass |
| same | invalid-utf8-length | table | pass | pass | pass | pass | n/a | pass |
| review-cli-type-union, fresh `…010803168Z-w8xr` | type-modifier-scope | flow | pass | pass | pass | pass | pass (15.4 to 16.9 px) | pass |
| api-created-at, fresh `…005816643Z-6hmp` | created-at-path | flow | pass | pass | pass | pass | fail: R2, 10.4 px at every step (flagged) | pass |
| auth-pkce, fresh `…005816643Z-607j` | pkce-settings-compared | table | pass | pass | pass | pass | n/a | pass |
| frontend-time-format, fresh `…005816643Z-6b63` | time-format-path | flow | pass | pass | pass | pass | fail: R2, 10.0 px at every step (flagged); R1, in step 6 the callout on formatTimezoneDate covers the title of the "Displays" group | pass |
| review-proxy-client-ip, fresh `…010808406Z-984n` | client-ip-call-changes | table | pass | pass | pass | pass | n/a | pass |
| worker-idle-shutdown, copy `…010136418Z-zy8m` | sigterm-swallow-before | sequence | pass | pass | pass | pass | n/a | pass |
| same | sigterm-shutdown-after | sequence | pass | pass | pass | pass | n/a | pass |
| same | shutdown-cases | table | pass | pass | pass | pass | n/a | pass |
| api-created-at, copy `…010136417Z-dsrn` | created-at-path | flow | pass | pass | pass | pass | fail: R2, 8.6 px at every step (flagged) | pass |
| same | existing-rows | table | pass | pass | pass | pass | n/a | pass |
| auth-pkce, copy, mine `review2-copy-20261128-014220Z` | pkce-login | flow | pass | pass | pass | pass | pass (11.3 to 13.8 px) | pass |
| same | verifier-storage | flow | pass | pass | pass | pass | pass (14.6 px) | pass |
| review-cli-type-union, copy, visual form, my core script (section 6) | executable-symlink-union | flow | pass | pass | pass | pass | fail: R2, 10.97 px at steps 1 and 7, the overview steps (flagged) | pass |
| same | empty-and-side-effects | flow | pass | pass | pass | pass | pass (11.7 px or more) | pass |

All 19 are true to the code. What I checked, and notes that did not make a point fail:

- `idle-shutdown-job-loss` and `idle-shutdown-fixed`: the old idle branch (`stop_scheduler` then `raise`, base lines 555 to 557), the scheduler's handler that only sets `_stop_requested`, checked after `time.sleep(self.interval)` with the default interval 1 (the worker builds `RQScheduler` without one), `dequeue_timeout = max(1, worker_ttl - 15)` = 405 s with `DEFAULT_WORKER_TTL` 420, BLPOP for several queues and BLMOVE for one queue on Redis 6.2+, `_enqueue_async_job` saving the hash with `queued` and RPUSHing the ID in one pipeline, `teardown` stopping the scheduler, `register_death` (unregister, `death`, expiry 60 s, executions key) and `unsubscribe`, the reproduction numbers and the untested parts of the report. The two sequences are the fix of F13. `raise-stop` is a behaviour mark ("raises StopRequested at once"); the note says what changed, so T4 holds as the rubric now reads. The source lines shown for `join` and `kill-scheduler` are from the wrong side (N4).
- `uuid-api-request`: `TokenPayload.sub` int → str, `read_item` and the user routes taking `uuid.UUID` (so `/items/999` is a 422 before the handler, a 404 before the change), the owner check, `ItemPublic`/`UserPublic`, `Item.id` from `uuid.uuid4` in the app, and the generated `frontend/src/client/models.ts` still typing the ids as `number`. The loose end "tokens issued before the migration fail" follows from the code (sub was `str(user.id)` of an integer); the exact failure (404 or a database error) is not stated, so T5 holds.
- `string-body-read` and `invalid-utf8-length`: `rawBody` before and after, `onData` with `chunk.length` and `Buffer.from` for string chunks, `onEnd` decoding once, `Buffer.concat` copy for buffer parsers, the default parsers registered with `asString`, the new test (`[0x61, 0xff, 0x62]`, `text/plain`, 200, `'a�b'`), `FST_ERR_CTP_INVALID_CONTENT_LENGTH` 400, and the benchmark figures of the report.
- `type-modifier-scope`: `from_types` (Executable also sets `files`), the clauses of `should_ignore` joined by `||`, the two scoped clauses, `is_empty` false for symlinks, `spawn_senders` skipping on `true`. The story uses a broken symlink, which is the case where the old clause really dropped a symlink (a symlink to an executable passed `executable()` before too); the visual never claims every symlink was dropped.
- `created-at-path` (fresh): `get_datetime_utc`, the two model fields with `DateTime(timezone=True)`, `order_by(... .desc())` in both branches of `read_items` and in `read_users`, the response models, the regenerated frontend types.
- `pkce-settings-compared`: every row and cell, including two consequences the report does not state and the code does: a login started before the upgrade fails with 403 "Invalid authorization request state." because the session holds the old string, and S256 without `state: true` ends in an error, because `NullStore.verify` calls back with no state and `state.verifier` throws inside the `try` around `verify`. The example values are the RFC 7636 values the tests use.
- `time-format-path`: `saveTimeFormat` (store, then `setTimeFormat`), `toHour12`, `setHour12` clearing the cache, `getDateLocale` and `getHour12Locale` with the four patterns, `useLocale` selecting `timeFormat`, `WeeklyTraffic` switching `haaa` to `H`, `renderXLabel` memoised on unit and locale (the tradeoff of the report).
- `client-ip-call-changes`: every row against both commits: `untrustedPeer`, `mustParsePrefixes`, the panic of `ClientIPFromXFF()` and its message, `ClientIPFromHeader` without prefixes reading the last value as before, and `MustParsePrefix` already in the old `ClientIPFromXFF`.
- Copy-mode runs: see section 4.
- The two visuals of my core script: the same `should_ignore` facts as `type-modifier-scope`, plus `from_types` turning on files and directories when `empty` comes alone, and one side effect the report does not state and the code does: with `-tx -td`, a directory without search permission used to fail `executable()` and be dropped, and is now listed.

## 4. Copy mode

**Is anything of the work rendered into a prompt?** No. I searched every request of the two builder runs for the request, the report, the commit messages, diff markers and lines of the changed sources: none occurs. File paths do occur, but only inside the model's own plan and JSON (the outline's `objects` list, the refs of the visual being repaired or checked) and in the kit's reference report. The first request carries the system rules and the two-sentence introduction; later requests have an empty `system`. Every request has the same schema, `ANSWER_ENVELOPE` (197 characters); the stage's schema is in the prompt once per distinct schema. The work reaches the model only through the simulator's briefing (47 473 and 36 570 characters in the builder's runs, 86 498 in mine), which stands for the thread.

**Do truth and coverage hold as in fresh mode?** Yes, and the copy-mode visuals went deeper. All nine copy-mode visuals (five of the builder, two of my simulator run, two of my core script) are true and cover the request and the caveats. `worker-idle-shutdown` in copy mode has a third visual, a table of worker situations, whose two less obvious rows hold in the code: a worker on one queue on Redis 6.2+ parks the job in the intermediate queue, and `IntermediateQueue.cleanup` fails or retries it on a pass more than a minute after it was first seen (`rq/intermediate_queue.py:100-119`); and the fix leaves a short window open between the dequeue returning and `prepare_execution` setting `BUSY` (`rq/executions.py:231`), in which SIGTERM still drops the popped job. `api-created-at` in copy mode covers the update routes (no update model has `created_at`) and the private route mounted only when `ENVIRONMENT` is local. My `auth-pkce` run made two flows instead of the fresh run's sequence and table; the second shows every store setup (custom store with or without `meta`, `NullStore`, `options.state` skipping the store), the in-flight logins after the upgrade, and that the verifier now reaches `info.state`, all as the code does it. Its outline left `skipped` empty, which is acceptable here because the report flags nothing beyond the plain-or-S256 preference, which the first visual shows. Its first flow needed three repair rounds, one for a long summary and all three for the library's new size-budget warning (147 label sizes wide, then 113, then within), and ends at 11.3 px: the loop and the library's budget work together.

**My run, judged:** both visuals pass every point (section 3). One edge inside `pkce-login`, `gen-verifier → unsupported` labelled "other value", stands for the order of the code (the verifier is made, then the `switch` on `pkceMethod` falls to `default`) rather than a data flow; acceptable.

**The cost claim.** Confirmed, two ways.

1. From the records: in the builder's first copy-mode runs, which used a schema per stage (`api-created-at/…003334999Z-mbug`, `worker-idle-shutdown/…003334999Z-onez`), the cache write of each call grew with the conversation, from 33 000 to 137 000 tokens and from 43 000 to 105 000, and several calls read nothing from the cache: every call wrote the whole conversation again. With the fixed schema (`…010136417Z-dsrn`, `…010136418Z-zy8m`) every call after the outline writes 6 000 to 23 000 tokens, about its own prompt and tool results, and none reads 0. The per-call costs of the fixed-schema runs add up to the README's $2.59 and $4.64; the per-stage runs end at $9.79 and $7.59 (their recorded `costUsd` are running totals, which is also what the README says about resumed sessions).
2. Directly, in a scratch folder: one Haiku 5.5 session; a resumed call with the same `--json-schema` read the whole conversation from the cache (3 783 tokens) and wrote 224; a resumed call with another schema read 0 and wrote 3 962; a second call with that other schema read 3 962 again; going back to the first schema read the prefix cached under it. `total_cost_usd` grew by about the same amount for the full rewrite as for the first call of the session, so it is a running total. The same experiment showed that an `--append-system-prompt` given only on the first call still holds after `--resume` without it (the resumed call answered from it and read the whole prefix from the cache), so sending the system rules only once is safe with the CLI.

## 5. Readability

The simulator measures, at the end of each step, `getComputedStyle(text).fontSize × getScreenCTM().a` for every visible `text.rv-label` and keeps the smallest. I checked it on two flows against their screenshots by decoding the PNGs and measuring the height of single capitals in node labels (dark pixels, threshold 110), with a readable flow as the control:

| Flow | Simulator | Cap height in the screenshot | Ratio to the control |
|---|---|---|---|
| `review-cli-type-union/type-modifier-scope` (control) | 16.92 px | 13 px ("F" of FileTypes, "R" of ReceiverBuffer) | 1 |
| `migration-uuid-ids/uuid-api-request` | 9.04 px | 7 px ("C" of Client, "P" of PostgreSQL) | 1.87 measured, 1.86 by the simulator |
| `api-created-at/created-at-path` | 10.36 px | 8 px ("B" of Browser, "P", "I") | 1.63 measured, 1.63 by the simulator |

A cap height of 7 px is a font of about 9.5 px in this face, so the values are right. Every step of the four flows under 11 px is flagged in the report's notes ("draws labels smaller than 11 px at steps 1, …") and in R2 ("labels under 11 px at steps …"); the exit code does not change, as documented. The builder's count holds: four of six fresh flows are under 11 px (8.6 px for the copy-mode `api-created-at` flow too). The library build, rebuilt twice during this review (`visuals/dist/visuals.js`), already warns about the size budget of SPEC 3.9 for three of those four, the kit counts that warning as a breach, and my copy run shows the repair answering it. `perf-body-decoding/string-body-read` measures 10.77 px but gets no budget warning, which is for the library's estimate.

## 6. For the core

What I did, following only "How the core calls it" and the sections it points to. To leave the checkout unchanged I built the kit in a scratch mirror with the same layout (`visuals/gen` holding links to `package.json`, `src`, `prompts`, `guidance`, `stand-in`, `RUBRIC.md`, `node_modules`, and `visuals/dist` linked next to it), with `npx tsc -p tsconfig.build.json`; `packageRoot()` and `visualsRoot()` resolve there as they would in the checkout. Two plain Node scripts import `./visuals/gen/dist/src/index.js`.

- **Replay** (`ReplayModel`): the README's call on the builder's copy-mode run of `api-created-at` (recorded in the scene form) with the defaults (`form: "visual"`, `mode: "copy"`) returns `ok: false` with one failure on `context`: "The answers being replayed were recorded in the scene form, and this run asks for the visual form. Replay them with --form scene, …". Clear, apart from naming a CLI flag (N7). With `form: "scene"` it returns `ok: true`, both visuals valid, every reference found; the table is `coreReady: false`, since the build draws only `flow`. A fresh-mode recording replays in copy mode as well.
- **Copy mode with a model function of my own**, on `review-cli-type-union`: a `claude -p` session briefed once with the request, the report and the source diff (standing for the thread), then every request sent with `--resume <session> --json-schema <request.schema>`, the prompt built as the README's snippet does (`system` + prompt), `cwd` from `request.cwd`, returning `{ data: structured_output, durationMs }`. Context: only `{ asked, done, repo: { root, base, head } }`. Result: `ok: true`, validator "library (visuals/dist/visuals.js), with the structural stand-in …", form `visual`; the log says sequence, pipeline and table are not offered because the build cannot draw them in the core's form; two flows, valid, every reference found, no limit broken, each improved once by the self-check; `final.visual.json` holds exactly `template`, `data` and `steps`. 10 calls, 167 000 characters of prompt in all, 10.5 minutes of model time, $2.75 after a $0.22 briefing. Exactly one distinct schema reached the adapter, and every call read 43 000 to 253 000 tokens from the cache. Both visuals are true to the code (section 3). Drawn afterwards with `npm run sim -- review-cli-type-union --run <folder> --from render`: `mount` with `goTo` over every step works with the current build; the first flow is at 10.97 px at its two overview steps (flagged), the second at 11.7 px or more.

Where the README was wrong or silent:

1. The snippet uses `adapter`, `session` and `copyId` without saying what they are. Nothing says how to make the copy (for the CLI, a fork of the agent's session) or that one conversation must answer every request of a run, including the requests of a resumed run (S1).
2. The fixed schema: the README does tell the core, and why. "Sizes" says that in copy mode every request carries the same `{ "answer": <object> }`, that the CLI puts `--json-schema` among the tool definitions before the conversation so that a changing schema rewrites the cached conversation, gives the measured costs, and says that a core resuming a copy with `--json-schema` per call should keep that schema fixed. That is right (section 4), and my adapter, which only passes `request.schema` on, got the fixed schema without doing anything. But the "Requests" bullet of the core section says only that `request.schema` is passed as `--json-schema`; it does not say that the kit unwraps `{ answer }` itself, nor that the stage's real shape is then only text in the prompt, which neither the CLI nor the kit checks for the repair and the improvement (S2).
3. It does not say that the adapter has to time out its own calls: the kit sets no limit, and a hung call hangs `generateVisuals` (N7).
4. `repo.base` is called optional; without it, correct references to removed code are reported broken and sent to the repair (N4).
5. The replay refusal names a CLI flag (N7).

Correct and enough: building once in the checkout and keeping `dist/` there, `npm install` bringing Playwright without a browser, `result.failures` and `result.ok`, showing a visual only when `valid` and `refsOk`, the validator used in plain Node, the options and their defaults, the form and the mode defaults, replay only in the same form, and the cost of a resumed session being a running total.

## 7. Counts

BLOCKING 0, SHOULD 2 (S1, S2), NIT 7 (N1 to N7).

VERDICT: accept
