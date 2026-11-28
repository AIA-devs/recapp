# Review: template `states`, round 5, and the size budget in four accepted contracts

Reviewer: independent. I wrote neither the contracts nor the earlier reviews. I read `visuals/SPEC.md` 0.19 in full, `visuals/spec/states.md`, `visuals/reviews/T1-states-round-3.md` and `T1-states-round-4.md` (with the scenes N1 to N4 its scratchpad still holds), `visuals/examples/states-order-payment.json`, `visuals/examples/states-live-socket.json` and `visuals/reviews/T1-trial-states.json`. For part 2 I read `git diff HEAD` of `timeline.md`, `checklist.md`, `chart.md`, `code.md` and `visuals/examples/`, and in each of the four files the sections an estimate depends on: layout, visual language, limits and warnings. I reviewed only what changed.

The yardstick is SPEC 3.7, 3.9 ("Size budget"), 3.10 point 11 and section 13 ("Readable at a glance"). Routes that two builders would draw differently are not findings. A finding is one of these: a requirement that is missing, a requirement that cannot be judged on a screenshot, a requirement that contradicts another, a requirement that cannot be met for an allowed scene, or an estimate that is incomplete, inexact or far from what a builder would draw.

**Units and assumptions.**

- **Units.** Sizes are in label sizes (L), the unit of the estimates.
- **Sizes I assume.** The pointing halo is 0.9 L (12 px at a 14 px label), and 6 px is 0.43 L.
- **What the budget leaves.** Labels of 11 px or more in a picture of 1280 by 720 mean a picture of at most 116.4 by 65.5 L. The budget of 110 by 60 therefore leaves 6.4 wide and 5.5 tall for the error of an estimate.
- **Step numbers.** Steps are counted from 0, as in `steps[5]`.

**Scripts and scenes.** All are mine and temporary, in my scratchpad `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/a8544194-e347-486a-a143-3b246dd89adc/scratchpad/`:

- `est.py` computes the estimate of all five templates as the files write it.
- `stchk.py` is my mechanical check of `states`:
  - fields and ids;
  - `show` and `hide`, and the patch keys and statuses of `set`;
  - references, and the rules of `at` and `via`;
  - the warnings of section 13 and the limits of section 11;
  - the action list and `minMs` of every step.
- `two.py` measures a checklist in both arrangements of its risks.
- `tlines.py` assigns the text lines of a timeline by the layout's own rule.
- `s1-deploy-right.json` and `s2-upload-down.json` are my two `states` scenes, described in 1.4.

---

# Part 1: `visuals/spec/states.md`, round 5

## 1.1 Findings

Totals: 0 BLOCKING, 4 SHOULD, 4 NIT.

### P1. SHOULD: 7.4 leaves 1.2 between a token's place and the next state of its layer, where requirement 2 needs 2.2

Where:

- 7.4, "With `"right"`": "each state of a layer counts its height + 1.1 + 2.2 for the token's place + its before side + 1.2". "With `"down"`" has the same 1.2 after the token's width.
- Requirement 2: "The gap between a token's place and its own state is at most half the distance from the place to any other state".

What:

- **The rule.** 7.4 puts a token's place 1.1 from its state. Requirement 2 then needs every other state at least 2.2 from that place. 7.4 gives the next state of the layer 1.2, plus that state's before side when it has one. With a before side (2.6) there is room enough; without one there is not.
- **The examples fail at 7.4's measures.** In `states-order-payment.json`, layer 2, the place of `paid` ends 1.2 above `cancelled`. Half of that is 0.6, smaller than the gap of 1.1. The trial fails in the same way between `done` and `failed`.
- **How much is missing.** The estimate is low by 1.0 for every state that a state without a before side follows in its layer:
  - up to 4.0 in a layer of five with `"right"`;
  - up to 2.0 in a layer of three with `"down"`.
- **A common shape.** One state that fans out to plain outcomes is exactly this case. N1 is 44.4 tall by 7.4 and 49.4 with requirement 2.
- **Severity.** Within the recommended limits the shortfall stays inside the headroom, so this is not blocking. It is still the one place where 7.4 contradicts a requirement, and it is systematic.

Proposed wording. In 7.4, "With `"right"`", replace "+ its before side + 1.2." with:

> + its before side + 1.2, and 1.0 more when the next state of its layer has no before side, because requirement 2 keeps that state at least twice the gap of 1.1 from this state's token place.

In "With `"down"`", replace "+ the token's width + 1.2." with:

> + the token's width + 1.2, and 1.0 more when the next state of its layer has no before side (requirement 2).

### P2. SHOULD: requirement 11 ties the places to the scene alone, but 7.1 now lets them follow the container

Where:

- 7.1, new: "The layout may use the shape of the container (3.7) by spreading layers and the states of a layer apart".
- Requirement 11: "The places of states, … depend on the scene alone".
- The first paragraph of section 7: "the builder's is deterministic, so the same scene always gives the same picture".

What:

- **A reviewer is caught.** Open one scene in a wide container and in a tall one. The places differ, and the reviewer fails requirement 11 as it is written.
- **A builder is caught too.** A builder who keeps requirement 11 cannot use the new sentence of 7.1.
- **SPEC already allows both.** SPEC 3.7 allows the shape of the container to change the layout, and computes the layout again only when that shape changes. The file only has to say so.

Proposed wording. Requirement 11:

> 11. **The same scene, the same picture.** The places of states, token places, lines, plates and the entry arrow depend on the scene and the shape of the container alone (SPEC 3.7): not on the step, not on which objects are hidden at a step, and not on the viewer's view.

First paragraph of section 7: "…the builder's is deterministic, so the same scene in a container of the same shape always gives the same picture."

### P3. SHOULD: a callout has no room, neither in the layout nor in the estimate

Where:

- Section 3: a callout on a state "sits beside the body"; one on a transition "at the plate".
- Requirement 13.
- 7.1, "Reserved from step −1", and 7.4.
- SPEC section 13: "Text is never cut, never overlaps" and "Callouts do not cover the object they point at".

What:

- **Nothing places a callout.** Requirement 13 says what a callout may not cover. Nothing says where its bubble goes or reserves room for it, and 7.4 counts none. Chart, checklist and code, in this same round, reserve a callout margin of 16.6 and count it.
- **Example in `states-order-payment.json`.** steps[3] pins "One declined card ended the order" (33 characters) to `old-cancel`. Its plate stands in the 10.75 between layers 1 and 2, next to the plates of `pending->paid` and `pending->failed`.
  - A bubble wrapped at 28 characters is 16.6 by 2.5. There it covers another plate, which puts text on text.
  - Or it moves into free space. The estimate does not count that space, and the camera at `"all"` may cut it.
- **Example in `states-live-socket.json`.** steps[2] pins a callout to `closed` at the moment the token arrives on its place.

Proposed wording. Add to 7.1, **Reserved from step −1**:

> and, beside every state and every transition that a step pins a callout to, a place for its bubble, at most 16.6 label sizes wide with its text wrapped at 28 characters of the UI font, that covers no state, sign, plate, token place or the entry arrow.

Add to 7.4:

> - **Callouts.** When a step pins a callout, the width is 16.6 more.

The author may prefer one band for all bubbles, for example above the picture. What matters is that the room is reserved and counted. With this rule `states-order-payment.json` is 93.9 wide and `states-live-socket.json` 75.5, both within the budget.

### P4. SHOULD: "never taller than it is wide" does not say what gives way

Where:

- 7.1, **Sides and size of a state**: "taller for a rounded end, and never taller than it is wide".
- 7.4, **A state**: "it is never taller than it is wide".

What:

- **Two readings.** A rounded end can need more height than the state has width. The rule can then be read in two ways:
  - growth stops at the width, the ends do not fit, and requirement 9 fails;
  - the state widens as well.
- **The first reading breaks requirement 9, but nothing forbids it,** and two validators get two numbers.
- **It happens within the limits.** Take a `"right"` state "On", 3.5 by 2.5, with four ends on its back side. It needs a height of 4.4, which gives 4.4 by 4.4 or 3.5 by 3.5. My script reads the second way. Read so, `closed` in N1 becomes 6.6 by 6.6 and `playing` in N2 7.7 by 7.7.

Proposed wording:

- 7.1: "…wider for a straight edge, taller for a rounded end, and as wide as it is tall wherever it would otherwise be taller than it is wide."
- 7.4: "…; where that makes it taller than it is wide, its width becomes its height."

### P5. NIT: two gaps in the exactness of 7.4

- **The entry arrow.** Both directions add "2.2 for the entry arrow", but a scene without `start` has no arrow (7.1). Proposed: "+ 2.2 for the entry arrow when the scene has `start`".
- **Rounding.** The author's numbers round 77.25 down to 77.2 but 75.05 up to 75.1. Proposed, at the end of 7.4: "The estimate is compared with the limit unrounded; the warning writes it rounded to a whole number."

### P6. NIT: a badge takes part of a straight edge; 7.1 grows the state for it, 7.4 does not

- **What 7.1 asks.** 7.1 grows a state until its ends are clear of every sign it has at any step.
- **Where a badge sits.** A badge of up to 12 characters, about 7.8 wide, sits on the top-right corner, half over the top edge. The top edge is the before side with `"right"` and the back side with `"down"`.
- **What 7.4 counts.** Its "1.1 × (n + 2)" leaves room for the two corner glyphs only.
- **Example.** With `"down"`, take "Paid" with the badge "auto-closed" and three arrowheads on its top. 7.4 makes it 5.5 wide. The ends, the status glyph and half the badge need about 8.0 of straight edge, so the state is about 10.5 wide.

Proposed wording, 7.4, **A state**: "a straight edge with n ends needs 1.1 × (n + 2), and the top edge also half the longest badge, 0.275 × its characters + 0.6".

### P7. NIT: the warning on a crowded layer names neither the states nor why they share a layer

Where: section 13, warning "More layers, or more states in one layer, than section 11 recommends", and the size warning's "put fewer states in one layer".

What:

- **Only one case has a message.** The example message covers the number of layers only.
- **A model cannot act on it.** A model does not know what a layer is, because the layer is computed from distances (7.1). It cannot act on "fewer states in one layer" unless the message says which states stand together and why.

Proposed message for the second case:

> `"approved", "rejected", "withdrawn", "stale", "duplicate" and "spam" stand in one column, because each is one transition from "review"; with "right" more than 5 states in one column make the text small. Lead to some of them through an intermediate state, or split the life into two scenes.`

With `"down"`, write "in one row" and "more than 3", and add "or use "direction": "right", which takes 5". In the size warning, replace "put fewer states in one layer" with "put fewer states at the same number of transitions from "start"".

### P8. NIT: "Layers never wrap" against SPEC 13's "a chain too long for one row continues in the next"

Where: 7.1, requirement 14, SPEC section 13 "Readable at a glance".

What:

- **What SPEC 13 asks.** A picture within the limits should use the height of the picture as well as its width.
- **A states picture that does not.** A `"right"` chain of four layers of one state each is about 100 by 12. Its labels are drawn at 12.8 px, and most of the height stays empty.
- **The risk.** A reviewer of the built picture can fail it on SPEC 13. Requirement 14 should say why this template meets that sentence without wrapping.

Proposed wording. Add to requirement 14:

> Layers never wrap (7.1): within the limits on layers the labels keep their size without a second row, so a picture whose layers hold few states may leave part of the height empty.

## 1.2 The nine findings of round 4

| Finding | State | Reason |
|---|---|---|
| F1, a state may grow | resolved | 7.1 has the proposed wording. 7.4 follows it; the one gap left is in both places, "never taller than it is wide" (P4) |
| F2, the token's place belongs to its state | resolved | Requirement 2 and the last sentence of 7.3 have the proposed wording. 7.4 does not yet keep it (P1) |
| F3, the token's path at the halo | resolved | 7.1 and section 14, steps[5], have the proposed wording |
| F4, the ends of a loop | resolved | Requirement 7 and the row `c->c` of 7.3 have the proposed wording |
| F5, measures | resolved | Requirements 4 and 9 have 6 px, 45° and "outside the pointing halo" |
| F6, one place for the status glyph | resolved | Requirement 3, the Transition row of section 12 and the callout cell of section 3 all name the label point |
| F7, three gaps | resolved | Requirements 5 and 6 have the added sentences; requirements 12 and 13 exist |
| F8, unreachable states | resolved | The warning and the common case "Two beginnings" are in, worded as proposed |
| F9, three wordings | resolved | 7.1 "centred on the middle of that side", the first bullet of 8.4, and requirement 11 have the proposed wording. Requirement 11 now needs one more change, because of the new sentence of 7.1 (P2) |

## 1.3 Sections 7 and 11, read as a builder and as the reviewer of a built picture

| Requirement | Decidable on a screenshot? | Holds with the rest? |
|---|---|---|
| 1 | Yes, with round 4's caveat. A reserved place is invisible, so check it on a variant that shows every object and puts the longest tag on every state. Requirement 11 keeps the places the same | Yes |
| 2 | Yes, by measuring: the gap, half the distance to other states, the distance to plates and lines. Same caveat as 1 | 7.4 does not keep it (P1) |
| 3 | Yes. "Where the other requirements leave no room" is decided on the picture as drawn: put the plate at the midpoint and see which requirement it would break | Yes |
| 4 | Yes: 6 px apart, 45°, outside the halo, 6 px from plates and places | Yes |
| 5, 6 | Yes, reading "the space between the two layers" as the region between the forward sides of one layer's states and the back sides of the next | Yes |
| 7, 8, 10, 13 | Yes | Yes |
| 9 | Yes for 6 px, for arrowheads that touch and for signs. "The fewest crossings" is decidable read pairwise: two lines that meet the side must not cross where swapping their two ends would remove the crossing | Yes |
| 11 | Yes, by comparing two steps | Contradicts the new sentence of 7.1 (P2) |
| 12 | Yes: point at the state to see its halo | Yes |
| 14 | Yes: measure the labels at `"all"` in 1280 by 720 | It holds for every scene in 1.4. SPEC 13 needs one sentence (P8) |

The new limits of section 11 (layers, states in a layer, ends on a side, shorter texts) agree with 7.1, with 7.4 and with the warnings of section 13. Only the message for a crowded layer is missing (P7). The rule that layers never wrap is a fixed rule that changes the story, so it belongs in 7.1.

## 1.4 F1, F2 and the new limits together

"Exists" means I sketched a picture that meets requirements 1 to 13 as now written, with P4 read as "widen". "Size" is 7.4, then my estimate of the sketched picture with P1, and the label size at `"all"` in 1280 by 720.

| Scene | Within the new limits? | Size | Tightest place | Picture |
|---|---|---|---|---|
| N1, `"right"` | No: six states in layer 1, and six ends on the back side of `closed` and on the forward side of `review`. Both get warnings | 60.8 × 44.4, then about 61 × 49.4: 14.6 px | The left half of `closed`: six arrowheads | Exists. `closed` grows to a circle 6.6 across, and six arrowheads spread over about 8 of its half circle, clear of the cross and the mark glyph. `review` grows to 6.6 tall. The six places of layer 1 stand 2.2 from the next state (P1) |
| N2, `"down"` | No: seven ends on the before side of `playing`. Warning | 46.7 × 33.1: 21.8 px | The left end of `playing` | Exists. `playing` grows to 7.7 by 7.7. It stands alone in its row, so the plates of its two loops sit left of them in free space. `stop` passes left of `loading` into the left end of `idle` |
| N3, `"right"` | No: seven ends on the top of `open`, and "Waiting on customer" is 19 characters. Warnings | 67.5 × 21.6, then about 67.5 × 24: 19 px | The top of `open`, with busy dots and the badge "3 notes" | Exists. `open` widens from 4.6 to 9.9, so seven ends at 6 px, the dots and half the badge fit on its 6.6 of straight top. The plates of `note` and `reassign` do not fit side by side in the 3.8 between the place of `triage` and `open`. They stand one above the other, about 2.6 more |
| S1, mine, `"right"` | Yes, every limit | 84.5 × 59.3, then about 87 × 60: 12.0 px | Layer 2: five two-line states with a loop or a backward end on top, and badges. The space between layers 1 and 2: five forward lines with plates of 16 characters, and the climbs of three backward lines | Exists with lines made of straight runs that cross at 90°. The plates sit on the level runs. The space needs about 14.5 instead of 12.4. `update` and `hotfix` pass over layer 1 above `review`, inside the picture, so 7.4's band of 2.4 is not needed |
| S2, mine, `"down"` | Yes, every limit; the closest to the budget | 106.0 × 31.8, then about 107 × 34: 12.0 px | Row 1: the loop `next-part` on the left end of `sending`, with a plate 8.9 wide | Exists. The plate has no room beside the apex in the 3.8 left of `sending`, so its label point moves to the top of the loop (requirement 3) and the plate stands in the space above the row. `back` enters the left end of `sending` beside the loop, more than 1.1 from the place of `scanning`. Requirement 2 adds 1.0 between the place of `sending` and `paused`, which has no before side |

**S1, `s1-deploy-right.json`.**

- **The scene.** Eight states in three layers, the third holding five two-line states. 13 transitions, with loops on `approved`, `canary` and `live`, and backward lines `update`, `retry` and `hotfix`.
- **Texts at the limits.** Item "Deploy request 7" (16 characters), tag "night window" (12), sublabels up to 20, transition labels up to 16.
- **Badges** on four states at some step.

**S2, `s2-upload-down.json`.**

- **The scene.** Eight states in four rows of 1, 3, 3 and 1. Loops on `scanning` and `sending`, and backward lines `resume`, `back` and `again`.
- **Texts at the limits.** Item "Upload of report" (16), tag "part 3 of 9", sublabels up to 20.

My checker passes both scenes without errors or warnings.

**Result.** F1, F2 and the new limits hold together. Every scene has a picture.

- **N1, N2 and N3** fall outside the new recommended limits and say so with warnings. Growth gives each a picture well within the budget.
- **S1 and S2** stay within every limit. Their pictures need labels of 12.0 px, still within the 11 px of requirement 14.
- **What 7.4 misses** comes from two places: P1, and a loop's plate that must leave the before band with `"down"`.

## 1.5 The size estimate of 7.4, by hand and against a sketch

**`states-order-payment.json`, `"right"`.**

- **Layers.** `created`; `pending`; `paid`, `cancelled`, `failed`; `shipped`.
- **States.**
  - Widths: `created` 6.25, `pending` 11.2, `failed` 10.1, `paid` 4.6, `shipped` 6.25, `cancelled` 7.35.
  - All six are 3.8 tall, two lines each.
  - No state grows. The right end of `pending` holds 3 ends, which need 3.3 of its 3.8.
- **Token.** "Order" plus "attempt 3", 15 characters: 10.65.
- **Plates.** checkout 5.6; charge ok 6.15; charge failed 8.35 twice; retry later 7.25; third failure 8.35; label printed 8.35.
- **Spaces.**
  - After layer 0: 5.6 + 2.4 = 8.0.
  - After layers 1 and 2: 8.35 + 2.4 = 10.75 each. After layer 2 this counts `give-up`, the transition within the layer.
  - After layer 3 nothing, because it has no transition within it.
- **Before sides.** `pending` and `failed` take 2.6. The band is 0, because `retry` passes no layer.
- **Width.** 2.4 + 2.2 + 10.65 + 11.2 + 10.65 + 10.65 + 29.5 = **77.25**.
- **Height.** 2.4 + (8.3 + 8.3 + 10.9) = **29.9**.

**`states-live-socket.json`, `"down"`.**

- **Layers.** `connecting`; `open`; `closed`, `reconnecting`; `offline`.
- **Token.** "Live page socket" plus "attempt 5", 26 characters: 16.7.
- **Spaces.** Three spaces of 1.6 + 2.4, because every space has a labelled line.
- **Before sides.** `connecting`, `open`, `reconnecting` and `offline` take 2.6.
- **Band.** 1.2, because `online` passes two layers.
- **Height.** 2.4 + 2.2 + (2.5 + 3.8 + 3.8 + 3.8) + 12.0 = **30.5**.
- **Width.** 2.4 + 1.2 + (5.7 + 1.1 + 16.7 + 1.2) + (2.6 + 9.0 + 1.1 + 16.7 + 1.2) = **58.9**.

**`T1-trial-states.json`, `"right"`.**

- **Layers.** `queued`; `running`; `uploading`, `retrying`; `done`, `failed`.
- **Token.** "Export job": 7.9.
- **Spaces.** 9.65, 10.2 and 11.85; the last counts `give-up` (9.45).
- **Before sides and band.** `queued` and `retrying` take 2.6. The band is 1.2, because `retry` passes layer 1.
- **Width.** 2.4 + 2.2 + (7.9 + 11.75 + 11.2 + 7.9) + 31.7 = **75.05**.
- **Height.** 2.4 + 1.2 + (8.3 + 10.9) = **22.8**.

All three agree with the author's 77.2 × 29.9, 58.9 × 30.5 and 75.1 × 22.8. `est.py` gives the same numbers.

**A sketched picture of `states-order-payment.json`, measured in label sizes.**

- **Columns, as 7.4 gives them, left to right.**
  - The entry arrow, 1.2 to 3.4.
  - Layer 0, 3.4 to 14.05.
  - Layer 1, 22.05 to 33.25.
  - Layer 2, 44.0 to 54.65.
  - Layer 3, 65.4 to 76.05.
- **Layer 2, top to bottom.**
  - `paid` at 1.2 to 5.0, its place at 6.1 to 8.3.
  - `cancelled` at 10.5 to 14.3, which is 2.2 below that place, as requirement 2 asks; its place at 15.4 to 17.6.
  - `retry` leaves the top of `failed` and runs left at 18.8. That is more than 1.1 below the place of `cancelled` and outside the halo of `failed`.
  - `failed` at 19.8 to 23.6, its place at 24.7 to 26.9. The margin ends at 28.1.
- **`created` and `pending`** stand level with `failed`, so these lines run straight:
  - `created->pending` and `pending->failed` run straight across;
  - `retry` runs straight left at 18.8 over the space between layers 1 and 2, and comes down into the top of `pending`;
  - the plate of `retry` stands above that run, over `pending`.
- **The crossings with `retry`.**
  - `old-cancel` and `pending->paid` leave the right end of `pending` and climb steeply at first, so `retry` crosses both at more than 45°, outside the halo of `pending`.
  - The plate of `old-cancel` moves up along its line to y 12.6 to 14.2. There it is more than 1.1 from the place of `cancelled`; requirement 3 allows the move.
- **`give-up`** climbs the space between layers 2 and 3 at x 55.9, more than 1.1 right of the places of layer 2. Its plate stands right of it, from 56.3 to 64.65.
- **`shipped`** stands level with `paid`, and `paid->shipped` runs straight.
- **The box.** 77.25 by 28.1, against 77.2 by 29.9. In 1280 by 720 its labels are drawn at 16.6 px.

**Is the estimate worth a warning?** Yes.

- **`states-order-payment.json`.** The estimate is exact in width and 6 % high in height.
- **`states-live-socket.json`.** The loop `try-again` needs about 2 more width than 7.4 gives. Its plate, 10 wide, does not fit beside the apex. It goes above the loop, into the space over the row, and `back` and `open->reconnecting` must pass it.
- **N1, S1 and S2.** The error is P1 and that same `"down"` plate, both inside the headroom of 6.4 by 5.5.
- **With P1.** The estimate errs high rather than low. A model that keeps under it gets readable labels.

## 1.6 Time and the mechanical check

**`states-order-payment.json` steps[9], by hand.**

1. The camera goes from the list of steps[8] to `"all"`, so `camera` runs 0 to 800 and T0 = 800.
2. Nothing appears, so T1 = 800.
3. P(8) = `failed`, reached by a jump from `shipped`. Route(9) is `give-up`, so `move` runs 800 to 2000.
4. `set:cancelled` waits for segment 0, which ends at `cancelled`: 2000 to 2300.
5. The tag stays "attempt 3". Neither step has a focus, and step 9 has no title.

The plate of `give-up` fills from 800 to 1100. Step 8 had no route, so no plate leaves. **`minMs` = 2300.**

**`states-live-socket.json` steps[3], by hand.**

1. There is no camera action, so T0 = 0.
2. At 0 for 800, in order:
   - seven `appear`, in the order of `show`;
   - `disappear:old-drop`;
   - `set:closed` and `set:open`;
   - `focus`, since steps[2] had none and steps[3] has one.
3. `title` runs 0 to 300.
4. T1 = 800. P(2) = `closed` and P(3) = `open`, and no transition leads from `closed` to `open`. That is a jump, so `place` runs 800 to 1600. No tag changes.

The callout of steps[2] and the taken plate of `old-drop` fade out from 0 to 300. **`minMs` = 1600.**

**My script.**

| Scene | `minMs` of steps[0] onward |
|---|---|
| `states-order-payment.json` | 0, 800, 1500, 1500, 1600, 2700, 1500, 1200, 1600, 2300 |
| `states-live-socket.json` | 800, 1500, 1500, 1600, 3900, 1500, 2300, 1500, 3500 |
| `T1-trial-states.json` | 800, 1200, 1200, 1500, 800, 2400, 3600, 3600, 4700 |

These equal round 4 and the four tables of section 14. The order of the actions that share a start matches those tables too: kind order of 3.8 with `move`, `place` and `tag` after `token`, and named targets first.

**Mechanical check.**

- **Clean.** No errors and no warnings in either example, in the trial, in S1 or in S2. The estimate is within the budget in all five.
- **Seeded faults.** I seeded 14 faults into `states-order-payment.json`, and the script reports every one:
  - `at` together with `via`; a broken chain; `via` naming a state; an empty `via`; `via` while the token is off the picture; `via` along a hidden transition;
  - `active` on a state; a badge on a transition;
  - hiding the token's state;
  - an unknown step field;
  - an ambiguous `at` with two transitions and a missing `id`;
  - `focus` on a hidden state;
  - `show` and `hide` of one id in one step;
  - a state label over 16 characters, which gives a warning.

VERDICT: accept

---

# Part 2: the size budget in four accepted contracts

## 2.1 `timeline.md`

Findings: 0 BLOCKING, 2 SHOULD, 2 NIT.

### TL1. SHOULD: the estimate counts the text lines of a lane by their total length, not by where the texts stand

Where:

- 7, "Size at `"all"`": "A lane has n text lines, n = ⌈T / 60⌉, where T adds, for each of its spans, 0.55 × (the characters of its label + 8) + 1.2, and for each of its events …".
- 7, "Text lines never overlap", which assigns lines by overlap, over all steps.

What:

- **Total length is the wrong measure.** Lines come from overlap. Texts that stand close together take several lines however short they are.
- **The layout's own rule needs no DOM.** It is computable from the scene alone with the estimate's own widths: an axis of 60, and a time t at t / A × 60.
- **`timeline-parallel-requests.json` already shows the gap.** A = 1000. In lane `render`:
  - the text "render  120 ms" moves from x 50.4 to 25.2 and covers 20.8 to 54.9;
  - "first paint" covers 25.2 to 57.6.

  The two overlap even at step −1, so the lane has two lines. The real picture is 24.3 tall, and the estimate says 23.0.
- **A waterfall clusters worse.** Several quick calls in one lane, or events at the midpoints of spans, need more lines still.
- **Badges are missing.** The extent of a span's text counts its longest badge (section 7, section 12 "the badge after the duration"), and T does not.

Proposed wording. Replace the third bullet of "Size at `"all"`" with:

> - A lane has as many text lines as the rule of "Text lines never overlap" gives on an axis 60 long, with a time t at t / A × 60 and every text 0.55 × its characters + 1.2 wide: a span's text is its label, two spaces, its duration with its unit and, when it has a badge at some step, a space and its longest badge; an event's text is its label. Labels and badges count at their longest over all steps, and each text's extent covers all its places, as that rule says. A lane is 1.3 × its lines + 1.6 + 1.2 tall.

In the fifth bullet, write "and 1.3 for each line that the same rule gives the labels of global events".

### TL2. SHOULD: the axis of the estimate, 60, is not the axis of the layout

Where: 7, The axis: "Its length L in the layout is at least a fixed constant of the library". The estimate uses "the axis 60".

What:

- **Two numbers that need not agree.** A builder may choose any constant: 900 px at 13 px labels is 69 L, and 1000 px is 77 L.
- **The cost.** Every estimate is then low by the difference, in every scene. The width is 2.4 + the label column + 1.2 + L, so a longer L moves the whole budget.
- **The fix is free.** One number in the layout makes the estimate honest.

Proposed wording: "Its length L in the layout is at least 60 label sizes, the same for every scene, so a time t sits at x = t / A × L."

### TL3. NIT: the label column leaves out a lane's badge, and does not say "over all steps"

- **What is missing.** Section 12 puts a lane's badge after its label, in the label column. The estimate counts "the longest lane label or sublabel" only, and does not say whether a label set by `set` counts.
- **Why it is only a NIT.** The width can never go over the limit. At the hard limit of 60 characters it is 99, or about 106 with a badge.

Proposed wording: "The label column is 0.55 × the characters of the longest of every lane's label followed by a space and its longest badge, and every lane's sublabel, at their longest over all steps, + 2.4 wide."

### TL4. NIT: two words that the longer axis makes loose

- **"Assigned once for the scene."** "Text lines never overlap" says the lines are "assigned once for the scene". With a longer axis they depend on its length too. Proposed: "once for each length of the axis".
- **"A wider container."** It does not say wider than what. Proposed: "The layout may make the axis longer when the container is wider, in proportion, than the picture with the axis at 60 label sizes (3.7)".

**The estimates by hand.**

- **`timeline-nightly-jobs.json`.**
  - Label column: "Search reindex", 14 characters, gives 10.1, so the width is 2.4 + 10.1 + 1.2 + 60 = **73.7**.
  - Lanes: six, each with one span on one line, 4.1 each, 24.6 in all.
  - Groups: two, 5.0.
  - Above the axis: 1.3 + 1.6 for `now` + 1.3 for "morning traffic" = 4.2.
  - Height: 2.4 + 4.2 + 24.6 + 5.0 = **36.2**.
- **`timeline-parallel-requests.json`.**
  - Label column: "totals of the month", 19 characters, gives 12.85, so the width is **76.45**.
  - Lanes: four, at 4.1 each by the estimate.
  - Above the axis: 4.2.
  - Height: **23.0**, or 24.3 by the layout's own rule (TL1).

Both agree with the author.

**The new layout sentence** agrees with SPEC 3.7: the axis follows the shape of the container, it is computed again only when that shape changes, and nothing moves between steps. The axis, the lanes and the text lines stay fixed within a layout, as "What never moves" says. Only the wording of TL4 is loose.

**Examples:** none were trimmed.

**The warning** can be acted on. Since the width can never exceed 110, a message about height is all the template needs, and it names lanes, groups, labels and spans in one lane.

VERDICT: accept

## 2.2 `checklist.md`

Findings: 0 BLOCKING, 3 SHOULD, 1 NIT.

### CK1. SHOULD: "wider than tall" picks three columns even where they draw the picture smaller, and forced a needless trim

Where: 7, Top to bottom: "When the container is wider than tall (3.7), the risks stand in a third column right of the work column". The estimate: "The picture of the budget is wider than tall, so the estimate counts three columns."

What:

- **The shape of the container is not enough.** Whether a third column fills the container better depends on the scene as well. SPEC 3.7 lets the layout use the shape "so that the picture fills it", and here the rule can do the opposite.
- **`two.py` in 1280 by 720:**

  | Example | Three columns | Risks under the columns |
  |---|---|---|
  | `checklist-dark-mode.json` | 101.7 × 38.9: 12.6 px | 70.5 × 48.9: 14.7 px |
  | `checklist-dark-mode.json` before the trim | 114.4 × 38.9: over the budget, 11.2 px | 83.2 × 48.9: 14.7 px |
  | `checklist-order-emails.json` | 85.1 × 40.2: 15.0 px | 57.2 × 51.5: 14.0 px |

- **What follows.**
  - For `checklist-dark-mode.json`, the rule draws the labels 15 % smaller in the very picture of the budget.
  - It made the estimate warn, and that warning forced the trim of the example. Without the rule, the untrimmed text is readable at 14.7 px.
  - For `checklist-order-emails.json`, three columns are the better choice.
- **The better rule is deterministic.** Choosing by the scale of the two arrangements needs only the scene and the shape of the container.

Proposed wording. In 7, replace from "then the risks." to the end of that bullet with:

> then the risks, in one of two arrangements. **Beside**: a third column right of the work column, or of the ask column when there is no work item, under the header `Open risks`, one under another. **Below**: the header `Open risks` and the risks under the taller column, one under another, each as wide as both columns and the gap together. The layout takes the arrangement that draws the picture larger in the container (3.7): the one for which the smaller of the container's width over the picture's width and its height over the picture's height is larger; on a tie, below.

In "Size at `"all"`", replace "The picture of the budget is wider than tall, so the estimate counts three columns." with "The estimate measures both arrangements and takes the one that is larger in a picture of 1280 by 720." Add, after the width and height bullets:

> - Below: the width is 2.4 + the ask column + 6 + the work column, + the callout margins; the height is 2.4 + 2.5 for the tally + the taller of the ask and the work column + 1.2 + 1.3 for the header `Open risks` + the risks, 1.2 apart, each 1.3 × its lines + 1.2 tall, a line wrapping at the width of both columns and the gap.

### CK2. SHOULD: `checklist-order-emails.json` now breaks the lowered limit for `outcome`

Where: section 11, `outcome` recommended 48 (it was 60). `checklist-order-emails.json`, ask `provider`: "A provider interface, agreed; SendGrid is the first".

What:

- **The example now warns.** That outcome is 51 characters, so the shipped example gets a warning from the validator.
- **The trim missed it.** The author trimmed `checklist-dark-mode.json` to fit the new numbers but did not check the second example against them.
- **Everything else fits.** Every other detail and outcome of both examples is within 48.

Proposed wording: `"outcome": "A provider interface, agreed; SendGrid first"`, 44 characters. The estimate then falls from 85.1 to 81.8 wide.

### CK3. SHOULD: with three columns, callouts on work items and on risks need two margins, and the estimate counts one

Where:

- 3, Callouts: "on a work item, right of its body; on a risk, right of its body".
- 7, Reserved from step −1: "right of the work column and of the risks".
- The estimate: "+ 16.6 when a step pins one to a work item or a risk".

What:

- **Two margins beside, one below.** In the arrangement beside, a work item's bubble sits between the work column and the risk column, and a risk's bubble sits right of the risks. Those are two reserved widths.
- **The estimate counts one** for both, so a scene with callouts on both kinds is 16.6 wider than estimated.
- **Below, one margin is right.** There the risks end where the work column ends, and their callouts share its margin.

Proposed wording: "+ 16.6 when a step pins a callout to an ask, + 16.6 when a step pins one to a work item, and, with the risks beside, + 16.6 when a step pins one to a risk; with the risks below, a risk's callout shares the margin of the work items."

### CK4. NIT: two parts of the estimate that are not exact

- **No work item.** "Right of the work column" is undefined when there is no work item, and "without the parts that do not exist" leaves open whether the 6 of the links goes with the work column. Proposed: "…, without the work column and the 6 of the links when there is no work item, and without the risk column and its 2.4 when there is no risk". In the layout, write "right of the work column, or of the ask column when there is no work item", as in CK1.
- **"Its label".** It does not say at which step. Proposed: "Labels count at their longest over all steps (3.7)."

**The estimates by hand.**

- **`checklist-dark-mode.json`.**
  - Ask column: the widest is `emails`, "Kept light: mail apps restyle emails", 36 characters, so 0.55 × 36 + 2.4 + 1.1 = 23.3. It is 34.0 tall: six asks of 5.1 or 3.8, with one outcome line each, 5 gaps and the header.
  - Work column: the widest is `buttons`, "Both themes share one set of buttons", 36 characters, so 22.2; it is 29.9 tall.
  - Risk column: `flash`, a detail of 46 characters, so 28.8; it is 8.8 tall.
  - Width: 2.4 + 23.3 + 6 + 22.2 + 2.4 + 28.8 + 16.6 for the callout on `emails` = **101.7**.
  - Height: 2.4 + 2.5 + 34.0 = **38.9**.
- **`checklist-order-emails.json`.**
  - Asks: the outcome of `provider`, 51 characters, gives 31.55; the column is 35.3 tall.
  - Work: 17.25 wide, 17.5 tall.
  - Risks: 25.5 wide, 10.1 tall.
  - The callout is on a link and needs no margin.
  - Width: **85.1**. Height: **40.2**.

Both agree with the author.

**The picture of `checklist-dark-mode.json` in both shapes of container**, by the file as it stands.

- **Wider than tall.**
  - The tally on top.
  - Then left to right: the callout margin, 16.6, for "Agreed in the chat at 01:40" left of `emails`; the asks, 23.3; the links, 6; the work, 22.2; a gap of 2.4; the risks, 28.8.
  - All three columns stand under level headers.
  - The picture is 101.7 by 38.9. In 1280 by 720 its labels are drawn at 12.6 px.
- **Taller than wide.**
  - The tally, then the callout margin, the asks, the links and the work: 70.5 wide.
  - Under the ask column, which is taller (34.0 against 29.9), stand `Open risks` and its two risks, 51.5 wide. The detail of `flash` fits on one line.
  - The picture is 70.5 by 48.9. In 720 by 1280 its labels are drawn at 10.2 px.

Nothing contradicts SPEC 3.7:

- the arrangement changes only with the shape of the container, and the picture is redrawn without animation;
- nothing moves between steps;
- headers, links and callout places are defined in both arrangements.

The finding is that in 1280 by 720 the second arrangement would be the larger one (CK1).

**The trimmed example.** The story is unchanged.

- The `emails` outcome loses "by agreement". The result `dropped`, the title "Dropped by agreement" and the callout "Agreed in the chat at 01:40" still say that.
- `buttons` loses "Needed so", and the `say` of steps[4] still gives the reason.

It still uses what the template offers: `done`, `partly`, `dropped`, details and outcomes, a work item drawn `not asked` with `"change": "changed"`, a status and a badge on a work item, risks with levels, a callout and a camera list. `changed` and `not-done` are in `checklist-order-emails.json`.

**The warning** can be acted on: shorten the longest details and outcomes, use fewer callouts, use fewer items. With CK1 it fires less often.

VERDICT: accept

## 2.3 `chart.md`

Findings: 0 BLOCKING, 2 SHOULD, 2 NIT.

### CH1. SHOULD: on vertical bars the `delta` pill takes no room in the estimate

Where:

- 7, Size at `"all"`, Vertical bars: "its slots × the wider of 1.6 and 0.55 × V + g". p is defined but used only for horizontal bars.
- 7, Value labels: "With `delta`, the pill sits beyond the label of the after bar. Space is reserved for … its pill".
- Section 3 and the table of 2: `delta` is allowed on vertical bars side by side.

What:

- **The pill needs room either way.** It is 4.5 wide, and text never overlaps. Whether the glyphs, the label and the pill stand in a row above the bar or one above the other, the after slot needs at least the pill's width.
- **Example.** Take eight categories ("GET /a" and so on), values of three digits, `delta`, and the threshold "target 300 ms":
  - the estimate is 53.7 wide;
  - with the pill beside the label the picture needs 116.1;
  - with the pill above the label, in equal slots, it needs about 90.

  The first case is over the budget, and no warning fires.
- **The arrangement is not stated.** The file does not say how these things stand on a vertical bar. "Beyond the end … in this order" reads as a column for a vertical bar, while the estimate assumes a row.

Proposed wording: "Vertical bars: every category takes the wider of 0.55 × the characters of the longest category label + 1.2 and its slots × the wider of 1.6 and 0.55 × V + g + p". Add to section 12, Bar or segment: "On a vertical bar they stand side by side above its end, in this order from left to right, centred on the slot."

### CH2. SHOULD: the plot area of the estimate, 30 tall or 50 wide, is nowhere in the layout

Where: 7, Size at `"all"`: "the plot area 30 tall for vertical bars and lines, 50 wide for horizontal bars". 7, The plot gives the plot area no size.

What:

- **The estimate assumes a size the layout never fixes.** The size of the plot area is the builder's choice, so a builder may draw it 45 tall.
- **The cost.** Every vertical plot is then 15 taller than estimated, and its labels smaller. It is the same gap as TL2.

Proposed wording. In 7, The plot: "…then the plot area: at least 30 label sizes tall for vertical bars and lines, and at least 50 wide for horizontal bars. It is larger only to fill the container (3.7)."

### CH3. NIT: two things the estimate leaves out or counts unevenly

- **Callouts on lines.** A callout above a value is reserved inside the frame on vertical bars and on lines alike (7, Value labels). The estimate adds 2.6 of height for bars only. Proposed: "Lines: … the width and the height are as for vertical bars, including the 2.6."
- **The header and the legend.** Their width is not counted. A stacked plot of two categories is 33.6 wide. With three series labelled at 28 characters, its legend in one row is about 53. Proposed: "The plot is at least as wide as its header, 0.55 × the characters of its label + 1.1 + its badge, and its legend, 1.1 + 0.55 × the characters of each series' label + 1.2."

### CH4. NIT: the warning leaves out the remedy the file itself recommends

Section 1 says to use `horizontal` for long or many categories. The warning does not. Proposed message: `At "all" the picture is about 120 label sizes wide, so its labels are drawn under 11 px in a picture of 1280 by 720. Use "horizontal": true for long or many category labels, use fewer categories or tiles, shorten their labels, or pin callouts to fewer values.`

**The estimates by hand.**

- **`chart-api-latency.json`.**
  - Tile: `p95` is the widest, "from 820 ms" + the pill = 11.1, so 13.5 by 8.9. Three in a row make 42.9.
  - Plot, horizontal bars: V = 2 × 4 ("1450") + 1 = 9; g = 1.1, from the statuses; p = 4.5; c = 16.6.
  - Plot width: 9.9 + 1.2 + 50 + 4.95 + 1.1 + 4.5 + 16.6 + 2.4 = 90.65.
  - Plot height: 4 × (2 × 1.6 + 1.2) + 1.3 + 1.3 + 6.3 = 26.5.
  - Picture: **93.05 × 39.0**.
- **`chart-ci-duration.json`.**
  - Tile: 14.6 by 8.9, two in a row: 30.4.
  - Plot, a line plot: eight categories of 3.4.
  - Plot width: 4.5 + 27.2 + 7.15 + 1.2 + 2.4 = 42.45. Plot height: 30 + 1.3 + 6.3 = 37.6.
  - Picture: **44.85 × 50.1**.
- **`chart-ci-stages.json`.**
  - Tile: 15.6 by 8.9.
  - Plot, stacked: V = 2 × 4 ("14.1") + 1 = 9; two categories of 12.75, because "With dependency cache" is the longest label.
  - Plot width: 4.5 + 25.5 + 1.2 + 2.4 = 33.6. Plot height: 37.6 + 2.6 = 40.2.
  - Picture: **36.0 × 52.7**.

All three agree with the author.

**The new layout sentence** (four tiles in a row when the container is wider than tall) agrees with SPEC 3.7 and with "Hidden tiles keep their row". For 1280 by 720 it never makes the picture smaller: a second row of tiles costs about 10 of height. None of the examples has four tiles. "Within the recommended limits … the tiles take one row" is true of the picture of the budget only; that is enough.

**Examples:** none were trimmed.

VERDICT: accept

## 2.4 `code.md`

Findings: 0 BLOCKING, 2 SHOULD, 2 NIT.

### CO1. SHOULD: the warning has advice for width only, but a pane can be too tall

Where: section 13, the row "The estimated size of the picture is over the recommended limit": "Shorten the longest lines, pin callouts to fewer panes, drop block labels you do not need, or show the panes in two scenes."

What:

- **A pane can be too tall within the hard limits.** At 40 lines (hard 80), a pane is 1.3 + 1.2 + 60 + 1.2 + 2.4 = 66.1 tall.
- **The model gets the wrong advice.** The warning says "about 66 label sizes tall" and then tells the model to shorten lines. That does not help, so the model repeats the same fix.

Proposed wording. Add to that row: when the height is over, `At "all" the picture is about 66 label sizes tall, so its code is drawn under 11 px in a picture of 1280 by 720. Fold the lines the story does not need with { "skip": n }, or show the pane in two scenes.`

### CO2. SHOULD: a callout bubble that reaches below the frame is not in the height

Where: 7, Callout margin: "The margin reaches down to the bottom of the lowest bubble the pane has at any step, below the frame if need be, and the pane's region with it". The estimate: "A pane is 1.3 + 1.2 for its header + 1.5 for every line and every fold + 1.2 tall."

What:

- **What the layout does.** A bubble starts level with the top of its row. Its text wraps at 28 characters. Bubbles of one step that would overlap move down by whole rows.
- **One bubble.** A callout of 90 characters on the last line takes 4 lines, so it reaches about 5 below the frame.
- **Three bubbles.** Three callouts on the last rows of one step reach about 15 below the frame.
- **The examples are not affected.** The lowest bubble of `mailer` ends at 24.5, inside its frame of 26.2. But the estimate is not complete, and the file claims it is: "This counts everything that takes width" is true of width only.

Proposed wording. Replace the height bullet with:

> - A pane is 1.3 + 1.2 for its header + 1.5 for every line and every fold + 1.2 tall or, when its callout margin reaches lower, as tall as the bottom of its lowest bubble at any step: each bubble starts level with the top of its row or of the header, is 1.3 × the lines its text takes at 28 characters + 1.2 tall, and moves down as section 7 says.

### CO3. NIT: the trim of `code-price-cache.json` took the only block badge out of the examples

What:

- **What the trim did.** steps[5] moved "94% hits" from the block `lookup` to the pane `after`.
- **The examples lose a feature.** The tag margin now shows a tag without its badge, in both examples. A model learning from them never sees a block's badge after its tag.
- **The meaning shifts too.** The rate of the cache lookup becomes a badge of the whole pane.
- **A shorter badge keeps both.** "94%" on the block keeps the scene within the budget, at 109.25 by 21.1.

Proposed wording: `"set": {"lookup": {"status": "ok", "badge": "94%"}, "after": {"sublabel": "after, in production"}}`. Section 15, steps[5], stays as it is, because it already has `set:lookup` and `set:after`.

### CO4. NIT: "one pane of 80 characters always does" is not always true

What:

- **Where it fails.** An outer and an inner block can start on one row, each with a tag of 28 characters and a badge of 12, and the pane has a callout. With 80 characters of code and a gutter of three digits, the picture is then about 126 wide.
- **Where it holds.** With one tag and one badge it is 101.8 wide.

Proposed wording: "one pane of 80 characters does, unless long tags and badges share a row".

**The estimates by hand.**

- **`code-mailer-retry.json`.**
  - `mailer` columns:
    - mark bar 0.6;
    - gutter for "32", 1.2 + 1.2;
    - two levels of blocks, 4.4;
    - the longest line, 58 characters, 34.8;
    - tags "retry loop" and "on failure", which start on different rows and have no badges, 6.7.

    In all 48.9. The pane is 48.9 + 2.4 + 16.6 = 67.9 wide and 26.2 tall.
  - `test` columns: 0.6, then 2.4, then 2.2, then 47 characters, 28.2, and no tag margin, since its blocks now have no labels; in all 33.4.
  - `test` header: 15 + 4.4 + 0.55 + 1.1 + 5.6 for the badge "2 passed" = 26.65, narrower than its columns. The pane is 35.8 wide and 24.7 tall.
  - Picture: 67.9 + 2.4 + 35.8 + 2.4 = **108.5**, and 26.2 + 2.4 = **28.6**.
- **`code-price-cache.json`.**
  - `before`: 30.0 + 2.4 = 32.4 wide, 9.7 tall.
  - `after` columns: 0.6, then 2.4, then 2.2, then 62 characters, 37.2, and the tag "cache lookup", 7.8; in all 50.2.
  - `after` header: 12.6 + 11.0 + 0.55 + 1.1 + 5.6 = 30.85, narrower than its columns. The pane is 50.2 + 2.4 + 16.6 = 69.2 wide and 18.7 tall.
  - Picture: **106.4 × 21.1**.

Both agree with the author. Before the trims they were 126.7 and 112.0.

**The trimmed `code-mailer-retry.json`.** The story is unchanged.

- **The labels of the two test blocks** said what the test names in the code already say. Without them the blocks get derived labels ("worker/src/mailer.test.ts (new file) lines 3–7"), which no example showed before.
- **The split of `await expect(sendConfirmation(order)).rejects.toThrow()`** into two lines is still a valid test. The rejection gets its handler in the next statement.
- **The new test name**, "throws after three tries", matches `expect(provider.calls).toBe(3)`.
- **Line numbers.** The test pane grows by one line. Section 15 numbers only `mailer`, so its tables still hold.

**The new sentence of section 1** ("about 75 characters a line in each, or about 50 when both have callouts") agrees with the estimate: 77.7 and 50.0 characters.

VERDICT: accept
