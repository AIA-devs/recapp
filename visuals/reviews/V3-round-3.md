# Review: visuals V3 (generation kit), round 3: the kit made ready for the nine new templates

Reviewer: independent. I wrote neither `visuals/gen/` nor the guidance reviews, and did not see the builder's reasoning. Reviewed: commit `9628361`, the increment `git diff 54517e8 9628361 -- visuals/gen`. I read `visuals/gen/README.md`, `visuals/gen/RUBRIC.md`, `visuals/reviews/G1-guidance-round-1.md` sections 2 and 3, `G1-guidance-round-2.md` sections 4.3 and 6, `G1-guidance-round-3.md`, `visuals/SPEC.md` 3.1, 3.2, 3.4 and 3.9, sections 2, 3, 5, 6 and Limits of the nine contracts `visuals/spec/<name>.md`, all of `src/` the increment touched, the prompts and the guidance.

What I ran:

- `npm ci` in `visuals/gen` and `visuals`. `npm test` before adding my files: 24 files, 260 passed and 1 skipped (`review-sim`, which needs a recorded run in `runs/`), 261 tests, as the builder reports. `npm run typecheck` and `npm run lint`: clean, also with my files.
- The prompts as the model gets them, composed by the kit's own `runPipeline` with a scripted model, in fresh mode and the scene form, for three catalogs: the library's (`flow` only), the stand-in (four), and one I built in a scratch folder that lists all thirteen, with the summaries of `guidance/<name>.md` and, for the nine, permissive schemas and the first example of `visuals/examples/` as the template's example (section 3). Every stage was forced: a validator that fails once gives the repair prompt, a self-check that fails one point gives the improvement prompt.
- 75 mutations of the nine examples, one broken limit each, measured by `src/limits.ts` and by the earlier reviewer's checker `~/.cache/recapp-visuals-reviews/guidance-r2-check.py` (section 4).
- The choice outside the catalog with a scripted model and with `ReplayModel` (section 5).
- The builder's last run of the eight cases in the main checkout's `runs/<case>/latest/`, read-only: five visuals judged against the code of their repositories at both commits (section 6).
- One case fresh with the model: `npm run sim -- migration-uuid-ids --catalog stand-in`, validated and drawn with this checkout's committed `visuals/dist/visuals.js`: `runs/migration-uuid-ids/20261128-040507838Z-r873` in my checkout (section 7).
- The replay of the eight cases: `npm run sim -- <case> --replay <main checkout>/runs/<case>/<latest> --catalog stand-in`, for each case: all eight exit 0, 17 visuals, all valid, all drawn (section 7).
- My tests, `test/review3-*.test.ts`: 119 tests, 17 fail on purpose, each stating the behaviour I expect. With them `npm test` reports 380 tests, 17 failed, 363 passed (the skipped `review-sim` test runs once `runs/` holds a run). Run them alone with `npx vitest run test/review3-`.

Paths are relative to `visuals/gen/` unless they start with `visuals/`.

## 1. The items of the guidance reviews

| # | Item | Now | Evidence |
|---|---|---|---|
| 1 | Nine lines in "Pick the template by the question" | Applied, true | `guidance/general.md:11-24`, with the summary changes of round 2 (item 34) and round 3 N1 (the folded sidebar in the `flow` line) |
| 2 | "A bug fix" for the nine | Applied, another wording | One general sentence ("Most templates have no time axis of their own ...") plus lines for `sequence`, `timeline`, `states`, `code`, `chart`. True to the contracts. In the flow-only outline the sentence still promises "the lines below", and none follow (N3) |
| 3, 4, 5 | Performance fix, data change, frontend-only work | Applied, true | `general.md:31-38`; the `layout` exception sits under frontend-only work |
| 6 | Exceptions to "behaviour, not a file list" and "no visual about tests" | Applied another way, as good | The `tree`, `checklist` and `code` exceptions are sub-bullets of "Do not make a visual about tests, renames ..."; "Show behaviour, not a file list" stays unqualified two bullets above, but the `tree` exception is near enough to read |
| 7 | `label` limits per template | Applied another way, as good | Generic sentence in the table, the numbers in "What a template changes" (`states` 16, `tree` look 20), filtered to the visual's template |
| 8 | `hidden` per template | Applied, true | Lines for flow, sequence, pipeline, table, states, timeline, chart, code, checklist, buckets, layout match each contract's object table. `schema` and `tree` have no line; their guidance names what may be hidden (`schema.md:15-17`, `tree.md:16`) |
| 9 | "Mark the work" exceptions | Applied, true | checklist, schema, tree, chart, code, as asked |
| 10 | No `ref` on asks, risks, items, values, code lines | Applied, true | but the sentence is shown for every template (S2) |
| 11 | Statuses per template | Applied, true | Checked against the `set` patch keys of every contract: states, timeline, chart, code, checklist, schema all right; tree, buckets, layout take every status, so no line |
| 12, 13, 14 | `show`/`hide`, references after lasting fields, focus | Applied, true | With the `buckets` and `code` narrowings |
| 15 | Camera rules per template | Applied another way, as good | `general.md` points to the template's guidance; the three rules are there: `chart.md:31`, `layout.md:25`, `tree.md:34` |
| 16 | Sizes for all thirteen in the outline | Applied, true | `src/templates.ts`, `sizesText`, filtered to the offered templates; every number matches its contract |
| 17 | One-visual rule for timeline | Applied, generalised | outline: "Whether before and after are one visual or two depends on the template" |
| 18 | Limits from the template in `objects.md` | Applied, one number false | `limitsText`; `tree` and `layout` say "four levels", their contracts allow five (N2) |
| 19 | `hidden`, `change`, ids in `objects.md` | Applied, true | |
| 20, 22 | Fields that may prepare hidden objects in steps and repair | Applied, true | `preparesText`: times, values, check, alter, expand, collapse, holds, capacity |
| 21 | Limits in `improve.md` | Applied, true | |
| 23 | `system.md` rule 1 | Applied, too wide | True for the templates it was written for, shown for all (S2) |
| 24 | One source for summaries | Applied, true | `summaryOf` takes `## Summary`; `catalog.test.ts` holds the library's and the stand-in catalog to it |
| 25 | The library catalog lists all thirteen | Left to the library, as reported | `visuals/catalog.json` lists only `flow` |
| 26 | Nine guidance files in `gen/guidance/` | Applied | `visuals/spec/guidance/` is gone; all thirteen in `gen/guidance/` with the five sections |
| 27 | Object ids of the nine | Applied, true | `src/objects.ts`; every derived id of the contracts; no derived code line id (section 4) |
| 28 | Validation of the nine | As the orchestrator decided | No stand-in validator; the stand-in answers "Unknown template" for the nine, so a library catalog that lists a template its build does not check fails safe (invalid, not unchecked) |
| 29 | Limits of the nine | Applied another way, as decided, one gap | No size estimate (decision). Every row of the nine Limits tables is counted except three rows of `states` (N1) |
| 30 | RUBRIC T1, T2, F1, F2, S6 | Applied, true | |
| 31, 32, 33, 36 | Narration of chart and timeline, `badge`, code pane label, size budget | Applied, true | 33 as a line under "What a template changes" instead of the `label` row: as good |
| 34, 35 | Round 2 summary changes in the lines and the catalog | Applied, true | And round 3's layout change |
| — | The sentence naming templates that cannot be chosen | Applied, works, wider than needed | `notOfferedText`; with the enum of the outline schema and `checkOutline` no answer outside the catalog gets through (section 5). It names all twelve others, also those no offered summary names (N6) |

## 2. Findings

No finding lets an invalid visual, a broken reference or a template that is not offered reach the result. Two are about what the prompts lead the model to now, one of them already visible in the builder's run, and they are why I ask for changes.

### S1. SHOULD: the guidance of four of the nine sends the model to templates the catalog may not offer

Where: `guidance/timeline.md:11` ("Without real times, draw a `sequence` or a `pipeline` instead"), `guidance/states.md:51-52` (`pipeline`, `flow`, `buckets`, `timeline`), `guidance/code.md:47` (`tree`, `flow`), `guidance/schema.md:45` (`table`). They reach the objects, steps, repair and improvement prompts through `guidanceOf` (`src/catalog.ts:223`), which no filter passes; only `general.md` is filtered (`guideSection`, `src/stages.ts:93`).

Why: the orchestrator's decision is that the model is never led to pick a template the catalog does not list, and the README says "nothing it writes into a prompt leads the model to another template". With a catalog of `flow` and `timeline`, a likely next step of the library, the objects prompt tells the model to draw a sequence instead, which it cannot do there; the improvement prompt carries the same text and may switch, and only `offeredOnly` then sends it back to repair. The builder's test ("never names another template in the guidance for a catalog of only %s", `test/offered.test.ts`) does not see this: for the nine it builds the doc from flow's, so the nine's own guidance is never in the prompt it checks.

Reproduce: `npx vitest run test/review3-prompts.test.ts -t "a catalog of"`: 4 of 12 fail (states, timeline, code, schema), and the failure lists the stage and the name.

Proposed: reword the five sentences without naming another template, as the round-2 summaries do in prose ("Without real times this is not a timeline: tell the order of the calls instead, and never invent durations"; "States that are the steps of a function are not states"; "Which files changed, or who calls whom, is not a code visual"; "Rows before and after are not a schema"), or run the template's sections through `filterGuide` with the offered set, as the outline does.

### S2. SHOULD: the prompts offer asks, measured numbers and example items as objects to every template, and the builder's run took the offer

Where: `prompts/system.md:7` (rule 1: "what the person asked for and the risks the agent's report names, in their words; numbers that a benchmark ... measured; an example item"), `prompts/outline.md:28` ("an ask in the person's words, a measured number with the part of the context that gives it, an example item marked as an example"), `prompts/objects.md:48` and `guidance/general.md:95` ("such as an ask, a measured number or an example item"). None names a template, so the filter keeps them for flow, sequence, pipeline and table too (item 23).

Why: they were written for checklist asks and risks, chart and timeline numbers and bucket items (G1 round 1 items 16 and 23). In the builder's run after this increment, three objects of that kind appear in templates that have no place for them: a sequence participant "The person's ask" in `auth-pkce/pkce-login`, which never sends a message and appears at step 7 only to carry a callout; an unconnected flow node "Ask: cheaper reads" and a node "Benchmark" holding the report's measurements in `perf-body-decoding/decode-once`; and a table "Agent's report: which to use" in `auth-pkce/pkce-methods`. I searched every final scene of every run in the main checkout's `runs/`: no such object exists in any run before this increment. In a sequence a participant is a party of the exchange, in a flow a node is a thing that sends work or data; an ask drawn as one is an element of the picture that is not in the system.

Reproduce: `npx vitest run test/review3-prompts.test.ts -t "objects that are not code"`: 4 of 4 fail (the four templates of the stand-in catalog).

Proposed: keep the generic sentences to code ("An object stands for something in the repository ..., or an outside system the code talks to"), and move the non-code sources to the templates that have them: a line per template under "What a template changes in these fields" (`checklist`: asks and risks from the request and the report; `chart`, `timeline`: numbers from the context; `buckets`: example items), which the existing filter already keeps to the visual's template; and in `system.md` a sentence such as "Some templates have objects that are not code, such as the asks of a checklist; their guidance says where those come from." The outline's "A thing that is not in a file says where it comes from" can stay if it names the templates: then it is filtered.

### S3. SHOULD: in copy mode an improvement may turn the visual into another offered template

Where: `src/stages.ts:306` (`offeredOnly`), its hint "Keep the template of the plan", and `answerWith` (`template: { const: doc.name }`).

Why: in fresh mode the answer schema pins the template to the plan's, so the CLI refuses a switch. In copy mode, the core's default, the schema is only `{ "answer": <object> }`, and `offeredOnly` accepts any template the catalog offers. An improvement that answers a valid sequence for a planned flow is kept: `final.scene.json` is a sequence, the self-check verdicts were about the flow, and the outline and the report still say flow. The rule the kit means, and writes in its own hint, is the plan's template.

Reproduce: `npx vitest run test/review3-offered.test.ts -t "turns the planned flow"`.

Proposed: compare with the planned template (`planned`, already passed in) instead of the catalog, with the same issue and hint.

### S4. SHOULD: a schema field that a step marks removed has its correct reference reported broken

Where: `src/refs.ts:53` (`objectId`) and `removedIds`. A field's id in the scene is `<entity>.<field>` (schema 2), but `objectId` returns the field's own id, so `"mark": { "orders.refunded": "removed" }`, the form `visuals/examples/schema-order-refunds.json` uses and the guidance teaches, never matches, and the field's `ref` is checked at the new version only, where the removed line is gone. The repair is then told to correct a correct reference or remove it. A field with `"change": "removed"`, tree nodes, layout regions, code blocks and states transitions (derived ids included) are checked right.

Reproduce: `npx vitest run test/review3-refs.test.ts`: 1 of 4 fails.

Proposed: in `objectId`, give an object under `fields` of an entity the id `<entity>.<field>`, as it does for table columns. Not reachable until `schema` is offered.

### N1. NIT: three rows of the states limits are not counted

Where: `src/limits.ts:370`. Layers with `"right"` (4) and `"down"` (6), states in one layer (5 and 3), and line ends on one side of a state (4) are recommended limits of states 11, and the README says `limits.ts` "counts the recommended and hard limits of each contract's Limits section, but no size estimate". Layers and states per layer follow from a breadth-first walk (states 7.1) and are not a size estimate. The library's warnings will carry them once it validates states, so only the README sentence is wrong today. Reproduce: `npx vitest run test/review3-limits.test.ts -t "layer"` (2 fail). Proposed: count the two layer rows, or say in the README which rows are left to the library's warnings. Line ends depend on the layout; leaving them to the library is fine.

### N2. NIT: "four levels" for `tree` and `layout` is one level short

Where: `src/templates.ts:46` and `:56`. Both contracts give "Depth of a node (region) up to 4" with the root at depth 0, so five levels are within the limit, and `limits.ts` counts it so. A model told "four levels" folds a level the picture could have kept. Reproduce: `npx vitest run test/review3-limits.test.ts -t "four levels"` (2 fail). Proposed: "a depth of four below the root".

### N3. NIT: in the flow-only outline, the bug-fix bullet promises lines that the filter removed

Where: `guidance/general.md:25`, "Where a template differs, the lines below say how." With only `flow` offered no line follows, and "Most templates" reads oddly with one. Reproduce: `npx vitest run test/review3-prompts.test.ts -t "promise lines below"`. Proposed: put that sentence on a line of its own, as the first child of the bullet, and drop it when no child is left, as `filterGuide` already drops a header that ends in a colon.

### N4. NIT: the round kept after the repairs can be in a template that is not offered

Where: `src/stages.ts:313` (`bestRound`). When every repair answers with a template that is not offered, its rounds tie with an invalid draft on the score, and ties go to the later round, so `validated.scene.json` is a sequence in a flow-only run. The visual is invalid either way and never shown, but the report shows it as a sequence. Reproduce: `npx vitest run test/review3-offered.test.ts -t "keeps the draft"`. Proposed: score a round whose template is not the plan's below every other.

### N5. NIT: a replay that fails on the catalog says only that an answer is missing

Where: `src/stages.ts:430-436`. Replaying a run with a catalog that no longer offers its template asks `outline/retry`, which was never recorded, so the failure reads "No recorded answer for outline/retry"; the reason, the template outside the catalog, is only in the log line before it. Reproduce: `npx vitest run test/review3-offered.test.ts -t "says why"`. Proposed: when the retry fails, add the problems of the first answer to the error.

### N6. NIT: smaller things in the composed prompts

- `notOfferedText` (`src/stages.ts:413`) names all twelve templates not offered, also those no summary in the prompt names (`chart`, `code`, `layout` in the flow-only outline). Naming only those the offered summaries mention would prime less. Its last sentence ("leave that part out of the visuals and name it in `skipped`") gives no way out when the whole request needs a template that is not offered, while the outline needs at least one visual; adding "and tell the rest with the templates listed" would close that.
- "At most four packets" (`general.md:137`, `prompts/steps.md:60`, `prompts/improve.md`) is said to every template; only `flow` has packets.
- "up to about ten main objects" (`general.md:91`) sits next to the template sizes "thirty nodes for a `tree`" and "twenty-four regions for a `layout`".
- "Draw a separate object for the old and the new version only when the work really replaced one thing with another" (`general.md:93`) is shown to `code`, whose own guidance draws before and after as two panes.

### N7. NIT: the imprecise sentence the builder names in the migration visual is right

The builder's report says SQLAlchemy, not PostgreSQL, rejects a pre-migration token's integer `sub`. The run uses SQLAlchemy 2.0.31, psycopg 3.2.1 and sqlmodel 0.0.20 (`backend/poetry.lock`); sqlmodel maps `uuid.UUID` to `sqlalchemy.Uuid` (`sqlmodel/main.py`, `get_sqlalchemy_type`), `Uuid.bind_processor` returns `None` on a dialect with native UUIDs, so the string `"1"` is passed through unchanged, and `PGUuid` renders a `::UUID` bind cast (`sqlalchemy/dialects/postgresql/types.py`). PostgreSQL then raises `invalid input syntax for type uuid: "1"`, which nothing in `get_current_user` catches: a 500, as the visual says. My own run's self-check reached the same conclusion on its own (section 7). Nothing in the prompts invited a slip, because there is none. Proposed: correct the status line, not the prompts.

## 3. The prompts in three settings

**Flow only (the library's catalog).** The outline lists `flow` with its summary, which names sequence, pipeline, table and buckets in parentheses, followed by the sentence that names the twelve others as not available. "How to cut work into visuals" keeps only the `flow` line of "Pick the template", the generic bullets and the flow example of the good plans; the sequence example is gone. Nothing contradicts the flow contract. N3 and N6 are the only rough edges. The objects, steps, repair and improvement prompts carry flow's lines only. The non-code objects of S2 are in the outline, the objects prompt and the system rules.

**Stand-in (four).** The four lines, the sequence and table sub-bullets of "A bug fix" and "A data change", and both good plans. The not-offered sentence names nine templates. The summaries name `states`, `timeline`, `schema`, `chart` and `buckets` in prose; the sentence covers them. S2 applies: no template here has asks, numbers or example items as objects, and the builder's run drew all three.

**All thirteen (built for the test).** "Choosing visuals" equals the section of `general.md` word for word, and no not-offered sentence. In each template's objects and steps prompts, "What a template changes", the status lines and the reference narrowings keep exactly the template's own line, and the derived ids reach "Ids a step can name" (`value new.list`, `link …->…`, `field orders.customer-id`, `relation orders.customer-id->customers.id`, no `mailer.<n>`). The limits text is the template's own and true to its contract except N2; the preparing fields are the template's. What is left in that belongs to other templates: the five sentences of S1, and the generic remarks of N6.

No sentence of a composed prompt contradicts another or a contract apart from these, and no line a template needs is dropped by the filter: for each of the thirteen I compared the lines kept for it with the lines of `general.md` that name it.

## 4. Limits and ids of the nine

**Limits.** Every row of the nine Limits tables against `src/limits.ts` and `src/templates.ts`, number by number. All recommended and hard values match, including the derived counts: S(b) of buckets with capacity, contents and pass slots at every step; items that move, enter or leave, counting moves up a slot; the axis of timeline 7 with the tick steps of each unit, M over all steps and `now`; tabs to the next multiple of four in code; block depth; relation ends per field or entity; nodes per depth only in the tree look. Missing: the three `states` rows of N1. Text limits: `states` 16, 20, 16 and the tag 12, also on labels set by a step; tree look 20; checklist 48; chart unit 6; schema type 24; code lines 80 and block labels 28.

**Mutations.** One per rule on the example of each template: 75, in `test/review3-limits.test.ts`. The kit reports all 75 with the right path and number; the nine unchanged examples report nothing. The earlier reviewer's checker reports a warning or error for the same rule on all 75 mutated scenes and none on the nine bases. Where the checker also errs on a mutated scene (unknown ids a mutation leaves in a step), the kit's limits are not the place for it; that is the library's validation.

**Ids.** `src/objects.ts` derives `<from>-><to>` for transitions and relations without an id, `<series>.<category>` for every pair (a value exists at every step, chart 2), `<ask>-><work>` for links, `<entity>.<field>` for fields, nested nodes and regions, blocks and author-id lines of code at any depth, and never a derived line id. All match the contracts. The one place where a derived id is not used is the reference check (S4).

## 5. The choice outside the catalog

| Case | What the kit does | Test |
|---|---|---|
| The outline names a template not offered (fresh, copy, replay) | Asked again with the problem, then the stage fails; nothing later runs | builder's `offered.test.ts` (fresh); mine: copy mode passes; replay is refused, but the error hides the reason (fails, N5) |
| One of two visuals outside the catalog | Asked again; the retry's answer that keeps to the catalog is used, the other visual never gets an objects call | passes |
| An improvement to a template not offered (scene and visual form) | An issue on `template` with the hint, the repair brings it back, the final is the plan's template | builder's (scene), mine (visual form) passes |
| Every repair answers a template not offered | Invalid, never shown; the kept round can be the other template | fails (N4) |
| An improvement to another offered template, copy mode | Kept | fails (S3) |

The outline's answer schema lists only the offered templates, so in fresh mode the CLI already refuses another; `checkOutline` refuses it in copy mode and in replay. No answer outside the catalog reaches a valid visual.

## 6. The rubric per visual

Builder's run of 2026-11-28, `runs/<case>/latest` in the main checkout. "n/a" for readability means the committed build draws the template as a placeholder.

| Case, visual | Template | Truth | Coverage | Fit | Steps | Readability | Validity |
|---|---|---|---|---|---|---|---|
| review-cli-type-union, `symlink-through-type-filter` (changed from flow) | pipeline | pass | pass | pass | pass | n/a | pass |
| migration-uuid-ids, `uuid-api-request` (changed from flow) | sequence | pass | pass | pass | pass | n/a | pass |
| auth-pkce, `pkce-login` | sequence | pass | pass, with a note (S2) | pass | pass | n/a | pass |
| api-created-at, `existing-rows-null` | table | pass | pass | pass | pass | n/a | pass |
| perf-body-decoding, `decode-once` | flow | pass | pass, with a note (S2) | pass, with a note | pass | fail: R2, 10.97 px at steps 2 to 8 (flagged) | pass |

What I checked:

- `symlink-through-type-filter`: `FileTypes::from_types` (Executable sets `executables_only` and `files`, Symlink sets `symlinks`), the clauses of `should_ignore` joined by `||` in that order, the old clause `self.executables_only && !entry.path().executable()` and the new one with `entry_type.is_file()`, the call in `WorkerState::spawn_senders` and `tx.send(WorkerResult::Entry(entry))`, `construct_config` calling `from_types`. A broken symlink is the case where the old clause really dropped it. The clauses of one `||` drawn as stages of a filter chain fit "a chain of filters" in the pipeline summary better than the flow of round 2; one thing goes once through them, and the before and after are two chapters at the same stage.
- `uuid-api-request`: `login_access_token` and `create_access_token` (`sub = str(subject)`), `TokenPayload.sub` from `int | None` to `str | None`, `get_current_user` and `session.get(User, token_data.sub)`, `read_item(id: uuid.UUID)` and the owner check with the 400, `ItemPublic` with UUID `id` and `owner_id`, `read_user_by_id`, `update_user` and `delete_user` with `user_id: uuid.UUID`, `ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 8`, the old `read_item(id: int)` with its 404. The order of the messages is the order FastAPI runs: the `CurrentUser` dependency before the path id is validated, so a `/items/999` with a valid token loads the user and then answers 422. The old-token sentence is right (N7). Six participants, the recommended limit; a sequence fits the question of where the id travels in one request.
- `pkce-login`: the verifier from 32 random bytes and its SHA-256 challenge, `meta.verifier`, `SessionStore.store` keeping `{ handle, verifier }`, `verify` deleting the state, comparing the handle and returning the whole state, `loaded` copying the verifier into `params.code_verifier` and failing with 403 "Unable to load stored code verifier." before `getOAuthAccessToken`. The "person's ask" participant is hidden until step 7, so "four parties" at step 0 is right, but it is a lifeline that takes part in no exchange (S2).
- `existing-rows-null`: migration `fe56fa70289e` adds `created_at` `DateTime(timezone=True)`, nullable, with no backfill and no server default, to both tables, and its downgrade drops both; `read_items` (both branches) and `read_users` order by `created_at.desc()`; `UserPublic` and `ItemPublic` have `created_at: datetime | None`. PostgreSQL sorts nulls first in a descending order, a platform fact the rubric allows.
- `decode-once`: `rawBody` before and after (no `setEncoding`, `chunk.length`, `Buffer.from` for string chunks, the Content-Length check, one `toString('utf8')` for one chunk, `Buffer.concat(...).toString` for several, `Buffer.concat` copy for buffer parsers), `ContentTypeParser.prototype.run`, `defaultJsonParser` as a string parser, and every benchmark number of the report. The nodes "Ask: cheaper reads" and "Benchmark" have no edge; they hold the request's profile figure and the report's measurements (S2).

## 7. My run, and the replay

| | Builder `20261128-032641304Z-tmrz` | Mine `20261128-040507838Z-r873` |
|---|---|---|
| Validator | a copy of the library's head build (`visuals-head.js`) | the committed `visuals/dist/visuals.js` |
| Outline | `uuid-migration-rows` (table), `uuid-api-request` (sequence) | `uuid-migration-rows` (table), `uuid-request-path` (sequence) |
| Calls, cost, model time | 11, $6.82, 23 min | 10, $5.81, 20 min |
| Table | valid, 2 repairs, improved (S1, S2, S4 failed) | valid, 1 repair, improved (S3 failed) |
| Sequence | valid, improved (T5, S2 failed), 6 participants | valid, improved (T5 failed), 5 participants |

The two runs plan the same visuals with the same templates, and both tables tell the migration `d98dd8ec85a3` step by step and find the same gap (the new `owner_id` is never made NOT NULL). Mine puts the generated frontend client that still types ids as numbers into the sequence; the builder's names it in `skipped`. Truth: mine has one sentence too definite: the downgrade step says "The item that was 3 before the upgrade is item 1 now", while the order in which `UPDATE item SET old_id = nextval(...)` visits the rows is not defined; the builder's run says "can come back as 2". My sequence's draft said an old token "matches no user"; its self-check failed T5 with the reason "`'5'::UUID`, which PostgreSQL rejects as invalid UUID input, so the request fails with an unhandled database error (500)", and the improvement fixed the note, the data, the step and the callout. My run has no ask or report object.

Replay: all eight cases exit 0 with 17 valid visuals. Seven replay call for call. `perf-body-decoding/decode-once` asks for one repair and one improvement repair that were not recorded, because the committed build estimates the flow at 111 label sizes wide where the builder's head build gave 118 and then nothing: a difference of builds, not of the kit; the replay stops those rounds and keeps the valid version.

## 8. The tests the builder added

- `catalog.test.ts`: the five sections of all thirteen guidance files, and the summary of every template of the library's and the stand-in catalog word for word. Tests the thing.
- `offered.test.ts`: the outline of a flow-only catalog, the retry and failure for a template outside it, the repair of an improvement to `sequence` in the scene form, the guidance of the full set. Good, except "never names another template ... for a catalog of only %s": for the nine it uses flow's doc under the other name, so it checks only `general.md`, `sizesText` and `limitsText` and passes while the nine's own guidance names other templates (S1). "a catalog that offers all the kit knows" uses the same doc and checks only that the not-offered sentence is absent.
- `nine-templates.test.ts`: every id the steps of the 34 scenes name is offered, no derived code line id, the derived ids of each template. Tests the thing. "within every count and text limit the kit measures" expects no breach on the 34 scenes, which a kit that counts nothing for the nine also passes: it is a check against false alarms, not of the limits.
- `offered.test.ts`, "the limits of the nine templates": 12 rules of the 75. A kit that lost, say, the checklist `answers` or the buckets `via` rule passes it. My 75 mutations cover every rule.

## 9. Counts

- Findings: BLOCKING 0, SHOULD 4 (S1 to S4), NIT 7 (N1 to N7).
- Items: 35 of 36 applied, item 25 left to the library as reported; 6, 7, 15, 29, 33 and the not-offered sentence done another way and as good; items 18 and 23 applied with the remainders N2 and S2.
- Limits: 75 of 75 mutations reported by the kit and by the independent checker; three `states` rows not counted (N1).
- Tests: mine 119, 17 fail on this commit (S1 4, S2 4, S3 1, S4 1, N1 2, N2 2, N3 1, N4 1, N5 1); the suite 380, 363 pass.
- Model: builder's 17 visuals all valid; five judged, all true to the code; the template choices of review-cli (pipeline) and migration (sequence) both fit better than before. My run of one case: 2 valid visuals, one sentence too definite.

VERDICT: changes required. S1 and S2 before acceptance: S1 because the decision that the model is never led to a template the catalog does not list is carried out for `general.md` only, and S2 because the run after this increment shows the regression. S3 and S4 before the first of the nine is offered; the NITs when convenient.
