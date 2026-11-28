# Review: template `states`, round 3

Reviewer: independent. I wrote neither `visuals/spec/states.md` nor rounds 1 and 2. I read `visuals/SPEC.md` 0.12 in full, `visuals/spec/states.md`, its examples `visuals/examples/states-order-payment.json` and `visuals/examples/states-live-socket.json`, the trial scene `visuals/reviews/T1-trial-states.json`, and the parts on states of `visuals/reviews/T1-states-timeline-checklist-round-1.md` and `-round-2.md`.

Step indexes start at 0, as in `steps[5]`. Times are in milliseconds. "3.8", "3.10 point 7" and "SPEC section 13" are parts of SPEC 0.12; "section 7" and "8.4" are sections of `states.md`. In section 7 terms, u is the axis of the layers and v the axis across a layer: with `"right"`, u is x and v is y; with `"down"`, u is y and v is x.

**Scripts** (temporary, in my scratchpad):

- `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/d1a5f847-f93b-49e5-8d33-c6b747f28a33/scratchpad/layout7.py` and `run2.py` draw section 7 by its letter, with coordinates, and test every drawing for lines through states and token places, lines on top of each other, crossings, rings and plates.
- `prop.py` and `shift.py` in the same folder draw the wording I propose below and run the same tests.
- `check_states.py` in the same folder is the mechanical check and computes the action list of every step.

The open choices in the letter are parameters of `layout7.py`: which end of a side "the order of the tracks" starts from, and whether a layer is widened for the token's place. My sizes: a state is 40 px across the layers and wide enough for its text; tracks are 12 px apart with 12 px of padding at each edge of a strip; the pointing halo is 12 px; the token is 24 px high; plates are 18 px high. Layers start at the outer band, and states are centred across their layer. None of the findings depends on these numbers unless the finding says so.

## 1. Round 2 findings

| Finding | State | Reason |
|---|---|---|
| S-1 | partly resolved | No line now runs through a state in any of my 18 drawings. But the order of ends on a side, the place of the plates, lines that overlap where they cross a channel, and the token's path still give more than one picture or a collision (S3-1 to S3-4). A token's place that is wider than its layer can still be crossed (S3-6) |
| S-2 | partly resolved | With full motion it is right. The tag waits for the move (8.2, 8.3, 8.5). Across a `place`, the fading-out token keeps the old tag: in `states-order-payment.json` steps[8], the token on `shipped` shows no tag and the one on `failed` shows "attempt 3", while `tag` runs 800–1100 and draws nothing more. With reduced motion a `move` is one fade from P(N−1) to P(N), and `tag`, as a waiting change, fades at T0 at the same time. Nothing says which of the two tokens shows which tag (S3-7) |
| S-3 | resolved | |
| S-4 | resolved | The ring is measured to the token's centre at its reserved width, and the tie is settled. The ring has new gaps (S3-2) |
| S-5 | resolved | |
| S-6 | resolved | |
| S-7 | resolved | |

## 2. Findings

Totals: 4 BLOCKING, 3 SHOULD, 1 NIT.

### S3-1. BLOCKING: the order of ends on a side has two readings, and a loop has no direction; either reading breaks the worked case (section 7, Tracks; 7.1)

Where: section 7, **Tracks**: "Where several lines meet one side of a state, their ends are spread evenly along that side, in the order of the tracks they come from." 7.1: "The picture has one answer".

What:

- "In the order of the tracks" does not say which end of the side track 1 starts from. A loop has both its ends on one track. Nothing says which of them is its `from` end, so the side of its arrowhead and the way the token goes round it are open.
- I drew 7.1 by the letter both ways. Each way gives a crossing that section 7 forbids ("Lines cross only where a run along a channel meets a run along a gap or the band").
  - Track 1 at the top or left end of a side: on the top of `a`, `c->a` (gap track 1) ends left of `d->a` (gap track 2), so `d->a` comes down from its track across the run of `c->a` along the gap before `a`.
  - Track 1 at the bottom or right end: on the right side of `a`, `a->b` (channel track 1) leaves below `a->c`, and the piece of `a->c` to its track crosses the run of `a->b` up channel 1. On the right side of `c`, the piece of `c->d` crosses the run of `b->c` in channel 2.
- The examples, the trial and my arrangements behave the same way: every scene where several lines meet one side gives such crossings under one reading or the other (section 3).
- No order by track number alone avoids them. A line that turns toward the before side after its piece must meet the side nearer the before side than a line that turns the other way, and within each group the track order runs in opposite directions.
- The token's path starts where its line leaves the ring (section 7), so every frame of every move depends on these positions.

Proposed wording. In **Tracks**, replace the sentence "Where several lines meet one side of a state, their ends are spread evenly along that side, in the order of the tracks they come from." with a bullet of its own after **Tracks**:

> - **Ends on a side.** Where several lines meet one side of a state, they meet it at equal steps across the side: across the state's extent within its layer for the forward and back sides, and across its extent along the layers for the before side. Each line meets the outline where it reaches it. The order is counted from the end of the side nearer the before side for the forward and back sides, and from the end nearer the back side for the before side:
>   - on a forward or back side: first the lines whose run along the channel goes toward the before side, the one on the track nearest the state first; then the lines whose other state has its middle level with the middle of this state; then the lines whose run goes toward the token side, the one on the track farthest from the state first. A run goes toward the before side when the middle of the state at its other end lies nearer the before side than the middle of this state;
>   - on a before side: first the transitions that leave toward channel a (rule 4), the one on the track nearest the state first; then the loop, its `from` end first; then the transitions that arrive from the forward side (rule 4), the one on the track farthest from the state first.
>
>   So a loop leaves its state at its end nearer the back side and comes back at its end nearer the forward side, where its arrowhead is.

Add at the end of 7.1:

> Ends: on the right side of `a`, `a->b` above `a->c`; on the top of `a`, `d->a` left of `c->a`; on the top of `c`, `c->a` left of the loop, which leaves `c` at its left end and comes back at its right end; on the right side of `c`, `b->c` above `c->d`. With a track spacing under half a state's height, the only crossing is `a->b`, which crosses the run of `c->a` up channel 1 on its way into `b`.

I drew this order on all 18 scenes of section 3. In every scene it gives no more crossings than either reading of the letter, and the only crossings left are of one kind: a piece on its way to a side, a gap or the band crosses a run along the strip it passes. That kind cannot be avoided while tracks keep `transitions` order (S3-5).

### S3-2. BLOCKING: the token's path has no answer on a loop, or between two rings that overlap (section 7, The token ring; 8.2; section 14)

Where: section 7, **The token ring**: "goes along that state's ring to the point where the transition's line crosses it, follows the line to where it crosses the ring of the `to` state … On a transition to itself the path leaves the place along the ring, follows the loop from where it leaves the ring to where it comes back".

What:

- **Loops.** The ring lies the pointing halo plus half the token's reserved extent away from the body. On the before side that is half the token's height with `"right"`, and half its width with `"down"`. The loop takes the gap track nearest its state, and nothing puts that track outside the ring.
  - With `"down"` it cannot be outside. In `states-live-socket.json` the token "Live page socket" with "attempt 5" is about 205 px wide, so the ring is about 114 px left of `reconnecting`, while `try-again` runs one track from the state. The loop never leaves the ring, so the token's path along `try-again` has no first point. Segments 1 and 2 of steps[4], a step that section 14 works out, have no frames.
  - With `"right"` the same happens in 7.1 (`c->c`, with a 24 px circle token whose ring is 24 px from `c`) whenever the first gap track is nearer than 24 px.
- **Rings that overlap.** With `"right"`, each ring reaches half the token's width plus the halo into the channel, and nothing makes a channel twice that wide.
  - In `states-order-payment.json` the token "Order" with "attempt 3" is about 128 px, so each ring reaches about 76 px into channel 1. Channel 1 holds only one track and the plate "checkout", about 90 px by the letter.
  - The line `created->pending` therefore reaches the ring of `pending` before it leaves the ring of `created`. "Follows the line to where it crosses the ring of the `to` state" would go backwards, and steps[2] has no frame.
  - With `"down"` the same happens between rows whenever a channel is narrower than the token's height plus twice the halo (48 px by my sizes).
- A builder settles each case by a choice the file does not make, and every move frame along these lines then differs from builder to builder.

Proposed wording. In **The token ring**, replace everything from "**The token's path**" to the end of the bullet with:

> **The token's path** along a transition between two states starts at the place at `from`, goes along that state's ring to the last point where the transition's line leaves the ring, follows the line to the first point after that where the line reaches the ring of `to`, and goes along that ring to the place there. On each ring it goes the shorter way; when both ways are equally long, it goes the way that passes the back side. On a transition to itself the token goes once round the ring, from its place back to its place, setting out toward the back side, the way the loop runs.

Add to **Tracks**:

> Every channel is at least twice as wide as the distance from a forward or back side to the token ring, and every gap between two states at least twice as wide as the distance from a before side to the ring, so the rings of two states never overlap. With `"right"` a channel is then at least as wide as the token at its reserved width plus twice the pointing halo.

Section 14 needs no change. Its path for `retry` in `states-order-payment.json` steps[5] holds under this wording.

### S3-3. BLOCKING: label plates have no place, and their room has no position in the strip (section 7, Tracks; section 12)

Where: section 7, **Tracks**: "Every channel, gap and band is as wide as its tracks need, and wide enough for the label and plate of every transition whose midpoint falls in it." and "They never pass through a state, a label or a token's place." Section 12, **Label plate**. SPEC section 13: "The label sits beside the line at its midpoint."

What:

- **Room without a place.** The file says how much room a strip needs, but not on which side of its line a plate sits, nor where the room lies among the other tracks of the strip and the token's place.
  - In `states-live-socket.json` channel 2, `tab-closed` and `old-drop` run side by side from `open` to `closed`, on tracks 1 and 2. Each plate must sit beside its own line. Nothing puts the room between the two tracks, so with the room at either edge of the channel one plate lies across the other line, or across the pieces that come down to `closed` and `reconnecting`.
  - "Lines never pass through a label" cannot hold when the plate's place is open.
- **Circular widths.** The midpoint by length depends on the widths of the strips, and the widths depend on where midpoints fall. In `states-order-payment.json`, `pending->paid` runs almost straight across channel 2. Its midpoint, and so its plate, falls in the middle of the channel, where the runs of `pending->failed` and `retry` pass at the same level. Whether they cut the plate depends on spacings the file does not give.
- **The empty plate.** An unlabelled transition shows a 12 px plate when taken (section 12), and nothing reserves room for it. Every transition of 7.1 has no label.
- The status glyph, the mark glyph and a callout sit at the label (SPEC section 13), so all three are open as well.
- 3.10 asks a template to give one place for each fact of an object type it adds (its last paragraph). For a bent line, this one is not given.

Proposed wording. In **Tracks**, replace "Every channel, gap and band is as wide as its tracks need, and wide enough for the label and plate of every transition whose midpoint falls in it." with "Every channel, gap and band is as wide as its tracks and lanes need." Replace "They never pass through a state, a label or a token's place." with "They never pass through a state or a token's place, and pass under a plate only as **Label plates** says." Add after **Tracks**:

> - **Label plates.** The *label run* of a transition is its run along channel a + 1 (rules 1 and 2), the loop's run along its track (rule 3), or its run along channel a (rule 4). The midpoint of SPEC section 13 lies on it: the status glyph sits on the line there, and the plate, the mark glyph and a callout beside it. Beside its label run every transition has a lane of its own: on the forward side of the run in a channel, and on the side away from the state for a loop. The lane is as wide as the transition's widest plate over all steps (3.7), or as the 12 px empty plate of section 12 when the transition never has a label. The next track lies beyond the lane. In a gap, the token's place lies beyond every track and lane. The plate is centred on the middle of the run. In a channel, when the run is shorter than the plate, the plate sits in the lane just past the end of the run where its own line does not cross the lane. When another line crosses the lane where the plate sits, the plate moves along the run to the nearest place where no line crosses it and where it stays beside the run, toward `to` when two places are equally near. Where there is no such place, the plate stays, and the lines that cross it pass under it.

I drew this wording on all 18 scenes. No plate covers a state, a token's place or another plate. In the examples, three plates have lines passing under them:

- `states-order-payment.json`: `retry` passes under "charge ok";
- `states-live-socket.json`: `back` and `online` pass under "tab closed", and `back`, `online` and `tab-closed` pass under "connection dropped".

Four plates in my arrangements have lines under them too. The cost is width: by my sizes channel 2 of `states-order-payment.json` grows to about 470 px. If the author prefers another rule, it must be just as exact.

### S3-4. BLOCKING: two lines that cross one channel from its two sides at one level run on top of each other (section 7, Tracks)

Where: section 7, **Tracks**: "it has a track of its own there; tracks never touch, so two transitions between the same two states, in either direction, are always separate lines".

What:

- Tracks are kept apart within each strip. But a line also crosses a channel on its way between a side or a gap and its track. Two such pieces lie on one level when they come from the two sides of the same channel:
  - an end on a state of the layer before the channel and an end on a state of the layer after it;
  - or a gap track of each of the two layers.
  The two pieces overlap whenever the piece from the back side goes to a track beyond the track of the piece from the forward side.
- Two backward transitions that cross (my arrangement A1): states `r`; `a`, `b`; `c`, `d`, with `r->a`, `r->b`, `a->c`, `b->d`, `c->b`, `d->a`. The gaps before `c` and before `a` are both the gaps of first states, each with one track, so they lie at one level. `c->b` comes along the gap before `c` into channel 2 to its track, and `d->a` leaves its track along the gap before `a`. The two lines lie on top of each other: by my sizes for about 84 px with `"right"` and 36 px with `"down"`. Any alignment that puts the two columns level gives the same.
- A root with three successors (my arrangement A3): `r->a`, `r->b`, `r->c`. The piece of `r->c` from the middle of `r` and the piece of `r->a` into the middle of `a` lie at one level and overlap, with both directions.
- The examples escape only because a gap track shifts one of the two columns by 12 px.

Proposed wording. Add to **Tracks**:

> Two lines never cross one channel at the same level from its two sides. Where a piece that meets the layer on the forward side of a channel would lie at the level of a piece that meets the layer on its back side, and the two would overlap, the piece on the forward side moves toward the token side by half the track spacing, together with its end on the state or its track in the gap, and again until it overlaps nothing.

With this rule (`shift.py`) the overlaps of A1 and A3 go, in both directions, and nothing else changes in the 18 scenes.

### S3-5. SHOULD: "Lines cross only where a run along a channel meets a run along a gap or the band" is false (section 7, Tracks)

Where: section 7, **Tracks**.

What: a line also crosses a channel on its way from a side to its track, and these pieces cross the runs of other lines along the same channel. Tracks keep `transitions` order, so nothing can avoid this.

- 7.1: `a->b`, on its way into `b`, crosses the run of `c->a` up channel 1.
- `states-order-payment.json`: `pending->paid` crosses `retry`; `old-cancel` crosses `pending->failed` and `retry`.
- `states-live-socket.json`: `tab-closed` and `old-drop` cross `back`.
- `T1-trial-states.json`: `running->uploading` crosses `retry`.

A builder who writes a test from the sentence sees it fail on every example.

Proposed wording: replace the sentence with "Lines cross only at right angles, where one runs along a channel, a gap or the band and the other crosses that strip." In my 18 drawings with the wording of S3-1 and S3-4, every crossing is of this kind: 38 pieces cross a channel run, 8 gap runs cross a channel, and 2 channel runs cross the band.

### S3-6. SHOULD: where a layer starts, where a state stands across its layer, and how wide a layer is (section 7)

Where: section 7, the table of words ("the states of a layer stand one under another, in layer order from the top"), **The token's place**, **Sizing**.

What:

- Nothing says where the first state of a layer starts along the layer: against the band, or centred on the picture. Nothing says where a state stands across its layer when it is narrower than the widest state there. Both decide which lines run straight and which pieces lie level (S3-4), so two builders draw different pictures.
- A layer is as wide as its states, but the token's place, at the token's reserved width, can be wider.
  - My arrangement A6, with `"right"`: item "A very long token label" (23 characters, under the recommended 28) and tag "try 2" give a token of about 226 px. Layer 0 holds only `r`, 60 px wide. Its token's place reaches about 83 px past the layer, across channel 1, where `r->b` runs through it, and over the token's place of `a` in layer 1.
  - In `states-order-payment.json` the token, about 128 px, is wider than `created` and `shipped`, each alone in its layer. Nothing runs there, but only by chance.

Proposed wording. Add after the table of words:

> - **Places in a layer.** Every layer starts at the outer band: the gap before its first state lies against the band. A layer is as wide as its widest state, the token's place and its widest loop plate, and every state stands centred across its layer.

### S3-7. SHOULD: with reduced motion, nothing says which token shows which tag during a move (8.4; residual of S-2)

Where: 8.4, last bullet; 8.2, bullet `tag`; 8.3.

What: with reduced motion, `move` is one 200 ms fade at T1: the token fades out on P(N−1) and in on P(N). The `tag` action is a waiting change (8.3, 3.10 point 7), so 3.8 starts it at T0. In `states-live-socket.json` steps[4], T0 = T1 = 0: two tokens fade during 0–200 while "attempt 3" cross-fades. The bullet `tag` of 8.2 covers a `place` and a full-motion `move`, not this case. It is the gap S-2 closed for `place`.

Proposed wording. Add to the last bullet of 8.4:

> When the token fades from P(N−1) to P(N), the token that fades out shows the tag of step N−1 and the token that fades in shows the tag of step N, and the `tag` action, which starts at T0 as every waiting change does with reduced motion (3.8), draws nothing more. When P(N) is P(N−1), the tag cross-fades on the resting token during the `tag` action.

### S3-8. NIT: a transition taken at two steps in a row stays filled, which 3.10 point 4 does not allow (8.4, 8.2)

Where: 8.4, **What leaves**: "A transition in both routes stays filled from 0, and its segment does not fill it again"; 8.2, bullet `move`: "unless it is already filled".

What: 3.10 point 4 says a look of one step "leaves as the momentary fields do". By 3.8 a momentary look fades out from 0 over 300 ms, even when the next step gives the same object the same look, as a pulse ring does. The exception reads well; `T1-trial-states.json` steps[6] and [7] take the same three transitions. But it is not among the things 3.10 lets a template add.

Proposed wording: either the orchestrator adds to 3.10 point 4 "A look that an object has at both steps stays, without leaving and coming back", and the file cites it; or 8.4 says "A transition in both routes leaves and fills again like any other: its plate fades out from 0 over 300 ms and fills during the first 300 ms of its segment", and 8.2 drops "unless it is already filled (section 8.4)".

## 3. Layout of section 7, drawn

"Letter" means the file as written, drawn under both readings of the end order. "Proposed" means the wording of S3-1 to S3-6. "Inside ring" means a loop that never leaves its state's token ring. "Overlap" means two lines on top of each other. "Crossing" means a crossing that section 7 forbids. A piece is the part of a line that crosses a strip on its way to a side, a gap or the band.

In the Proposed column, "clear" means: no overlap, no line through a state or a token's place, no plate over a state, a token's place or another plate, and only crossings of the kind S3-5 allows.

**No scene has exactly one picture by the letter.** Every scene with two ends on one side, or with a label, leaves the order of ends and the place of the plates open. No line runs through a state in any drawing. Every label plate has room by the letter, but the room has no place (S3-3).

| Scene | Direction | By the letter | Proposed |
|---|---|---|---|
| 7.1 worked case | right | Either reading gives a crossing (S3-1); loop `c->c` inside ring with a first gap track under 24 px | One crossing: `a->b` into `b` across `c->a` |
| `states-order-payment.json` | right | Pieces cross channel runs (S3-5); the rings of `created` and `pending` overlap across channel 1, so steps[2] has no path (S3-2); the places of three plates in channel 2 are open | Three allowed crossings; `retry` passes under "charge ok" |
| `states-live-socket.json` | down | `try-again` inside ring, so steps[4] has no path (S3-2); two parallel labelled runs in channel 2 with no room between them (S3-3) | Two allowed crossings; lines pass under two plates |
| `T1-trial-states.json` | right | `running->uploading` crosses `retry` (S3-5); plate places open | One allowed crossing; plates clear |
| A1: two backward transitions that cross | right, down | `c->b` and `d->a` overlap at one level across channel 2 (S3-4) | Clear after the half-track shift |
| A2: a loop on every state of a layer of three | right, down | All three loops inside ring; with `"right"`, `r`'s token's place is wider than its layer and `r->a` runs through it (S3-6) | Clear |
| A3: within a layer between states that are not neighbours (`a->c`, `c->a` past `b`, a loop on `b`) | right, down | Runs of rule 2 pass `b` in channel 2 without touching it; `r->c` and `r->a` overlap at one level (S3-4); with `"right"`, `a->c` and `r->c` run through the token's places of `a` and `b` (S3-6) | Clear after the half-track shift |
| A4: backward across two and three layers next to forward ones, two lines in the band, an unreachable state | right, down | Band routing has one answer; one crossing of a gap run under each reading; rings overlap with `"right"`; the loop on `b` inside ring | Two allowed crossings; with `"down"`, lines pass under two plates |
| A5: backward to a state lower than `from`, so the run goes down channel a past `from`; loop | right, down | Crossings under both readings; loop inside ring | Three allowed crossings; with `"right"`, `d->c` passes under the plate of the loop |
| A6: a token far wider than its layer | right, down | With `"right"` the token's place runs into channel 1 and over the token's place of `a` (S3-6) | Clear |
| A7: one state with three backward lines and a loop | right, down | Crossings under both readings; loop inside ring; no line leaves a ring twice | Eight allowed crossings; with `"right"`, `x->c` passes under the plate of the loop |

## 4. Time

From the files plus 3.8 and 3.10. The script agrees.

**`states-order-payment.json` steps[5].** P(4) = `pending`. Route(5) = [`pending->failed`, `retry`], both shown at steps[4]. There is no camera action, and nothing appears: T0 = T1 = 0. Step 4 has a focus and step 5 has none. The tag goes from `null` to "retry 1".

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | — | 0 | 800 | 800 |
| `callout:0` | retry | 0 | 300 | 300 |
| `move` | pending->failed, retry | 0 | 2400 | 2400 |
| `pulse:failed` (`to` of segment 0) | failed | 1200 | 300 | 1500 |
| `tag` (waits for the move) | — | 2400 | 300 | 2700 |

`minMs` = 2700, as section 14 says.

**`states-live-socket.json` steps[4].** P(3) = `open`. Route(4) = [`open->reconnecting`, `try-again`, `try-again`]. T0 = T1 = 0. `open` is the `to` of no transition of the route, so `set:open` does not wait. The tag goes from `null` to "attempt 3".

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:open` | open | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `callout:0` | try-again | 0 | 300 | 300 |
| `move` | open->reconnecting, try-again, try-again | 0 | 3600 | 3600 |
| `pulse:reconnecting` (`to` of segment 0) | reconnecting | 1200 | 300 | 1500 |
| `tag` (waits for the move) | — | 3600 | 300 | 3900 |

`minMs` = 3900, as section 14 says.

**`states-live-socket.json` steps[6]**, my choice. The camera goes from `"all"` to a list: T0 = 800. Nothing appears: T1 = 800. P(5) = `open`, and `at` gives `reconnecting`. `open->reconnecting` is the only visible transition between the two, so rule 2 gives Route(6) = [`open->reconnecting`]. The tag goes from `null` to "attempt 5".

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | open, reconnecting, offline | 0 | 800 | 800 |
| `set:open` | open | 800 | 800 | 1600 |
| `title` | — | 800 | 300 | 1100 |
| `move` | open->reconnecting | 800 | 1200 | 2000 |
| `tag` (waits for the move) | — | 2000 | 300 | 2300 |

`minMs` = 2300. Round 2 had 2000 by the old file. The step is not in section 14, so nothing there needs changing.

The other tables of section 14, steps[4] of `states-order-payment.json` (1600) and steps[8] of `states-live-socket.json` (3500), also agree with the script.

## 5. Mechanical check

`check_states.py` checks, by the file and 3.2 to 3.9:

- unknown fields on scenes, states, transitions, steps, callouts and `ref` entries;
- ids, derived ids, duplicates, and explicit ids where two transitions share their ends;
- `show` and `hide`, including a show while an end is hidden;
- patch keys and statuses per type (no `active`; transitions take only `idle`, `error` and `off`), and `mark` values;
- `focus`, `pulse`, `callout` and `camera` on visible objects;
- `at` with `via`, an empty `via`, `via` naming a state, `via` while the token is off, the chain, a hidden transition in `via`, the token's state visible, rule 2 of the route with several candidates;
- the four warnings of section 13, and every limit of 3.9 and of section 11;
- the action list and `minMs` of every step.

I seeded 18 faults into `states-order-payment.json`, among them `at` with `via`, a broken chain, `via` naming a state, `active` on a state and on a transition, a badge on a transition, hiding the token's state, an ambiguous `at`, a tag while the token is off, and `show` with a hidden end. It reports all 18.

**Result: no errors and no warnings** in `states-order-payment.json`, `states-live-socket.json` and `T1-trial-states.json`. One note, not a rule: `T1-trial-states.json` steps[5] to [7] still count the retries with a badge on `retrying`, where section 1 now advises the tag.

## 6. Conformance to SPEC 0.12

Points 1 to 7 and 9 to 12 of 3.10 conform. Points 8 and 13 are not used. Only these are wrong:

- **Last paragraph of 3.10**, one place for each fact: on a bent line the place of the label, and with it of the status glyph, the mark glyph and a callout, is not given (S3-3).
- **Point 4**: the taken look stays across two steps instead of leaving as a momentary look does (S3-8).
- **3.8, reduced motion**: the drawing of a move combined with a waiting `tag` is not defined (S3-7).

VERDICT: changes required
