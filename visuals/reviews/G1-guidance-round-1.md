# Review: guidance of the nine new templates, round 1 (G1)

Reviewed: `visuals/spec/guidance/<template>.md` and `trial-<template>.json` for `states`, `timeline`, `chart`, `code`, `checklist`, `schema`, `tree`, `buckets`, `layout`, against `visuals/SPEC.md` 0.19 (sections 3, 10, 13) and the accepted contracts `visuals/spec/<template>.md`. Read for the form and the kit: `gen/guidance/general.md`, `gen/guidance/sequence.md`, `gen/prompts/*.md`, `gen/stand-in/catalog.json`, `gen/src/catalog.ts`, `gen/src/stages.ts`, `gen/src/limits.ts`, `reviews/V3-round-1.md` (section 3, F3, F6, F12, F13).

Written for this review: `reviews/G1-trial-<template>.json`, one scene per template, each from its guidance file, one contract example and the contract's limits table only, for work unlike every example and trial.

## Verdicts

| Template | BLOCKING | SHOULD | NIT | Verdict |
|---|---|---|---|---|
| states | 0 | 1 | 3 | accept |
| timeline | 0 | 0 | 2 | accept |
| chart | 1 | 1 | 0 | changes required |
| code | 0 | 2 | 1 | accept |
| checklist | 0 | 0 | 1 | accept |
| schema | 1 | 1 | 1 | changes required |
| tree | 0 | 1 | 4 | accept |
| buckets | 1 | 0 | 2 | changes required |
| layout | 1 | 0 | 1 | changes required |

On 9 of the 30 descriptions of point 2 the summaries lead to a wrong or a split choice (section 2).

## 0. The checker

The reviewer's own script: `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/40cec455-f800-453b-a4e6-a05d189141e2/scratchpad/check.py`. It implements, from the texts and not from the library's code:

- the common rules: unknown fields, the id pattern, unique ids, `show`/`hide` only on what may be hidden, `show` and `hide` of one id, `show` of what is not hidden, `set` patch keys and statuses per object type, `mark` values, `focus`, `pulse`, `callout` and `camera` only on what is visible after the step's lasting fields, the recommended limits of 3.9 (steps, `say` length and sentences, title, part, callouts, label, sublabel, badge, note, data, ref);
- for each of the nine templates: its object types and fields, its derived ids, its step fields and their state at every step (token position and route; times and the now line with the axis of timeline section 7; numbers of values; line numbering inputs; results; `alter`; expanded state; bucket contents and capacity; stack and modal rules), its validation table, its warnings, its recommended limits, and its size estimate at `"all"` with the constants of the contract.

False-alarm check: all 19 scenes in `visuals/examples/` for the nine templates give 0 errors and 0 warnings. The nine authors' trials give 0 errors and 0 warnings. My nine trials give 0 errors and 1 warning (code, size budget; finding K1).

| Trial | Valid | Size at `"all"` (label sizes) | Steps |
|---|---|---|---|
| `G1-trial-states.json` (preview environments sleep) | yes | 50 × 40 | 10 |
| `G1-trial-timeline.json` (webhook backoff) | yes | 77 × 19 | 7 |
| `G1-trial-chart.json` (image size by layer) | yes | 32 × 51 | 5 |
| `G1-trial-code.json` (SQL parameter) | yes | **123 × 15, over** | 6 |
| `G1-trial-checklist.json` (CSV export) | yes | 73 × 42 | 9 |
| `G1-trial-schema.json` (tags join table) | yes | 62 × 22 | 7 |
| `G1-trial-tree.json` (date helpers moved) | yes | 52 × 26 | 6 |
| `G1-trial-buckets.json` (pool leak) | yes | 64 × 21 | 8 |
| `G1-trial-layout.json` (save bar, leave dialog) | yes | 42 × 48 | 6 |

One slip of my own, not caused by the guidance, was corrected before the check: layout step 2 said the save bar goes away without hiding it.

## 1. The guidance files

### 1.1 states

Truth: everything else checked against sections 5, 7, 8 and 11 of the contract holds, including the layer rule, the limits per direction, the statuses, the `via` rules and the size advice. Trial: the life of a preview environment, five layers with `"down"`, a jump back into "After" from the final `deleted`; valid, no guess except the one of S1. Mistakes: realistic; the two likeliest (`active` on the current state, a `via` that does not chain) are listed; travelling where a jump was meant is not (S1). The good and bad pairs show the point; they are prose and cannot be pasted into a scene.

**S1. SHOULD: "jump the token with `at`" is true only when no visible transition leads there.** Where: Steps, "To follow a second instance, jump the token with `at`, say so, and reset the `tag`." and "Bring the token back with `at` to where the new path begins." Contract section 5, Route rule 2: when exactly one visible transition leads from the token's state to the new one, `at` makes the token travel along it. Failure, in `states-live-socket.json`: the token is on `reconnecting`, the story turns to another connection that is open, and `"at": "open"` moves the token along `back` ("handshake ok"), so the picture says this connection reconnected. It is usually harmless after a "Before" chapter, because that ends on a final state, which nothing leaves. Proposed:

> To follow a second instance, put the token on its state with `at`, say so, and reset the `tag`. `at` jumps only when no visible transition leads there from the token's state; when one does, the token travels along it, as if this instance took it. Then take the token off with `"at": null` in the step that introduces the new instance, and put it on its state in the next.

and under Mistakes: "`at` that starts a new instance on a state one visible transition away: the token travels instead of jumping."

**S2. NIT: the waiting rule holds only when the token travels.** Where: Steps, "A `set`, `mark` or `pulse` on the state where the token arrives waits for it". Contract 8.3: a jump has no waiting changes. Proposed: "A `set`, `mark` or `pulse` on a state where the token arrives along a transition waits for it, so "the invoice reaches Paid, and Paid turns ok" is one step. When the token jumps, nothing waits."

**S3. NIT: a likely mistake is missing.** `"at": "start"` or `"at": "end"`, the cursor values of pipeline and sequence, which the field `start` of this scene invites (contract section 5: "Unlike the pipeline, `at` has no `"start"` or `"end"`"). Proposed under Mistakes: "`"at": "start"` or `"at": "end"`: `at` names a state; write the id of the start state."

**S4. NIT: layers without `start`.** Where: Objects, "States the same number of transitions away from `start` stand in one layer". Contract 7.1: without `start` the root is the first state. Proposed: "States the same number of transitions away from `start`, or from the first state when there is no `start`, stand in one layer".

VERDICT: accept

### 1.2 timeline

Truth: the unit, the axis, the overlap and order rule, `times`, `now` and the progress it gives, the waiting rule, the statuses and the limits all match sections 5, 7, 8 and 11. Trial: webhook retries with backoff; the axis came out 0 to 16 s as the guidance says; valid. Mistakes: realistic, the likeliest (invented durations, the duration in the label, overlapping spans) come first. Good and bad pairs show the point.

**T1. NIT: the good example calls a fade-in a sweep, and the Step 0 rule hides how to sweep.** Where: Good, "Steps: the start-up as it was; `now` sweeps to the moment the plugins finish", with Step 0 "without a now line". Contract 8.2: a line that first appears fades in at its time. `trial-timeline.json` step 1 does the same. Proposed for the Good example: "Steps: the start-up as it was; the now line appears where the plugins finish; …", and for Step 0:

> Step 0: the whole run as it was, without a now line, or with `"now": 0` when the next step should sweep from the start; every bar is then drawn as not yet run.

**T2. NIT: the guidance never says spans and events may be hidden.** It says only that lanes may not; I had to assume it for an event that appears in "After". Proposed after "Hide a group to hide its lanes.": "Spans and events may be `hidden` and shown by a step, like groups; lanes may not."

VERDICT: accept

### 1.3 chart

Truth: tiles, `before` and `better`, the value ids, `values`, the statuses of values, focus on series and categories, the stacked order rule, the camera while tiles are hidden and the limits all match. Trial: image size by layer, stacked; valid, but its form (before and after as two categories) came from the contract, not from the guidance (C1). Mistakes: realistic; the likeliest one on stacked plots is missing (C1).

**C1. BLOCKING: nothing says how a stacked plot shows before and after, and the guidance's own definition leads to a false total.** Where: Objects, "**Series** are the runs, each with `values` … Before and after measured together: two series with `"role": "before"` and `"role": "after"`" and "`stacked: true` when a total splits into parts, such as the stages of a build: series stack from the bottom up". Contract section 1: "A stacked before and after is two categories, as in `chart-ci-stages.json`, and a tile with `before` gives the change of the total." That sentence is not in the guidance. Failure: CI time per stage before and after → series `Before` and `After` (the runs, with roles), categories = stages, `stacked: true`: each bar adds the old minutes to the new ones. The contract refuses only `delta` there; roles on a stacked plot are valid and draw no warning (my checker warns only because I added the check). Proposed: replace the first sentence of the Series bullet with

> **Series** are the runs, each with `values`, a map from category id to a number or `null`; on a stacked plot they are the parts instead, such as the stages of a build.

add after the `stacked` bullet

> A stacked before and after is two categories, `Before` and `After`, one bar each, with the parts as series. No series of a stacked plot has a `role`, and a tile with `before` gives the change of the total.

and under Mistakes: "A stacked plot whose series are the before and after runs: each bar adds the old number to the new one."

**C2. SHOULD: the first good example breaks the guidance's own rule.** Where: Good, "a tile `Largest page` from 640 to 210 KB": these are bars of the plot, and Mistakes says "The same number twice, as a tile and as a bar: a tile may sum up the plot, not repeat one bar". A model that copies the good pattern makes the mistake. Proposed: "… a threshold `budget 200 KB`, and a tile `JS, all pages` from 1 900 to 1 020 KB that sums the plot."

VERDICT: changes required

### 1.4 code

Truth: lines, blocks, folds, author ids only, the derived ids, the patch keys, block statuses, the limits and the gutter rule match, with K2 and K3 below. Trial: a SQL parameter fix as a diff pane with a test pane; valid, but over the size budget although every line keeps within the figure the guidance gives (K1). Mistakes: realistic; the likeliest (derived ids, retyped lines) come first. Good and bad pairs show the point.

**K1. SHOULD: the width per pane is given for the case without callouts or with callouts on both panes, not for the common case in between.** Where: Objects, "Two panes side by side leave about 75 characters a line each, about 50 when both have callouts." By contract section 7, with a two-digit gutter and no blocks, two panes allow about 78 characters each without callouts, about 64 when one pane has callouts and about 51 when both do; each level of blocks takes 2.2 more label sizes (about 4 characters). The guidance itself steers callouts onto one pane ("Callouts on both panes when one would do" is a mistake), so the case it leaves out is the one a model is led to. My trial, lines of 75 and 72 characters, callouts on one pane, one block level in the other: 122.6 label sizes wide, 11 % over. Proposed:

> Two panes side by side leave about 75 characters a line each without callouts, about 65 when one pane has callouts, and about 50 when both do; each level of blocks takes about 4 characters more, and block tags take a column of their own.

**K2. SHOULD: `start` "in the file as it is now" is wrong for a before pane.** Where: Objects, "`start` is the number, in the file as it is now, of the excerpt's first line". The lines of a before pane are not in the file as it is now; when lines above them moved, a before pane numbered from the current file is off by the shift, while its gutter is meant to number the code as drawn (contract section 5). `code-price-cache.json` gives both panes the same `start`, so it does not settle the case. Proposed:

> `start` is the number of the excerpt's first line in the file: as it is now for a one-pane diff and an after pane, and as it was before the work, from the old side of the diff, for a before pane. Read it from the file or the diff, or leave `start` out when you cannot.

Aside for the contract, not for the guidance: section 9 derives a line's `ref` from the pane's `ref` and `fileLine`, so a before pane's lines point into the current file at their old numbers. The contract does not say which version a before pane's `ref` means.

**K3. NIT: rows do not move.** Where: Steps, "the lines below a line that appears move down by one". Contract section 7, "What never moves": rows keep their places; only the numbers change. Proposed: "the numbers of the lines below a line that appears grow by one; no row moves."

VERDICT: accept

### 1.5 checklist

Truth: asks, results, `details` and `outcome`, work items and their links, risks, `check`, the patch keys, the tally and the limits all match. Trial: a CSV export with all five results and one piece of work nobody asked for; valid, no guessing. Mistakes: realistic and the likeliest are listed, except L1. Good and bad pairs show the point.

**L1. NIT: the mistake the kit invites is missing.** `general.md` ("Mark the work: everything the diff added, changed or removed and that is shown carries `change`") and `prompts/system.md` rule 3 push every work item to `"change": "added"`, the opposite of "leave `change` out" here. Proposed under Mistakes: "`"change": "added"` on every work item, as `general.md` asks for the objects of other templates: all work in a checklist is new, so `change` goes only on work that changed or removed something that existed."

VERDICT: accept

### 1.6 schema

Truth: entities, fields, keys, nullability, the enum rules, the marks, `alter`, renames and the patch keys match, with M1 below. Trial: a comma-separated tags column replaced by a tags table and a join table; valid; I guessed M3. Mistakes: realistic; the likeliest first error, an underscore in a field id, is covered only for steps (M2). Good and bad pairs show the point.

**M1. BLOCKING: "a foreign key is many-to-one" is stated as a rule, and a unique foreign key is one-to-one.** Where: Objects, Relations bullet, "a foreign key, and a field typed by an enum, is `"many-to-one"`". Contract section 2 says "the usual foreign key"; its own example `schema-user-addresses.json` begins with `address-owner` one-to-one on a unique `addresses.user_id`. Failure: `profiles.user_id uuid unique` drawn `"many-to-one"` puts a crow's foot at `profiles`: a user has many profiles, which is false, and nothing checks it. Proposed:

> a foreign key is `"many-to-one"`, or `"one-to-one"` when the column is also unique (`"key": "unique"`, or it is the whole primary key), such as `profiles.user_id`; a field typed by an enum is `"many-to-one"`;

**M2. SHOULD: field ids with underscores.** A model copies the column name `customer_id` as the id, which the id pattern of SPEC 3.1 refuses; Mistakes covers only steps that name a field by its label. Proposed in the Fields bullet: "`id` (unique in its entity; lower case, digits and hyphens only, so the column `customer_id` gets the id `customer-id`)", and under Mistakes: "A field id written as the column name, `customer_id`: ids take no underscore."

**M3. NIT: a backfill is not covered.** The contract's common cases put a backfill with a change of meaning: "a callout on the field, and its `note`". Proposed: "A change in what values mean while the type stays, such as cents becoming currency units, or data the migration copies or fills: a callout on the field and its `note`."

VERDICT: changes required

### 1.7 tree

Truth: looks, kinds, marks, moved files, badges, `collapsed`, `expand` and `collapse`, statuses and limits match, with E2 to E4 below, which state as general what holds in some cases only. Trial: date helpers moved out of `utils.js`, list look; valid; I guessed E1, and E2 contradicted the step-0 badge on a folded node, which is allowed. Mistakes: realistic; the likeliest (every file listed) is there. The good example breaks one of its own rules (E5).

**E1. SHOULD: files touched by one small change are not covered.** A refactor or a rename touches many files with one line each (an import, a call). The guidance covers only untouched files, so a model lists them one by one or invents a form. Proposed, after "Files the work did not touch":

> Many files with the same small change, such as an updated import or a renamed call, are one `generic` node per folder labelled with their number (`11 pages`), with the sublabel naming the change (`import updated`) and `"change": "changed"`.

**E2. NIT: "can be named only from the step that unfolds the way to it" is too wide.** Contract section 6: only `focus`, `pulse`, `callout` and `camera` need the node drawn; `set`, `mark`, `show`, `expand` and `collapse` may name it, which the guidance's own badges "set by step 0, … also on nodes that are folded then" need. Proposed: "A node inside a folded folder can be focused, pulsed, called out or put in a camera only from the step that unfolds the way to it; `set`, `mark` and `show` may prepare it earlier, as the badges of step 0 do."

**E3. NIT: focusing a root dims the other roots.** Where: "Focusing a root dims nothing". Contract section 7: focus on a root keeps its tree bright. My trial has two roots, `src` and `test`. Proposed: "Focusing a root keeps its whole tree bright and dims only the other roots: to point at the root alone, `pulse` it."

**E4. NIT: a camera in the list look does more than pan.** Where: "every row is as wide as the list, so a camera only pans". Contract section 1: it "zooms in only as far as the width of the list allows. Leave the camera at `"all"` unless the list is long." Proposed: "In the list look leave the camera at `"all"` unless the list is long: every row is as wide as the list, so a camera on a few rows zooms in only as far as that width allows."

**E5. NIT: the good example lists an untouched file.** `auth.ts` has no mark and no reason to be there, against "Never list them one by one". Proposed: "`src/api/middleware` (folder) with `rate-limit.ts` (added, badge `+96`) and `3 other files`, `not touched`; …"

VERDICT: accept

### 1.8 buckets

Truth: buckets, items, `holds` as full lists, `capacity`, `via`, references and the limits match, with B2 below. Trial: a connection pool that leaked on timeouts; valid; step 4 shows B3. Mistakes: realistic; the likeliest (`holds` written as a change list) comes first. Good and bad pairs show the point.

**B1. BLOCKING: no way to draw a real limit above 16.** Where: Objects, "`capacity`: the limit the code sets (queue size, concurrency, rate limit, cache size), from 1 to 16; leave it out when there is none." Real limits are usually larger: a pool of 20, 100 requests a minute, a cache of 10 000 entries. A capacity of 50 is a validation error (contract section 14), and its hint, "Leave `capacity` out for a bucket without a limit", drops the limit the story is about; the other repair a model reaches for, 16 or 3, draws a limit the code does not have. Proposed:

> When the code's limit is larger than 16, the slots cannot show it: leave `capacity` out, write the real limit in the sublabel (`100 a minute`) and in `data`, and show a full bucket with `"status": "error"` and a badge such as `full`.

**B2. NIT: the waiting rule is narrower than the contract.** Where: Steps, "on a bucket into which an item moves from another bucket". Contract 9.2: any segment that ends in the bucket counts, a move within the bucket included. Proposed: "A `set`, `mark` or `pulse` on a bucket where an item arrives in this step, from another bucket, through a pass, or from another slot of the same bucket, starts when the item gets there".

**B3. NIT: a status on a moving item does not wait.** Only changes on buckets wait (contract 9.2). In my trial step 4 the request turns `error` while it is still on its way to the connection. Proposed, after "Give an item `status` for its fate": "A status on an item starts at once, also while the item moves; when it belongs to the moment of arrival, set it at the next step or on the bucket."

VERDICT: changes required

### 1.9 layout

Truth: kinds, frames and widgets, `arrange`, `grow`, modals, marks, callouts with `"camera": "all"`, statuses and limits match. Trial: a sticky save bar and a leave dialog on a phone screen; valid; I guessed Y2. Mistakes: realistic; the likeliest (text copied into labels) comes first; the most likely invalid scene is Y1. The good example as written leads to Y1.

**Y1. BLOCKING: the alternatives of a stack must start hidden, and neither the rules nor the good example say so.** Contract section 6: at most one alternative of a stack is drawn at every step, −1 included. The guidance says to hide only what the work added ("a new part is a region with `"hidden": true` and `"change": "added"`"), so an existing empty state in a stack stays drawn next to the rows; the good example, "`Invoice rows` (stack: `Rows`, `Empty state`)", is that scene. The validator refuses it with a clear hint, so the repair loop fixes it in one round. Proposed for the `arrange` bullet:

> `"stack"` for alternatives of which one is drawn at a time, such as loading, the rows and an empty message. Every alternative except the one drawn at the start has `"hidden": true`, whether the work added it or not.

and in the good example: "`Invoice rows` (stack: `Rows`, `Empty state` hidden)".

**Y2. NIT: where a bar fixed to the viewport goes.** The contract's common cases: "A bar fixed to the bottom of the viewport is the last child of the screen." Proposed, after the badge sentence: "A bar fixed to the bottom of the viewport is the last child of the screen."

VERDICT: changes required

## 2. Choosing a template from the summaries

Thirteen summaries: the nine `## Summary` sections and the four of `gen/stand-in/catalog.json`. For each description: what the summaries alone suggest, and what I would want after reading the contracts. "Between" marks the descriptions chosen to sit between two templates.

| # | Area | Work | Between | From the summaries | After the contracts | Result |
|---|---|---|---|---|---|---|
| 1 | backend | A retried `POST /payments` now carries an idempotency key, and the provider returns the first charge instead of charging twice | | sequence | sequence, two visuals (before, after) | ok |
| 2 | backend | Support can put an order on hold and release it; a held order cannot ship | | states | states | ok |
| 3 | backend | A background job is queued, runs, succeeds or fails; a failed job goes back to queued up to three times | yes | pipeline or states: both summaries say "the life of a job" | states: it goes back | **split** |
| 4 | backend | Confirmation emails move out of the request into a queue with four workers; three failures put a message in a dead-letter list | yes | flow ("workers, queues") or buckets ("jobs in a queue and the workers that take them") | flow first (the request no longer waits), buckets second (retries and dead letters) | **split** |
| 5 | backend | A circuit breaker around the payment provider opens after five failures and lets one request through after 30 s | | states | states | ok |
| 6 | backend | Webhook retries now wait 1, 2, 4 and 8 s before giving up; the report has a run with a 10 s outage | yes | sequence ("a retry"), timeline, states, buckets ("retries that end in a dead-letter list") | timeline: the waits are the point | **split** |
| 7 | backend | Outbox: the API writes the event in the order's transaction, a relay publishes it | | flow | flow | ok |
| 8 | data | Backfill the new `slug` of existing articles from their titles; duplicates get a suffix | | table | table | ok |
| 9 | data | `orders.status` from text to an enum, `orders.total` from float to `numeric(12,2)` | yes | table ("a migration") or schema | schema: types change, values do not | **split** |
| 10 | data | `users.name` split into `first_name` and `last_name`, existing rows split at the first space | yes | table or schema; schema's own summary sends value changes to table | table | ok |
| 11 | data | `GET /users/:id` returns `addresses: Address[]` instead of `address`, and `phone` becomes optional | | schema | schema | ok |
| 12 | data | A nightly job moves orders older than two years into `orders_archive` | | table | table | ok |
| 13 | frontend | The revenue card shows a skeleton while loading and an error with a retry button | yes | layout, or states, since layout's summary sends "the modes of a screen" to states | layout: where each state shows is the point | **split** |
| 14 | frontend | The theme follows the system unless the user picks one; the choice is stored and read before first paint | | flow | flow | ok |
| 15 | frontend | The product page is split into `Gallery` and `Reviews` components | yes | tree or layout; layout's summary sends the hierarchy to tree | tree | ok |
| 16 | frontend | A signup wizard: email, code, profile, done; back returns one step, an expired code returns to email | | states | states | ok |
| 17 | frontend | Pay is disabled until the address is valid and shows a spinner while paying | | layout | layout | ok |
| 18 | performance | The dashboard's three calls run in parallel; first paint from 900 to 480 ms | | timeline | timeline | ok |
| 19 | performance | An index on `orders(customer_id)`: p95 of `GET /orders` from 820 to 140 ms | | chart | chart | ok |
| 20 | performance | Monorepo packages built one after another in 14 min; independent ones now build in parallel in 6 min | yes | pipeline ("a build") or timeline | timeline | **split** |
| 21 | performance | The import streams the file: peak memory from 2.1 GB to 180 MB | | chart | chart (tiles) | ok |
| 22 | performance | Three JSON parsers measured in MB/s; the fastest is chosen | yes | table ("a few options compared side by side") or chart | chart: one measure in one unit | **split** |
| 23 | tooling | Five things asked for the release script; four done, the Slack note not | | checklist | checklist | ok |
| 24 | tooling | A pre-commit hook runs lint and the type check only on staged files | | pipeline | pipeline | ok |
| 25 | tooling | The test runner runs at most four files at a time; a crashed worker's file is retried once | yes | buckets or timeline | buckets; timeline only with measured times | ok |
| 26 | tooling | CI caches `node_modules` by lockfile hash; the report gives 3 min saved per run | | chart | chart (a tile) | ok |
| 27 | refactoring | Payment code moved from `src/utils` to `src/payments`, `api.ts` split into three files | | tree | tree | ok |
| 28 | refactoring | A 200-line `switch` on event type replaced by a map of handler classes | yes | flow: code's summary rules out a change over "about thirty lines" | code: two panes, the rest folded | **wrong** |
| 29 | refactoring | `PriceCalculator` extracted from `OrderService`, which now calls it | yes | tree ("a call tree") or flow: tree's own summary says to choose flow "when what matters is what calls … what" | tree, call-tree look | **split** |
| 30 | refactoring | Callbacks replaced by `async`/`await` in the upload module; errors reach one `catch` | | code | code | ok |

Wrong or split: 3, 4, 6, 9, 13, 20, 22, 28, 29, which is 9 of 30.

**Reachable, not swallowing.** Every template is the best choice at least once: flow 7, 14; sequence 1; pipeline 24; table 8, 10, 12; states 2, 3, 5, 16; timeline 6, 18, 20; chart 19, 21, 22, 26; code 28, 30; checklist 23; schema 9, 11; tree 15, 27, 29; buckets 25; layout 13, 17. Three summaries pull in their neighbours' work: flow takes queues and workers from buckets (4); states and pipeline share "the life of a job" (3), and once timeline takes builds (20), pipeline keeps only request handling, rollouts and filter chains; table takes migrations from schema (9) and option comparisons from chart (22). One risk is not in the table: checklist fits the end of nearly every request with several parts, and in a plan of one or two visuals it can push out the visual that shows how the work behaves.

**Proposed summaries.** Changes only where a row above goes wrong; the other summaries stay.

- `flow` (stand-in): "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets)." (row 4)
- `sequence` (stand-in): "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline)." (row 6)
- `pipeline` (stand-in): "One thing moving once through stages in a fixed order, without branches and without going back, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a chain of filters. Not for branching processes or several things moving at once (flow), a thing that can go back or end in several ways (states), or how long each stage takes (timeline)." (rows 3, 20)
- `table` (stand-in): "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart)." (rows 9, 22)
- `states`: add to its last sentence "…, many things waiting at once (buckets), or where a mode of a screen shows on it (layout)." (row 13)
- `timeline`: "When things happen and how long they take, as bars on one time axis with measured or scheduled times: requests in a waterfall, work done one after another against the same work in parallel, a build or a speed fix before and after, the waits between retries, the jobs of a schedule; a now line shows what has finished by a given moment. Not for the order of calls when their length does not matter (sequence), stages without times (pipeline), totals compared as numbers (chart), or the statuses of one thing (states)." (rows 6, 20)
- `code`: replace "When the change itself is the point and fits in about thirty lines." with "When the change itself is the point and the lines that tell it fit in about thirty, the rest folded away." (row 28)
- `tree`: "A hierarchy as it stands in the code: the files and folders a change moved, split or touched, as an indented list, or a component tree or a call tree, as boxes, with what the work added, changed or removed and counts or times as badges, such as a call made once per row. Choose flow instead when requests or data travel between parts and the order of the hops matters, and code when the lines inside one file are the point." (row 29)
- `layout`: replace its last clause with "…; choose tree for the component hierarchy without positions, and states when the order of a screen's modes and the events between them are the point, as in a wizard or a player." (row 13)
- `checklist`: add "Usually the last visual, after one that shows how the work behaves; the first only when the person asks what was done." (the swallowing risk)

## 3. Fit with the kit

What has to change when the nine files are taken into the kit, in the order a builder can take it. I checked the authors' report: all four points they name are true (only the first four templates named; `hidden` limited to five types; labels capped at 28; `active` allowed on every line; the summary taken from the catalog).

**`gen/guidance/general.md`**

1. "Pick the template by the question": add one line for each of the nine:
   - the life of one thing through the statuses the code gives it, with its ways back: `states`;
   - when things happen and how long they take, from a trace, a log or a schedule: `timeline`;
   - measured numbers before and after, from a benchmark or the agent's report: `chart`;
   - the few lines that matter and what changed in them: `code`;
   - what was asked set against what was done, at the end of a request with several parts: `checklist`;
   - the shape of stored or exchanged data: tables or types, fields, keys and relations: `schema`;
   - the files a change moved, split or touched, a component tree, a call tree: `tree`;
   - what piles up in a queue, a cache, a window or a batch and moves on: `buckets`;
   - the structure of a screen and the states the live page does not show now: `layout`.
2. "A bug fix": the time-axis paragraph names only four templates. Add that `timeline` has a time axis but shows before and after in one visual, by moving the same spans with `times`, or as two groups when the runs have different steps; that `states`, `schema`, `tree`, `buckets` and `layout` take chapters on the same objects, with the states token put back with `at`; that `code` is one pane as a diff or two panes; and that `chart` shows two series, or two categories on a stacked plot.
3. "A performance fix": name `chart` for numbers and `timeline` for a trace with times.
4. "A data change": `table` when the values of rows are the point, `schema` when the columns, types and keys are.
5. "Frontend-only work: … do not draw the screen" contradicts `layout`. Replace it with: do not draw what the open page shows; a `layout` may show the structure of the screen and the states the page does not show right now (empty, error, a dialog, a disabled button).
6. "Show behaviour, not a file list" and "Do not make a visual about tests, renames …" leave `tree` and `checklist` no case. Add the exceptions: a `tree` for a move, a split or a rename the person asked for, or a call tree; a `checklist` as the last visual of a request with several parts; a test pane in `code` when the context says the test ran.
7. Objects table, `label`: "Required, except on edges. … At most 28 characters" becomes "Required unless the template's guidance says otherwise. At most 28 characters, or the lower limit the template gives: 16 in `states`, 20 in the tree look."
8. Objects table, `hidden`: "Allowed only on nodes, edges, groups, participants and tables" becomes "Allowed on the objects the template's guidance names." Not on lanes of a timeline, chart values, code lines without an id, checklist links, bucket items, or the root of a layout.
9. "Mark the work": add "unless the template's guidance says otherwise", with the cases: checklist asks never, new work items not; the fields of a new schema entity and the values of a new enum not; a tree folder whose files changed not; a chart tile only for a new or newly measured measure; the lines of an after pane only where the story points.
10. "Every object that lives in the repository gets a `ref`": code lines take no `ref`; asks, risks, bucket items and chart values have none.
11. Steps, statuses: "Edges and messages accept only `idle`, `active`, `error`, `off`" becomes "The template's guidance says which statuses each of its objects accepts." In the nine: no `active` on states, transitions or spans; values only `ok`, `error`, `off`; events only `ok`, `error`, `off`; asks, risks and links none.
12. "`show` and `hide` take nodes, edges, groups, participants and tables" becomes "take the objects that may be hidden".
13. "`focus`, `pulse`, `callout` and `camera` may name only objects that are visible at that step, after the step's own `show` and `hide`" becomes "after all lasting fields of the step, the template's own included (`at`, `via`, `holds`, `expand`, `collapse`, `values`, `times`, `check`, `alter`)". Add the narrowings: in `buckets`, no `camera` on an item and no `callout` on an item that moves at that step; in `code`, steps name only author ids.
14. Focus: "an end of a listed edge or message … an edge whose both ends are listed" becomes "a line (edge, message, transition, relation, link)", and containers count at any depth.
15. Camera: add that the template's guidance has its own camera rules (layout callouts need `"all"`; chart keeps the camera on the plot while tiles are hidden; the tree list look).

**`gen/prompts/`**

16. `outline.md`, `objects`: the sizes "twelve for a flow, six parties for a sequence, eight stages for a pipeline, two tables for a table" become a list for all thirteen: states 8 states, timeline 8 lanes, chart 4 tiles and 8 categories, code 30 lines a pane and 2 panes, checklist 7 asks and 8 work items, schema 6 entities, tree 30 nodes, buckets 5 buckets and 16 items, layout 24 regions. "each as 'name: file or symbol'" also needs a form for things not in a file: an ask in the person's words, a measured number with where the context gives it, an example item.
17. `outline.md`: next to "Before and after in a sequence are two visuals", add the one-visual rule for timeline (item 2).
18. `objects.md`: "labels up to 28 characters, sublabels up to 32, … values up to 24 characters" is false for states (16 and 20), the tree look (20), and checklist details and outcomes (48). Take the limits from the template, for example as a `{{limits}}` block.
19. `objects.md`: "Set `hidden: true` on objects that enter the story only at a later beat" needs "on objects the template allows to be hidden" (item 8). "Give `change` only to what the diff added …" needs the exceptions of item 9. "Choose ids … taken from the code's names" needs "in lower case with hyphens: `customer-id` for `customer_id`" (M2).
20. `steps.md`: "except in `show`, `hide`, `set` and `mark`, which may prepare hidden objects" also applies to the template fields that may prepare (`times`, `values`, `alter`, `check`, `holds`, `capacity`, `expand`, `collapse`). Self-check point 1, "reached by the cursor", also needs: where the token is, what the now line has passed, what is ticked.
21. `improve.md`: "labels within 28 characters" takes the template's limits.
22. `repair.md`: "can be named there only by `show`, `hide`, `set` and `mark`" takes the same list as item 20.
23. `system.md`, rule 1: "Every object stands for something that exists in the repository at the new version" is false for checklist asks and risks (the conversation and the report), chart and timeline numbers (measurements), bucket items (example items), and removed code lines, before panes, removed fields and removed files (the old version). Say so.

**Catalog**

24. The kit takes the summary from the catalog, never from the guidance file: `GUIDANCE_SECTIONS` in `gen/src/catalog.ts` reads only Objects, Steps, Mistakes and Good and bad. Put the nine summaries, with the changes of section 2, into `visuals/catalog.json` and `visuals/catalog/<name>.json`, and the four revised ones into those files and into `gen/stand-in/catalog.json`. Then remove `## Summary` from the guidance files, or add a test that the two texts are equal.
25. `visuals/catalog.json` already exists, lists only `flow`, and has a flow summary unlike the stand-in's. `catalogLocation()` picks it whenever it exists, so the kit offers only `flow` today. The library catalog has to list all thirteen before the nine are taken in (V3 F12).
26. Copy the nine files to `gen/guidance/<name>.md`, where the kit reads them.

**Kit code that the nine need (outside the three places asked about, but they cannot be taken in without it)**

27. `addressableIds` in `gen/src/stages.ts` (`LIST_TYPES`) knows only the lists of the four templates. Add: `states`, `transitions` (derived `<from>-><to>`); `spans`, `events` (`lanes` and `groups` already match); `tiles`, `plot` (an object, not a list), `categories`, `series`, `thresholds`, and the derived values `<series>.<category>`; `panes` and their mixed `lines` (author ids only; derived `<pane>.<n>` ids must not be offered); `asks`, `work`, `risks`, the derived links `<ask>-><work>`; `entities` with fields as `<entity>.<field>`, `relations` (`<from>-><to>`); nested `nodes`/`children` (today only the roots are found); `buckets`, `items`; `screen` (an object) and nested `children`.
28. Validation: the library draws only `flow` today, and SPEC section 11 lets a scene of a template the build does not draw pass `validateScene` with one warning and no check of its content. The repair loop therefore gets no issues for the nine. Either extend the stand-in validator to the nine (the reviewer's script above covers the rules that a scene author can break, and can be a starting point), or keep templates out of the outline until the build validates them.
29. `gen/src/limits.ts`: per-template text limits (states 16, 20 and 16 for `item`; tree look 20; checklist details and outcomes 48; chart `unit` 6; code lines 80 characters and block labels 28), the counts of the nine in `COUNTS`, and their size estimates, which each contract gives with constants; or take the library's size warnings once it validates the nine.
30. `gen/RUBRIC.md` (outside the files asked about): T1, T2, F1 and the counts of its limits point name only the objects and limits of the four templates.

## 4. Counts

- Findings: BLOCKING 4 (C1, M1, B1, Y1), SHOULD 6 (S1, C2, K1, K2, M2, E1), NIT 15.
- Verdicts: accept for states, timeline, code, checklist and tree; changes required for chart, schema, buckets and layout.
- Point 2: 9 of the 30 descriptions with a wrong or split choice.
