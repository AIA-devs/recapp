# Review: visuals V0, round 3

Reviewer: independent, did not write the contract or rounds 1 and 2. Read: `visuals/PLAN.md` sections 1 to 7, `docs/PLAN.md` section "Contract between core and visuals", `visuals/SPEC.md` 0.3, `visuals/reviews/V0-round-2.md`, the six files in `visuals/examples/`, `visuals/STATUS.md`.

Step indexes are 0-based, as in `steps[3]`. Section numbers refer to SPEC 0.3.

## 1. Round 2 findings in SPEC 0.3

| # | Round 2 finding | Status | Why not fully resolved |
|---|---|---|---|
| 1 | Focus rules contradict each other | resolved | |
| 2 | Step timeline not defined | partly | 3.8 fixes the times, but the list of actions is still not unique (finding 3) and nothing removes what step N−1 showed (finding 2), so `seek` and in some steps `minMs` differ between builds |
| 3 | Payload during an animated step | resolved | |
| 4 | Packet along a hidden edge | resolved | |
| 5 | "First arrives there" | resolved | |
| 6 | Cell with two marks | resolved | |
| 7 | `setStep(viz.step)` | resolved | |
| 8 | Promise while nothing is drawn | resolved | |
| 9 | Lasting camera on a hidden object | resolved | |
| 10 | Sizes ignore patched labels | resolved | |
| 11 | Three meanings of "container" | resolved | |
| 12 | Edge cannot be set to `idle` | resolved | |
| 13 | 3.6 and `apply`, `at`, useless `show` | resolved | |
| 14 | Gaps in table operations | resolved | |
| 15 | Tab order and Enter | resolved | |
| 16 | Missing limits | resolved | |
| 17 | Small API gaps | resolved | |
| 18 | Features with no example | partly | PLAN V1 now covers hidden group, parallel edges and label patches; `mark` on a message and `removeColumn` are still in no example and no plan line (finding 19) |

Totals: 16 resolved, 2 partly, 0 not resolved.

## 2. Mechanical check of the examples

I wrote a checker for SPEC 0.3 (`/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/9a601543-0b28-46b7-ac6b-c23a40842193/scratchpad/check03.py`, temporary) and ran it on all six files. It checks:

- unknown fields on decks, scenes, nodes, `inside`, edges, groups, participants, messages, lanes, stages, tables, columns, rows, steps, packets, callouts, `apply` entries, `ref` entries;
- the id pattern, uniqueness across all levels of `inside`, derived edge ids, parallel edges with explicit ids, self edges, both ends of an edge on its own level, `group` on the same level, depth of `inside`;
- for every step, after its lasting fields in the 3.3 order: that every id named exists at that step (rows from `insert`, columns and cells from `addColumn`), and that `focus`, `pulse`, `callout`, `camera` and `send` name only visible objects. Visibility follows 3.5: hidden flags after `show`/`hide`, groups, both ends of an edge, the sequence cursor, hidden tables, and for inner objects of a node that the node and all nodes around it are open at that step;
- `show`/`hide` targets by type, `show` with a hidden container or end, the same id in both, `show` of an object that is not hidden;
- `set` keys per object type (3.4 table), status values per type, `null`;
- `mark` values, and any mark other than `removed` on a deleted row or removed column;
- `open`: a node that has `inside`, or `null`;
- packets: at least two nodes, all of one level, visible, not twice in a row, a visible edge for every pair in either direction (the 3.6 edge choice), `tone`, `with` (only `"previous"`, not on the first packet);
- sequence and pipeline cursors, lanes;
- `apply`: one operation per entry, `cells` only with `update`, `fill` only with `addColumn`, inserting an existing row, updating or deleting a missing or deleted row, a row inserted and updated in one step, a cell updated twice, columns missing or removed, `change` inside `insert` or `addColumn`;
- every hard and recommended limit of 3.9, row and column counts including later inserts and additions, node counts per level and over all levels;
- deck rules: `version`, `title`, ids on scenes, unique scene ids, `version` left out inside a deck, 2 to 10 steps inside a deck.

I mutation-tested the checker with 20 seeded faults: focus on an inner node of a closed node, a packet between inner nodes after the node closed, a path across levels, `open` on a node without `inside`, a badge on an edge, a packet with no edge, `with` on the first packet, an inner edge to an outer node, a camera on an inner node of a closed node, a column before its `addColumn`, `"none"` on a deleted row, updating a deleted row, a callout on a hidden table, a callout on a message after the cursor, `sublabel` on a participant, showing an edge whose end is hidden, a packet along a hidden edge, an unknown step field in a deck, a deck scene without id, `busy` on an edge. It reports each one.

Result: **no violations and no warnings in any of the six files.**

Not decided by the checker, but wrong in the files:

| File | Where | What |
|---|---|---|
| `flow-order-emails.json` | `steps[0].say` | "Everything marked in green" contradicts section 13, which has a pink accent and no second hue (finding 18) |
| `reviews/V0-trial-scene.json` | top level | Still uses `"board"`, so it fails 0.3 with an unknown field. With the key renamed it passes. It is not a fixture |

## 3. Time inside a step, by hand from 3.8

T0, starts, durations and ends in milliseconds.

### `flow-order-emails.json` steps[3] (opens `api`, three packets, pulse on `publish`)

`open` changes, so T0 = 800. Step 2 had a focus, step 3 has none.

| Action | Start | Duration | End |
|---|---|---|---|
| `open` | 0 | 800 | 800 |
| `appear:handler`, `appear:validate`, `appear:save`, `appear:publish`, `appear:handler->validate`, `appear:handler->save`, `appear:handler->publish` | 800 | 800 | 1600 |
| `focus` | 800 | 800 | 1600 |
| `packet:0` handler→validate | 800 | 1200 | 2000 |
| `packet:1` handler→save | 2000 | 1200 | 3200 |
| `packet:2` handler→publish | 3200 | 1200 | 4400 |
| `pulse:publish` (waits for `packet:2`) | 4400 | 300 | 4700 |

`minMs` = 4700.

No single answer: whether there is a `camera` action (0 to 800). The camera value is `"all"` before and after, so "the camera value changes" says no, but the view moves from the whole scene to `api`. Packets start while their edges are still fading in (finding 12).

### `flow-order-emails.json` steps[4] (closes `api`, two packets, patches)

`open` changes, so T0 = 800. Step 3 had no focus, step 4 has one.

| Action | Start | Duration | End |
|---|---|---|---|
| `open` | 0 | 800 | 800 |
| `disappear` × 7 (the inner nodes and edges) | 800 | 800 | 1600 |
| `focus` | 800 | 800 | 1600 |
| `set:api` (`api` starts both paths, ends none) | 800 | 800 | 1600 |
| `callout:0` | 800 | 300 | 1100 |
| `packet:0` api→queue | 800 | 1200 | 2000 |
| `set:queue` (waits for `packet:0`) | 2000 | 300 | 2300 |
| `packet:1` api→web (own group) | 2000 | 1200 | 3200 |

`minMs` = 3200.

No single answer: the `camera` action, as in steps[3]. By the letter the inner objects fade out from 800 to 1600, after the node has turned back into an ordinary node (0 to 800), which section 5 draws without inner objects; a builder will reverse it. The pulse ring on `publish` and the packets of steps[3] have no action that removes them (finding 2).

### `flow-two-databases.json` steps[2] (two objects appear, a packet, a pulse)

No camera change (`"all"` already fits hidden objects), no `open`, no scene: T0 = 0.

| Action | Start | Duration | End |
|---|---|---|---|
| `appear:replica`, `appear:primary->replica` | 0 | 800 | 800 |
| `set:primary` (`primary` starts the path, does not end it) | 0 | 800 | 800 |
| `focus` | 0 | 800 | 800 |
| `packet:0` primary→replica | 0 | 1200 | 1200 |
| `pulse:replica` (waits for `packet:0`) | 1200 | 300 | 1500 |

`minMs` = 1500.

No single answer: when the title "Reports slow down checkout" of steps[1] goes away. No action removes it. One answer, but a poor picture: the packet travels along an edge and into a node that are still fading in.

### `sequence-login.json` steps[3] (cursor passes four messages, focus)

T0 = 0. Step 2 had no focus.

| Action | Start | Duration | End |
|---|---|---|---|
| `message:refresh` | 0 | 500 | 500 |
| `message:check` | 500 | 500 | 1000 |
| `message:rotate` | 1000 | 500 | 1500 |
| `message:newpair` | 1500 | 500 | 2000 |
| `focus` | 0 | 800 | 800 |
| `set:api` | 0 | 800 | 800 |

`minMs` = 2000.

No single answer: the `appear` row lists `at` as a source, so the same four messages may also get `appear:refresh` to `appear:newpair` at 0 to 800. That gives two actions per message, one of which draws them all together. Here `minMs` does not change. In a step whose cursor passes one message it is 500 or 800.

### `table-order-status.json` steps[1] (`addColumn` and `delete`)

T0 = 0. Step 0 had a focus.

| Action | Start | Duration | End |
|---|---|---|---|
| `addColumn:orders.status` | 0 | 800 | 800 |
| `delete:orders#r4` | 0 | 800 | 800 |
| `focus` | 0 | 800 | 800 |

`minMs` = 800.

No single answer: whether the four new cells get `appear:orders#r1.status` to `appear:orders#r4.status`, since they "become visible through a container". The ids `addColumn:orders.status` and `delete:orders#r4` are inferred from the two examples in the table. 3.8 does not spell out the target of `addColumn`, `removeColumn` and `delete`.

### `deck-catalog-cache.json` scene 2 steps[2] (two packets with `"with": "previous"`, callout on an edge)

Flat index 5. This is not the first step of the scene: T0 = 0. The previous step had a focus.

| Action | Start | Duration | End |
|---|---|---|---|
| `packet:0` admin→db | 0 | 1200 | 1200 |
| `packet:1` admin→cache (same group) | 0 | 1200 | 1200 |
| `set:catalog->db` (an edge, never waiting) | 0 | 800 | 800 |
| `callout:0` on `admin->cache` | 0 | 300 | 300 |
| `focus` | 0 | 800 | 800 |
| `set:db` (waits for `packet:0`) | 1200 | 300 | 1500 |
| `set:cache` (waits for `packet:1`) | 1200 | 300 | 1500 |

`minMs` = 1500. One answer.

### Common to all six

- `targets` of `focus`, `open`, `camera`, `packet` and `callout` is not defined, and actions with the same start have no order (finding 3).
- What the step looks like after its run (the repeats) and after a step shown without animation has more than one reading (finding 2).

## 4. Findings

Totals: 2 BLOCKING, 9 SHOULD, 9 NIT.

Point 4 of the brief (new parts read as a builder) is in findings 2, 3, 4, 5, 6, 7, 14, 15, 17 and 20. Point 5 (embedding with the core's contract only) is in findings 1, 8, 9 and 16. Point 6 (palette) is finding 10.

### 1. BLOCKING: an animated `goTo` breaks the core's contract, which section 12 says is honoured as written (12, 3.8)

Where: section 12, bullet `goTo`; 3.8 "Default schedule"; `docs/PLAN.md` "Behaviour the core relies on"; `visuals/PLAN.md` section 6.

What:

- `docs/PLAN.md`: "With `animate: true` the visual moves from its current state to the requested one in under a second." Section 12 makes `goTo` equal to `setStep`, whose run is `minMs`: 4700 ms for `flow-order-emails.json` steps[3], 3200 ms for steps[4] and steps[5], 2000 ms for `sequence-login.json` steps[3], and 1600 ms for any step with a camera move and a patch. The state of the step is not reached within a second either. In `flow-order-emails.json` steps[2] the badge waits for the packet until 1500 ms.
- For a step that is not the next one, `setStep` first jumps to step n−1 at once. That is not "moves from its current state".
- `docs/PLAN.md` changes only by agreement of both sides, so the visuals side cannot change it alone. The core places `show` beats on the assumption that a step settles within a second, and its plan never reads `minMs`. A beat that comes sooner cuts the animation: the next `goTo` draws the step at once and plays the next one. `visuals/STATUS.md` tells the core about the jump to n−1 but not about the length.

Proposed wording. Replace the `goTo` bullet of section 12 with:

> - `goTo(step, { animate })` is `viz.setStep(step, { animate })` without the promise, with one difference that keeps the core's contract: with `animate: true` the run of the step plays at the rate `max(1, minMs / 900)`, so it ends within 900 ms, and the repeats after it play at rate 1. `mounted.viz.setStep` plays the full schedule. A step that is not the next one first shows the step before it at once, as `setStep` does.
> - Requested from the core in `visuals/STATUS.md`: an animated `goTo` takes `mounted.viz.steps[n].minMs`, often 2 to 5 seconds, and the core places the next `show` beat no sooner; a step that is not the next one starts from the step before it. When the core accepts this in `docs/PLAN.md`, the rate above is dropped.

In `visuals/PLAN.md` section 6, replace "is honoured as written" with "is honoured, with the deviations listed in `visuals/SPEC.md` section 12".

### 2. BLOCKING: 3.8 does not define what leaves the picture or what happens after the run, so `seek(n, ms)` has more than one answer (3.8, 11)

Where: 3.8 first paragraph, the last two bullets of "Default schedule", "Without animation"; section 11 `seek` ("exactly as 3.8 defines").

What:

- The frame at t "starts from the state of step N−1", and by 3.3 that state includes the momentary fields of N−1. No action removes them. `focus` covers the dimming, but nothing covers the old title, callouts, pulse rings or packets. Read literally, the callout "Checkout does not wait for the email" of `flow-order-emails.json` steps[4] stays through the whole run of steps[5]. The end of the run is then not the state of step 5 that 3.3 requires. One build removes them at 0, another fades them out from 0, a third from T0.
- The `title` of step N has no action either. "Reports slow down checkout" in `flow-two-databases.json` steps[1] can appear at 0, at T0 or at the end of the run.
- "The packets repeat with the same relative times": relative to the start of the step or to the first packet? Does the 1500 ms pause come again between repeats? For `flow-order-emails.json` steps[3] (run 4700) the first repeat of `packet:0` starts at 6200 or at 7000. The second repeat starts at 11300 or 13200. `seek(3, 7100)` draws that packet at 75 % or at 8 % of its edge.
- "Without animation … the packets start their loop": at once, or after the 1500 ms pause? The frame τ ms after `setStep(n, { animate: false })` has no matching `seek`.

Proposed wording, added to 3.8 after the "Default schedule" list, with `title` added to the kinds table:

> - **What leaves.** The momentary fields of step N−1 leave when step N starts: its packets vanish at 0, and its title, callouts and pulse rings fade out from 0 over 300 ms. The dimming changes with the `focus` action.
> - **Title.** The `title` of step N is an action `title` (id `title`, no targets) that starts at T0 and lasts 300 ms.
> - **Repeats.** Let P0 be the earliest start and P1 the latest end of the step's packets, and R the end of the run. Repeat k = 1, 2, … starts at S_k = R + 1500 + (k − 1) × (P1 − P0 + 1500). In it every packet starts at S_k + (its start − P0) and keeps its duration. Between repeats no packet is drawn.
> - **Without animation** the step is drawn as `seek(n, R)` and the clock runs on from R, so the first repeat starts 1500 ms later.

### 3. SHOULD: the list of actions of a step is not unique (3.8)

Where: 3.8, kinds table and "in the order of their start" (section 11, `viz.steps.actions`).

What:

- **Camera when a node opens.** `flow-order-emails.json` steps[3] and steps[4] change `open`. The camera is `"all"` before and after, so "the camera value changes" gives no `camera` action, although the view moves from the whole scene to `api` and back. One build lists `camera` and the other does not, so `retime(3, { camera: 0 })` works in one build and throws in the other.
- **`at` as a source of `appear`.** The only `at` that changes visibility is the sequence cursor. So `sequence-login.json` steps[3] gets `appear:refresh` to `appear:newpair` (0 to 800) as well as `message:refresh` to `message:newpair`. In a step that passes one message, `minMs` is 500 or 800. Section 6 says that messages behind a cursor that moves back vanish "without animation", while the table gives them an 800 ms `disappear`.
- **"Through a container".** `table-order-status.json` steps[1] adds a column whose four cells become visible, and steps[3] shows `history` with four columns. One build emits an action for every column, row and cell (403 actions for a 30 × 12 table shown at once). Another lets `addColumn:orders.status` and `appear:history` carry them.
- **Closing.** In steps[4] `open` runs from 0 to 800, and the seven inner objects fade out from 800 to 1600, inside a node that is already closed.
- **Pipeline.** The stage statuses derived from `at` (ok, active) change with no action. `token` names only the item.
- **`targets`** is not defined for `focus`, `camera`, `open`, `token`, `scene`, `packet` and `callout`.
- **Order.** Ties have no order: in steps[3] seven `appear` actions start at 800.

Proposed wording. Replace these rows of the kinds table:

> | `appear`, `disappear` | `appear:replica` | An object named in `show` or `hide` whose visibility changes, and an edge that becomes visible or not because an end node did. The parts of a group or a table that is shown or hidden move with its action and have none of their own |
> | `camera` | `camera` | The region the camera fits changes: its value changes, or it is `"all"` and the innermost open node changes |
> | `open` | `open` | The open node changes (flow). The action carries the inner objects that become visible or not. When a node opens, its frame grows during the first 400 ms and its inner objects fade in during the next 400 ms. When it closes, the reverse |
> | `message` | `message:refresh` | A message the cursor passes moving forward (sequence). Messages behind a cursor that moves back vanish at 0 and have no action |
> | `token` | `token` | The pipeline cursor moves. It carries the stage statuses the cursor derives |
> | `insert`, `update`, `delete`, `addColumn`, `removeColumn` | `update:orders#r1.status`, `insert:orders#r4`, `addColumn:orders.status`, `delete:orders#r4` | An `apply` entry (table). The entry carries the cells of its row or column. `update` has one action per cell it changes |

And add after the table:

> `targets` is: the one object for `appear`, `disappear`, `set`, `mark`, `pulse`, `message` and the table kinds; the `at` object for `callout`; the nodes of the path for `packet`; the `focus` list of step N for `focus`, empty when the focus ends; the node that opens or closes for `open`; the camera list, the innermost open node, or nothing for `"all"`, for `camera`; the new cursor stage for `token`; nothing for `scene` and `title`. Actions with the same start are listed in the order of the kinds in this table, then in the order their targets are named in the step, then in the scene.

### 4. SHOULD: the size of a node that has `inside` has two readings (5, 3.7, 3.4)

Where: section 5 "Drill-down", bullets 3 and 4; 3.7; 3.4 row `camera`.

What: "A closed node is drawn as an ordinary node" and "The inner flow is laid out once, inside the place its node occupies in the layout" fit two different designs:

- The place is as big as the inner flow. Then a closed `api` is either a giant box or a small box in a large empty space, and the whole top level spreads around it.
- The place is an ordinary node, and the inner flow is drawn scaled down into it, so it becomes readable only when the camera zooms in. Then 3.7 ("sized for the longest text") and section 13 ("text is never cut") need a rule for that scale.

V1 lays out `flow-order-emails.json`, so the choice is made at the start of building. Also, 3.4 says `"all"` fits every object of the scene, while section 5 says that when a node is open it fits the innermost open node.

Proposed wording, replacing bullet 4 of "Drill-down":

> - A node with `inside` takes the place of an ordinary node in the layout of its level, sized by 3.7 for its own `label` and `sublabel`. Its inner flow is laid out on its own at full size, then scaled down to fit inside that place with a margin; its text scales with it. Opening and closing move nothing outside the node. A camera that fits an open node fills the picture with it, so the inner flow is drawn near full size.

In 3.4, row `camera`, replace the second sentence with: "`"all"` fits every object of the scene, including those hidden at this step, or, while a node is open, the innermost open node (section 5)."

### 5. SHOULD: the playback methods do not say what the clock drives or when it runs (11)

Where: section 11, rows `pause`, `resume`, `setRate`; paragraphs `setStep` and `seek`.

What:

- `seek` "stops the library's clock, so nothing moves until the next `seek`, `resume` or `setStep`", so after a `seek` a `setStep` starts the clock. After `pause()` the spec does not say whether `setStep` starts the clock too, or whether an animated `setStep` waits at frame 0 until `resume`, with its promise pending. `viz.paused` after `seek` and after `setStep` is not given.
- The spec does not say what runs on the clock: only the step's actions and repeats, or also the cross-fade, `point` with zoom, `fit`, `clearPoint`, the camera reset of `setStep(viz.step)`, and the viewer's pan, zoom and hover. The core pauses the show when the viewer asks a question (its S5), and then the copy calls `point(ids, { zoom: true })`. One build zooms and the other stays frozen.
- `setRate`: which values are allowed (0, negative, `NaN`)? Does the rate last across steps? Does the promise resolve after `minMs / rate`?

Proposed wording, added before the `seek` paragraph:

> **The library's clock** moves the actions of the current step, its repeats and the cross-fade between scenes, and nothing else. Viewer gestures, hover, selection marks, `point`, `clearPoint`, `fit` and the camera reset of `setStep` run in real time and are not affected by `pause`, `seek` or `setRate`.
>
> - `pause()` and `seek()` stop the clock and set `paused` to `true`. `resume()`, `setStep()`, `next()` and `prev()` start it and set `paused` to `false`. `paused` is `false` after `createViz`.
> - While the clock is stopped, the promise of an animated `setStep` stays pending. It resolves when the run ends on the clock, or with `completed: false` as defined above.
> - `setRate(rate)` takes a finite number from 0.1 to 10 and throws `RangeError` otherwise. The rate lasts until the next `setRate`. At rate r the run of a step takes `minMs / r` real milliseconds.

### 6. SHOULD: `retime` does not say what follows a moved action (11, 3.8)

Where: section 11, paragraph `viz.retime`; 3.8 last paragraph of "Default schedule".

What: only waiting changes are said to follow their packet.

- If `packet:0` of `flow-order-emails.json` steps[3] moves from 800 to 2000, `packet:1` could still start at 2000, or it could start at 3200 because "a group starts when every packet of the group before it has arrived".
- If `camera` of steps[5] moves to 1500, the actions at T0 = 800 could stay where they are or follow it.
- Negative and non-finite starts, `n` out of range including −1, and retiming the step that is playing are not covered.

Proposed wording, replacing the second to fourth sentences of the `retime` paragraph:

> `times` maps an action id to its new start in milliseconds, a finite number of at least 0, or to `null` to return it to the default schedule. A moved action starts exactly there. Every other action keeps its start from the default schedule, even when that start was computed from the moved one (T0, the next packet group). The exception is a waiting change, which keeps following its packet unless it is moved itself. Durations do not change. `n` must satisfy `0 ≤ n < viz.steps.length`. An unknown action id, a bad start or a bad `n` throws `RangeError` and changes nothing. Retiming the current step takes effect at its next `setStep` or `seek`.

### 7. SHOULD: nodes the viewer opens are drawn but count as not visible (5, 3.5, 10, 11)

Where: 3.5 first bullet; section 5 last bullet; section 10 "Objects that are not visible cannot be selected", "the payload always describes the state of step N", `openPath`, relations row "node with `inside`, while open"; section 11 "Ids in `select`, `point` and `fit`".

What:

- 3.5 makes inner objects visible only while their node is open "at that step", and section 5 says the viewer's opening "is not part of the step state". After the viewer double-clicks `api` at `flow-order-emails.json` steps[1], `validateCart` is drawn but cannot be clicked, and `select`, `point` and `fit` skip it as `"hidden"`. Yet `openPath` "includes what the viewer opened".
- The reverse also happens. At steps[3] the viewer can go back one level and close `api`. The inner objects are then no longer drawn but still count as visible.
- `openPath` breaks "the payload always describes the state of step N". The spec does not say whether the viewer opening or closing a node drops selected ids or fires `select`, and "while open" in the relations table does not say whose open.
- The agent cannot point at an inner object of a closed node, which is the natural answer to "what does validateCart do?".

Proposed wording, added to section 10 after "Gestures":

> **The view.** What is drawn is the state of the step plus the viewer's view: pan, zoom, and the nodes the viewer opened or closed. Selection, `select`, `point`, `fit`, Tab and hover use what is drawn. An inner object of a node opened in the view counts as visible, and one of a node closed in the view counts as hidden. `openPath` and the relation `contains` of an open node follow the view; everything else in the payload follows the state of the step. When the view opens or closes a node, ids that stop being drawn are dropped from the selection, and `select` fires if the payload changed. `point(ids)` on an inner object of a closed node opens the path to it in the view, and `clearPoint()` closes it again.

### 8. SHOULD: `onSelect` fires in cases the core's contract does not expect, with an object the spec does not define (12)

Where: section 12, bullet `onSelect`; `docs/PLAN.md` "`onSelect` fires when the viewer clicks an element".

What:

- Section 12 calls `onSelect` "when the selection becomes non-empty or changes, with the object selected last". So it also fires inside a seeking `goTo`, for example a step change that drops one of two selected ids, and on `viz.select` from code. The core pauses the show on any viewer input (its S4). If it treats `onSelect` as viewer input, seeking pauses the show.
- "The object selected last" is not defined after a rectangle selection, after a shift-click that removes an object, or after a step change that drops the last selected object.

Proposed wording, replacing the `onSelect` bullet:

> - `onSelect` is called only after a gesture of the viewer that changes the selection and leaves it non-empty, that is, when `interact` fires with kind `select`. `element` describes the object the gesture added. For a rectangle it is the first added object in Tab order. For a shift-click that removed an object it is the first object of the remaining selection in Tab order. `onSelect` is not called on step changes, on `select()` from code, or when the selection becomes empty; `mounted.viz.on("select", …)` reports all of these. `payload` is the full payload of section 10 and `text` is its `text`.

### 9. SHOULD: the core's check cannot catch what makes `mount` throw (12)

Where: section 12, bullet `mount` and the `catalog.json` paragraph; `docs/PLAN.md` "The core validates `data` and `steps` against the schemas and asks the copy to repair what does not match".

What:

- Section 12 says the schemas cover structure and that the cross-reference rules are checked only by `validateScene`. But `validateScene` takes a scene, not a `Visual`, and its issue paths are scene paths (`nodes[2].group`, not `data.nodes[2].group`).
- `visuals.js` is described as "for the browser". Nothing says it can be imported in Node, where the core prepares the show.
- So a visual with a mistyped id passes the core's check and makes `mount` throw in the player, at the moment the viewer reaches it. The `mount` signature in `docs/PLAN.md` does not throw.

Proposed wording, added to section 12:

> - `visuals/dist/visuals.js` can be imported in Node 22 without a DOM. `validateVisual`, `validateScene` and `listSteps` run there.
> - `validateVisual(visual)` returns what `validateScene` returns for the scene the visual stands for, with issue paths written against the `Visual`: `data.nodes[2].group`, `steps[3].send[0].path[1]`. The core runs it during preparation, together with the schema check, and hands the issues to the copy. A visual that passes it never makes `mount` throw.

### 10. SHOULD: the signs of section 13 do not keep the states apart (13)

Where: section 13, "Meaning without hue" and "States stay distinct in combination"; 3.4 "Badge".

What: one outline carries the mark, the status and the selection, and dashes carry the kind `external`, the edge style and three states at once. These pairs are not told apart by the described signs:

1. **Active and added**: both "an accent outline"; only the plus glyph separates them, so active + added looks like added. Hit: `deck-catalog-cache.json` scenes[1].steps[0], `cache` is added and set active.
2. **Active and changed**: one outline cannot be solid and dashed at once, so active + changed looks like changed. Hit: `flow-order-emails.json` `api`, changed and active in steps[1] to steps[3].
3. **Selected and active**: selected + active looks like selected. Selected and changed both claim the outline, so section 13's own example ("selected, dimmed, changed, error shows all four facts") fails.
4. **Busy and changed**: both are dashed outlines; spinner against tilde, and with reduced motion the movement is gone. Busy + added (`mailer`, `flow-order-emails.json` steps[5]) puts a solid and a moving dashed outline on one line.
5. **Off and removed**: both are dashed, in the middle tone, at reduced opacity. Off + removed looks like removed.
6. **Dimmed**: section 13 gives dimming no look. If it is lower opacity, dimmed and off differ only by the dashes, and dimmed + removed looks like removed.
7. **Kind `external` (a dashed cloud) and every dashed state**: changed, busy, off and removed lose their sign. External + active looks like external + changed without the tilde. Hit: `provider` in `flow-order-emails.json`.
8. **Error and badge**: the error sign is "an ink-filled badge", and the badge is a pill on the top-right corner. The place of the error sign is not given. Hit: `deck-catalog-cache.json` scenes[0].steps[1], `canary` error with badge "stale prices".
9. **Edges and messages**: the line pattern is the style (sync solid, async dashed, data dotted), and changed, removed and off are dashes too. Sync + off looks like async + off. Sync + removed looks like async + removed. Sync + changed looks like async + active apart from the tilde. A keyboard-focused edge (dotted ink outline) looks like a data edge. Hits: `reports-old` (sync) marked removed in `flow-two-databases.json` steps[3]; `catalog->db` (sync) set off in `deck-catalog-cache.json` scenes[1].steps[1]. Error (a badge and a hatched fill) means nothing on a line, active has no look on an edge, and the message style `reply` has no look at all.
10. **Packets with reduced motion**: "a static highlight of their path" drops tone, label and direction, so all five tones look the same and a response looks like a request.
11. **Pulse and pointed at**: the pulse has no look in section 13, and the agent's sign is "a soft pulsing accent halo". If the pulse ring is also an accent ring, only the pointer glyph separates them.
12. **A `null` cell and a dimmed cell holding the text "null"**: both are a dimmed `null`.

Proposed wording, replacing the list under "Meaning without hue":

> - **One channel per fact.** Each fact has its own place on the object, so any combination shows every fact:
>   - the body outline carries the mark: ink when there is none; added, a solid accent outline; changed, a dashed accent outline; removed, a dashed outline in the middle tone with the label struck through. The mark glyph (plus, tilde, minus) sits on the bottom-left corner;
>   - the status is a glyph on the top-left corner: active, a filled accent dot; busy, three dots that move only with full motion; ok, a tick; error, a cross on an ink disc; off, a slash. Error also fills the body with a hatch. Off draws the body without fill and its label in the middle tone. Idle has no glyph;
>   - the badge is the pill on the top-right corner;
>   - focus dims a whole object, signs included, to 35 % opacity. Nothing else changes opacity;
>   - selection is drawn outside the body: accent corner brackets and a solid accent ring 4 px out. Hover is a middle-tone ring in the same place when the object is not selected. Keyboard focus is a dotted ink ring 8 px out. The agent's pointing is an accent halo outside all of these, with a pointer glyph. A pulse is an ink ring that grows from the body and fades, once every 1.2 s;
>   - silhouettes are drawn with a solid line, the external cloud included. Dashes on a body always mean a mark;
>   - a `null` cell is an italic `null` in the middle tone.
> - **Edges and messages.** The line pattern carries the style only: sync solid, async dashed, data dotted; for messages, sync solid, async dashed with an open arrowhead, reply dotted. The mark colours the line: added in the accent; changed in the accent with a tilde at the label; removed in the middle tone with a minus and the label struck through. The status is a glyph at the midpoint: active, an accent chevron pointing along the edge plus a heavier line; error, a cross on an ink disc; off, a slash. Keyboard focus on an edge is an ink halo along it.
> - **Packets with reduced motion** are drawn still, in their own shape and tone with their label, at the end of their path, and the path is highlighted.

### 11. SHOULD: V1 cannot meet its done line without V2 features (visuals/PLAN.md section 7, examples)

Where: `visuals/PLAN.md` V1 "Done when every flow example plays correctly"; V2 "Camera" and "Drill-down"; `flow-order-emails.json` steps[3] to steps[6].

What: `flow-order-emails.json` opens a node at steps[3] and steps[4] and moves the camera at steps[5] and steps[6], but camera and drill-down are V2. The V1 builder must either build part of V2 or fail its own done line.

Proposed wording, added to the V1 done line:

> Until V2, `camera` and `open` are validated, and their state and actions are computed and unit-tested, but the picture keeps the whole scene in view and draws open nodes closed. Steps 3 to 6 of `flow-order-emails.json` are judged in V2.

### 12. NIT: packets leave along edges that are still fading in (3.8)

Where: 3.8 "Default schedule", bullets on T0 and packets.

What: in `flow-two-databases.json` steps[2], `appear:primary->replica` and `appear:replica` run from 0 to 800, and `packet:0` runs from 0 to 1200 along that edge. For two thirds of its flight the packet travels along a line that is not yet drawn, towards a node that is not yet there. For drill-down, finding 3's `open` rule already makes the inner objects finish appearing before T0.

Proposed wording, added to "Default schedule":

> - If the step has `appear` actions, the first packet group and the first message start when those actions end, at T0 + 800.

With this rule, `flow-two-databases.json` steps[2] runs to 2300: the packet flies from 800 to 2000 and the pulse runs from 2000 to 2300.

### 13. NIT: the reduced-motion rule contradicts itself (3.8)

Where: 3.8 "With reduced motion"; section 11 promise of `setStep`.

What:

- "Every action is a fade of 200 ms at its start time", but "new messages appear together", although message actions start 500 ms apart.
- Waiting changes still start when the packet would have arrived (4400 ms for the pulse in `flow-order-emails.json` steps[3]), although no packet moves.
- When the promise of an animated `setStep` resolves under reduced motion is not stated.

Proposed wording, replacing that paragraph:

> **With reduced motion** every action is a fade of 200 ms at its start time, except that messages and waiting changes start at T0 and packets do not move. Each packet is drawn still in its shape and tone, with its label, at the end of its path, and its path is highlighted. The run ends at the latest end of these fades, and an animated `setStep` resolves then. `minMs` always describes full motion.

### 14. NIT: smaller gaps around `open` (3.6, 5)

Where: 3.6, both bullets; section 5, bullet "Camera".

What:

- `open` is in neither list of 3.6, so it may or may not name a node that is hidden at that step, or one inside a hidden group. If it may, `"all"` then fits a hidden node.
- The spec does not say whether a step that sets `open` to the node already open counts as "changes `open`" and resets the camera.

Proposed wording: in the second bullet of 3.6, "`focus`, `pulse`, `callout`, `camera`, `open` and `send` may name only objects that are visible …". In section 5, add to "Camera": "A step changes `open` when its value differs from that of the step before."

### 15. NIT: step −1 in the selection text (10)

Where: section 10, "Text".

What: step numbers in `text` count from 1, so at step −1 the text would read "at step 0 of 7". Selection is allowed at step −1, and `mount` starts there.

Proposed wording, added to "Text": "At step −1 the first sentence says "before the first step" instead of "at step n of m", and names no chapter."

### 16. NIT: section 12 assumes core behaviour that the core's plan does not have (12, 3.4, 11)

Where: section 12; 3.4 row `part` ("the core shows it"); section 11 row `interact` ("The core uses it to pause the show"); `docs/PLAN.md` "The narration for a step lives in the show, not in the visual".

What:

- `goTo` with a step outside −1 to `steps.length − 1` throws `RangeError` inside the core's timeline, while the core's plan says "any step".
- With only `mount`, `goTo`, `destroy` and `onSelect`, chapter titles are never shown, and a pan or a double-click on a node does not pause the show.
- `say` puts narration into the step, which the core's contract places in the show.

Proposed wording: in section 12 add "`goTo` throws `RangeError` for a step outside `-1 ≤ step < visual.steps.length`; the core checks its `show` beats against `visual.steps.length` during preparation." In 3.4, row `part`, replace "Not drawn: the core shows it" with "Not drawn by the library". Add to "For the core" in `visuals/STATUS.md`: "Chapters (`part`) are not drawn by the library. Pan, zoom and opening a node do not call `onSelect`; to pause the show on them, subscribe with `mounted.viz.on("interact", …)`. `say` is optional and the copy can leave it out."

### 17. NIT: `seek` on the current step against the viewer's view (11)

Where: section 11, paragraph `seek`.

What: `seek(n, ms)` with `n === viz.step` keeps the pointing and the viewer's pan and zoom, because only a step change clears them. When `ms` falls inside a `camera` action, the spec does not say whether the camera follows the action or the viewer's pan. A core that drives frames 60 times a second while the viewer pans needs one answer.

Proposed wording, added to the `seek` paragraph: "`seek` on the current step keeps the viewer's view and the pointing. After the viewer has panned or zoomed, or `fit` or `point` with zoom has moved the camera, the `camera` action no longer moves it until the next step change."

### 18. NIT: wording left over from 0.2, and a narration that contradicts section 13 (8, examples)

Where: section 8, bullet `addColumn`; `flow-order-emails.json` `steps[0].say`.

What: "every row on the board" survived the rename. The narration says "Everything marked in green was added by this work", but the accent is pink and there is no green.

Proposed wording: in section 8, "every row of the table, deleted ones included". In `flow-order-emails.json` `steps[0].say`: "This is the checkout path with the new email feature. Everything marked with a plus was added by this work."

### 19. NIT: features with no example and no test line (examples, visuals/PLAN.md section 7)

Where: `visuals/examples/`; `visuals/PLAN.md` V2, V4, V5.

What: left over from round 2, finding 18: `mark` on a message and `removeColumn` are in no example and in no plan line. New in 0.3 and also in no example: a node opened by the viewer, `inside` at depth 2, `groups` inside a node, a hidden inner object, and a step that sets `open` and `camera` together. Their stages can be accepted without them.

Proposed wording: in V2 add "Unit tests cover opening and closing by the viewer, `inside` at depth 2 with a group, a hidden inner node, and a step that sets `open` and `camera` together." In V4 add "Unit tests cover `mark` on a message." In V5 add "Unit tests cover `removeColumn`."

### 20. NIT: a double-click is two clicks and one open (10, 11)

Where: section 10, double-click gesture; section 11, `interact` "At most once per gesture".

What: a double-click on a node with `inside` is first a click, which selects the node and fires `select` and `interact` with kind `select`, and then an open, which fires `interact` with kind `open`. The spec does not say whether that is one gesture or two, or whether the node stays selected.

Proposed wording, replacing the double-click bullet of section 10: "A double-click on a node that has `inside` is one gesture: it selects the node as a click does, opens it (section 5), and fires `interact` once, with kind `open`."

VERDICT: changes required
