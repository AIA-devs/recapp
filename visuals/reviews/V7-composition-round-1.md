# V7 review, round 1: `visuals/spec/composition.md`

Reviewer: an independent review of the contract, against `visuals/SPEC.md` 0.23, `visuals/spec/code.md`, `visuals/spec/buckets.md` (as a model of form) and `visuals/gen/guidance/general.md`. Only this one round is planned, so every finding gives the exact wording proposed.

## Verdict

**Changes required.** 6 BLOCKING, 15 SHOULD, 10 NIT.

The contract is careful and mostly complete: the four examples pass every rule I could check by hand and with a small checker of my own (ids, what is drawn at each step, ties, focus, limits), all eight worked timings of section 18 are right, and the code and table size estimates of section 13.2 reproduce to the second decimal. What blocks is a handful of places where two readings give two pictures, two times or two validations, one rule that cannot be built consistently with SPEC 3.3, and one example step whose camera cuts the packet and the tie it is about.

Trial scenes are in `visuals/reviews/V7-trial-*.json` (11 files, all of them show a fault). Each is valid JSON in the contract's form and passes the contract's validation unless the finding says otherwise. `V7-trial-retime-tie.json` needs the core's `viz.retime(1, { "packet:0": 1000 })` as well.

The flow estimates in the examples (19.9 × 26.4 and so on) come from the build's layout; I did not re-measure them. I did not run the test suite or screenshots.

---

## BLOCKING

### B1. Section 11.3: what comes in with `open` keeps the derived values of step N−1, so a jump and a play-through end on different pictures

**Place.** Section 11.3, "An object that comes in this way fades in as it looks at the start of the step; …", and its last sentence ("An action whose template gives it only to objects drawn at steps N−1 and N, such as code's `numbers`, has none at such a step.").

**Why.** When the step that opens a code inside also shows a block or marks a line removed (allowed, only a warning), the gutter numbers of step N differ from those of step N−1 in the own state. The lines come in "as they look at the start of the step", that is with the numbers of step N−1, and nothing changes them later: `numbers` has no action at such a step, and the `mark` action carries only the mark. At R the picture still shows the old numbers, while a jump to step N (section 6, "A jump to step N shows every instance in its own state of step N") shows the new ones. That breaks 3.3 and 3.8 ("Without animation the step is drawn as it is at R"). It also leaves open whether a line that the step shows comes in at all, since at the start of the step it has no look.

`V7-trial-open-show-numbers.json`, steps[1]: `open: "hooks"`, `show: ["check"]`, `mark: { "old": "removed" }`. Pane `handler`, `start` 10. Own state at step 0: positions 1, 4, 5, 6 carry 10, 11, 12, 13. At step 1: positions 1 to 3 carry 10 to 12, position 4 (`old`) none, 5 and 6 carry 13 and 14. Actions: `camera` and `open` 0 to 800, `mark:old` 800 to 1600, `minMs` 1600. Played: at 1600 `parse` shows 12, `}` 13, and `old` 11 with a removed mark; `verify` and `log` show either nothing or no number. Jumped: 11, 12, none, 13, 14.

**Proposed wording** (section 11.3, the sentence that starts "An object that comes in this way"):

> An object that comes in this way fades in as it looks at the start of the step, except that whether it is drawn, and every value its template derives, are those of step N: a line that the step shows comes in with the instance, and the gutter numbers of code come in as they are at step N. A row or a column that the step inserts or adds, which has no look before, fades in as it is at step N.

Keep the sentence on `numbers` as it is: with this wording nothing is left for it to carry.

### B2. Section 5: "which actions a step has" reads what is drawn, so an `apply` or a `set` on an object that is not drawn has an action or has none

**Place.** Section 5, "Which rules read which": "Everything else reads what is drawn: … which actions a step has and what they draw (3.8 and the time rules of each template) …".

**Why.** SPEC 3.8 gives `set`, `mark` and the table kinds a source that does not depend on drawing ("A `set` patch", "An `apply` entry (table)"), and 11.3 relies on that: "for an instance that stops being shown, these actions draw nothing", so they exist. Section 5 says the opposite for every action. For `appear` and `disappear` reading what is drawn is right (their source is a change of visibility). For the others the two readings give different action lists and different `minMs`.

`V7-trial-closed-apply.json`, steps[1]: node `db` is closed, the step's only field besides `say` is `apply` (an insert and an update). Reading A, the actions exist and draw nothing: `insert:orders#r3` and `update:orders#r1.status`, 0 to 800, `minMs` 800. Reading B, nothing is drawn so the step has no action: `minMs` 0. A jump to steps[2] (the opening) shows the same in both: `r3` with the mark `added`, `r1.status` = `paid` with the mark `changed`, no struck old value, and playing through from steps[1] agrees. So only the times differ.

The same question arises for a `set` on an object of the other panel while a node is open, and for a code panel's `show` while the panel is not shown (there reading A would also move T1, which would delay the packets of an inner flow).

**Proposed wording** (section 5, replace the sentence "Everything else reads what is drawn: …"):

> Everything else reads what is drawn: the references of 3.6 and every narrowing a template makes of them (section 7), which `appear` and `disappear` actions a step has, and the actions a template gives only to objects drawn at steps N−1 and N, such as code's `numbers`; what every action draws; focus and the camera; and the selection. Every other action comes from its field as its template says, whether or not its target is drawn, and draws nothing while its target is not drawn: an `apply` on a table inside a closed node has its actions, of 800 ms each.

### B3. Section 8: a tie end on a container that is drawn bright only because a part of it is bright is valid under one reading and an error under the other

**Place.** Section 8, "The ends of a tie are bright. When a step has a `focus`, both ends of every tie of that step must be bright by the rules of 3.4; otherwise validation fails".

**Why.** 3.4 has, besides its four rules, "A container that is dimmed by these rules but has a bright part draws its frame and label bright", and the payload gives such a container `emphasis: "focused"`. A tie to a table, a pane, a block or a group ends at the middle of its frame (section 10), which is then drawn bright. "Bright by the rules of 3.4" reads both ways.

`V7-trial-tie-frame-bright.json`, steps[1]: `focus: ["db", "refunds#r3"]`, `tie: [{ "from": "db", "to": "refunds" }]`. By rules 1 to 4, `refunds` is dimmed; it is drawn with a bright frame and label because `refunds#r3` is bright. Reading A: error `Step 1 ties "db" to "refunds", but its focus dims "refunds".` Reading B: valid.

**Proposed wording** (section 8, last bullet):

> **The ends of a tie are bright.** When a step has a `focus`, both ends of every tie of that step must be drawn bright: bright by the four rules of 3.4, or a container whose frame and label are drawn bright because a part of it is bright (3.4), the objects whose `emphasis` in the selection is `"focused"`. Otherwise validation fails (section 15). So `"focus": ["mailer", "provider", "old-send"]` with a tie from `mailer->provider` to `old-send` is valid, the edge being bright by rule 4, and so is `"focus": ["db", "refunds#r3"]` with a tie from `db` to `refunds`.

The row of section 15 ("A tie end dimmed by the step's focus") then reads "dims" in this sense; no change to its message.

### B4. Section 11.6: the start of a tie with reduced motion contradicts SPEC 3.8, and no request covers it

**Place.** Section 11.6, "With reduced motion … A tie fades in at the later of T1 and the latest start among the actions that bring its ends in." SPEC 3.8: "With reduced motion every action is a fade of 200 ms at its start time, except that messages and waiting changes start at T0". R10 makes the changes that wait across a tie waiting changes, but a tie is not one.

**Why.** SPEC wins until it is changed. Under SPEC, a tie fades at its full-motion start; under the contract, earlier. Two times for when an animated `setStep` resolves with reduced motion.

`composition-refund-rows.json` steps[3]: the tie's full-motion start is 2000. Under SPEC 3.8 (with R10) it fades 2000 to 2200 and the run ends at 2200; under section 11.6 it fades 0 to 200 and the run ends at 200, as section 18 says. `V7-trial-mixed-waits.json` steps[1]: 3000 against 1000 (computed in "Times of the mixed step" below).

**Proposed wording**, added to R10:

> In **With reduced motion**, "except that messages and waiting changes start at T0" becomes "except that messages and waiting changes start at T0, and a tie of a composition fades in at the later of T1 and the latest start among the actions that bring its ends in (`visuals/spec/composition.md` section 11.6)".

### B5. Section 11.6, retime: a tie whose start comes from a waiting insert keeps its default start, or follows

**Place.** Section 11.6, Retime: "A change that waits across a tie keeps following its packet unless it is moved itself, as a waiting change does. A tie keeps its default start when the action it followed is moved, as T0 and T1 do."

**Why.** When the core moves the packet, the insert follows it without being moved itself. Is "the action it followed" (the insert) "moved"? Reading A: no, the tie keeps its default start. Reading B: its start changed, so the tie's start follows it. Two times, and under reading A the tie is drawn to a row that is not there yet.

`V7-trial-retime-tie.json` steps[1] (the refund example's steps[3] cut down): default `packet:0` 0 to 1200, `insert:refunds#r3` 1200 to 2000, `tie:0` 2000 to 2300. After `viz.retime(1, { "packet:0": 1000 })`: the packet runs 1000 to 2200 and the insert 2200 to 3000. Reading A: `tie:0` 2000 to 2300, so the tie ends at an empty row for 200 ms and `minMs` is 3000. Reading B: `tie:0` 3000 to 3300, `minMs` 3300.

Ruling: B. A tie is drawn to the row that the packet writes; one that comes before the row is the wrong story, and 3.8's rule that a waiting change follows its packet exists for the same reason.

**Proposed wording** (section 11.6, the Retime bullet):

> **Retime** (section 11 of SPEC). A tie may be moved like any action. A change that waits across a tie keeps following its packet unless it is moved itself, as a waiting change does. A tie whose start comes from the end of such a change keeps following that end unless the tie is moved itself. A tie whose start comes from any other action keeps its default start when that action is moved, as T0 and T1 do.

and in R10, for SPEC section 11 (`retime`): "The exception is a waiting change, which keeps following its packet unless it is moved itself." becomes "The exception is a waiting change, which keeps following its packet unless it is moved itself, and a tie of a composition whose start comes from the end of such a change, which keeps following it in the same way (`visuals/spec/composition.md` section 11.6)."

### B6. Example `composition-refund-rows.json` steps[5]: the camera leaves out the API, so the packet leaves off the picture and the tie's flow end is cut

**Place.** `composition-refund-rows.json` steps[5], `"camera": ["db", "refunds"]`, with `send` from `api`, `focus` and `set` on `api`, and `tie` from `api->db`; section 18, its worked timing.

**Why.** In the `"right"` flow of this example `api` is one layer left of `db` (admin, api, then provider and db). The camera fits the union of the body of `db` and the table, so `api` and most of `api->db` lie outside it. The packet starts at `api` off the picture, against SPEC 13 ("A packet is plainly visible for its whole flight: it is seen to leave its first node"). The tie starts at the label point of `api->db` (section 10), which sits between the two nodes, at or past the edge of the picture. The step's `say` ("The API settles the row") names an object that is not in the picture, against the guidance ("If `say` names a thing, that thing is visible in this step"). The contract has no rule or warning that catches it (S5).

**Proposed change.** In the example, `"camera": ["api", "db", "refunds"]`. In section 18, the row `camera | db, refunds | 0 | 800 | 800` becomes `camera | api, db, refunds | 0 | 800 | 800`, and the first sentence "The camera goes from `"all"` to [db, refunds]" becomes "The camera goes from `"all"` to [api, db, refunds]". Nothing else in that table changes.

---

## SHOULD

### S1. Size: code and table count 2.4 of padding where the runtime leaves 36 px on each side, so a code-and-table composition and every opened frame are underestimated

**Place.** Section 13.2, points 1, 3 and 5 and the sentence "The panels' own estimates each count their padding, so W counts at least the gap of section 10"; R17 ("the picture is 2.4 wider and 2.4 taller than they are"); `code.md` section 7 (the same 2.4).

**Why.** SPEC 3.9 (since 0.20): "The estimate counts everything the runtime puts around the picture, such as its padding". The runtime fits every picture with 36 px on each side of 1280 by 720 (`PICTURE.pad`, used by `runtime/camera.ts`), which the flow estimate counts (`templates/flow/budget.ts`: `2 * PICTURE.pad`): 72/1280 × 110 = 6.2 label sizes wide and 72/720 × 60 = 6.0 tall. Code and table count 2.4. With a flow panel the sum happens to be right in width (the flow brings 6.2, the other panel's 2.4 stands for the gap), but:

- a code-and-table composition counts 4.8 where it needs 2.4 for the gap + 6.2: 3.8 too little in width;
- the height takes the taller panel; when that is the code or table panel it counts 2.4 where it needs 6.0: 3.6 too little;
- a frame of point 5 counts its inside's 2.4 where the camera leaves 6.2 and 6.0.

`V7-trial-code-table-budget.json`: the contract gives code 67.6 + table 39.65 = 107.25, within the budget; the picture the runtime draws is 65.2 + 37.25 + 2.4 + 6.2 = 111.05, so its labels come out at about 10.9 px with no warning.

**Proposed wording**, section 13.2:

> 1. **A code or table panel**, or **the code or table inside** of a node: W_p and H_p, the estimate that its template gives (code: its file, section 7; table: SPEC section 8, request R17) for a scene made of that panel or inside and the scene's steps, without the step title and without the padding that estimate puts around the picture.
> 2. **A flow panel**: the estimate of 3.9 and SPEC section 5 from its layout, for a scene made of that panel and the scene's steps without their titles, of its top level only, laid out for a container 1280 × max(110 − W_o, 30) / 110 px wide and 720 px tall, where W_o is the width of the other panel from point 1 + 2.4; without the padding the flow estimate counts, 6.2 in width and 6.0 in height.
> 3. **The composition**: W = W_1 + W_2 + 2.4 for the gap + 6.2; H = the larger of H_1 and H_2 + 6.0 + T. The 6.2 and the 6.0 are the 36 px the runtime leaves on each side of a picture of 1280 by 720.
> 5. … for `"right"`: W = W_i + 2 × (3.6 + 0.55 × the characters of the longest stub text) + 6.2; H = the larger of H_i and 2.6 × e + 1.2, + 2.5 for the title bar + 6.0 + T; for `"down"`: W = the larger of W_i and 1.2 + the sum …, + 6.2; H = H_i + 2.5 + 2 × 3.9 + 6.0 + T; a node without edges: W = W_i + 6.2, H = H_i + 2.5 + 6.0 + T.

Delete "The panels' own estimates each count their padding, so W counts at least the gap of section 10."

The examples' numbers then become: mailer 49.1 + 13.7 + 2.4 + 6.2 = 71.4 by max(20.2, 20.4) + 6.0 + 2.9 = 29.3 (unchanged); refund 30.7 + 51.1 + 2.4 + 6.2 = 90.4 by 12.1 + 6.0 = 18.1 (unchanged); `db` opened 54.05 + 29.2 + 6.2 = 89.45 by 11.6 + 2.5 + 6.0 = 20.1 (was 85.65 by 16.5); `hooks` opened 64.25 + 31.4 + 6.2 = 101.85 by 17.2 + 2.5 + 6.0 = 25.7 (was 98.05 by 22.1). All four stay within the budget. The table of section 13.2 should list the content sizes (code 49.1 × 20.2, table 30.7 × 11.6, inside 54.05 × 11.6 and 64.25 × 17.2) and these totals.

R17 and `code.md` take the same padding: see the ruling on question 4 and request R21.

### S2. R17: "The layout draws the tables at least this large" points the wrong way

**Place.** R17, last sentence.

**Why.** The budget promises that a scene that passes is drawn with labels of 11 px or more (3.9, section 13). That holds only when the drawn picture is no larger, in label sizes, than the estimate. "At least this large" lets a conforming layout draw tables larger, so a scene at 108 can be drawn at 115. The code template has no such sentence; the flow estimate is its layout.

**Proposed wording** (R17, last sentence): "The layout draws no table, and no picture, larger than this estimate, in label sizes; within it every value has the room the estimate counts, so nothing is cut."

### S3. Section 11.4: code's `numbers` and a `mark` on a line wait across a tie to a pane, so two lines show one number

**Place.** Section 11.4, the two bullets ("every `set`, `mark` and `pulse` on y or on an object inside y"; "every action of y's template whose targets all lie in y or inside y").

**Why.** When y is a pane, `numbers:<pane>` targets y and waits for the packet; `appear` never waits. The block that appears brings its own numbers at T0; the lines below keep their old numbers until the packet arrives.

`V7-trial-numbers-wait.json` steps[1]: `send` queue → mailer, `show: ["retry"]`, tie `mailer` to `mailer-ts`. `appear:retry` 0 to 800, T1 = 800, `packet:0` 800 to 2000, `numbers:mailer-ts` waits: 2000 to 2800, `tie:0` 800 to 1100, `minMs` 2800 (2000 without the wait). Gutter at step 0: 22, 23, 24 (the closing brace); at step 1 the block takes 24 to 27 and the brace 28. From 800 to 2000 the first line of the loop and the closing brace both show 24.

A `mark` on a line or a block that makes it removed changes numbers too, and would then wait while `numbers` (were it not waiting) ran at T0.

**Proposed wording** (section 11.4, the list and the sentence after it):

> - every `set` and `pulse` on y or on an object inside y, at any depth, and every `mark` on such an object of a table; such a change starts at the arrival and lasts 300 ms, as a waiting change does (3.8);
> - every `insert`, `update`, `delete`, `addColumn` and `removeColumn` whose targets all lie in y or inside y; such an action starts at the arrival and keeps its duration.
>
> An action that waits across several ties of the step starts at the earliest of their arrivals. `appear`, `disappear`, code's `numbers` and a `mark` in code never wait across a tie: they change the gutter together, at T0, and T1 depends on `appear`.

### S4. A step that closes a node and changes the other panel loses the animation and the wait, without a warning

**Place.** Section 11.3 with section 11.4 and the warning table of section 15 (the row "A step opens a node that holds another template and names an object of its inside …").

**Why.** When a node closes, the other panel comes back with the `open` action, so its changes have no `insert` or `appear` of their own, and nothing waits across the tie. Section 1 and section 17 promise "the row comes in when the packet arrives"; at a closing step it comes in before the packet leaves. The warning covers only the step that opens.

`V7-trial-close-then-insert.json` steps[2]: `open: null` (from `api`), `send` api → db, `apply` insert `r3`, tie `api->db` to `refunds#r3`. `camera` and `open` 0 to 800, T0 = T1 = 800, `focus` 800 to 1600, `packet:0` 800 to 2000, `tie:0` 800 to 1100 (no action brings `r3` in), `minMs` 2000. The row fades in from 400 to 800 with the panel. The author would expect `insert` 2000 to 2800 and the tie 2800 to 3100.

**Proposed wording** (section 15, warnings, replace the row on opening):

> | A step at which an instance starts being shown names an object of it in `show`, `hide` or `apply`: a step that opens a node that holds another template and changes its inside, or a step that closes a node and changes the other panel | `Step 2 opens "db" and changes what is inside it. Those changes come in with the opening, without their own animation. Open the node in one step and change its inside in the next.` For a closing step: `Step 3 closes "api" and changes "refunds#r3" in panel "data", which comes back with the closing. Those changes come in with it, without their own animation, and they do not wait for a packet. Close the node in one step and change the panel in the next.` |

and in section 17, after the last bullet: "At the step that closes a node, change nothing in the other panel: it comes back with the closing, without animation."

### S5. A camera list that leaves out an end of a tie, or a node of a packet's path, gets no warning

**Place.** Sections 7, 9 and 15.

**Why.** B6 shows it happens in the contract's own example; `V7-trial-camera-cuts-tie.json` steps[1] shows the general case (`camera: ["source"]`, a tie from `mailer` to `wait`, packets between `mailer` and `provider`): valid, and both the tie's flow end and the packets are outside the picture. Section 17 invites it ("`"camera": ["source"]` shows one panel") next to the bullet on ties, and my composition written from section 17 alone did it (steps[2] of `V7-trial-guide-composition.json`). The check is structural, without layout.

**Proposed wording** (section 15, warnings, new row):

> | A camera list that leaves out an end of a tie of the step, or a node of a packet's path. An object is in the camera list when it is listed, is inside a listed object or panel at any depth, or is an edge whose two ends are | `Step 5 ties "api->db" to "refunds#r3.status", but its camera ["db", "refunds"] leaves out "api", so the tie and the packet start outside the picture. Add "api" to "camera", or set "camera" to "all".` |

and in section 17, the bullet on the camera: "`"camera": ["source"]` shows one panel; `"all"` shows both. Keep the ends of every tie and the nodes of every packet inside the camera."

### S6. A tie whose wait does not happen, because no packet's last hop runs along the tied edge, gets no warning, and section 17 does not say which edge

**Place.** Section 11.4 ("Passing x before the end does not count"), section 17 ("tie the edge to the row"), section 15.

**Why.** With a path of two hops, "tie the edge to the row" reads as either edge. My composition from section 17 alone tied the edge the request enters by (`V7-trial-guide-composition.json` steps[1]: path browser → api → db, tie `browser->api` to `users#u2`). The insert then does not wait: it runs 0 to 800, the tie 800 to 1100, and the packet reaches the database at 2400, so the row is there before the request reaches the API. Valid, silent.

**Proposed wording** (section 15, warnings, new row):

> | A tie whose end in a code or table panel, or an object inside it, is changed by the step, while a packet of the step passes the tie's flow end without arriving at it | `Step 1 ties "browser->api" to "users#u2", which the step inserts, but the packet "boris" ends its path along "api->db", so the row comes in at the start of the step. Tie the last edge of the path, or the node where it ends.` |

and in section 17: "Put a packet and the row it writes into one step and tie the last edge of the packet's path, or the node where the path ends, to the row: the row comes in when the packet arrives." The same change in section 1, "A flow beside a table": "tie the last edge of the packet's path to the row".

### S7. Section 11.4: a change under two ties waits for the earliest arrival, not for the tie that names it

**Place.** Section 11.4, "An action that waits across several ties of the step starts at the earliest of their arrivals."

**Why.** A tie to a whole table ("the cache mirrors this table") makes every change in the table wait for its packet, also the row that another tie names with the packet that writes it. `V7-trial-mixed-waits.json` steps[1]: tie 0 joins `api->db` and `refunds#r3` (the packet to the database arrives at 3200), tie 1 joins `cache` and `refunds` (the packet to the cache arrives at 2000). The insert of `r3` starts at 2000, when the copy reaches the cache, not when the statement reaches the database. The wording is clear; the picture tells the wrong story, and the narrower tie is what the author meant for that row.

**Proposed wording** (replace the sentence):

> An action that waits across several ties of the step waits for the tie whose end is nearest to it: the tie whose end is its own target, or else the one whose end holds it most closely. Among ties with that same end it starts at the earliest of their arrivals.

With it, in the trial: `insert:refunds#r3` 3200 to 4000, `tie:0` 4000 to 4300, `minMs` 4300; `update:refunds#r2.status` and `set:refunds` still wait for the cache (2000).

### S8. A callout on an object that a waiting action brings in is drawn before the object

**Place.** Sections 11.1 and 11.4.

**Why.** `callout` starts at T0 everywhere. In a table alone that is when the insert starts too. Across a tie the insert waits, the callout does not: in `V7-trial-mixed-waits.json` steps[1], `callout:0` at `refunds#r3` runs 0 to 300 and points at an empty reserved row until 2000. `pulse` already waits.

**Proposed wording** (section 11.4, after the two bullets): "A `callout` on an object that one of these actions brings into the picture, or on an object inside it, starts with that action and lasts 300 ms."

### S9. Section 2: "All ids of the scene are unique together" does not say whether the row and column ids written in a table count

**Place.** Section 2, Ids; R2.

**Why.** In a table, a row id and a column id are unique only inside their table (SPEC 8), and the example `flow-account-delete-rows.json` has a column `id` in both tables, so it relies on reading A: what must be unique is the id by which steps name the object (`accounts.id`, `orders.id`). A validator that collects every `id` an author writes (reading B) rejects that example and `V7-trial-row-ids.json` (a code line `r2` and a block `status` beside the row `refunds#r2` and the column `refunds.status`).

**Proposed wording** (section 2, Ids, after "All ids of the scene are unique together, panel ids included (3.1).") "These are the ids by which steps and the selection name objects. The id written on a row or a column stays unique only inside its table, as SPEC section 8 says: the row `r3` of `refunds` is the object `refunds#r3`, and a code line may also have the id `r3`." R2: see the table.

### S10. R5: the added paragraph says the flow panel is not shown while a node is open

**Place.** R5, "An object is drawn when it is visible in that state and what holds it is shown: a panel of a composition while no node is open, the inside of a node while the node is open."

**Why.** Read literally, the open node itself and its stubs, which belong to the flow panel, are not drawn while the node is open. Section 5 of the contract says otherwise (its second bullet).

**Proposed wording:** "An object is drawn when it is visible in that state and its picture is shown: a code or table panel of a composition while no node is open; the flow, a panel or the scene's own, as section 5 draws it, the open node and its stubs included; the inside of a node while that node is open."

### S11. Sections 4 and 13.2: the size warnings of the instances' own templates also run, with other numbers

**Place.** Section 4, "its validation …" per instance; section 13.2.

**Why.** Code's own validation warns when its picture is over the budget, so a code panel or a code inside over 110 alone gets code's warning with code's number, and the composition (or the frame) gets the warning of section 13.2 with another number, and the flow panel's own check lays the flow out for the whole container. Two warnings that disagree, or a warning for the panel that the composition's estimate does not repeat.

**Proposed wording** (section 13.2, after the first sentence): "The size warnings of the instances' own templates do not run in a composition or for an inside of another template: this section replaces them."

### S12. `describeElement` (SPEC 0.23) is not addressed, and an element reached through the viewer's view describes as `null`

**Place.** Section 16; SPEC section 12, `describeElement` ("It returns `null` … when the object is not drawn at that step").

**Why.** The contract was written under 0.22. Section 1 sells "zoom into a database and see its rows", and the viewer can do it with a double-click (SPEC section 5) at a step where the node is closed. `onSelect` then reports a row of the inside; the core's server checks it with `describeElement(visual, "accounts#a2", step)`, which returns `null` because the row is not drawn at that step. The gap already exists for inner flows, but the composition makes it the main case.

**Proposed wording.** Section 16, after the bullet on `mount`: "`describeElement` describes the objects of every instance as `onSelect` does, with `template` and `panel` in its payload (section 12)." And request **R20** to SPEC section 12, in the bullet on `describeElement`: "It returns `null` when the visual has no object with that id, or when the object is not drawn at that step." becomes "It returns `null` when the visual has no object with that id, or when the viewer cannot select it at that step even by opening nodes in the view. An object inside a node that is closed at that step is described as the viewer sees it after opening the path to it, with that path in `openPath`."

### S13. Sections 11 and 16: what `validateScene` does with a panel or an inside of a template the build does not draw

**Place.** Section 16 ("A panel or an inside whose template the build does not draw is an error on `data.panels[1].template` …" covers `validateVisual` only); SPEC section 11 ("A scene whose template is defined by the contract but not drawn by this build passes `validateScene` with one warning on `template` … and `createViz` draws a placeholder card for it").

**Why.** Today the build draws only flow, so this decides what every composition does in `validateScene` and `createViz`: a warning and a placeholder, or an error.

**Proposed wording** (section 16, after the `validateVisual` bullet): "`validateScene` passes a scene in which a panel or an inside has a template that the contract defines and this build does not draw, with one warning on that `template` and without a check of the scene's steps, and `createViz` draws a placeholder card for the whole scene, as SPEC section 11 says for such a template." Add the same to R16 (see the table).

### S14. Section 17 leaves out rules that the validator enforces

**Place.** Section 17.

**Why.** Writing from section 17 alone (see "Can a model write it?") I had to guess these; each guess that goes wrong is an error or a silent fault.

**Proposed wording**, added to section 17:

> - A panel id goes only into `camera` and `focus`, and only at a step where no node is open.
> - While a node is closed, nothing inside it is drawn: name its rows or lines in `focus`, `pulse`, `callout`, `camera` and `tie` only at steps where it is open. No step ties anything while a node is open.
> - A tie joins objects that are drawn at that step, at most two ties in a step. A row exists from the step that inserts it.

together with the sentences of S4, S5 and S6.

### S15. `code.md`'s estimate does not count the step title, nor the runtime's padding (question 4)

See the ruling under "The questions the author left open". Request **R21** to `visuals/spec/code.md` section 7, "Size at `"all"`", last bullet: "The width of the picture is the panes, 2.4 apart, + 2.4; its height is the tallest pane + 2.4." becomes "The width of the picture is the panes, 2.4 apart, + 6.2; its height is the tallest pane + 6.0, + the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise. The 6.2 and the 6.0 are the 36 px the runtime leaves on each side of a picture of 1280 by 720." The code examples' numbers grow by 3.8 and 3.6 (+ T); the warning of code section 13 keeps its form.

---

## NIT

- **N1. Header.** "Contract under `visuals/SPEC.md` version 0.22" becomes "version 0.23", and section 20's "the sentence of `visuals/SPEC.md` 0.22 as it stands" becomes "0.23". No quoted sentence changed in 0.23; S12 covers what 0.23 added.
- **N2. Section 6, order of lasting fields.** `open` is a field of the flow template and is listed twice ("the lasting fields of the templates first … then `open`, …"). Write: "the lasting fields that templates add under 3.10 point 4 first (in this version only `apply`), in the place 3.10 point 4 gives them, instance by instance …".
- **N3. Section 10, layer of a tie.** Add packets and mark bars: "below every body, text, glyph, badge, packet and mark bar of both panels". For an object drawn as rows the end point is on the outline, exactly where the row's mark bar is (SPEC 13, Tables; code section 12), so the dot covers the bar of an added row: "the dot sits just outside the outline".
- **N4. Section 11.2, start of a tie.** List `open` among the actions that bring an end in, so a closing step does not depend on T1 and the end of `open` both being 800: "(an `appear`, an `insert`, an `addColumn`, or the `open` action at a step where the end's panel comes back)".
- **N5. Panel ids outside the step.** Say what `fit`, `select` and `point` do with a panel id, and that it stays in `targets`: "`fit` accepts a panel id as `camera` does; `select` and `point` skip it with the reason `"unknown"`. A panel id in `camera` or `focus` stays in the `targets` of the `camera` and `focus` actions."
- **N6. Section 12, payload and text.** (a) "`panel`: the id of the object's panel; an object inside a node is in the panel of that node." (b) The first sentence of the text for a flow scene whose nodes hold other templates: "(flow)", as for any flow. (c) The tied-to line needs a type word for edges, rows and cells, which SPEC section 10 does not define; give them: "for an edge `edge "<label or derived label>"`, for a row `row "<derived label>"`, for a cell `cell "<derived label>"`."
- **N7. Section 10, a tie to a cell.** A tie to `refunds#r3.status` and one to `refunds#r3` draw the same; say so ("The end of a tie to a cell is that of its row; the focus tells them apart").
- **N8. R17, column sublabels.** Column sublabels are types such as `varchar(255)`, which SPEC 13 draws in the monospace font: count "its sublabel, 0.6 × its characters".
- **N9. Section 12, `point` on ids of both sides.** `point(["accounts#a2", "refunds#r3"])` at a step with no node open: opening `db` for the first id hides the second. Say: "`point` opens the path to the first id that needs it and then skips the ids that this hides."
- **N10. Section 15.** Add the row for an empty `tie`: `` `"tie" at step 2 lists no tie.` `` with the hint `` `Leave "tie" out, or add { "from", "to" }.` ``

---

## Requests R1 to R19

| Request | Ruling | Reason, or the wording to take |
|---|---|---|
| R1, section 2 | Take as worded | |
| R2, 3.1 | Take with another wording | "Every object has an id, unique inside its scene. In a scene that uses several templates (`visuals/spec/composition.md`), these ids are unique over all of them, the ids of panels included; the id written on a row or a column stays unique only inside its table, since steps name the row as `orders#r1` and the column as `orders.total` (section 8)." (S9) |
| R3, 3.3 | Take as worded | |
| R4, 3.4 | Take with another wording | As worded, and in the last sentence of **Focus**, "Packets, callouts, the step title and the pipeline item are never dimmed." becomes "Packets, callouts, the step title, the pipeline item and the ties of a composition are never dimmed." Section 8 of the contract cites 3.4 for this; today only R18 says it, in section 13 |
| R5, 3.5 | Take with another wording | The container sentence as worded; the added paragraph as in S10 |
| R6, 3.6 | Take as worded | |
| R7, 3.8 `appear` row | Take as worded | The look of what comes in is fixed in section 11.3 (B1), not here |
| R8, 3.8 `open` row | Take as worded | |
| R9, 3.8 kinds | Take as worded | Consistent with R12 and with 11.2 |
| R10, 3.8 schedule | Take with another wording | As worded, plus the reduced-motion sentence of B4 and the `retime` sentence of B5 |
| R11, 3.10 | Take as worded | With N1 |
| R12, 3.10 point 6 | Take as worded | |
| R13, section 4 | Take as worded | |
| R14, section 5 | Take as worded | Its three bullets match sections 3, 5 and 10 of the contract |
| R15, section 10 | Take with another wording | As worded, plus: "- in a composition, `panel` is the id of the object's panel; an object inside a node is in the panel of that node." and, in **Text**, after the example: "In a composition the first sentence names the templates of the panels in panel order, as in "(flow beside code)"." (the contract changes that sentence, which 3.10 point 10 does not let a template do) |
| R16, section 12 | Take with another wording | As worded, and add to section 11 after "…and `createViz` draws a placeholder card for it": "; so does a scene in which a panel of a composition or the inside of a node has such a template, with the warning on that `template`" (S13). R20 (S12) beside it |
| R17, section 8 | Take with another wording | Constants as worded except: "the picture is 6.2 wider and 6.0 taller than they are, for the 36 px the runtime leaves on each side of 1280 by 720" (S1), "its sublabel, 0.6 × its characters" (N8), and the last sentence of S2 |
| R18, section 13 | Take with another wording | "…They are drawn above lines and the fills of frames and below every body, text, glyph, badge, packet and mark bar, so they never cover text, and they are never dimmed." (N3) |
| R19, section 14 | Take with another wording | As worded, and in the last paragraph "Templates defined outside this file, each in `visuals/spec/<name>.md`: `states`, …, `checklist`." add "; and `composition`, in `visuals/spec/composition.md`, which puts two of them side by side". Today the list names every template file but this one |

**Requests the contract is missing:**

- **R20** to SPEC section 12, `describeElement`: S12.
- **R21** to `visuals/spec/code.md` section 7: S15. Not a request to SPEC, but the composition's section 13.2 reads that estimate and SPEC 3.9 already asks for it.
- Reduced motion and `retime` for ties: added to R10 (B4, B5).

**Sentences of SPEC 0.23 that the contract contradicts and no request covers:**

1. 3.8, **With reduced motion**: the start of a tie (B4).
2. Section 11, `retime`, "The exception is a waiting change …": only once B5's ruling is taken.
3. 3.8, the sources of `set`, `mark` and the table kinds, against section 5's "which actions a step has … reads what is drawn" (B2). Fixed in the contract, no request needed.
4. 3.4, the list of things never dimmed (R4 above).
5. Section 10, **Text**, the first sentence (R15 above).
6. Section 14, the list of template files (R19 above).
7. Section 12, `describeElement` returns `null` for an object the viewer can select through the view (R20).
8. Section 11, `validateScene` and the placeholder card for a template the build does not draw (R16 above).
9. 3.9, "The estimate counts everything the runtime puts around the picture": the 2.4 of code and R17 (S1, S15).

---

## The questions the author left open

### The size estimate for `table` (R17) and its constants

**Ruling: take R17 with the three changes above (runtime padding, monospace sublabels, the bound as an upper bound).** No table layout is built yet (`src/templates/` holds only flow), so there is nothing to measure against; the constants then become the builder's requirement, as code's did. They are consistent with code's (same character widths, glyph, line and padding), and a row of 1.8 against code's 1.5 is right for cells that carry a mark outline inset 2 px and a corner glyph. The constants I checked against the runtime are the title's: one line is 18 + 20 + 14 − 18 = 34 px of 720, 2.83 label sizes, and two lines 54 px, 4.5 (`render/hud-layout.ts`, `TEXT.title`), so 2.9 and 4.5 are right. The rule "at most 60 characters is one line" holds: the title box is 560 px and 60 average characters of 15 px semibold take about 450. I would not count callouts: SPEC places a table's callout at its label and the flow estimate does not count callouts either; if the HUD ever needs room for them, that is a SPEC question for every template. With these changes the four examples keep their numbers apart from the frames (S1).

### That `code.md` does not count the step title

**Ruling: SPEC wins; `code.md` must count it, and the padding with it (R21).** `code.md` was written under 0.19; 0.20 added "The estimate counts everything the runtime puts around the picture, such as its padding and the step title", and the flow estimate has done so since. The composition is right to take every panel "without the step title" and add T once (13.2, points 1 and 4), whatever `code.md` says, so the composition needs no change for this beyond S1. Until R21 is taken, a validator should add T to a code scene alone, because SPEC says so.

### That tie routing is only a soft requirement

**Ruling: keep the route the builder's, as 3.7 says, but make two requirements hard, because they decide which object the reader takes the tie to; keep the rest soft.** 3.7 fixes geometry "where two pictures would tell different stories". A tie whose dot hides under a body, or that runs under the body of another object the step talks about, can be read as tied to that object, which is a different story; whether a tie passes under one unnamed node or two is a matter of taste, which the reviewer judges. Both hard requirements can be built, since a layered flow keeps gaps between its columns and rows that a route can use, and the code and table ends sit on outlines.

**Proposed wording** (section 10, the third bullet under **Ties**):

> - It is drawn above the paper, the fills of frames and every line, and below every body, text, glyph, badge, packet and mark bar of both panels, so it never covers text. Its dots, and the stretch of it within one label size of each dot, are never under a body. It passes under no body of an object that the step names in `focus`, `tie`, `send`, `pulse` or `callout`, other than its own ends at their end points. Beyond that, the route passes under as few bodies as the layout allows.

---

## Can a model write it? Two scenes from section 17 alone

I wrote one composition (a flow beside the `users` table: a sign-up writes a row, then queues an email) and one flow whose `db` node opens to a table (an email change keeps the old address in its own column), from section 17 and the general guidance only, then checked both against the whole contract. The flow scene is valid and draws what it means. The composition is valid and draws two things it does not mean; it is saved as `V7-trial-guide-composition.json`.

Where the short text led me wrong:

1. **Which edge to tie.** "Put a packet and the row it writes into one step and tie the edge to the row." My path had two hops; I tied the edge by which the request enters. Nothing waits, the row is in before the request reaches the API, and nothing warns (S6).
2. **A camera on one panel with a tie.** "`"camera": ["source"]` shows one panel" sits two bullets after the one on ties; I zoomed on the table and tied a cell to the API. The tie runs off the picture, and nothing warns (S5).

Where it made me guess, rightly or not:

3. Whether a panel takes a `label` to name it (the "plus that template's content" made me leave it out: right).
4. Whether `apply` is a step field of a flow scene whose node holds a table ("change what is inside" made me write it: right).
5. Whether rows of a closed node may be named in `focus` (the general guidance says "visible", and the rows are not `hidden`; I did not, but nothing in section 17 says they are not drawn) (S14).
6. How many ties a step may have, and that their ends must be drawn (S14).
7. What "keep both ends in focus" means for an edge end: list the edge, or its two nodes (both work, by rule 4; worth one example in the text).
8. What the step that closes the node may change (I changed nothing; S4).

The flow-with-table scene came out right because section 17 says the two things that matter for it: open in one step and change the inside in the next, and only the open node is drawn. Its limit is the drill-down's own, not the guidance's: a packet cannot fly into an open node, so "the statement arrives" and "the row changes" are two steps.

---

## Narrow scope: what would break scenes written now if it were widened later

Nothing needs widening now. Four shapes should be committed to now, because the natural way to widen them later would change or invalidate scenes written under this version:

1. **Flat step fields** (section 6 and its note). When two templates whose fields share a name are admitted, the obvious fix is a form keyed by panel, `{ "source": { … } }`. If that form replaces the flat one, every composition written now is invalid or ambiguous. Commit in section 6: "Flat fields stay valid in every later version. A later version that admits two templates whose own fields share a name will add a form keyed by panel id for those fields only."
2. **The names `tie` and `panels`** now live beside every template's own fields. A later template with a step field `tie`, or a scene field `panels`, could never be a panel. Reserve them in 3.10 point 4 (with R11): "No template defines a step field named `tie` or a scene field named `panels`."
3. **The order of a tie's ends** "changes only the order of the action's targets", so scenes written now put `from` and `to` in any order. If ties later get a direction or an arrowhead from that order, those scenes gain arbitrary directions. Commit in section 6: "A later version that gives ties a direction will do so with a new field, not with the order of `from` and `to`."
4. **The other panel is not drawn while a node is open** (section 5; section 19 lists the alternative for later). Scenes written now are shaped by it: no ties while a node is open, `"all"` fits the frame, the frame estimate of 13.2 point 5. If a later version draws the other panel by default, those scenes still validate but are drawn differently, with a different camera and budget. Commit in section 19: "Drawing the other panel while a node is open, if it comes, will be asked for by a field; without it a scene is drawn as this version draws it."

Two more are additive and harmless but should be worded with the widening in mind: section 11.4's "the rule applies to whichever end is in the flow" and "only packets arrive" become "the end at which a packet or a move arrives" once a panel template with movers is admitted, which changes no current scene since a current composition has at most one flow; and the payload's `panel`, a single id, would need to stay "the id of the top-level panel" if compositions ever nest.

---

## The four examples, checked

| Example | Ids | Drawn, ties, focus, references | Limits | Timings (section 18) | Size (section 13.2) |
|---|---|---|---|---|---|
| `composition-mailer-retry.json` | unique, panel ids included; every tie end has an author id | every tie end drawn and bright; panels named nowhere but `camera` | 3 nodes, 1 pane, longest line 58, at most 1 tie | steps[2] 1600 and steps[3] 3500: agree | code 51.5 × 22.6 reproduced (gutter 2 digits, one block level, tag `retry loop` 6.7, header 22.45); W 71.4, H 29.3 agree |
| `composition-refund-rows.json` | unique | valid; **steps[5] camera cuts `api` (B6)** | 4 nodes, 4 columns | steps[3] 2300 and steps[5] 2800: agree; the reduced-motion sentence depends on B4 | table 33.1 × 14.0 reproduced (status column 12.0 for `pending` → `succeeded`); W 90.4, H 18.1 agree |
| `flow-account-delete-rows.json` | unique; the two `id` columns rely on S9's reading | valid; no tie in a flow scene | 1 inside, depth 1 | steps[2] 800 (no `focus` action, everything bright at step 1 through `db`) and steps[3] 800: agree | inside 56.45 × 14.0 reproduced; frame 85.65 × 16.5 agrees, 89.45 × 20.1 with S1 |
| `flow-webhook-signature-code.json` | unique | valid; `forger` and its edge shown together | 1 inside, depth 1 | steps[3] 800 and steps[5] 2300: agree | inside 66.65 × 19.6 reproduced (callout margin 16.6; the bubble at `reject` ends at 9.5, inside the pane); frame 98.05 × 22.1 agrees, 101.85 × 25.7 with S1 |

No example triggers a warning of section 15. None names a panel outside `camera` and `focus`, none ties while a node is open, and every tie end that is a code line has an author id.

---

## Trial scenes

| File | Aimed at | What it shows |
|---|---|---|
| `V7-trial-open-show-numbers.json` | 11.3, a jump against playing through (3.3) | B1 |
| `V7-trial-closed-apply.json` | `apply` on a table inside a closed node, and a jump to the opening | B2: `minMs` of steps[1] is 800 or 0; the jump to steps[2] and playing through agree (row `added`, cell `paid`, no struck old value) |
| `V7-trial-tie-frame-bright.json` | a tie end under `focus` | B3 |
| `V7-trial-retime-tie.json` | `retime` of the packet a tied insert waits for | B5 |
| `V7-trial-camera-cuts-tie.json` | the camera on one panel with a tie and packets | S5 (and B6 in the example) |
| `V7-trial-code-table-budget.json` | a scene at the size budget | S1 |
| `V7-trial-numbers-wait.json` | a tie to a pane, a block that appears | S3 |
| `V7-trial-close-then-insert.json` | a step that closes a node and changes the other panel | S4 |
| `V7-trial-mixed-waits.json` | packets, a wait at a node, waits across two ties, an `appear`, a callout | S7, S8; times below; B4 |
| `V7-trial-row-ids.json` | ids that collide only if table-local ids count | S9 |
| `V7-trial-guide-composition.json` | a composition written from section 17 alone | S5, S6 |

Aimed at and found sound (no file): ids that would collide only through derived ids of two templates cannot exist (an author id has no `.`, `#` or `>`, and every derived id starts with its template's author id up to the first of them, so the argument of section 2 holds, also for an id like `a-` whose edge is `a-->b`); a tie, a `focus` or a `callout` on the other panel while a node is open is refused with the right hint; a tie to a hidden object, or to one that focus dims by rules 1 to 4, is refused; a `show` in the code panel while a node of an inner flow is open has no `appear` and does not move T1, so packets in that inner flow start at T0; the selection payload of `api` and of `refunds#r3.status` in the refund example at steps[5], and of `accounts#a2.email` in the open `db` at steps[3], can be written from sections 12 and SPEC 10 apart from N6 (`template` "table", no `panel`, `openPath` ["db"], `cell-of` twice, the table `inside` `db`).

### Times of the mixed step

`V7-trial-mixed-waits.json` steps[1], by hand from section 11 as it stands. `show: ["cache"]` (the edge `api->cache` appears with its end), two packets in one group (admin → api → db, two hops; api → cache, one hop, `with: previous`), `set` on `db` (waits at its node) and on `refunds` (across tie 1), an update of `r2` and an insert of `r3` (across the ties), a callout on `r3`, tie 0 from `api->db` to `refunds#r3`, tie 1 from `cache` to `refunds`. No camera change: T0 = 0. `appear`: T1 = 800.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:cache` | cache | 0 | 800 | 800 |
| `appear:api->cache` | api->cache | 0 | 800 | 800 |
| `callout:0` | refunds#r3 | 0 | 300 | 300 |
| `packet:0` | admin, api, db | 800 | 2400 | 3200 |
| `packet:1` | api, cache | 800 | 1200 | 2000 |
| `tie:1` | cache, refunds | 800 | 300 | 1100 |
| `set:refunds` | refunds | 2000 | 300 | 2300 |
| `update:refunds#r2.status` | refunds#r2.status | 2000 | 800 | 2800 |
| `insert:refunds#r3` | refunds#r3 | 2000 | 800 | 2800 |
| `tie:0` | api->db, refunds#r3 | 2800 | 300 | 3100 |
| `set:db` | db | 3200 | 300 | 3500 |

`minMs` = 3500. `tie:1` starts at the end of `appear:cache`, which is T1. The insert waits for the earliest arrival over both ties (2000, the cache), not for its own tie's (3200); with S7 it is 3200 to 4000, `tie:0` 4000 to 4300 and `minMs` 4300.

Where two readings give two numbers in this step: with reduced motion the run ends at 3000 under SPEC 3.8 (tie 0 fades at its start, 2800) and at 1000 under section 11.6 (B4); after `retime(1, { "packet:1": 1500 })` the insert runs 2700 to 3500 and tie 0 starts at 2800 or at 3500 (B5). Everything else has one value.
