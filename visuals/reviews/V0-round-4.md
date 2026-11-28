# Review: visuals V0, round 4

Reviewer: independent. I did not write the contract or rounds 1 to 3. I read `visuals/PLAN.md` sections 1 to 7, the section "Contract between core and visuals" of `docs/PLAN.md`, `visuals/SPEC.md` 0.4, `visuals/STATUS.md`, `visuals/reviews/V0-round-3.md` and the six files in `visuals/examples/`.

Step indexes start at 0, as in `steps[3]`. Section numbers refer to SPEC 0.4. Times are in milliseconds.

## 1. Round 3 findings in SPEC 0.4

| # | Round 3 finding | Status | Why not fully resolved |
|---|---|---|---|
| 1 | Animated `goTo` breaks the core's contract | resolved | |
| 2 | What leaves the picture, what happens after the run | partly | `seek(3, 7100)` still has more than one answer. Nothing says whether a packet stays drawn after it arrives, and the pulse ring that comes back every 1.2 s runs on no clock (findings 1 and 2) |
| 3 | The list of actions is not unique | partly | An inner object named in `show` at the step that opens its node gets both `appear` and the `open` action, which moves T1 by 800. `open` has one target where depth 2 opens or closes two nodes. Ties between kinds that share a row of the table have two orders (finding 4) |
| 4 | Size of a node with `inside` | partly | Section 5 is now clear, but the `open` row of 3.8 says the frame "grows", which contradicts it (finding 3) |
| 5 | The clock is not defined | partly | `setStep(viz.step)`, and `next()` or `prev()` at an end, "do nothing", yet "start the clock" (finding 5). Pulse rings and the busy dots are on no clock (finding 1) |
| 6 | `retime` and what follows a moved action | resolved | |
| 7 | Nodes the viewer opens | partly | Relations other than `contains` follow the step state, so an inner object selected in a node the viewer opened lists none of its drawn neighbours. Whether the viewer's open moves the camera is not stated (finding 11) |
| 8 | `onSelect` | resolved | |
| 9 | The core's check and `mount` throwing | resolved | |
| 10 | Signs that do not keep states apart | partly | Pair 7: section 13 still calls the external cloud "dashed" in the Kinds bullet. Pair 12: section 8 still says "a dimmed `null`". Pair 9: label, status glyph and mark glyph share the midpoint of a line (findings 8 and 10) |
| 11 | V1 cannot meet its done line without V2 | resolved | Answered differently, and the move works: V1 now builds `camera` and `open` as far as steps drive them, and V2 adds only the viewer's side, so V1 can play `flow-order-emails.json` in full. But the move dropped the V2 line "Hooks for the core's timeline" and did not add it to V1 (finding 7) |
| 12 | Packets on edges that are still fading in | resolved | |
| 13 | Reduced motion contradicts itself | resolved | |
| 14 | `open` in 3.6, "changes `open`" | resolved | |
| 15 | Step −1 in the selection text | resolved | |
| 16 | Core behaviour assumed by section 12 | resolved | |
| 17 | `seek` on the current step against the view | resolved | |
| 18 | Leftover wording, green in a narration | resolved | |
| 19 | Features with no example and no test line | resolved | |
| 20 | Double-click is two clicks and one open | resolved | |

Totals: 14 resolved, 6 partly, 0 not resolved.

## 2. Time inside a step, by hand from 3.8

Each action is given as id, targets, start, duration. The actions are listed in the order 3.8 and section 11 require: by start, then by the order of kinds in the 3.8 table, then by the order in which the step names the targets. I checked the hand results with a small script that implements 3.8 and got the same numbers.

### `flow-order-emails.json` steps[3]

`open` changes from `null` to `api`. The camera stays `"all"`, but the innermost open node changes, so there is a `camera` action. T0 = 800. The open action carries the inner objects, so there are no `appear` actions and T1 = T0 = 800. Step 2 had a focus and step 3 has none.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | `api` | 0 | 800 |
| `open` | `api` | 0 | 800 |
| `focus` | none | 800 | 800 |
| `packet:0` | `handler`, `validate` | 800 | 1200 |
| `packet:1` | `handler`, `save` | 2000 | 1200 |
| `packet:2` | `handler`, `publish` | 3200 | 1200 |
| `pulse:publish` (waits for `packet:2`) | `publish` | 4400 | 300 |

`minMs` = 4700.

### `flow-order-emails.json` steps[4]

`open` changes from `api` to `null`. The step does not set `camera`, so the camera becomes `"all"`. The region changes from `api` to the whole scene, so there is a `camera` action with no targets. T0 = T1 = 800.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | none | 0 | 800 |
| `open` | `api` | 0 | 800 |
| `set:api` (no path ends at `api`) | `api` | 800 | 800 |
| `focus` | `api`, `queue`, `web` | 800 | 800 |
| `callout:0` | `api` | 800 | 300 |
| `packet:0` | `api`, `queue` | 800 | 1200 |
| `set:queue` (waits for `packet:0`) | `queue` | 2000 | 300 |
| `packet:1` (its own group) | `api`, `web` | 2000 | 1200 |

`minMs` = 3200.

### `flow-two-databases.json` steps[2]

There is no camera change, no `open` and no scene, so T0 = 0. There are `appear` actions, so T1 = 800. Step 1 had a focus.

| id | targets | start | duration |
|---|---|---|---|
| `appear:replica` | `replica` | 0 | 800 |
| `appear:primary->replica` | `primary->replica` | 0 | 800 |
| `set:primary` (the path starts at `primary`) | `primary` | 0 | 800 |
| `focus` | none | 0 | 800 |
| `packet:0` | `primary`, `replica` | 800 | 1200 |
| `pulse:replica` (waits for `packet:0`) | `replica` | 2000 | 300 |

`minMs` = 2300. `reports->replica` is hidden itself, so it gets no action.

### `sequence-login.json` steps[3]

T0 = T1 = 0. The cursor moves from `expired` to `newpair`. Step 2 had no focus.

| id | targets | start | duration |
|---|---|---|---|
| `set:api` | `api` | 0 | 800 |
| `focus` | `refresh`, `check`, `rotate`, `newpair` | 0 | 800 |
| `message:refresh` | `refresh` | 0 | 500 |
| `message:check` | `check` | 500 | 500 |
| `message:rotate` | `rotate` | 1000 | 500 |
| `message:newpair` | `newpair` | 1500 | 500 |

`minMs` = 2000. One answer.

### `table-order-status.json` steps[1]

T0 = 0. Step 0 had a focus. `addColumn` carries the four filled cells. The marks that the operations set are not `mark` entries, so they have no action.

| id | targets | start | duration |
|---|---|---|---|
| `focus` | none | 0 | 800 |
| `addColumn:orders.status` | `orders.status` | 0 | 800 |
| `delete:orders#r4` | `orders#r4` | 0 | 800 |

`minMs` = 800. **Two answers for the order.** The table kinds share one row of the 3.8 table. If that row counts as one kind, the order of `apply` decides, as above. If each name in the row counts as its own kind, `delete:orders#r4` comes before `addColumn:orders.status` (finding 4).

### `deck-catalog-cache.json` scene 2 steps[2] (flat index 5)

This is not the first step of its scene, so T0 = T1 = 0. The step before it had a focus. `catalog->db` is an edge, so its `set` never waits.

| id | targets | start | duration |
|---|---|---|---|
| `set:catalog->db` | `catalog->db` | 0 | 800 |
| `focus` | none | 0 | 800 |
| `callout:0` | `admin->cache` | 0 | 300 |
| `packet:0` | `admin`, `db` | 0 | 1200 |
| `packet:1` (`with: previous`) | `admin`, `cache` | 0 | 1200 |
| `set:cache` (waits for `packet:1`) | `cache` | 1200 | 300 |
| `set:db` (waits for `packet:0`) | `db` | 1200 | 300 |

`minMs` = 1500. One answer.

### Frame facts

**`flow-order-emails.json` `seek(3, 7100)`.** R = 4700, P0 = 800, P1 = 4400. Repeat 1 starts at S1 = 6200, and each repeat cycle lasts 5100, so repeat 2 starts at 11300. In repeat 1, `packet:0` flies from 6200 to 7400, `packet:1` from 7400 to 8600 and `packet:2` from 8600 to 9800.

- Previous step: nothing momentary of steps[2] is left. Its packet vanished at 0, and its dimming of everything except `api`, `db` and `api->db` ended with the `focus` action at 1600. Its lasting badge "+1 row" on `db` is still drawn, probably outside the picture, since the camera fills the picture with `api`. `api` keeps the status `active` from steps[1].
- Packets: `packet:0` of repeat 1 is 900 / 1200 = 75 % of the way through its time on `handler`→`validate`. Its place on the edge depends on an easing curve that 0.4 does not give. `packet:1` and `packet:2` of repeat 1 have not started. **Not decided:** whether the packets of the run, which arrived at `save` at 3200 and at `publish` at 4400, are still drawn there (finding 2).
- Changes: all are applied. `api` is open, with its frame and the four inner nodes and three inner edges drawn. The camera fits `api`. Nothing is dimmed. The pulse ring on `publish` started at 4400. **Not decided:** where the ring is in its 1.2 s cycle, and whether it keeps moving while `seek` holds the frame (finding 1).

**`flow-two-databases.json` `seek(2, 900)`.**

- Previous step: nothing of steps[1] is left. Its title "Reports slow down checkout" faded out from 0 to 300. Its packet vanished at 0. Its dimming ended at 800.
- Packets: `packet:0` is (900 − 800) / 1200 ≈ 8 % of the way through its time on `primary`→`replica`. Its place on the edge depends on the missing curve.
- Changes: `replica` and `primary->replica` have fully appeared, at 800. `set:primary` is complete, so the busy dots and the badge "slow" are gone. `pulse:replica` has not started; it starts at 2000.

**`flow-order-emails.json` `seek(5, 100)`.**

- Previous step: the packets of steps[4] vanished at 0. Its callout "Checkout does not wait for the email" is a third of the way through its 300 ms fade-out. Its dimming is still fully drawn, because the `focus` action of steps[5] starts at 800. `api`, `queue`, `web`, `web->api` and `api->queue` are bright. The group `backend` draws its frame bright, since it holds bright nodes. Everything else is at 35 %. The lasting values of steps[4] are all still in place: the badge "1 waiting" on `queue` is cleared only at 800, `api` stays `ok` until 800, and `mailer` stays `idle` until 2000.
- Packets: none. `packet:0` of steps[5] starts at 800.
- Changes: only the `camera` action is running. It is at 12.5 % of its time, on its way from the whole scene to `queue`, `mailer` and `provider`. The view at that moment depends on the missing curve. The title "In the background" has not appeared yet; it starts at 800.

### Where 0.4 still gives more than one answer

1. Whether a packet is drawn before its start and after it arrives (finding 2). Hit: `seek(3, 7100)`.
2. The phase of pulse rings and busy dots, and whether they are on the clock (finding 1). Hit: `seek(3, 7100)`.
3. The easing curve of packets and the camera, and whether a multi-edge packet eases once over its whole path or once per edge (finding 2). This affects every frame inside a flight or a camera move, and all three moments above.
4. The order of tied table kinds (finding 4). Hit: `table-order-status.json` steps[1].
5. Not one of the six steps, but close to them: a step that opens a node and names a hidden inner object in `show`, where `minMs` can differ by 800 (finding 4). Also the first step of a scene that follows another scene (finding 6). For example, `deck-catalog-cache.json` flat step 3 is either `scene` (0, 800), `packet:0` (800, 2400) and `set:cache` (3200, 300) with `minMs` = 3500, or something that starts from the pipeline's state.

## 3. Mechanical check of the examples against 0.4

I wrote a checker for SPEC 0.4: `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/e6035363-08b8-4ea0-a152-230b9bf51e4c/scratchpad/check04.py`. It is temporary. It checks:

- unknown and missing fields on decks, scenes, nodes, `inside`, edges, groups, participants, messages, lanes, stages, tables, columns, rows, steps, packets, callouts, `apply` entries, inserted rows, added columns and `ref` entries;
- for each template, which step fields it allows;
- ids: the id pattern, uniqueness across all levels of `inside`, derived edge ids, explicit ids on parallel edges, self edges, both ends of an edge on its own level, `group` on the same level, depth of `inside`, at least one inner node, `hidden` only on the five types that may have it;
- 3.3 order inside a step;
- 3.6 existence: rows from their `insert` on, columns and cells from their `addColumn` on;
- 3.6 visibility for `focus`, `pulse`, `callout`, `camera`, **`open`** and `send`, after the step's lasting fields, using 3.5. That covers hidden flags, groups, both ends of an edge, the sequence cursor, hidden tables, and, for inner objects, the node and every node around it open at that step. Deleted rows and removed columns count as visible;
- `show` and `hide`: target types, the same id in both, `show` of an object that is not hidden (warning), and `show` with a hidden container or end;
- `set` patch keys for each object type from the 3.4 table, status values for each type, `null`;
- `mark` values, and any mark other than `removed` on a deleted row or a removed column;
- `open`: a node with `inside`, or `null`. The camera reset when `open` changes is applied before the checks that follow;
- packets: at least two nodes, all of one level, visible, not the same node twice in a row, a visible edge in either direction for every pair, `tone`, and `with` (only `"previous"`, not on the first packet);
- sequence and pipeline cursors, and lanes: every stage names a lane exactly when `lanes` is present;
- `apply`: exactly one operation per entry, `cells` only with `update`, `fill` only with `addColumn`, inserting an existing row, updating or deleting a missing or deleted row, a row inserted and updated in one step, a cell updated twice in one step, columns that are missing or removed, `change` inside `insert` or `addColumn`;
- every hard and recommended limit of 3.9. Rows and columns are counted with later inserts and additions, and nodes per level and over all levels. Text lengths cover cell values and `data` values as text;
- deck rules: `version` and `title` on the deck, an `id` on every scene, unique scene ids, `version` left out inside a deck, 1 to 20 scenes, 2 to 10 steps inside a deck.

I tested the checker with 30 seeded faults (script `mut04.py` in the same folder). Among them were `open` on a hidden node, `open` on a node without `inside`, a focus on an inner node of a closed node, a packet across levels, a packet between inner nodes after the node closed, a camera on an inner node of a closed node, a column before its `addColumn`, `"none"` on a deleted row, a callout on a message after the cursor, `sublabel` on a participant, `busy` on an edge, `hidden` on a message, `change` inside `insert`, a row inserted and updated in one step, depth 3, a stage without a lane, the same id in `show` and `hide`, and nine packets. It reports every one.

**Result: no violations and no warnings in any of the six files.**

The checker does not decide everything. These hits are in the files but are findings about the spec:

| File | Where | What |
|---|---|---|
| `flow-order-emails.json` | `nodes[7]` `provider` (external, added) | Drawn solid or dashed depending on which bullet of section 13 the builder follows (finding 8) |
| `deck-catalog-cache.json` | `scenes[1].steps[1].set["catalog->db"]` | The off slash and the label "SELECT" both sit at the midpoint (finding 10) |
| `sequence-login.json` | `steps[4].pulse` (`ok`, a message) | A pulse on a line has no look (finding 10) |
| `table-order-status.json` | `steps[1]`, `steps[2]` | The added column, the deleted row and the changed cells draw outlines on shared lines (finding 9) |
| `reviews/V0-trial-scene.json` | top level | Still uses `"board"`, so it fails 0.4. It is not a fixture |

## 4. Point 5: the twelve pairs of round 3 finding 10

| # | Pair | Kept apart in 0.4? |
|---|---|---|
| 1 | Active and added | yes: an accent dot at the top-left against a solid accent outline with a plus |
| 2 | Active and changed | yes: a dot against a dashed accent outline with a tilde |
| 3 | Selected and active, selected and changed | yes: selection is outside the body, the status is a glyph, the mark is the outline |
| 4 | Busy and changed, busy and added | yes: three dots at the top-left, which stay still with reduced motion |
| 5 | Off and removed | yes: slash, no fill and a middle-tone label, against a dashed middle-tone outline, a minus and a struck label |
| 6 | Dimmed | yes for bodies, by 35 % opacity. Section 8 still says "a dimmed `null`", and "nothing else changes opacity" ignores the fades of 3.8 (finding 8) |
| 7 | External and the dashed states | **no.** The silhouettes bullet says the external cloud is solid, but the Kinds bullet still says "a dashed cloud (external)" (finding 8) |
| 8 | Error and badge | yes: a cross on a disc at the top-left and a hatch, against a pill at the top-right |
| 9 | Edges and messages | partly. Style, mark and status no longer share the line pattern. But the label, the status glyph, the tilde and the callout all sit at the midpoint, an unlabelled line has no place for its tilde or minus, and selection, hover, pulse and pointing have no look on a line (finding 10) |
| 10 | Packets with reduced motion | yes: shape, tone and label at the end of the path |
| 11 | Pulse and pointing | yes: an ink ring against an accent halo with a pointer glyph |
| 12 | A `null` cell and a dimmed text "null" | yes in section 13: italic in the middle tone against 35 %. Section 8 still contradicts it (finding 8) |

New collisions the rules create: rows, columns and cells draw outlines on lines they share, and selection drawn "outside" a cell covers its neighbours (finding 9). On lines, labels and glyphs collide at the midpoint (finding 10). On nodes, three corners are taken, so the kind glyph and the sign that a node can be opened have no place left. On an open node the status glyph competes with the frame title. The pipeline token has no fixed place on its stage (finding 14). I found none on groups, lanes or tables as frames.

## 5. Findings

Totals: 0 BLOCKING, 11 SHOULD, 4 NIT.

Point 4 of the brief, reading 3.8, 5, 10, 11 and 12 together, is in findings 1 to 6, 11, 12, 13 and 15. Point 5 is in findings 8, 9, 10 and 14. Finding 7 is about `visuals/PLAN.md`.

None is BLOCKING. A builder can proceed on each of them. But findings 1, 3, 5 and 8 are places where 0.4 contradicts itself in what V1 is building now, so each one will be built one way or the other until it is fixed.

### 1. SHOULD: pulse rings and busy dots move, but run on no clock (3.4, 3.8, 11, 13)

Where: 3.4, row `pulse` ("for as long as the step is shown"); 3.8, the first paragraph and the `pulse` duration of 300 ms; section 11, "The library's clock … and nothing else" and `seek` ("nothing moves until the next `seek`"); section 13, "A pulse is … once every 1.2 s" and "busy, three dots that move only with full motion".

What:

- 3.8 makes the picture at t a pure function of the scene, N and t, and `seek` promises that nothing moves. But the pulse ring repeats every 1.2 s and the busy dots move, and the clock paragraph lists only actions, repeats and the cross-fade, "and nothing else".
- A builder who follows section 11 runs both in real time. Then a frame the core holds with `seek` keeps beating, screenshots taken by `seek` differ from run to run, and the ring on `publish` at `seek(3, 7100)` has no defined phase.
- A builder who follows 3.8 puts them on step time, against the letter of section 11.
- 3.8 also does not say what the 300 ms of a `pulse` action are, when the ring then lasts for the whole step.

Proposed wording. Add to 3.8 after "Repeats":

> - **Loops.** A pulse ring is drawn from the start of its `pulse` action until the step ends. It grows from the body and fades over 1200 ms, and it starts again every 1200 ms counted from the start of the action. The 300 ms of the action are the fade-in of its first round. The three dots of `busy` cycle every 1200 ms counted from 0 of the current step. Loops are part of the picture at t: they follow the library's clock and stop with it. With reduced motion the ring is drawn still at its full size and the dots stand still.

In section 11, replace "moves the actions of the current step, its repeats and the cross-fade between scenes, and nothing else" with "moves the actions of the current step, its repeats, the loops of 3.8 and the cross-fade between scenes, and nothing else".

### 2. SHOULD: 3.8 does not say when a packet is drawn or where it is at time t (3.8, 5, 13)

Where: 3.8, the packet bullets and "Repeats"; section 5, "Packets"; section 13, "Packets … ease in and out".

What:

- 3.8 gives the start and the duration of a packet. It does not say whether the packet is drawn before its start, waiting at its first node, or after it arrives, sitting at its last node until the step ends.
- "Between repeats no packet is drawn" covers only the gap between two repeats.
- Section 13 says packets "ease in and out" but does not name the curve, and does not say whether a packet with three nodes eases once over its whole path or once for each edge. The second reading makes it stop at the middle node, which section 5 forbids ("without stopping"), but the first is not written down either.
- So at `seek(3, 7100)` the packets of the run may or may not still sit at `save` and `publish`. The place of `packet:0` at 75 % of its time, and of the camera at `seek(5, 100)`, also has no single answer.

Proposed wording. Add to 3.8 after the packet bullets:

> - A packet is drawn only from its start to its end. It is not drawn before it starts, and it vanishes when it arrives. At time t it is at the fraction e(u) of the length of its whole path, where u = (t − start) / duration and e is the curve `cubic-bezier(0.42, 0, 0.58, 1)`. It does not slow down at the nodes it passes. The `camera` action and the change of the frame in the `open` action follow the same curve. Fades are linear.

### 3. SHOULD: the `open` row says the frame grows, which contradicts section 5 (3.8, 5)

Where: 3.8, kinds table, row `open` ("its frame grows during the first half of the action … When it closes, the reverse"); section 5, "Drill-down", bullets 3 and 4.

What:

- Section 5 says a node with `inside` takes the place of an ordinary node, sized for its own label and sublabel. Its inner flow is scaled down into that place, and opening moves nothing outside the node. The node looks bigger only because the camera fills the picture with it.
- 3.8 says the frame grows. A builder of 3.8 grows the frame past the node's place, so it covers its neighbours or makes them move. A builder of section 5 keeps the size and changes the body into a frame. V1 builds this now, and the unit test "a step that sets `open` and `camera` together" will pass for both readings.

Proposed wording. Replace the last two sentences of the `open` row with:

> When a node opens, its body turns into its frame in the same place and at the same size during the first half of the action, and its label moves to the frame title. During the second half its inner objects fade in. When a node closes, its inner objects fade out during the first half and the frame turns back into the body during the second. Any growth on screen comes from the `camera` action.

### 4. SHOULD: three cases where the list of actions is still not unique (3.8)

Where: 3.8, kinds table, rows `appear` and `open`; the `targets` paragraph; the sentence on ties.

What:

- **An inner object in `show` at the step that opens its node.** The object is hidden and named in `show`, and its visibility changes, so the `appear` row gives it `appear:x`. The `open` row says the `open` action carries it. With an `appear` action, T1 = T0 + 800, so every packet of the step starts 800 later and `minMs` grows by 800. The V1 unit tests "a hidden inner node" and "a step that sets `open` and `camera` together" will hit this.
- **More than one node opens or closes.** `targets` of `open` is "the node that opens or closes". With `inside` at depth 2, going from an inner node to `null` closes two nodes. Going from one node with `inside` to a sibling closes one node and opens another. Neither the targets nor the animation of such a step is given.
- **Ties.** The table kinds share one row of the table, and so do `appear` and `disappear`. `table-order-status.json` steps[1] can then be listed as [`focus`, `addColumn:orders.status`, `delete:orders#r4`] or as [`focus`, `delete:orders#r4`, `addColumn:orders.status`]. Some targets are not named in the step at all: an edge that appears because of its end, a message, an inner object. These have no place in "the order their targets are named in the step".

Proposed wording.

- In the row `appear`, `disappear`, add:

  > An object that becomes visible or not because the open node changes has no `appear` or `disappear`, even when the step names it in `show` or `hide`: the `open` action carries it.

- In the row `open`, add:

  > Nodes that close and nodes that open in one step do so together, within the one action.

- In the `targets` paragraph, replace "the node that opens or closes for `open`" with:

  > the nodes that close, innermost first, then the nodes that open, outermost first, for `open`

- Replace the sentence on ties with:

  > Actions with the same start are listed by kind in this order: `appear`, `disappear`, `set`, `mark`, `focus`, `pulse`, `callout`, `title`, `camera`, `open`, `packet`, `message`, `token`, the table kinds as one kind, `scene`. Within one kind, actions whose target the step names come first, in the order the step names them, which for the table kinds is the order of `apply`. The rest follow in the order of the scene.

### 5. SHOULD: calls that "do nothing" also "start the clock" (11, 12)

Where: section 11, the clock bullets ("`resume()`, `setStep()`, `next()` and `prev()` start it"); the `setStep` bullets ("`setStep(viz.step)` does nothing else … does not restart or cut short a running animation"); the row `next()`, `prev()` ("At the ends they do nothing"); `seek` ("`ms` is any number from 0 up"); section 12, `goTo`.

What:

- After `pause()`, a `goTo` to the current step, which the core's timeline issues when the viewer seeks back onto the same beat, resumes the animation by one bullet and does nothing by the other. The same holds for `next()` at the last step.
- Section 12 gives `goTo` the rate `max(1, minMs / 900)`. It does not say how that combines with `setRate`. If the rate replaces `setRate`, a core that set the rate to 2 loses it for the run. If the two multiply, `setRate(0.5)` makes the run longer than 900 ms.
- `seek` with a negative or non-finite `ms` is not covered.

Proposed wording.

- Replace the first clock bullet with:

  > - `pause()` and `seek()` stop the clock and set `paused` to `true`. `resume()`, and a `setStep()`, `next()` or `prev()` that changes the step, start it and set `paused` to `false`. `setStep(viz.step)`, and `next()` or `prev()` at an end, leave the clock and `paused` as they are. `paused` is `false` after `createViz`.

- In `seek`, replace "`ms` is any number from 0 up" with:

  > `ms` is a finite number of at least 0, otherwise `seek` throws `RangeError` and changes nothing

- In section 12, replace "plays at the rate `max(1, minMs / 900)`" with:

  > plays at the rate `max(r, minMs / 900)`, where r is the rate set by `setRate`

  And replace "the repeats after it play at rate 1" with "the repeats after it play at rate r".

### 6. SHOULD: the first step of a scene in a deck has no defined start (3.8, 9, 11)

Where: 3.8, first paragraph ("it starts from the state of step N−1"); kinds rows `focus` ("between step N−1 and N"), `camera`, `open`, `scene`; 3.3 "What is new at a step"; section 9; section 11 `setStep` ("starting from the state of step `n − 1`").

What:

- For the first step of a scene that follows another scene, flat step N−1 is the last step of the other scene. That can be another template: `deck-catalog-cache.json` flat step 3 follows a pipeline.
- 3.3 compares a step with step −1 of its own scene, but 3.8 and section 11 do not say so. So a builder can do one of three things. They can cross-fade into step −1 of the new scene and then play the actions from T0 = 800. They can cross-fade into the end state of step N. Or they can compute `focus`, `camera` and `open` against the other scene.
- Also undefined: what `seek(3, 400)` of that deck draws, and whether "What leaves" applies across the cut.

Proposed wording. Add to 3.8 after the first paragraph:

> For the first step of a scene, step N−1 means step −1 of that scene, both for the frame and for deciding which actions the step has. When that step follows another scene of a deck, its `scene` action cross-fades from 0 to 800. It goes from the picture of the previous flat step, whose momentary fields leave as "What leaves" says, to step −1 of the new scene. The other actions then run from T0 = 800. Example: `deck-catalog-cache.json` flat step 3 is `scene` (0, 800), `packet:0` (800, 2400), `set:cache` (3200, 300), with `minMs` 3500.

In section 11, `setStep`, replace "starting from the state of step `n − 1`" with "starting from the state of step `n − 1` as 3.8 defines it for the first step of a scene".

### 7. SHOULD: no stage builds the timeline hooks any more (visuals/PLAN.md section 7)

Where: `visuals/PLAN.md` V1 and V2. Version 3 of V2 had "Hooks for the core's timeline: the list of actions of every step with default times, retiming of actions, frame-by-frame driving". `visuals/STATUS.md` "For the core" promises "`mounted.viz` gives … the list of actions of every step with their times, `seek(step, ms)` …, `retime` …, `pause` and `resume`".

What:

- Moving camera and drill-down into V1 answered round 3 finding 11. That part works.
- But the hooks bullet left V2 and was not added to V1. V1 builds the engine ("a frame at any moment is computable"). No stage now builds or tests the public API on top of it: `viz.steps` with `actions` and `minMs`, `listSteps`, `seek`, `retime`, `pause`, `resume`, `setRate`, the 900 ms rate of `goTo` and `fullLength`.
- The V2 done line uses only `mount`, `goTo` and `destroy`. So "ready to embed" can be announced without what `visuals/STATUS.md` promises the core.

Proposed wording. In V1, after the engine bullet, add:

> - The playback API of `visuals/SPEC.md` section 11 on the library's clock: `viz.steps` with `actions` and `minMs`, `listSteps`, `setStep`, `next`, `prev`, `seek`, `pause`, `resume`, `setRate` and `retime`. Unit tests compare `listSteps` with the hand-computed schedules of `visuals/reviews/V0-round-4.md` section 2.

In V2, after the `mount` bullet, add:

> - `goTo` with the rate of `visuals/SPEC.md` section 12 and `fullLength`, and `validateVisual` running in Node 22 without a DOM.

Extend the V2 done line with:

> and a page that drives an example only through `seek` from its own clock draws the same frames as the library's own playback.

### 8. SHOULD: section 13 still contradicts itself and section 8 (13, 8)

Where: section 13, bullet "Kinds are recognisable without reading" ("a dashed cloud (external)"); the body bullet "silhouettes are drawn with a solid line, the external cloud included. Dashes on a body always mean a mark"; the focus bullet "Nothing else changes opacity"; section 8, "A `null` cell is drawn as a dimmed `null`".

What:

- V1 builds every node kind now. Pair 7 of round 3 depends on which of the two bullets the builder reads. Hit: `provider` in `flow-order-emails.json`, which is external and added.
- Section 8 still uses "dimmed", the word 3.4 and section 13 use for focus at 35 %. That brings back pair 12.
- "Nothing else changes opacity" is false while the fades of 3.8 run: appear, disappear, callouts, title, the cross-fade and the reduced-motion fades.

Proposed wording.

- In section 13, Kinds: "a cloud (external)".
- In section 8: "A `null` cell is drawn as an italic `null` in the middle tone (section 13)."
- In section 13, focus bullet: "focus dims a whole object, signs included, to 35 % opacity. Once a step has settled, nothing else changes opacity; the fades of 3.8 change it only while they run."

### 9. SHOULD: marks on rows, columns and cells draw on lines they share (8, 13)

Where: section 8, "Which mark a cell is drawn with"; section 13, "the body outline carries the mark … The mark glyph … sits on the bottom-left corner", and "selection is drawn outside the body … 4 px out".

What:

- Rows, columns and cells touch each other, so their outlines share lines. In `table-order-status.json` steps[1], the added column `status` (a solid accent outline) crosses the deleted row r4 (a dashed middle-tone outline) at cell `orders#r4.status`. In steps[2], the changed cells `orders#r1.status` and `orders#r3.status` (dashed accent) have their left and right sides on the column's solid accent outline. One line cannot be both.
- Section 8 says a cell is "drawn with" its row's or its column's mark. One builder will draw an outline and a glyph on every such cell: four minus signs on r4, five plus signs down `status`. Another builder will draw one per row or column.
- Selection, hover and keyboard focus drawn 4 to 8 px outside a cell or a row cover the cells next to it.
- Apply order allows a row to be updated and then deleted in one step. The cell then shows its old value struck through next to a new value that is also struck through as removed.

Proposed wording. Add to section 13 after the body bullets:

> - **Tables.** A row's mark is a bar on the left edge of the row, in the mark's line style and colour, with the mark glyph in the bar. A column's mark is the same bar along the top of its header. Only a cell with a mark of its own draws an outline, inset 2 px inside the cell, with a small glyph in its bottom-left corner. A cell drawn with its row's or its column's mark draws nothing of its own, except that the value of a removed cell is struck through and in the middle tone. Selection, hover, keyboard focus and pointing on a row, a column or a cell are drawn inset, inside the object.

Add to the `update` bullet of section 8: "A row may not be updated and deleted at the same step."

### 10. SHOULD: on edges and messages, three signs share one spot and four states have no look (13, 3.4)

Where: section 13, "Edges and messages"; 3.4, "A callout on an edge or message sits at its label or its midpoint"; section 13, "Text is never cut, never overlaps"; the body bullet on selection, hover, pulse and pointing.

What:

- The label of a line normally sits at its midpoint. The status glyph also sits "at the midpoint", the tilde of `changed` sits "at the label", and the minus of `removed` has no place given.
- An unlabelled line has no place for its tilde or minus. Examples: `customer->web` in `flow-order-emails.json`, `shop->catalog` in `deck-catalog-cache.json`.
- Hit: `catalog->db` set `off` in `deck-catalog-cache.json` scenes[1].steps[1]. The slash and the label "SELECT" collide.
- Selection (brackets and a ring 4 px out), hover, the pulse ring and the pointing halo are defined for a body only. A line gets only keyboard focus. Hit: `sequence-login.json` steps[4] pulses the message `ok`.

Proposed wording. Add to the "Edges and messages" bullet:

> The label sits beside the line at its midpoint. The status glyph sits on the line at the midpoint, and the label moves aside to make room for it. The mark glyph sits just before the label. On a line with no label it sits on the line, a quarter of the way from `from`. Selection on a line is an accent halo along it with a short bracket across each end. Hover is a middle-tone halo in the same place. Keyboard focus is an ink halo twice as wide. The agent's pointing is an accent halo outside these, with the pointer glyph at the midpoint. A pulse is an ink halo that grows from the line and fades, as for a body. A callout on a line sits at its label, or at its midpoint when it has none.

### 11. SHOULD: the viewer's view leaves the camera and the relations to the builder (5, 10, 11)

Where: section 5, bullet "The viewer"; section 10, "The view" and "Relations" ("Only objects visible at the current step are listed"); section 11, `setStep` ("If something else is on screen, that state is drawn first, at once"; "moves the camera to the step's value"), the clock paragraph ("the camera reset of `setStep` … run in real time"), and `seek` ("the `camera` action no longer moves it until the next step change").

What:

- **Opening in the view.** By section 5 the inner flow is drawn inside the place of an ordinary node. A double-click that opens a node without moving the camera shows an unreadable miniature. Going back one level from a node the step opened leaves the camera on a closed node that fills the picture. Nothing says whether either gesture moves the camera.
- **A step change after the viewer panned.** One reading of the frame at 0: the camera of step n−1 appears at once ("that state is drawn first") and the `camera` action then moves it. The other reading: "the camera reset of `setStep`" moves the camera from the panned view in real time while the `camera` action also runs on the clock. When step n has no `camera` action, the length of the reset is not given.
- **Relations.** Only `openPath` and `contains` follow the view. A viewer opens `api` at `flow-order-emails.json` steps[1] and selects `validate`. Its payload then lists no `receives-from handler`, because by the step state `handler` is not visible, although both are drawn and can be selected.

Proposed wording.

- In section 5, bullet "The viewer", add:

  > Opening a node in the view also moves the view's camera to fit that node. Going back fits the next outer node that is open in the view, or returns to the step's camera when none is left. Both moves take 400 ms of real time.

- In section 11, replace the `setStep` bullet "Every `setStep` …" with:

  > - Every `setStep`, including `setStep(viz.step)`, clears pointing and discards the viewer's pan, zoom, opened nodes and any `fit`. On a change of step this happens at once, so the frame at 0 uses the camera of the state it starts from. `setStep(viz.step)` moves the camera from the view back to the step's value over 400 ms of real time.

- In section 10, "The view", replace "`openPath` and the relation `contains` of an open node follow the view" with:

  > `openPath` and the relations follow the view, so a relation is listed when its target is drawn

### 12. NIT: with reduced motion, still packets would blink with the repeats (3.8, 11)

Where: 3.8, "Repeats" and "With reduced motion"; section 11, `seek`.

What:

- With reduced motion a packet is drawn still at the end of its path. "Between repeats no packet is drawn", so the still packets of `flow-order-emails.json` steps[3] would vanish and come back every 5.1 s. That is motion, under reduced motion.
- The spec does not say whether `seek` draws the reduced picture when motion is reduced.

Proposed wording. Add to "With reduced motion":

> Packets do not repeat. Each still packet is drawn from its fade on until the step ends. `seek` and `setStep` draw the reduced picture while motion is reduced. `viz.steps` and `minMs` always describe full motion.

### 13. NIT: `onSelect` after a gesture that only drops objects (12, 10, 5)

Where: section 12, `onSelect` ("`element` describes the object the gesture added"); section 10, "The view"; section 5, the back control and the double-click on empty space.

What:

- A selection of `publish` and `db` at `flow-order-emails.json` steps[3] shows the problem. The back control in the frame title closes `api` in the view and drops `publish`. The selection changed and is not empty, and `interact` fired with kind `open`, so `onSelect` is due. But the gesture added nothing, so there is no `element` to give.
- It is not said whether a double-click on empty space also clears the selection, as a click on empty space does.

Proposed wording.

- In section 12, add: "When the gesture added nothing, `element` is the first object of the remaining selection in Tab order."
- In section 10, Gestures, add: "A double-click on empty space is one gesture: it goes back one level and keeps the selection, apart from the ids that stop being drawn."

### 14. NIT: the kind glyph, the sign of a node that can be opened, and the pipeline token have no place (13, 5, 7)

Where: section 13, "Kinds are recognisable without reading" ("plus a small glyph for the exact kind"); section 5, "drawn as an ordinary node with a sign that it can be opened"; section 7, "The item token sits on the cursor stage"; section 13, the corner rules.

What:

- Three corners of a body are taken: status at the top-left, badge at the top-right, mark glyph at the bottom-left. The kind glyph and the sign that a node can be opened have no place, and builders will put them where they collide.
- On an open node, the status glyph at the top-left competes with the frame title.
- A token "on" the stage can cover its status dot and its label.

Proposed wording. Add to section 13:

> The kind glyph sits left of the label, inside the body. The sign that a node can be opened sits on the bottom-right corner. On an open node, the status glyph sits before the frame title, the mark glyph after it, and the badge at the right end of the title bar. The pipeline token sits just below the cursor stage, outside its body.

### 15. NIT: messages shown through their participant have no action, and two exports are not named (3.8, 11, 12)

Where: 3.8, row `appear`, `disappear`; section 11, the import line; section 12, `mount` ("throws `VizValidationError`") and `validateVisual`.

What:

- A message that the cursor has passed becomes visible, or stops being visible, when a hidden participant is shown or hidden. The `appear` row covers edges and their end nodes, but not messages and their participants. So such a message pops in at 0 or fades with an action of its own, depending on the build.
- The core needs `VizValidationError` to tell a validation failure from any other error, and needs `validateVisual`. Neither appears in the import line of section 11.

Proposed wording.

- In the row `appear`, `disappear`, replace "and an edge that becomes visible or not because an end node did" with:

  > and an edge or a message that becomes visible or not because an end node or a participant did

- In section 11, replace the import line with:

  > `import { createViz, mount, validateScene, validateVisual, listSteps, VizValidationError } from "./visuals.js";`

VERDICT: accept
