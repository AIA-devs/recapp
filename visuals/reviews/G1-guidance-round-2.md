# Review: guidance of the nine new templates, round 2 (G1)

Reviewed: `visuals/spec/guidance/<template>.md` for `states`, `timeline`, `chart`, `code`, `checklist`, `schema`, `tree`, `buckets`, `layout`, and the authors' `visuals/spec/guidance/trial-*.json`, against `visuals/SPEC.md` 0.19 (sections 3, 10, 13), the accepted contracts `visuals/spec/<template>.md`, `visuals/gen/guidance/general.md` and `sequence.md`, and the first review `visuals/reviews/G1-guidance-round-1.md`. For `flow`, `sequence`, `pipeline` and `table` the summaries used are the ones the first review proposed in its section 2.

Written for this review: `visuals/reviews/G2-trial-chart.json`, `G2-trial-schema.json`, `G2-trial-buckets.json`, `G2-trial-layout.json`, each from the guidance file, the scene in section 2 of the contract and the contract's limits table only.

## Verdicts

| Template | BLOCKING | SHOULD | NIT | Verdict |
|---|---|---|---|---|
| states | 0 | 0 | 1 | accept |
| timeline | 0 | 1 | 0 | accept |
| chart | 0 | 2 | 2 | accept |
| code | 0 | 0 | 1 | accept |
| checklist | 0 | 0 | 0 | accept |
| schema | 0 | 2 | 1 | accept |
| tree | 0 | 0 | 1 | accept |
| buckets | 1 | 1 | 2 | changes required |
| layout | 0 | 2 | 1 | accept |

Round 1: 24 of its 25 findings are resolved, C1 among them for what it named, with a remainder in the steps (CH1); one, B1, is partly resolved. The nine rows that went wrong in round 1 now all lead to the right choice. On 7 of the 30 new descriptions the summaries lead to a wrong or a split choice (section 4).

## 0. The checker

My own script, written from the texts and not from the library or from the first reviewer's script: `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/ba753b8c-9b6d-41ca-b78f-76c1b9f564ae/scratchpad/check.py` (a scratchpad: copy it if it should be kept). It implements:

- the common rules: unknown fields at every level, the id pattern, unique ids, `hidden` only where the template allows it, `show`/`hide` only on what may be hidden, one id in both, `show` of what is not hidden, `show` of what has a hidden container or end, `set` patch keys and statuses per object type, `mark` values, `focus`, `pulse`, `callout` and `camera` only on what is drawn after all lasting fields of the step, the recommended and hard limits of 3.9 (steps, `say` length and sentences, title, part, callouts, label, sublabel, badge, note, data, ref) with the template's own text limits;
- for each of the nine templates: its object types, fields and derived ids, its step fields and their state at every step (token position and route with `at`/`via`; times, order and overlap of spans and the axis; values and the bottom-up rule of stacked plots; line positions and author-id-only references; results; `alter` and field state; expanded state; bucket contents, capacity, moves and pass slots; stack and modal rules), the validation table, the warnings, the limits table, and the size estimate at `"all"` with the constants of the contract (section 7.4 of states, 7 of timeline, chart and code, 7 of checklist with both arrangements, 8 of schema with columns and rows, 8.3 of tree in both looks, 8 of buckets with S(b), 8 of layout with the natural size).

False-alarm check: the 19 scenes in `visuals/examples/` for the nine templates give 0 errors and 0 warnings. The nine `G1-trial-*.json` give 0 errors and one warning, the size of the code trial (122.6 × 15.1), which the first review reported too. A mutation check confirms the rules fire: a second drawn stack alternative, a `badge` field on a region, `capacity` 50, `camera` on an item, a field id `user_id`, a hidden series under a drawn one on a stacked plot, `delta` on a stacked plot, `"at": "start"`, overlapping spans and a derived code line id each give the error the contract names.

## 1. Round 1, finding by finding

| Finding | Class in round 1 | Now | Checked against |
|---|---|---|---|
| S1 `at` travels when one visible transition leads there | SHOULD | resolved: Steps, "To follow a second instance …", and the Mistakes line | states 5, Route rule 2 |
| S2 waiting only when the token travels | NIT | resolved | states 8.3 |
| S3 `"at": "start"` | NIT | resolved | states 5 |
| S4 layers without `start` | NIT | resolved | states 7.1 |
| T1 fade-in called a sweep | NIT | resolved in Step 0 and the good example | timeline 8.2 |
| T2 spans and events may be hidden | NIT | resolved | timeline 3 |
| C1 stacked before and after | BLOCKING | resolved for what it named: the Series bullet, the stacked bullet and the Mistakes line are in, and they match chart 1 and `chart-ci-stages.json`. The steps still speak only of an after series (CH1) | chart 1, 6, 11 |
| C2 the good tile repeated a bar | SHOULD | resolved | chart 1 |
| K1 width per pane with callouts on one pane | SHOULD | resolved | code 7 |
| K2 `start` of a before pane | SHOULD | resolved | code 2, 5 |
| K3 rows do not move | NIT | resolved | code 7 |
| L1 `change` on every work item | NIT | resolved | checklist 2 |
| M1 a unique foreign key is one-to-one | BLOCKING | resolved: unique key and whole primary key both named, which matches `schema-user-addresses.json` | schema 2 |
| M2 field ids with underscores | SHOULD | resolved, in Fields and in Mistakes | SPEC 3.1, schema 2 |
| M3 backfill | NIT | resolved | schema 1 |
| E1 many files with one small change | SHOULD | resolved | tree 3, 7 |
| E2 what may name a folded node | NIT | resolved | tree 6 |
| E3 focus on a root | NIT | resolved | tree 7 |
| E4 camera in the list look | NIT | resolved | tree 1, 8.1 |
| E5 untouched file in the good example | NIT | resolved | — |
| B1 limits above 16 | BLOCKING | partly resolved: a large limit can now be drawn, but the sentence also makes every full bucket an error, which is false for a batch, a cache and a worker pool (BK1) | buckets 3, 14 |
| B2 waiting rule | NIT | resolved | buckets 9.2 |
| B3 a status on a moving item | NIT | resolved | buckets 9.2 |
| Y1 alternatives of a stack start hidden | BLOCKING | resolved, in `arrange` and in the good example | layout 6 |
| Y2 a bar fixed to the viewport | NIT | resolved | layout 1 |

The summary changes of the first review's section 2 for `states`, `timeline`, `code`, `tree`, `layout` and `checklist` are in, word for word. The authors also rewrote the summaries of `chart`, `schema` and `buckets`; I took those as they stand.

## 2. The four that were blocked

### 2.1 What the re-read found

- **chart.** Read against chart 1 to 13. True: tiles and `better`, the value ids, `values` and the struck old number, the statuses of values, focus on series and categories, the bottom-up rule, the camera while tiles are hidden, the limits, and now the stacked before and after. True only in some cases: the cutting of steps (CH1) assumes bars side by side; "at most three on a stacked plot" says nothing of the common total with four or more parts (CH2); "each with a `ref`" for categories, and "the same number twice" against the stacked tile (CH3, CH4).
- **schema.** Read against schema 1 to 14. True: entities, fields and field ids, `type` without nullability, keys, the corrected cardinality rule, enums, `alter`, renames, patch keys, the backfill case. True only in some cases: "a relation that ends at it" (SC1), and the good example, which shows a relation whose new field stays hidden (SC2).
- **buckets.** Read against buckets 1 to 14. True: buckets, kinds, `holds` as full lists, items without `hidden`, `capacity`, `via`, the waiting rule, the narrowings for `camera` and `callout`. False in most cases it covers: the status of a full bucket with a large limit (BK1). Not covered: a limit the work raises past 16 (BK2).
- **layout.** Read against layout 1 to 14. True: kinds, frames and widgets, `arrange` and the hidden alternatives, `grow`, modals over their parent, marks, the callout rules, statuses, limits. Not covered: a dialog the work did not add (LY1); a badge, which the good example places in the definition, where regions have no such field (LY2).

### 2.2 The trials

| Trial | Work | Exercises | Valid | Size at `"all"` | Steps |
|---|---|---|---|---|---|
| `G2-trial-chart.json` | integration tests use an in-memory database; test run per suite before and after | a stacked before and after, a tile with the total | yes, 0 warnings | 33.2 × 52.7 | 5 |
| `G2-trial-schema.json` | push tokens move into `devices`; `notification_settings` keyed by the user | a many-to-one foreign key (`devices.user_id`), a one-to-one one that is the whole primary key (`notification_settings.user_id`), an enum, a dropped column with a backfill | yes, 0 warnings | 78.0 × 28.4 | 7 |
| `G2-trial-buckets.json` | the analytics SDK scrubs events before the batch of up to 500 | a limit above 16 (500), an item that passes a bucket (`via` the scrubber) | yes, 0 warnings | 65.4 × 26.0 | 7 |
| `G2-trial-layout.json` | the team page shows a skeleton and a load error; removing a member asks for the email | a stack of three alternatives, a dialog that existed before the work | yes, 0 warnings | 45.0 × 33.1 | 7 |

Every place where the guidance let me write something invalid or left me guessing:

- **chart, guessed:** the test run has four suites; a stacked plot takes three series at most. Nothing says what to do, so I folded unit tests and lint into one series (CH2). A model that keeps four series writes an invalid scene, and the validator's hint, "drop a series", leaves bars that no longer add up to the measured total.
- **chart, guessed:** "Step 0 … with the after series hidden" and "a `part` "After" that shows the after series, with `focus` on the category that changed most": there is no after series on a stacked before and after. I hid the `After` category, marked it `added` by analogy with the series rule, and focused the part that changed (CH1).
- **chart, guessed:** the tile `Median test run`, 12.2 from 18.6 min, is the sum of the `After` bar, which the Mistakes line "the same number twice" forbids and the stacked rule asks for (CH3). I followed the stacked rule.
- **schema:** no guess on the cardinalities; the corrected rule decided both relations, including "the whole primary key". One guess: whether the relations of a new table are marked `added` and hidden (SC3); I did both.
- **buckets, false picture:** the batch of 500 has no `capacity`; the guidance then says to "show a full bucket with `"status": "error"` and a badge such as `full`". I followed it in step 5, so a batch that is full and about to be sent as designed is drawn hatched with an error cross (BK1). I kept that step as the guidance wrote it, to show the effect.
- **buckets, guessed:** six items stand for 500 events; nothing says to tell the viewer, and my narration says "500" over six drawn items (BK3).
- **buckets, my own slip:** I first wrote `"batch": []` in the flush step; the guidance's Mistakes names exactly that, so I corrected it before checking.
- **layout, guessed:** the remove dialog existed before the work. The layout guidance hides only new parts and stack alternatives; I gave the dialog `"hidden": true` from the general rule for objects that enter later (LY1). The stack of three was clear.

## 3. The guidance files

### 3.1 states

**ST1. NIT: a wait before a retry is made a state even where the code keeps none.** Where: Objects, "A wait before a retry is a state of its own (`retrying`) with a transition back to where the work starts again". The same file says "One state per real value, never one the code does not have", and a retry loop that only sleeps has no such value, so a model adds a `retrying` state the code does not store. The contract's common case says the same as the guidance; narrowing it here is allowed. Proposed:

> A wait before a retry is a state of its own (`retrying`) when the code keeps one, such as a status value or the state of a connection object; when the code only sleeps and tries again, the retry is a transition straight back, with the wait in its `note` and `data`.

VERDICT: accept

### 3.2 timeline

**TL1. SHOULD: "`now` back to 0 or `null`" and then "sweep the line in the next" cannot both hold.** Where: Steps, "with `mark` `"changed"` on them and `now` back to `0` or `null`. Move the spans in one step and sweep the line in the next". From `null` the next step's line fades in at its time, which is the file's own mistake "A now line expected to sweep from 0 that first appears at a late time: it only fades in" (contract 8.2). The first good example has the same gap: its "After" step does not set `now`, so the line still stands where the plugins finished, and "then `now` sweeps to `ready`" runs backwards. Proposed:

> The fix: a step with `part` "After" and `times` that move the changed spans, with `mark` `"changed"` on them and `"now": 0`, not `null`: from `null` the next step's line would only fade in at its time. Move the spans in one step and sweep the line in the next, so the viewer sees one thing at a time.

and in the good example: "in "After", `times` shrinks `load plugins` to the two plugins a plain start needs and moves the later spans and `ready` to 230, with `now` back to 0; then `now` sweeps to `ready`."

VERDICT: accept

### 3.3 chart

**CH1. SHOULD: the cutting of steps is written for bars side by side only.** Where: How to cut, "Step 0: the numbers before the work, with the after series hidden" and "Then a `part` "After" that shows the after series, with `focus` on the category that changed most." On a stacked before and after the `After` category is what starts hidden and appears, and the change is in a part, a series; the "Marks" bullet names only series. My trial had to guess all three. Proposed:

> - Step 0: the numbers before the work, with the after series hidden, or on a stacked before and after the `After` category, hidden and marked `added`; say what was measured, where and how.
> - Then a `part` "After" that shows the after series, with `focus` on the category that changed most; on a stacked plot it shows the `After` category, with `focus` on the part that changed.

**CH2. SHOULD: a total with more than three parts has no rule.** Where: Series, "At most two series, three on a stacked plot", and the stacked bullets. Real totals often have four or more parts (stages of a build, suites of a test run). Three is the hard limit (contract 11, 13), and the validator's hint for more is "drop a series", after which the bars no longer add up to the measured total. Proposed, after "A stacked before and after is two categories …":

> A stacked plot has at most three parts. With more, keep the parts the story is about and put the others into one series named for them (`Unit and lint`, `Other stages`), with what it holds in its `note`. When every part matters, make the parts the categories and before and after two series side by side, and give the total in a tile.

**CH3. NIT: the tile of a stacked before and after repeats a bar, which the Mistakes forbid.** Where: Mistakes, "The same number twice, as a tile and as a bar: a tile may sum up the plot, not repeat one bar", against "a tile with `before` gives the change of the total" (contract 1 and `chart-ci-stages.json` do this). Proposed: "The same number twice, as a tile and as a bar: a tile may sum up the plot, not repeat one bar. On a stacked before and after the tile repeats the sum of the `After` bar on purpose, to give the change of the total."

**CH4. NIT: categories without code.** Where: "the endpoints, pages, builds or stages measured, each with a `ref` to the code the number is about". The `Before` and `After` categories of a stacked plot, and builds, have no code. Proposed: "… each with a `ref` to the code the number is about, when there is one."

VERDICT: accept

### 3.4 code

**CD1. NIT: a pane label that is a full path goes over the label limit.** Where: Objects, "`label` is the path from the repository root". The recommended label is 28 characters (SPEC 3.9, `general.md`); a path such as `packages/api/src/routes/orders/create.ts` (40) gives a warning and widens the header, and a model cannot follow both. Proposed: "`label` is the path from the repository root, at most 28 characters: leave out leading folders the story does not need (`routes/orders/create.ts`) and keep the full path in `ref`."

VERDICT: accept

### 3.5 checklist

No findings. The results, `details` and `outcome`, links, risks, `check`, the patch keys and the summary's place at the end all match the contract, and the authors' trial ticks one ask per step without a guess.

VERDICT: accept

### 3.6 schema

**SC1. SHOULD: "a relation that ends at it" misses the foreign key a dropped column held, and a dropped table is not covered.** Where: Marks, "A removed field stays and gets `mark: removed` at the step that drops it, and so does a relation that ends at it." "Ends at" reads as the `to` end; a dropped foreign key column is the `from` end, and the contract warns on a drawn relation with either end drawn removed (schema 14). Without its mark the picture keeps a live reference from a column that is gone. Proposed:

> A removed field stays and gets `mark: removed` at the step that drops it, and so does every relation with an end at it, either end, such as the foreign key a dropped column held. A dropped table stays too, with `mark: removed` on the entity: its fields are drawn removed with it, and every relation at the table or at one of its fields gets `mark: removed` in the same step.

**SC2. SHOULD: the good example shows a relation whose new field stays hidden.** Where: Good, "`plans` appears with the relation `subscriptions.plan-id->plans.id`". `subscriptions.plan_id` is new together with `plans`, so by "A new field likewise" it is hidden, and showing the relation while one end is hidden is a validation error (schema 6, 14). A model that copies the example writes it. Proposed: "… `plans` appears together with the new field `subscriptions.plan_id` and the relation `subscriptions.plan-id->plans.id`, many-to-one; …"

**SC3. NIT: the relations of a new table.** Where: Marks, "a new table or type has `"hidden": true` and `"change": "added"`, and a step shows it; do not mark its fields too." Nothing says its relations are new too, and "do not mark its fields" can be read to cover them. Proposed, after that sentence: "Its relations are new too: give them `"hidden": true` and `"change": "added"`, and show them in the step that shows the table or later."

VERDICT: accept

### 3.7 tree

**TR1. NIT: "collapse it" on a call without children.** Where: Steps, "A fix in a call tree: … `mark` the old one `removed` and `collapse` it". Only a node with children can be collapsed (tree 5, 14); a leaf call gives a validation error. Proposed: "… `mark` the old one `removed` and, when it has children, `collapse` it, …"

VERDICT: accept

### 3.8 buckets

**BK1. BLOCKING: a full bucket is drawn as failing, also where full is normal.** Where: Objects, "When the code's limit is larger than 16, … and show a full bucket with `"status": "error"` and a badge such as `full`." On a bucket `error` reads "failing or refusing" and `busy` "working or overloaded" (buckets 3). That fits a rate window or a bounded queue that refuses; it is false for a batch (full is the moment it is sent), a cache (full means it evicts as designed) and a worker pool (full means the next job waits). Two of the four limits the same bullet names, concurrency and cache size, are of that kind, and so is a batch. Failure: `G2-trial-buckets.json` step 5, a batch of 500 that is full and about to be sent is drawn hatched with an error cross while the narration says it is sent as designed. Proposed, for the whole sentence:

> When the code's limit is larger than 16, the slots cannot show it: leave `capacity` out, write the real limit in the sublabel (`100 a minute`) and in `data`, and show the moment it is full with a badge such as `full`: with `"status": "error"` only when a full bucket refuses what comes, as a rate window does; `busy` when what comes waits, as for a pool; and no status when it flushes or evicts as designed.

**BK2. SHOULD: a limit the work raises past 16.** Where: Marks, "A changed limit is a `capacity` step with `mark: changed`." A pool raised from 10 to 40 cannot be written that way: `"capacity": { "pool": 40 }` is a validation error, and its hint, "Leave `capacity` out", drops the old limit as well. The contract allows it another way: `null` returns a capacity to the definition, which may have none (buckets 5). Proposed, after that sentence:

> When the new limit is larger than 16, leave `capacity` out of the definition, set the old limit with `"capacity": { "<bucket>": 10 }` in step 0, and in the step that raises it write `"capacity": { "<bucket>": null }`, which takes the slots away, with the new limit in the sublabel.

**BK3. NIT: the items of a large bucket stand for many.** Where: the same sentence as BK1. Six drawn items of a batch of 500 are a sample, and nothing tells the model to say so. Proposed, after BK1's text: "The items drawn are a few of them: say so in `say`, and give the count as a badge (`500 events`) when it matters."

**BK4. NIT: `via` through the bucket where the item starts or ends.** Mistakes lists a full or hidden pass bucket but not the likeliest wrong list, the bucket the item starts or ends in, which is a validation error (a bucket twice in a row, buckets 14). Proposed under Mistakes: "`via` that names the bucket the item starts or ends in: list only the buckets in between, usually one."

VERDICT: changes required

### 3.9 layout

**LY1. SHOULD: a dialog the work did not add is drawn open from the start.** Where: Objects, Regions and Marks. The guidance hides new parts and the alternatives of a stack; it never says that a modal without `"hidden": true` is drawn over its parent from step −1. So an existing dialog stands open over "the screen as it was before the work", and two existing dialogs of one region are a validation error (layout 6, 14). The general rule for objects that enter later saved my trial; the template's own text points the other way. Proposed, after "… not of the small bar its button sits in.":

> A modal is drawn open from the start unless it has `"hidden": true`: give every dialog, sheet, menu and toast `"hidden": true`, whether the work added it or not, and `show` it at the step where it opens.

**LY2. SHOULD: the good example puts a badge in the definition.** Where: Objects, "is a badge (`sticky`, `scrolls`, `folds`) and a sentence in `say`", and Good, "`Bulk bar` (row, hidden, added: …), with the badge `sticky`". A region has no `badge` field, so a model that writes it there, next to `arrange`, `hidden` and `change` as the example lists them, gets an unknown-field error (SPEC 4; a badge comes only from `set`, 3.4). The tree guidance already says "badges set by step 0". Proposed: "… is a badge (`sticky`, `scrolls`, `folds`), given with `set` in step 0 or in the step that shows the part, and a sentence in `say`", and in the good example "`Bulk bar` (row, hidden, added: …), which the step that shows it gives the badge `sticky` with `set`".

**LY3. NIT: two limits are missing from the size line.** Where: "Size: up to 24 regions, depth 4, six children in one region." The contract also recommends three alternatives in a stack and two modals in the scene (layout 12). Proposed: "Size: up to 24 regions, depth 4, six children in one region, three alternatives in a stack, two modals in the scene."

VERDICT: accept

## 4. Choosing a template

Thirteen summaries: the nine `## Summary` sections as they stand, and the first review's proposed wordings for `flow`, `sequence`, `pipeline` and `table`. For each description: what the summaries alone suggest, and what I would want after reading the contracts.

### 4.1 The nine rows that went wrong in round 1

| # (round 1) | Work | From the summaries now | After the contracts | Result |
|---|---|---|---|---|
| 3 | A background job is queued, runs, succeeds or fails; a failed job goes back to queued up to three times | states: pipeline is "without going back", states "a job … the ways back" | states | ok |
| 4 | Confirmation emails move out of the request into a queue with four workers; three failures put a message in a dead-letter list | flow first ("a request that no longer waits for the work"), buckets second (the dead-letter list) | the same | ok |
| 6 | Webhook retries now wait 1, 2, 4 and 8 s before giving up; the report has a run with a 10 s outage | timeline: sequence and states both send "how long" to it | timeline | ok |
| 9 | `orders.status` from text to an enum, `orders.total` from float to `numeric(12,2)` | schema: table sends "the columns, types and keys themselves" to it | schema | ok |
| 13 | The revenue card shows a skeleton while loading and an error with a retry button | layout: "an error", and states sends "where a mode of a screen shows on it" to layout | layout | ok |
| 20 | Monorepo packages built one after another in 14 min; independent ones now in parallel in 6 min | timeline: "work done one after another against the same work in parallel" | timeline | ok |
| 22 | Three JSON parsers measured in MB/s; the fastest is chosen | chart: "the options a choice was made between"; table sends "one measured number compared across options" to chart | chart | ok |
| 28 | A 200-line `switch` on event type replaced by a map of handler classes | code: "the lines that tell it fit in about thirty, the rest folded away" | code | ok |
| 29 | `PriceCalculator` extracted from `OrderService`, which now calls it | tree, call tree; flow only "when … the order of the hops matters" | tree, call-tree look | ok |

9 of 9 now lead to the right choice.

### 4.2 Thirty new descriptions

All thirty were chosen to sit between two or more templates; the pair is in the third column.

| # | Area | Work | Between | From the summaries | After the contracts | Result |
|---|---|---|---|---|---|---|
| 1 | backend | Password reset links now expire after 30 minutes and work once; a used or expired link shows an error page | states, sequence | states: one thing, ends in several ways | states | ok |
| 2 | backend | Two deliveries of the same webhook could both mark an order paid; a row lock now makes the second wait and see it is already paid | sequence, timeline | sequence: "a race between two callers"; two visuals | sequence, two visuals | ok |
| 3 | backend | Image resizing moves out of the upload request into a queue and a worker; the API answers 202 at once | flow, buckets | flow: buckets sends "a request that no longer waits for the work" to it | flow | ok |
| 4 | backend | The thumbnail worker pool grows from 2 to 8 workers when more than 50 jobs wait, and shrinks after 5 idle minutes | buckets, flow | buckets: "jobs in a queue and the workers that take them" | buckets, the waiting jobs as a badge | ok |
| 5 | backend | A failed payout is retried by the nightly job; after five nights it moves to a list that support reviews | states, buckets, timeline | buckets ("retries that end in a dead-letter list"), states ("ways back") or timeline ("the jobs of a schedule") | states: one payout through its stored status, the token's tag counts the nights | **split** |
| 6 | backend | Login allows five attempts per 15 minutes per account; the sixth gets 429 | buckets, states | buckets: "requests in a rate window" | buckets, a window with capacity 5 | ok |
| 7 | backend | SQS messages that fail come back after 30 s, 2 min and 10 min, and go to the dead-letter queue after the third failure | buckets, timeline | buckets ("retries that end in a dead-letter list") or timeline ("the waits between retries") | buckets, the contract's own case (`buckets-email-retries.json`), the waits in sublabels | **split** |
| 8 | backend | Migrations run in a release step before the new pods start, instead of on boot in every pod | pipeline, sequence | pipeline: "a rollout" | pipeline in lanes, Before and After | ok |
| 9 | backend | Kafka offsets are committed after every 100 processed messages instead of after each | buckets, flow | buckets: "messages collected into a batch" | buckets, the limit in the sublabel | ok |
| 10 | data | `users.email` becomes case-insensitive with a unique index on `lower(email)`; 37 duplicate accounts are merged | schema, table | table for the merge ("what a migration … does to existing rows"), schema for the key | table first, schema second | ok |
| 11 | data | The API's `price`, a number of cents, becomes `price: { amount, currency }` | schema, table | schema: "an API change" | schema | ok |
| 12 | data | `invoices.customer_id` changes from ON DELETE CASCADE to RESTRICT: deleting a customer who has invoices now fails | schema, table | schema ("keys … and the relations", "a new foreign key") or table ("a fix that changes stored data") | table: before, the delete takes the invoices along; after, it is refused. A schema has no place for a delete rule | **split** |
| 13 | data | A trigger writes every change of `products.price` into a new `price_history` table | schema, table | table: "changed step by step with inserts, updates" | table, two tables | ok |
| 14 | frontend | The editor autosaves every 5 s and shows Saving, Saved or Offline, will retry | states, layout | states: layout sends "the order of a screen's modes and the events between them" to it | states | ok |
| 15 | frontend | A new onboarding panel on the dashboard lists four tasks, folds to one line when all are done, and can be dismissed for good | states, layout | states (modes and the events between them) or layout (a new part, states the page does not show now) | layout: a new part, its two looks a stack, dismissed is hidden; three states with two events say little | **split** |
| 16 | frontend | The video call screen gets a reconnecting banner; before, a dropped connection ended the call | states, layout | states: in the call, reconnecting, ended, and the events between them | states | ok |
| 17 | frontend | The date picker opens as a bottom sheet on phones and as a popover on desktop | layout, states | layout: "a dialog" | layout, the sheet a modal of the screen | ok |
| 18 | frontend | The cart count in the header updates when another tab adds an item, through a BroadcastChannel | sequence, flow | sequence: the order of messages between two tabs and the channel | sequence | ok |
| 19 | performance | Three CDN providers compared on monthly cost, p95 latency and egress price | chart, table | table: "options compared field by field"; chart sends that to table | table | ok |
| 20 | performance | Four zstd levels measured on the log archive for size and compression time; level 6 is chosen | chart, table | table: two measures per option, field by field | table | ok |
| 21 | performance | Two queue libraries measured in jobs per second at 1, 4 and 16 workers; the faster one is chosen | chart, table | chart: one measure in one unit, "the options a choice was made between" | chart, two series without roles | ok |
| 22 | performance | A trace of the function's cold start: init goes from 1.8 s to 0.6 s once the SDK loads lazily | timeline, chart | timeline: "a speed fix before and after", from a trace | timeline | ok |
| 23 | tooling | The release script bumps, builds, tags, publishes and posts to Slack; publishing now retries twice on a network error | pipeline, states | pipeline (a fixed order) or states: pipeline is "without going back" | pipeline: a retry inside one stage is a status and a badge on it | **split** |
| 24 | tooling | Tests are split across four CI machines by their past durations; CI goes from 22 to 7 minutes | timeline, buckets, chart | timeline, and a chart tile | timeline | ok |
| 25 | refactoring | Validation copied in three handlers is extracted into one `validateOrder` that all three call | tree, flow | tree ("a call tree") or flow ("the functions inside one component"; code sends "how parts call each other" to flow) | flow: one callee with three callers, which a tree can only draw three times | **split** |
| 26 | refactoring | `OrderService` is split into `OrderReader` and `OrderWriter`; controllers that only read now use the reader | tree, flow | tree: "a change moved, split" | flow: which controller calls which part; a tree only for the files | **wrong** |
| 27 | end of request | Asked: CSV export, a date filter, an email when the export is ready; the email is left as a TODO | checklist, flow | flow first, checklist last ("usually the last visual") | the same | ok |
| 28 | end of request | Asked only "fix the flaky login test"; the agent fixed a race in the session store and updated two unrelated snapshots | checklist, sequence | sequence; checklist is for "a request with several parts" | sequence, the snapshots in `skipped` | ok |
| 29 | end of request | Five asks for a settings overhaul, all done; the person asks "what did you change?" | checklist, tree | checklist first: "the first only when the person asks what was done" | checklist | ok |
| 30 | end of request | Asked: upgrade to React 19 and fix what breaks; 14 files changed for the new ref API, two tests skipped | checklist, tree | tree, then checklist with the skipped tests as a risk | the same | ok |

Wrong or split: 5, 7, 12, 15, 23, 25, 26, which is 7 of 30. The pairs the authors call weakest: `states` against `layout` fails once (15) and holds three times (14, 16, 17); `tree` against `flow` fails on both extractions with a shared or split callee (25, 26); `chart` against `table` holds on all three (19 to 21); `buckets` against `flow` and `timeline` holds on flow (3, 4, 9) and fails where one item's retries or a dead-letter list meet a schedule (5, 7); `checklist` holds on all four ends of a request (27 to 30) and never swallows the visual of the behaviour.

### 4.3 Proposed summary changes

Only where a row above goes wrong.

- `buckets` (rows 5, 7), whole text:

  > What piles up in a queue, a cache, a rate window or a batch, and which item moves on next: jobs in a queue and the workers that take them, entries of a cache and what it evicts, requests in a rate window, messages collected into a batch, messages that go to a retry queue and end in a dead-letter list. Choose `flow` instead when requests, jobs or data travel between services and the path is the point, such as a request that no longer waits for the work; `states` when the story follows one item, through a status the code stores, from its first try to its end; and `pipeline` when one thing moves once through stages in a fixed order.

- `timeline` (row 7): replace "the waits between retries" with "the waits between the retries of one call, from a log or a schedule".
- `schema` (row 12): replace its last sentence with "Choose `table` instead when rows and values before and after are the point, such as what a migration or a backfill does to existing rows, or which rows a delete takes along or refuses; and `flow` when requests, jobs or data travel between services."
- `layout` (row 15): replace "such as an empty result, an error, a dialog or a disabled button" with "such as an empty result, an error, a dialog, a disabled button, or a panel folded or dismissed".
- `pipeline` (row 23), whole text:

  > One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).

- `tree` (rows 25, 26): replace "Choose `flow` instead when requests or data travel between parts and the order of the hops matters" with "Choose `flow` instead when several parts call one shared part, such as a helper that three handlers now call, or a class split in two whose parts different callers now use, or when requests or data travel between parts and the order of the hops matters".

**Does a fix break a row that is right today?** I reran the 9 old rows, the 21 other rows of round 1 and the 23 right rows above with the changed summaries. None changes. The cases closest to the edge: round 1 row 4 (emails, four workers, dead letters) stays flow then buckets, since the buckets text still names dead-letter lists and the story follows many messages; round 1 row 6 (webhook waits from a report) stays timeline, now matched by "the retries of one call, from a log"; round 1 row 3 (a job that goes back to queued) stays states, since that is going back to an earlier stage; round 1 row 29 (`PriceCalculator`, one caller) stays tree; row 14 above (autosave) stays states, since the new layout example is a panel; rows 10, 11, 13 stay as they are, since none is about a delete rule.

## 5. The authors' trial scenes

All thirteen give 0 errors and 0 warnings in my checker, and none is over the size budget.

| Trial | Valid | Size at `"all"` | Steps | Worth showing |
|---|---|---|---|---|
| `trial-states.json` | yes | 84.0 × 29.3 | 10 | yes. One idea per step and the token always travels or jumps as narrated, including the new instances of steps 4 and 8, which jump from final states. 10 steps is the recommended maximum |
| `trial-timeline.json` | yes | 75.9 × 27.1 | 7 | yes; the now line sweeps where the narration says so. One claim to fix: the title says "four times sooner", while the trace gives 127 s against 35 s, 3.6 times |
| `trial-chart.json` | yes | 75.1 × 50.1 | 5 | yes; the regression of the encode tile is said and called out |
| `trial-chart-2.json` | yes | 19.8 × 52.7 | 6 | yes; the stacked before and after is the form chart 1 asks for. One claim to fix: step 3 says "compute and the database cost the same as before", but the database goes from 1300 to 1290 |
| `trial-code.json` | yes | 105.6 × 18.1 | 6 | yes; callouts on one pane only, the guard appears as a block |
| `trial-checklist.json` | yes | 79.1 × 35.2 | 8 | yes; one ask per step, work that nobody asked for has its own step |
| `trial-schema.json` | yes | 57.9 × 24.4 | 7 | yes |
| `trial-schema-2.json` | yes | 43.5 × 28.4 | 7 | yes; the one-to-one on the unique `user_id` is the M1 case done right. Step 5 shows a field and alters another, one idea in its narration |
| `trial-tree.json` | yes | 94.7 × 18.6 | 5 | yes |
| `trial-buckets.json` | yes | 69.2 × 22.3 | 8 | yes; every move is narrated as it happens |
| `trial-buckets-2.json` | yes | 69.2 × 18.6 | 7 | yes, with one mismatch: step 5 says "the oldest requests drop out of the window", but the window holds no items, so nothing moves; only its badge changes from `full` to `3 used`. Say "a minute later the window has room again" |
| `trial-layout.json` | yes | 50.5 × 38.0 | 7 | yes; each state is a swap in the stack. Step 6 says "the card loads the new numbers in the same way" with only a pulse, and its title "Three new states, one card" counts the picker, which is not a state of the card |
| `trial-layout-2.json` | yes | 47.8 × 47.8 | 8 | yes, with one mismatch: step 7 tells the empty line as new ("instead of an empty thread"), while `empty` carries no `added` mark and the summary does not list it. Mark it added, or say it as a state that was already there |

## 6. The set as a whole

**Same words for the same things.** "Object", "step", "lasting", "momentary", "focus" and "mark" are used as `general.md` uses them in all nine files, and every template step field is called lasting or momentary as its contract says. Two differences a model would notice:

1. The size budget is said three ways: "warns above 110 by 60 label sizes" (states, timeline, chart, code, checklist), "the size budget" (schema, tree), and "warns when the row is too wide" or "too large to read" (buckets, layout). "Label size" is defined nowhere the model reads. Proposed for all nine, keeping each file's second sentence on what makes the picture large: "Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read."
2. `mark: removed` and `mark: changed` (schema, layout, buckets) stand for `"mark": { "<id>": "removed" }`, which schema itself writes out once. A model may copy the short form into a step, where `mark` takes a map. Proposed: write the map, `"mark": { "<id>": "removed" }`, the first time in each file.

**Contradictions with `gen/guidance/general.md`.** The first review's section 3 lists the ones that were there in round 1. New in this round, each something the model reads in both places:

- The chart and timeline contract examples, the one example the model gets, open with "Each bar is one pipeline run, split into its stages" and "Each point is one run of the pipeline". `general.md` says "Never … describe the drawing" and "Do not explain the picture's signs".
- `code` makes the pane label the file path, while `general.md` caps `label` at 28 characters (CD1).
- `layout`, `buckets` and `schema` speak of "a badge on" a region, a bucket or a field without saying it comes from `set`, while `general.md`'s Objects table has no `badge` field and the layout good example places one in the definition (LY2).
- `states` says "A wait before a retry is a state of its own" next to "never one the code does not have" (ST1); `general.md` says "One object per real thing".

**Additions to the first review's section 3.** Only what is new:

31. `general.md`, Narration: "In `chart` and `timeline` the first step may say what one bar or one point stands for, such as one test run; that names the measure, not the drawing."
32. `general.md`, Objects table: a line "`badge` is not a field of any object: it comes from `set`, in step 0 for one that holds from the start."
33. `general.md`, Objects table, `label` (item 7): add "a `code` pane's label is the file path, shortened to 28 characters, with the full path in `ref`" next to the limits of states and the tree look.
34. Item 1 of the first review (the nine lines for "Pick the template by the question") should follow this round's summary changes: `buckets` for messages that go to a retry queue and a dead-letter list, `states` when one item with a stored status is followed through its retries; `pipeline` with a retry inside one stage; `schema` sending delete rules to `table`; `tree` sending a shared or split callee to `flow`; `layout` naming a folded or dismissed panel.
35. Item 24 (summaries into the catalog): take the summaries with the changes of section 4.3, not those of round 1 alone.
36. The size sentence of the nine files (section 6, point 1) needs the term "size budget" in `general.md` too, in "Keep the picture small enough": "the validator warns when a picture is over the size budget, the size at which its labels would be drawn under 11 px".

## 7. Counts

- Findings: BLOCKING 1 (BK1), SHOULD 8 (TL1, CH1, CH2, SC1, SC2, BK2, LY1, LY2), NIT 9 (ST1, CH3, CH4, CD1, SC3, TR1, BK3, BK4, LY3).
- Verdicts: accept for states, timeline, chart, code, checklist, schema, tree and layout; changes required for buckets.
- Round 1: 24 findings resolved (C1 with a remainder in CH1), B1 partly resolved.
- Point 3: 9 of the 9 old rows now right; 7 of the 30 new descriptions with a wrong or split choice.
- Trials: my four are valid with one place where the guidance made the picture false (buckets step 5); the authors' thirteen are valid, within the size budget and worth showing, with five small narration or mark mismatches to fix.
