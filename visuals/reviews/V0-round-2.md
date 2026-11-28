# Review: recapp-viz stage 0, round 2

Reviewer: independent, did not write the contract or round 1. Read: `viz/PLAN.md` sections 1 to 5, `viz/SPEC.md` v0.2, `reviews/viz-stage-0-round-1.md`, the six files in `viz/examples/`.

Step indexes are 0-based, as in `steps[2]`. Section numbers refer to SPEC 0.2.

## 1. Round 1 findings in SPEC 0.2

| # | Round 1 finding | Status | Why not fully resolved |
|---|---|---|---|
| 1 | `setStep` concurrency, promise, range | resolved | |
| 2 | Selection across step and scene changes | resolved | |
| 3 | What a step may reference | resolved | |
| 4 | Visibility rules | resolved | |
| 5 | Patch keys per object | resolved | |
| 6 | Packet before the receiver reacts | partly | The rule exists, but "first arrives there" and "the first one counts" have two readings (finding 5), and the step timeline it depends on is not defined (finding 2) |
| 7 | Undoing a patch | resolved | |
| 8 | `part` and `title` in `viz.steps` | resolved | |
| 9 | Focus on edges, containers, packets | partly | The new rules contradict each other, and an example hits the conflict (finding 1) |
| 10 | Edge choice for a packet | resolved | |
| 11 | Camera | resolved | |
| 12 | Layout stability | resolved | |
| 13 | Marks from `apply` | partly | A cell in a deleted row of an added column has two marks, and the table example hits it (finding 6) |
| 14 | Cell values | resolved | |
| 15 | Text limits | partly | No limits for `part`, `item`, deck `title`, `data` values (finding 16) |
| 16 | PLAN performance target | resolved | |
| 17 | Payload fields | resolved | |
| 18 | Relation roles | resolved | |
| 19 | `interact` on hover | resolved | Hover event declined on purpose (section 13) |
| 20 | Gestures | resolved | |
| 21 | Lifecycle | resolved | |
| 22 | Ids in `point`, `select`, `fit` | resolved | |
| 23 | What "new" is measured against | resolved | |
| 24 | Step duration for the platform | partly | `minMs` exists, but its value cannot be computed the same way by two builders, nor by `listSteps` without a DOM (finding 2) |
| 25 | CSS variables | resolved | |
| 26 | Status meanings | resolved | |
| 27 | Parallel packets | resolved | |
| 28 | Drop column, column types | resolved | |
| 29 | Examples skip features | partly | All requested additions are in. Still unused: `mark` on a message, and the new `removeColumn` and `label`/`sublabel` patches (finding 18). Hidden group and parallel edges were declined on purpose |
| 30 | Pipeline item, lanes | resolved | |
| 31 | Rows and cells in 3.1 and 3.2 | resolved | |
| 32 | `hidden` on a message | resolved | |
| 33 | Parallel edges need ids | resolved | |
| 34 | Deck and input details | resolved | |
| 35 | Step numbering base | resolved | |
| 36 | `show` and `hide` together, cursor back | resolved | |
| 37 | `ref` and `data` | resolved | |
| 38 | Six silhouettes | resolved | |
| 39 | One-source schema | resolved | |

Totals: 33 resolved, 6 partly, 0 not resolved.

## 2. Mechanical check of the examples

I wrote a checker for SPEC 0.2 (`/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/d135f572-53da-4647-8dfd-8f1e845399f5/scratchpad/check.py`, temporary) and ran it on all six files. It checks:

- unknown fields on scenes, decks, objects, steps, packets, callouts and `apply` entries;
- the id pattern, uniqueness, and the derived edge and table-part ids;
- that every object a step names exists at that step (3.6), and that ids named in `focus`, `pulse`, `callout`, `camera` and `send` are visible after the step's lasting fields (3.5), including the sequence cursor, groups, hidden tables, inserted rows and added columns;
- `show` and `hide` targets by type, `show` with a hidden container or end, the same id in `show` and `hide`;
- `set` keys against the 3.4 table, status values per type, `null` resets;
- `mark` values, and `"none"` on a deleted row or removed column;
- packet paths (adjacency in either direction, no repeated node in a row, edge choice), `tone`, `with` (only `"previous"`, not on the first packet);
- sequence and pipeline cursors, lanes;
- `apply`: one operation per entry, `insert` of an existing row, `update` and `delete` of missing or deleted rows, columns that are missing or removed, `addColumn` and `removeColumn`;
- every hard and recommended limit in 3.8, row and column counts including later inserts and additions;
- deck rules: `version`, `title`, unique scene ids, `version` left out inside the deck.

I mutation-tested the checker (unknown field, focus on a hidden node, badge on an edge, path through a hidden node, showing an edge with a hidden end, cell before its `addColumn`, `"none"` on a deleted row, update of a deleted row, callout on a message after the cursor, `sublabel` on a participant). It reports each one.

Result: **no errors in any of the six files.**

Warnings (recommended limits):

| File | Where | Warning |
|---|---|---|
| `deck-catalog-cache.json` | `scenes[0].steps` | 3 steps, recommended 4 to 10 |
| `deck-catalog-cache.json` | `scenes[1].steps` | 3 steps, recommended 4 to 10 |

The spec does not decide these two cases:

| File | Where | What |
|---|---|---|
| `flow-two-databases.json` | `steps[3].focus` | `primary` is bright as an end of listed edge `reports-old`, and dim as an "other part" of group `data`, which has the listed part `replica` (finding 1) |
| `table-order-status.json` | `steps[1]`, `steps[2]` | Cell `orders#r4.status` has no mark of its own. Its row is `removed` and its column `added`, and the spec does not say which mark it is drawn with (finding 6) |

The round 1 trial scene, `reviews/viz-stage-0-trial-scene.json`, also passes 0.2 with no errors or warnings.

## 3. Findings

Totals: 2 BLOCKING, 9 SHOULD, 7 NIT.

### 1. BLOCKING: the focus rules contradict each other, and an example hits the conflict (3.4)

Where: 3.4, paragraph "Focus".

What:

- The fourth rule makes an end of a listed edge bright. The last paragraph says that a container with a listed part keeps its frame bright "but its other parts dim". In `flow-two-databases.json` `steps[3]`, focus is `["reports", "replica", "reports-old"]`. `primary` is an end of `reports-old`, so it is bright. It is also a part of group `data`, which has the listed part `replica`, so it is dimmed. Stage 1 is done when this example "plays correctly", and the builder and the stage 1 reviewer can each point to a sentence that supports their reading.
- The third rule needs both ends of an edge to be *listed*. When a group is listed, its nodes are bright through the container rule, but they are not listed. Read strictly, together with "do not chain", `"focus": ["backend"]` in `flow-order-emails.json` dims `api->db`, `api->queue` and `queue->mailer` while every node around them is bright. A second builder will read "listed" as "bright".
- The spec does not say which `emphasis` the payload gives a container whose frame stays bright, or whether callouts, the step title and the pipeline item are dimmed.

Proposed wording, replacing the paragraph "Focus" and the paragraph after the list:

> **Focus.** Let L be the ids listed in `focus`. An object is bright when at least one of these holds:
>
> 1. it is in L;
> 2. its container is in L (a group for its nodes, a lane for its stages, a table for its columns, rows and cells, a row or a column for its cells);
> 3. it is an end of an edge or message in L;
> 4. it is an edge or message whose two ends are both bright by rule 1 or 2.
>
> Every other object is dimmed. The rules are applied once and do not chain further: an end made bright by rule 3 does not brighten its other edges. A container that is dimmed by these rules but has a bright part draws its frame and label bright. This does not brighten its other parts. In the selection payload, `emphasis` is `"focused"` for every bright object and for such a container. Packets, callouts, the step title and the pipeline item are never dimmed.

### 2. BLOCKING: the step timeline is not defined, so `minMs`, the `setStep` promise and section 12 cannot be built the same way twice (3.3, 5, 6, 11, 12)

Where: 3.3 "When changes appear during an animated transition"; 5 "Order" and "Repeat"; 11 `minMs` and the `setStep` promise; 12 "Packets" and "Timing".

What:

- Section 12 lets a packet take "0.9 to 1.4 seconds per edge". The natural reading is that the time grows with the edge's length on screen. `minMs` must also come out of `listSteps`, which runs without a DOM and so without a layout. Either `listSteps` cannot compute `minMs`, or `viz.steps` and `listSteps` disagree. Section 11 says they are "the same list".
- The spec does not say whether the first packet group and the first new message start at the `setStep` call, together with the entry transitions, or after them. For `flow-order-emails.json` `steps[1]` (two edges), `minMs` is anywhere from 1.8 s to 4.4 s under the readings allowed today. The picture also differs: in `flow-two-databases.json` `steps[2]`, does the packet fly towards `replica` while it is still fading in?
- Section 12 says the entry animation ends within 1.6 s. In `sequence-login.json` `steps[3]` the cursor passes four messages at 0.5 s each, which is 2.0 s. Version 0.1 excluded "the drawing of several sequence messages". Version 0.2 dropped that exception.
- The promise waits for "all transitions", which includes a change that is applied when the last packet arrives. `minMs` counts "the entry animation", and section 12 says the entry animation does not include those changes. So the two can end at different times.
- The spec does not say whether the cross-fade into another scene is part of the entry animation, or whether packets loop after a step shown without animation (after `prev()`, a jump, or the initial step).

Proposed wording. Add to 3.3, after "When changes appear during an animated transition":

> **Timeline of an animated step** (full motion; t = 0 is the `setStep` call).
>
> - The entry transitions start at 0 and end by 800 ms. They are: objects appearing and disappearing; changes of status, badge, label and mark; the camera; the pipeline token; and the cross-fade into another scene.
> - New sequence messages are drawn from 0, one after another, 500 ms each.
> - The first packet group starts at 0. A packet takes 1.2 s for each edge of its path, whatever the length of the edge on screen.
> - A change that waits for a packet starts when the packet arrives and ends 300 ms later.
> - The step's run ends at the latest of these times. `minMs` is that time, and the promise of an uninterrupted animated `setStep` resolves then. The 1.5 s pause and the repeats come after it.
> - Without animation, the state of step N is drawn at once, including the changes that wait for packets. The packets start looping at once, and the promise resolves on the next frame.
> - With reduced motion, transitions are short fades, new messages appear together, and packets are a static highlight of their path. The promise resolves when the fades end. `minMs` always describes full motion.
>
> None of these times depend on the layout, so `listSteps` computes the same `minMs` without a DOM.

In section 12, replace "take 0.9 to 1.4 seconds per edge" with "take 1.2 seconds per edge". Replace the "Timing" bullet with "**Timing**: as defined in 3.3."

### 3. SHOULD: the selection payload during an animated step, and when `select` fires (10)

Where: section 10, "When the payload is emitted"; 3.3.

What:

- `step` fires synchronously inside `setStep`. `select` fires "after the step event", but the spec does not say whether it fires synchronously. So `getSelection()` called right after `setStep` returns describes the old step in one build and the new step in another.
- In `flow-order-emails.json` `steps[2]`, the badge "+1 row" on `db` waits for the packet. If the payload follows what is drawn, `state.badge` is missing at first. When the packet lands the payload "differs", and a second `select` fires in the middle of the step. If the payload follows the state of step N, neither happens. A platform that sends a question during the flight gets different facts under the two builds.

Proposed wording, replacing the first two sentences of "When the payload is emitted":

> On every step change, after the `step` event and before `setStep` returns, the library drops ids that are not visible at the new step, clears the selection when the new step is in another scene, and fires `select` if the payload differs from the last one emitted. The payload always describes the state of step N as 3.3 defines it, never a frame of the transition. A change that waits for a packet is already in it, and the payload does not change while the step animates or its packets repeat. `getSelection()` returns the new step's payload as soon as `setStep` returns.

### 4. SHOULD: a packet along a hidden edge became valid, and the edge choice ignores visibility (3.6, 5)

Where: 3.6, list of fields that may name only visible objects; section 5, `path` and the edge choice rule.

What: version 0.1 said "Hidden nodes and edges on a path are a validation error". In 0.2, 3.6 checks only the ids that `send` names, and those are nodes. When both nodes are visible and the only edge between them is hidden, the path is valid and the packet flies along a line that is not drawn. For example, after `flow-two-databases.json` `steps[4]` hides `reports-old`, a packet `["reports", "primary"]` passes validation. When several edges join a pair, the choice rule can pick a hidden edge while a visible one exists.

Proposed wording. In section 5, replace the first two `path` bullets:

> - `path`: two or more node ids. Each neighbouring pair must be joined by an edge that is visible at that step, in either direction. A packet may travel against the arrow: that is how a response is shown. A path may visit a node more than once, but not twice in a row.
> - If several visible edges join a pair, the packet takes the first of them in `edges` order that points in the direction of travel, otherwise the first of them.

In 3.6, add: "For `send`, the edge used between each neighbouring pair must be visible too."

### 5. SHOULD: "first arrives there" and "the first one counts" have two readings each (3.3)

Where: 3.3, "When changes appear during an animated transition".

What:

- A path may visit a node more than once. In `[a, b, c, b]`, the last node `b` is reached once after the first edge and again at the end. "Applied when that packet first arrives there" means either of those moments. In `[api, db, api]`, the last node is also where the packet starts.
- "If several packets end at the same node, the first one counts" means either the first in array order or the first to arrive. With `"with": "previous"`, a later packet with a shorter path arrives earlier.

Proposed wording, replacing the first two sentences of that paragraph:

> A `set`, `mark` or `pulse` on a node where at least one packet path ends is applied when the earliest such packet, in time, reaches the end of its path in the first run. Passing through the node before that does not count.

### 6. SHOULD: a cell can have two marks, and the table example draws one (8)

Where: section 8, the bullets under `apply`.

What: `addColumn` says its cells "are drawn with the column's mark". `delete` keeps the row with the mark `removed`, and the spec says nothing about the cells of a deleted row. In `table-order-status.json` `steps[1]`, column `status` is added (mark `added`) and row `r4` is deleted (mark `removed`). Cell `orders#r4.status` has no mark of its own. One builder draws it green, another red and dashed. The spec also does not say whether a cell's `state.mark` in the payload is its own mark or the mark it is drawn with.

Proposed wording, after the `delete` bullet:

> - A cell in a deleted row or a removed column is drawn `removed`. Any other cell is drawn with its own mark if it has one, otherwise with its row's mark, otherwise with its column's mark. In the selection payload, a cell's `state.mark` is the mark it is drawn with.

### 7. SHOULD: `setStep(viz.step)` contradicts "Every `setStep`" (11)

Where: section 11, `setStep` bullets 6 and 7.

What: "`setStep(viz.step)` only clears pointing" and "Every `setStep` clears pointing, moves the camera to the step's value … and discards the viewer's pan and zoom and any `fit`" cannot both hold. One build resets the camera and the other does not. The spec also does not say what `setStep(viz.step)` does to an animation that is still running. A platform that calls `setStep(viz.step)` to "return to the show" after an answer gets different results.

Proposed wording, replacing those two bullets:

> - Every `setStep`, including `setStep(viz.step)`, clears pointing, moves the camera to the step's value (animated when the step animates), and discards the viewer's pan and zoom and any `fit`.
> - `setStep(viz.step)` does nothing else. It does not fire `step`, does not restart or cut short a running animation, and resolves at once with `completed: true`.

### 8. SHOULD: while nothing is drawn, the `setStep` promise has nothing to wait for (11)

Where: section 11, "Lifecycle" ("While the container has zero size nothing is drawn") and the `setStep` promise ("resolves on the next frame after drawing", or "when all transitions … are over").

What: the board sits in a pane next to the browser pane. If the platform collapses or hides that pane and awaits `setStep`, the promise depends on drawing that never happens. One build hangs the platform's player until the pane comes back. Another resolves at once.

Proposed wording, added to "Lifecycle":

> While the container has zero size, `setStep` still updates the state, fires its events and resolves at once with `completed: true`. When the container gets a size, the current step is drawn without animation.

### 9. SHOULD: a lasting `camera` can name an object that is hidden at a later step (3.4, 3.6)

Where: 3.4, row `camera`; 3.6.

What: `camera` is lasting, but 3.6 checks its ids only at the step that sets it. A scene can set `"camera": ["replica"]` at step 2 and hide `replica` at step 4 without touching the camera. At step 4 one build fits the reserved place of `replica`, a second drops it, and a third falls back to `"all"` (and does what when every id is hidden?).

Proposed wording, added to the `camera` row in 3.4:

> A camera list keeps fitting its objects at later steps, even where they are hidden. It uses their places in the layout, which never move (3.7).

### 10. SHOULD: object sizes ignore patched labels, so 3.7 and section 12 collide (3.7, 12)

Where: 3.7 "Layout"; section 12 "Text is never cut … Labels wrap or the object grows".

What: `set` can replace `label` and `sublabel` on nodes, stages, participants, groups, lanes, tables, columns and edges. Section 8 sizes table columns "over all steps", but nothing says the same for other objects. If a patch makes a label longer, the object has to grow, which moves its neighbours against 3.7, or the text is cut or squeezed against section 12. Builders will pick differently.

Proposed wording, added to 3.7:

> Every object is sized for the longest text it has at any step: its `label` and `sublabel` from the definition and from every `set` patch. Badges sit on the corner outside that size and move nothing.

### 11. SHOULD: "container" means three different things, and a selected table floods `relations` (3.4, 3.5, 10)

Where: 3.4, focus list "(group, lane, table, row, column)"; 3.5 "Containers are: a group for its nodes, a table for its columns, rows and cells"; section 10, relations row "any: `inside` its container, `contains` its parts".

What: the relations table does not say which list it uses. Under one reading:

- a row gets both `row-of` and `inside` for the same table;
- a cell gets `cell-of` twice, plus `inside` for its table, and maybe for its row and its column as well;
- a selected table `contains` up to 30 rows, 12 columns and 360 cells, which floods `relations` and `text`.

Proposed wording. In 3.5, replace the containers sentence:

> **Containers**: a group holds its nodes, a lane its stages, a table its columns and rows, and a row and a column each hold their cells. Visibility follows groups and tables only, since lanes, rows and columns cannot be hidden.

In section 10, replace the row "any":

> | Selected | Roles |
> |---|---|
> | node, stage | `inside` its group or lane |
> | group, lane | `contains` its nodes or stages |
> | table | `contains` its columns and rows, not its cells |
>
> Rows, columns and cells use `row-of`, `column-of` and `cell-of` instead of `inside`.

### 12. NIT: an edge or message cannot be set to `idle` (3.4)

Where: 3.4, patch table, row "edge, message".

What: a node is reset with `"status": "idle"` (see `flow-order-emails.json` `steps[4]`). A model will reset an edge the same way and get a validation error, because only `null` works there.

Proposed wording: change the cell to "only `idle`, `active`, `error`, `off`".

### 13. NIT: 3.6 does not cover `apply` and `at`, or a `show` that does nothing (3.6)

Where: 3.6, first bullet.

What: the spec does not say whether `apply` may change a hidden table (inserting into `history` before it is shown is a natural way to prepare it), or whether `at` may point at a message whose participant is hidden. Validators will differ. A `show` of an object that is not hidden is also not covered.

Proposed wording: change the first bullet to "`show`, `hide`, `set`, `mark`, `apply` and `at` may name objects that are hidden at that step, to prepare them." Then add: "Showing an object that is not hidden gives a warning."

### 14. NIT: smaller gaps in the table operations (8)

Where: section 8, bullets under `apply`.

What: the spec does not say:

- what old value is struck through when the cell was missing, or when one step updates the same cell twice;
- whether a row may be inserted and updated in the same step;
- whether `fill` reaches deleted rows;
- what `change` means on the objects inside `insert` and `addColumn`, where the operation already sets the mark;
- whether a deleted row may get the mark `added` or `changed` (only `"none"` is forbidden).

Proposed wording, added after the `update` bullet:

> - The old value is the cell's value at the end of the previous step. A cell that was missing shows no old value. A cell may be updated once per step, and a row inserted at a step may not be updated at the same step.
> - `fill` reaches every row on the board, deleted ones included.
> - The row in `insert` and the column in `addColumn` take no `change` field: the operation sets the mark.
> - Any mark other than `removed` on a deleted row or a removed column is a validation error.

### 15. NIT: Tab order and Enter are not fully defined (10)

Where: section 10, Tab bullet.

What: "definition order" across types (are groups before or after nodes?) is open, and derived parts are not mentioned. Read literally, a 30 × 12 table has more than 400 Tab stops. "Enter or Space selects" does not say whether it replaces the selection or adds to it.

Proposed wording:

> Tab and Shift-Tab move keyboard focus through the visible objects in this order: groups, nodes, edges (flow); participants, then drawn messages (sequence); lanes, then stages (pipeline); for each table, the table, its columns, then its rows (table). Cells are not Tab stops. Enter or Space acts like a click on the focused object, and Shift with Enter or Space like a shift-click.

### 16. NIT: limits still missing for a few fields, and short deck scenes always warn (3.8)

Where: 3.8.

What: there are no limits for `part`, pipeline `item`, deck `title`, `data` values, or the number of `data` and `ref` entries. The recommended minimum of 4 steps warns on every short scene inside a deck. The deck example gets two warnings, and so will a typical morning-demo deck.

Proposed wording, rows added to the table:

> | What | Recommended | Hard |
> |---|---|---|
> | `part` | 32 | 60 |
> | Pipeline `item` | 28 | 60 |
> | Deck `title` | 60 | 120 |
> | `data` value as text | 40 | 120 |
> | Entries in `data` | 6 | 12 |
> | Entries in `ref` | 3 | 8 |

Change the steps row to "Steps in a scene | 4 to 10 (2 to 10 inside a deck) | 1 to 24".

### 17. NIT: small API gaps (11, 9)

Where: section 11 members and options; section 9 cross-fade.

What: the spec does not say:

- whether `select(ids)` replaces the selection or adds to it;
- what happens when `options.step` is out of range;
- whether a move to another scene without animation also cross-fades.

Proposed wording:

> `select(ids)` replaces the selection. `options.step` follows the range rule of `setStep`, and `createViz` throws `RangeError` when it does not hold. The initial step is drawn without animation (3.3).

In section 9, replace the cross-fade sentence with: "Moving to a step in another scene cross-fades the board when the step animates, and replaces it at once otherwise."

### 18. NIT: three features have no example, and one of them was added in 0.2 (examples, PLAN stage 3)

Where: `viz/examples/`; PLAN stage 3, "Done per board when its stage 0 example plays correctly".

What: no example uses `mark` on a sequence message, `apply.removeColumn`, or a `label`/`sublabel` patch. Stages 3a and 3b are accepted on their examples, so these can go unbuilt and still pass.

Proposed fix: cover them in unit tests, as was agreed for the hidden group. Add to PLAN stage 3: "Unit tests cover `removeColumn`, `mark` on a message and `label`/`sublabel` patches, which the examples do not use."

VERDICT: changes required
