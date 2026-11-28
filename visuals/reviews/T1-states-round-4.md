# Review: template `states`, round 4

Reviewer: independent. I wrote neither `visuals/spec/states.md` nor rounds 1 to 3. I read `visuals/SPEC.md` 0.16 in full, `visuals/spec/states.md`, its examples `visuals/examples/states-order-payment.json` and `visuals/examples/states-live-socket.json`, the trial scene `visuals/reviews/T1-trial-states.json`, the parts on states of `visuals/reviews/T1-states-timeline-checklist-round-1.md` and `-round-2.md`, and `visuals/reviews/T1-states-round-3.md` with the arrangement files its scratchpad still holds.

The yardstick is SPEC 3.7 of 0.16: placement and routing are the builder's wherever the file does not fix them. So "two builders would draw different routes" is not a finding here. A finding is a requirement that is missing, cannot be checked on a screenshot, contradicts another requirement or a fixed rule, or cannot be met for some scene the template allows.

Step indexes start at 0, as in `steps[5]`. Times are in milliseconds. "3.8", "3.10 point 7" and "SPEC section 13" are parts of SPEC 0.16. "7.1", "requirement 9" and "8.4" are parts of `states.md`.

**Sizes I assume** where a size decides something. A state with one line of text is a pill 36 px high, with two lines 48 px. An arrowhead is 8 px across. A corner glyph is 12 px. The pointing halo is 12 px. The token is 24 px high. The verdict on a scene changes only where a finding says so.

**Scripts and scenes** (temporary, in my scratchpad `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/7c8cfcd2-5d5e-41ef-b0f2-52ec365f3db3/scratchpad/`):

- `chk.py` is the mechanical check. It also computes the action list and `minMs` of every step, the layers of 7.1, and which side of which state every line end meets under requirements 5 to 8.
- `n1-review.json`, `n2-player.json`, `n3-crowded-top.json` and `n4-unreachable.json` are my four new scenes, described in section 3.3.

## 1. Findings

Totals: 2 BLOCKING, 6 SHOULD, 1 NIT.

### F1. BLOCKING: a side of a state can be too short for the ends the requirements put on it, and 7.1 lets no state grow (7.1 Sizing; requirements 1, 5 to 9)

Where: 7.1, **Sizing**: "A state is sized for its longest `label` and `sublabel` over all steps (3.7)." Requirement 1: "No line runs through a state, its signs, …". Requirement 9: "their ends are spread along that side, apart".

What:

- **Every end has a fixed side.** Requirements 5 to 8 put the ends on fixed sides:
  - every forward line leaves from the forward side;
  - every incoming forward line ends on the back side, where the entry arrow also is;
  - every loop end and every backward end goes to the before side.

  Requirement 9 wants the ends on one side apart. Requirement 1 keeps them off the state's signs, which sit on its corners: status top-left, mark bottom-left, badge top-right.
- **Two sides are short.** 7.1 sizes a state for its text and for nothing else. A state is a pill (section 12), so two of its sides are its rounded ends. A rounded end is as long as the pill is high, about 36 px for one line of text. With `"right"` these are the forward and back sides. With `"down"` they are the before and token sides. The file also never says which part of a pill's outline counts as which side.
- **Scenes with no picture.** These scenes stay within the recommended limits of 3.9 and section 11. I count ends 6 px apart, as F5 proposes; any readable spacing gives the same answer.
  - **N1, `"right"`.** `review` leads to six outcomes, and each outcome leads to `closed`. All six outcomes stand in layer 1, so six arrowheads meet the back side of `closed`: its left rounded end. They sit between the status cross (`error`, steps[2]) and the mark glyph (`changed`). They need about 78 px. The end is 36 px high and about 56 px round.
  - **N3, `"right"`.** `open` is second in its layer and has two loops (`note`, `reassign`). `reply` and `reopen` come back to it, and `bounce` goes back from it. That makes seven ends on its top, four of them arrowheads. A pill sized for "Open" has a straight top of about 30 px, with the busy dots and the badge "3 notes" on its corners.
  - **N2, `"down"`.** `playing` has two loops (`next`, `seek`). `resume` and `recovered` come back to it, and `stop` goes back from it. That makes seven ends on its before side, its left rounded end, four of them arrowheads. They sit between the busy dots and the `changed` glyph.
  - **A7 of round 3, `"right"`.** Five ends meet the top of `x`, labelled "X". A pill sized snugly for "X" has a straight top of about 10 px.
  - **7.3 itself.** Three ends meet the top of `c` ("C"). They fit only if `c` is wider than "C" needs.
- **Something must give way.** Either requirement 9 or requirement 1 yields, or a state may grow. A builder who lets ends overlap or cross a glyph hides a fact. A builder who makes the state larger breaks 7.1.
- **Why growth is the better fix.** A state made larger for its ends still fits its text, so I read growth as within 3.7. The other fix would be a validation error when a side gets more ends than it holds, and a model cannot work that out.

Proposed wording. Replace **Sizing** in 7.1 with:

> - **Sides and size of a state.** With `"right"` the back and forward sides of a state are the left and right rounded ends of its pill, and the before and token sides its top and bottom straight edges. With `"down"` the before and token sides are the left and right rounded ends, and the back and forward sides the top and bottom straight edges. A state is sized for its longest `label` and `sublabel` over all steps (3.7). Where the ends that meet one of its sides do not fit on that side as requirement 9 asks, clear of every sign the state has at any step, the state is made larger until they fit: wider for a straight edge, taller for a rounded end, and never taller than it is wide. Its size is the same at every step, and its text stays centred.

### F2. BLOCKING: a token at rest can sit as near another state as its own (7.1, The token's place; requirement 2; 7.3)

Where: 7.1: "The token rests on the token side of its state, outside the state's pointing halo (SPEC section 13), with its centre level with the middle of the state." Requirement 2: "The token places of two states never overlap each other, a state or a label plate." 7.3: "The token's place of `b`, under `b`, lies above the loop of `c`".

What:

- **The fact at stake.** Where the token is now is the one fact this template exists for. Section 1 says: "Where the thing is now is shown by the token alone." The file fixes the side of the place and keeps the place outside the halo. Nothing keeps the next state, its loop or its lines away from the place.
- **A tight layer misleads.** With `"right"`, a state's token place lies in the gap above the next state of its layer. With `"down"`, it lies in the gap left of the next state. A builder who packs a layer tightly can put the place of `b` in 7.3 a few pixels above the loop of `c` and above `c`. The token resting at `b` then sits nearer `c` than `b`, and it reads as being on `c` or on its loop. The viewer has no reason to know that the token always rests below (or right of) its own state.
- **A line between a state and its place misleads too.** Requirement 1 forbids a line only from running through the place. A line that passes between a state and its own place makes the token look as if it sat on that line, half-way along a transition.
- **Both pictures meet all eleven requirements.**

Proposed wording. Replace requirement 2 with:

> 2. **Token places stay clear and belong to their state.** The token places of two states never overlap each other, a state or a label plate. Nothing lies between a token's place and its own state: no line, loop or plate. The gap between a token's place and its own state is at most half the distance from the place to any other state, and smaller than its distance to any plate and to any line that does not end at its own state.

In 7.3, replace the last sentence with: "The token's place of `b`, under `b`, lies above the loop of `c`, much nearer to `b` than to that loop, and is crossed by nothing."

### F3. SHOULD: the joins of the token's path must stay outside the halo, but the line starts inside it (7.1, The token's path; 8.2; section 14)

Where: 7.1: "The path of one segment (section 8.2) runs from the token's place at `from` to where the transition's line leaves `from`, along the line as it is drawn, and from where the line reaches `to` to the token's place there. … The two short joins between the place and the line stay outside the state's pointing halo".

What:

- **The joins cannot reach the line.** A line leaves `from` at its outline. It reaches `to` with its arrowhead on the outline. Both points lie inside the pointing halo, which lies outside the body. A join that ends at either point cannot stay outside the halo.
- **The two readings give different paths.**
  - Read one way, the token's centre runs along the line to the outline. A token up to 200 px wide ("Live page socket" with "attempt 5") then lies over the body and label of the state at the start and end of every segment, and covers the arrowhead.
  - Read the other way, the join meets the line where the line crosses the edge of the halo, and the path leaves out the ends of the line.

  The length of the path depends on the reading, and with it every frame of every move, including the one frame fact of section 14 (steps[5] at 1800).
- **A loop must reach out.** A loop must reach beyond the halo, or the token has no loop to go round. Nothing says so. Round 3 found loops that stayed inside the token ring of its time (S3-2); with the halo the same can happen.
- **"Short" is wrong for loops.** With `"right"`, a loop sits on the top and the token's place at the bottom. The joins of a loop then go half way round the state.
- **The citation is loose.** "As SPEC 3.7 says for motion along a line" does not fit: 3.7 speaks of a fraction of a line's length, and the joins are this template's own (3.10 point 7).

Proposed wording. Replace **The token's path** in 7.1 with:

> - **The token's path.** The token travels along the drawn line of each transition it takes. The path of one segment (section 8.2) has three parts: a join from the token's place at `from` to the point where the transition's line leaves the pointing halo of `from` (SPEC section 13); the line as it is drawn, from there to the point where it enters the pointing halo of `to`; and a join from there to the token's place at `to`. A loop leaves and re-enters the halo of its state, so its path is a join, the loop between those two points, and a join. The joins run outside the halo; their course is the builder's, deterministic. At time t the token is at the fraction e(u) of the length of the whole path, joins included, by the curve of 3.8 (3.10 point 7).

In section 14, steps[5], replace "half the length of the drawn line of `retry`, with its joins, from its place under `failed` to its place under `pending`" with "half the length of its path along `retry`, from its place under `failed` to its place under `pending`: the drawn line of `retry` outside the two halos, with its two joins".

### F4. SHOULD: requirement 7 puts a loop's ends at the ends of the side, which 7.3 does not do and which forces a crossing at the state (requirement 7; 7.3)

Where: requirement 7: "It leaves the state at the end of that side nearer the back side and re-enters at the end nearer the forward side, where its arrowhead is." 7.3, row `c->a`: "from the top of `c`, left of the loop".

What:

- **The literal reading forces a crossing.** "The end of that side" names a point of the side itself: its end. Read so, a loop spans the whole before side. Every other end on that side then lies between the loop's two ends, inside the loop, and its line must cross the loop next to the state. Requirement 4 forbids that. In 7.3, `c->a` on the top of `c` then has no picture at all.
- **7.3 reads it the other way.** There, the loop's out-end is the one of its two ends nearer the back side, and `c->a` leaves left of the loop. The file needs that reading. But a reviewer of the built template can fail a correct picture on the words of requirement 7.

Proposed wording. Replace requirement 7 with:

> 7. **Loops.** A transition to itself is a loop on the before side of its state, with both its ends on that side: it leaves the state at the one of them nearer the back side and re-enters, with its arrowhead, at the one nearer the forward side. The token goes round it that way. Other lines meet the side beside the loop, not between its ends, in the order requirement 9 gives.

In 7.3, row `c->c`, column "Sides", write: "top of `c`: out at the loop's left end, back at its right end".

### F5. SHOULD: "apart", "a clear angle" and "away from" have no measure, so requirements 4 and 9 cannot be judged on a screenshot (requirements 4 and 9)

Where: requirement 4: "run side by side, apart", "cross at a clear angle, away from every state, plate and token place". Requirement 9: "spread along that side, apart, in an order chosen so that the lines do not cross near the state where another order would avoid the crossing".

What:

- **These words carry the gate.** 7.2 is now the gate for the built layout, and these words carry most of it. Is 2 px between two lines "apart"? Is a 20° crossing "clear"? Is 3 px from a plate "away"? As written, that is the reviewer's taste. F1 shows that the answer decides whether a picture exists at all.
- **The last clause of requirement 9 is hard to check.** It asks the reviewer to imagine other orders and to judge "near". Requirement 4 already forbids crossings near any state, so requirement 9 can simply say what it counts.

Proposed wording. In requirement 4, replace everything after its first sentence with:

> Lines that share a stretch run side by side, at least 6 px apart centre to centre, so two transitions between the same two states, in either direction, are always two lines. Where two lines cross, they cross at an angle of at least 45°, outside the pointing halo of every state, and at least 6 px from every plate and token place.

Replace requirement 9 with:

> 9. **Ends on a side.** Where several lines meet one side of a state, their ends are spread along that side, at least 6 px apart centre to centre, with no two arrowheads touching, and clear of the state's signs. Their order gives the fewest crossings among the lines that meet that side.

The author may pick other values. What matters is that there are values.

### F6. SHOULD: the status glyph of a transition has two places, and "level with the plate" cannot hold beside a level stretch (requirement 3; section 12; section 3; SPEC 3.10 last paragraph)

Where: requirement 3: "at the midpoint of the line as SPEC section 13 says or, where requirement 1 or 2 does not allow that, as near to the midpoint as they allow. … The status glyph sits on the line level with the plate". Section 12, Transition: "label beside the midpoint, status glyph on the line at the midpoint".

What:

- **Two places for one fact.** Where requirement 3 moves a plate away from the midpoint, section 12 keeps the status glyph at the midpoint and requirement 3 moves it with the plate. 3.10 (last paragraph) asks for one place for each fact.
- **"Level with" cannot hold.** "Level with" means at the same height. A plate beside a level stretch of a line sits above or below the line, so a glyph on the line is never level with it. The intended point is the point of the line next to the plate.
- **The list of limits is short.** "As near to the midpoint as they allow" names requirements 1 and 2 only. The plate is also bound by the rest of requirement 3 and by requirement 4 ("away from every … plate").
- **Two things the plate may cover.** Requirement 3 does not keep the plate off a sign that a state wears outside its body, such as a badge, or off the entry arrow.

Proposed wording. Replace requirement 3 with:

> 3. **Labels.** Each transition has one label point on its line: the midpoint of its length, as SPEC section 13 says, or, where the other requirements leave no room for the plate there, the nearest point of the line where they do. The label plate sits beside the line at the label point, nearer to its own line than to any other line, and covers no state, sign, token place, other plate or the entry arrow. The status glyph sits on the line at the label point, the mark glyph just before the label, and a callout on the transition at the plate.

In section 12, row Transition, replace "label beside the midpoint, status glyph on the line at the midpoint" with "label plate beside the line and status glyph on it, both at the label point of requirement 3 of section 7.2". In section 3, row `mark`, `focus`, `pulse`, `callout`, `camera`, transition column, replace "a callout sits at the label, or at the midpoint without one (SPEC section 13)" with "a callout sits at the plate, at the label point (section 7.2, requirement 3)".

### F7. SHOULD: three things a picture that meets all eleven requirements can still get wrong (requirements 5 and 6; two new requirements)

What:

- **A forward line that goes round a layer.** Requirement 5 fixes only the two sides a forward line meets. A router may meet a wide token place or a plate in the space between two layers. It can then send a forward line over the top of a layer, which is the course requirement 8 gives backward lines. Going forward and going back then look alike. Requirement 6 has the same gap for a line within a layer.
- **A line that grazes a state.** Requirement 1 forbids only running through a state. A line that passes 1 px from a state it does not end at looks as if it ended there.
- **A callout over the token.** Section 3 says only that a callout on a state "sits beside the body", on any side, so it can lie on the token's place. `states-live-socket.json` steps[2] pins a callout to `closed` just as the token arrives there. SPEC section 13 keeps text off text, which protects the token's label. It does not protect a token without `item`, or an empty taken plate.

Proposed wording. Add to requirement 5: "Between its ends it stays in the space between the two layers and never passes around the before end or the token end of either." Add to requirement 6: "It never passes around the before end or the token end of the layer." Add two requirements:

> 12. **Clear of other states.** A line keeps outside the pointing halo of every state it does not end at.
>
> 13. **Callouts.** No callout covers the token at rest, the token's place of the state it points at, or a taken plate.

### F8. SHOULD: a state that the root cannot reach is drawn as the last stage of the life (7.1, Layers; section 13; section 1)

Where: 7.1: "States that cannot be reached from the root form one extra layer after the last one." and "This order is what the viewer reads as earlier and later."

What:

- **The picture says these states come last.** The extra layer comes after the last one. Yet a thing with two beginnings is a common case. In my scene N4 (`"down"`), an account begins at `signup` or at `imported` (from an old system), and `imported` → `migrating` → `active`. With `"start": "signup"`, the script puts `imported` and `migrating` in the last row, under `suspended`. `migrating->active` is then drawn as a backward line, and the picture reads "after a suspension the account is imported". All eleven requirements hold.
- **The model is never told.** `validateScene` is silent, so the model never learns that its scene reads wrongly.

Proposed wording. Add a row to the warnings of section 13:

> | A state cannot be reached from the root | `"imported" cannot be reached from "signup", so it is drawn after the last layer, as if it came last. Lead to it from an earlier state, or begin the scene at a state from which every state can be reached.` |

Add to section 1, **Common cases**:

> - **Two beginnings.** When the thing can begin in more than one state, add a state before them, such as `"new"`, make it the `start`, and lead from it to each beginning. A state that `start` cannot reach is drawn last.

### F9. NIT: three wordings (7.1, The token's place; 8.4, What leaves; requirement 11)

- **7.1.** "with its centre level with the middle of the state": with `"right"` the token is below its state, so its centre is never level with the state's middle. Proposed: "centred on the middle of that side".
- **8.4.** The first sentence ("the taken look of every transition of Route(N) that is not in Route(N+1) fades out") leaves out what the second ("A transition in both routes leaves and fills again like any other") puts back in. Proposed:

  > - **What leaves.** When step N+1 starts, the taken look of every transition of Route(N) fades out from 0 over 300 ms, with the momentary fields of 3.8. A transition that is also in Route(N+1) fills again during the first 300 ms of its first segment there; while the fade-out and the fill overlap, the plate is drawn at the fuller of the two. Within one route, a transition taken twice fills once, at its first segment.

- **Requirement 11.** "The picture depends on the scene alone: not on the step": the picture does depend on the step, through the token, the statuses and what is hidden. Proposed: "The places of states, token places, lines, plates and the entry arrow depend on the scene alone: not on the step, not on which objects are hidden at a step, and not on the viewer's view."

## 2. Round 3 findings S3-7 and S3-8

S3-1 to S3-6 were about the exact routing that SPEC 3.7 of 0.16 has since left to the builder. I did not judge them again.

| Finding | State | Reason |
|---|---|---|
| S3-7 | resolved | The last bullet of 8.4 now has the wording round 3 proposed. Take reduced motion in `states-live-socket.json` steps[4]: the token fading out on `open` shows no tag, the token fading in on `reconnecting` shows "attempt 3", and the `tag` action (0 to 200) draws nothing more. The case T1 > T0 also works: the resting token keeps the old tag from T0 until the move's fade at T1 |
| S3-8 | resolved | 8.2 has dropped "unless it is already filled", and 8.4 lets the plate leave and fill again |

**The author's sentence** ("while the two overlap, the plate is drawn at the fuller of the two"):

- **It is well defined.** The fade-out and the fill are linear fades of the same look, so "the fuller" is the larger fraction, a pure function of t.
- **3.10 point 4 is kept.** The old look still leaves, as point 4 asks; the new fill only masks it.
- **The overlap is rare.** It happens only when the transition's first segment in the new route starts before 300 ms. With the default schedule, that means it is the first transition of the new route and T1 = 0. Then the plate dips to half at 150 ms and fills again by 300. An example is `queued->running` in `T1-trial-states.json` steps[7], whose route repeats that of steps[6].
- **Everywhere else it reads right.** The plate empties and fills again when the token reaches it, which reads as "taken again".

I accept the sentence. F9 only tidies the sentence before it.

## 3. Section 7 against the yardstick

### 3.1 What 7.1 fixes

| Rule | What depends on it | Exact enough to build one way? |
|---|---|---|
| Which way the picture reads, the table of words | the story: the direction of the life | Yes. What each word means on a pill is not said (F1) |
| Layers | the story: earlier and later. Requirements 5 to 8 use the layers | Yes: shortest directed distance over all transitions, breadth-first order within a layer. My script computes it on 15 scenes, and no transition skips a layer forward. The extra layer tells a wrong story (F8) |
| The token's place | the story: where the thing is. Time: every path starts there | Side and reserved width are fixed. "Level with" is misworded (F9). The distance to the state is free, and that can mislead (F2) |
| The token's path | time: every frame of a move | It contradicts itself at the halo (F3) |
| The entry arrow, the sign of a final state | the story | Yes |
| Reserved from step −1, What never moves | time and the selection: a jump draws the same places | Yes |
| Sizing | the room for ends | Too strict (F1) |

Two items are in the wrong column. The distance of the token's place from its state needs a requirement, not a number (F2). The sides of a pill need a fixed definition (F1). Otherwise every fixed rule changes the story or feeds time, and nothing fixed should be left to the builder.

### 3.2 The requirements, one by one

| Requirement | Pass or fail from a screenshot? | Contradicts |
|---|---|---|
| 1 | Yes, with one caveat. Reserved places are invisible where nothing is drawn: hidden objects, the places at states the token never visits, and a place at its full reserved width. A reviewer checks them on a variant of the scene that shows everything and visits every state with the longest tag. By requirement 11 that changes no place | 7.1 Sizing, together with requirement 9 (F1) |
| 2 | Yes, with the same caveat | Too weak to keep the token on its own state (F2) |
| 3 | Mostly. "Level with the plate" fails beside a level stretch (F6) | Section 12 (F6) |
| 4 | No: "apart", "clear angle" and "away from" have no measure (F5) | — |
| 5, 6 | Yes, once the sides of a pill are defined (F1) | — |
| 7 | Yes, but its words fail the picture of 7.3 (F4) | Requirement 4, under the literal reading (F4) |
| 8 | Yes | — |
| 9 | No, for "apart" and "near" (F5) | Requirement 1 and 7.1 Sizing (F1) |
| 10 | Yes | — |
| 11 | Yes, by comparing two steps (wording, F9) | — |

### 3.3 Does a picture that meets all eleven exist?

"Exists" means I sketched a picture that meets all eleven requirements, with the readings that F3 to F6 propose. Layers and side ends come from `chk.py --layers`. The arrangements A1 to A7 are those of round 3.

| Scene | Direction | Tightest place | Picture |
|---|---|---|---|
| 7.3 | right | top of `c`: both ends of the loop and `c->a`. Top of `a`: two arrowheads | Exists: the one 7.3 describes, with requirement 7 read as 7.3 reads it, and `c` a little wider than "C" needs. Read as requirement 7 is written, `c->a` leaves between the loop's ends and must cross the loop at `c`, so there is none (F4) |
| `states-order-payment.json` | right | right end of `pending` (two lines of text): three ends, no arrowheads | Exists. Layers: `created`; `pending`; `paid`, `cancelled`, `failed`; `shipped`. `created->pending` runs straight across. From `pending` three lines fan out to `paid`, `cancelled` and `failed`, with their plates spread along the fan. `retry` leaves the top of `failed`, runs left under the token's place of `cancelled`, and climbs the middle of the space between layers 1 and 2. On the way it crosses `old-cancel` and `pending->paid` at right angles, between their plates; every route crosses those two. It then passes over `pending` and comes down into its top. `give-up` runs round the right of layer 2 from `failed` up into the right end of `cancelled`, with its plate beside the upright stretch. `paid->shipped` runs straight. The token places (about 128 px for "Order" with "attempt 3") sit under their states |
| `states-live-socket.json` | down | left end of `reconnecting` (two lines): `back`, both ends of `try-again`, and the mark glyph | Exists. Rows: `connecting`; `open`; `closed`, `reconnecting`; `offline`. The entry dot sits above `connecting`, and `connecting->open` runs straight down. From the bottom of `open`, `tab-closed` and `old-drop` run side by side to the top of `closed`, with "tab closed" left of the pair and "connection dropped" right of it. `open->reconnecting` runs to the top of `reconnecting`. On the left end of `reconnecting`, top to bottom: `back`, then the out-end and the in-end of `try-again`. The loop bulges into the space between `reconnecting` and the token's place of `closed` (about 205 px), with its plate left of the loop. `back` climbs that space, crosses `tab-closed` and `old-drop` between the rows (any route must), and enters the left end of `open`. `give-up` runs straight down. `online` runs up left of `closed` and `open` into the left end of `connecting` |
| `T1-trial-states.json` | right | right end of `retrying` (two lines): one arrowhead, one out | Exists. `queued->running` runs straight, and `running` fans out to `uploading` and `retrying`. `uploading->retrying` runs round the right of layer 2 into the right end of `retrying`, with `give-up` leaving below it. `retry` leaves the top of `retrying`, runs left under the token's place of `uploading`, climbs between layers 1 and 2 (crossing `running->uploading`), passes over `running` and comes down into the top of `queued` |
| A1 | both | — | Exists: `c->b` and `d->a` cross once, at a right angle, in the middle of the space between layers 1 and 2 |
| A2 | both | between a token's place and the loop of the next state | Exists: each loop sits in that space, with the place much nearer its own state. With `"right"`, `r->c` leaves `r` low and passes right of the wide token's place of `r` |
| A3 | both | right of layer 1 | Exists: `a->c` and `c->a` are nested right of the layer, with each plate on the outer side of its upright stretch, one above the other |
| A4 | both | above the row | Exists: `c->a`, `c->r` and `x->r` are nested over the row, `c->a` lowest and above the loop of `b` and its plate. On top of `c`, `c->a` leaves left of `c->r`; on top of `r`, `x->r` enters left of `c->r` |
| A5 | both | top of `c`: `d->c` and the loop | Exists: `d->c` comes down into the top of `c`, right of the loop. `b->r` crosses `r->a` once |
| A6 | both | the token's place of `r`, about 83 px wider than its layer | Exists: the space between layers 0 and 1 is wider than that overhang, and `r->b` passes right of the place |
| A7 | right | top of `x` ("X"): five ends | None at text size: about 10 px of straight top for five ends. It exists only if `x` may grow (F1). Round 3 called it clear, under its own rule of ends at equal steps across the whole state |
| A7 | down | left end of `x`: five ends, one arrowhead | Exists, just: the ends spread round the whole rounded end |
| N1 (new) | right | back side of `closed`: six arrowheads | None: requirement 9 or 1 must give way, or `closed` must grow (F1) |
| N2 (new) | down | before side of `playing`: seven ends, four arrowheads | None (F1) |
| N3 (new) | right | top of `open`: seven ends, four arrowheads | None (F1) |
| N4 (new) | down | — | Exists, but it tells a wrong story (F8). `imported` and `migrating` stand in the last row. Their two lines within that row run below it. `migrating->active` passes left of `suspended` into the left end of `active`, beside `suspended->active` |

The new scenes, all within the recommended limits:

- **N1** (`"right"`, `"start": "review"`). States: `review`, `approved`, `rejected`, `withdrawn`, `stale`, `duplicate`, `spam`, and `closed` (`final`, `"change": "changed"`). Transitions: `review` to each of the six, and each of the six to `closed`, all labelled. The steps put the token on `review`, then on `stale` with tag "day 30", then on `closed`, which gets status `error` and badge "auto-closed".
- **N2** (`"down"`, `"start": "idle"`). States: `idle`, `loading`, `playing` (`"change": "changed"`), `paused`, `buffering`. Transitions: `idle->loading`, `loading->playing`, `playing->paused`, `playing->buffering`, `resume` (`paused` to `playing`), `recovered` (`buffering` to `playing`), `next` and `seek` (`playing` to itself), and `stop` (`playing` to `idle`). One step sets `playing` to `busy` with badge "track 3".
- **N3** (`"right"`, `"start": "new"`). States: `new`, `triage`, `open`, `waiting` ("Waiting on customer"), `solved`, and `closed` (`final`). Transitions: `new->triage`, `new->open`, `triage->open`, `open->waiting`, `open->solved`, `reply` (`waiting` to `open`), `note` and `reassign` (`open` to itself), `reopen` (`solved` to `open`), `bounce` (`open` to `new`), `solved->closed`, and `spam` (`waiting` to `closed`). One step sets `open` to `busy` with badge "3 notes".
- **N4** (`"down"`, `"start": "signup"`). States: `signup`, `active`, `suspended`, `imported` ("from the old system"), `migrating`. Transitions: `signup->active`, `active->suspended`, `suspended->active`, `imported->migrating`, `migrating->active`, and `bad-import` (`migrating` to `imported`).

### 3.4 What a viewer could still find wrong in a picture that meets all eleven

| What the viewer sees | Caught by |
|---|---|
| The token at rest sits nearer another state, or on a line between itself and its state | F2, requirement 2 |
| A forward line goes over a layer and looks like a way back | F7, requirements 5 and 6 |
| A line grazes a state and seems to end there | F7, requirement 12 |
| A callout hides the token, or a taken empty plate | F7, requirement 13 |
| Ends crowd or overlap a glyph on a busy side | F1 and F5, requirement 9 |
| A second beginning is drawn as the end of the life | F8, a warning |

## 4. Lines, the token's path and places in 8.2, 8.4, section 12 and section 14

- **Nothing of the removed construction is left.** I searched for ring, track, channel, gap, band, lane, strip and piece, and none remains.
- **8.2.** `move` runs along "the drawn line of that transition joined to the token's places at its two ends (section 7.1)". That is right; what the joins are is F3.
- **8.4.** It has no words of place. Its plate rules hold.
- **Section 12.** The Token row follows the drawn line. The Transition row contradicts requirement 3 on the status glyph (F6).
- **Section 14.** Every time in it can be computed from the file alone. The one fact of place, that at steps[5] and t = 1800 the token is half-way along its path for `retry`, can be computed from the file plus the builder's layout once F3 says where the path joins the line. Its use of requirement 8 is right: `failed` is in layer 2 and `pending` in layer 1.

## 5. Time

I worked these by hand from section 8 and SPEC 3.8 and 3.10, then compared them with `chk.py`. The ordering of actions that share a start (3.8, with `move`, `place` and `tag` after `token`) agrees too.

| Step | Schedule | `minMs` | Section 14 |
|---|---|---|---|
| order-payment steps[4] | There is no `camera` action, so T0 = 0. Four `appear` actions make T1 = 800. Each `appear` (`failed`, `pending->failed`, `retry`, `give-up`) runs 0 to 800. `set:cancelled` runs 0 to 800 and does not wait, because a jump has no waiting changes. `mark:old-cancel` and `focus` run 0 to 800, `title` 0 to 300, and `place` (on `pending`) 800 to 1600 | 1600 | 1600 |
| order-payment steps[5] | T0 = T1 = 0. `focus` runs 0 to 800 and `callout:0` 0 to 300. `move` (`pending->failed`, `retry`) runs 0 to 2400. `pulse:failed` runs 1200 to 1500, because segment 0 ends at `failed`. `tag` runs 2400 to 2700, after the move | 2700 | 2700 |
| live-socket steps[4] | T0 = T1 = 0. `set:open` runs 0 to 800: no segment ends at `open`. `focus` runs 0 to 800 and `callout:0` 0 to 300. `move` (`open->reconnecting`, `try-again`, `try-again`) runs 0 to 3600. `pulse:reconnecting` runs 1200 to 1500. `tag` runs 3600 to 3900 | 3900 | 3900 |
| live-socket steps[8] | `camera` runs 0 to 800, so T0 = 800. Nothing appears, so T1 = 800. `set:offline` runs 800 to 1600, `move` (`online`, `connecting->open`) 800 to 3200, and `set:open` 3200 to 3500, because segment 1 ends at `open` | 3500 | 3500 |

All four agree with section 14, as the author says. For every other step the script gives:

| Scene | `minMs` of steps[0] onward |
|---|---|
| `states-order-payment.json` | 0, 800, 1500, 1500, 1600, 2700, 1500, 1200, 1600, 2300 |
| `states-live-socket.json` | 800, 1500, 1500, 1600, 3900, 1500, 2300, 1500, 3500 |
| `T1-trial-states.json` | 800, 1200, 1200, 1500, 800, 2400, 3600, 3600, 4700 |

## 6. Mechanical check

**What `chk.py` checks**, by the file and SPEC 3.2 to 3.9:

- **Fields:** unknown fields on scenes, states, transitions, steps, callouts and `ref` entries.
- **Ids:** id patterns, derived ids, duplicates, and the explicit ids needed where two transitions share their ends.
- **`show` and `hide`:** including a `show` while an end is hidden.
- **Patches:** patch keys and statuses per type (no `active`; transitions take only `idle`, `error` and `off`), and `mark` values.
- **References:** `focus`, `pulse`, `callout` and `camera` name only visible objects.
- **`at` and `via`:** both in one step, an empty `via`, `via` naming a state, `via` while the token is off, a broken chain, a hidden transition in `via`, a hidden token state, and rule 2 of the route with several candidates.
- **Warnings and limits:** the four warnings of section 13, and every limit of 3.9 and section 11.
- **Time:** the action list and `minMs` of every step.

**Seeded faults.** I seeded 18 faults into `states-order-payment.json`:

- `at` with `via`;
- a broken chain;
- `via` naming a state;
- `active` on a state, and on a transition;
- a badge on a transition;
- hiding the token's state;
- `via` while the token is off;
- `via` along a hidden transition;
- a tag while the token is off;
- `show` with a hidden end;
- an empty `via`;
- an unknown step field;
- `at` naming no state;
- an ambiguous `at`;
- two transitions with one pair of ends and no ids;
- `focus` on a hidden state;
- a jump because the only transition is hidden.

The script reports all 18. One of them first crashed my script, not the file, and I fixed the script.

**Result: no errors and no warnings** in `states-order-payment.json`, `states-live-socket.json` and `T1-trial-states.json`. My four new scenes are clean too.

## 7. Conformance to SPEC 0.16

Points 1 to 7 and 9 to 12 of 3.10 conform. Points 8 and 13 are not used. Only this is wrong:

- **Last paragraph of 3.10**, one place for each fact: the status glyph of a transition sits at the midpoint by section 12 and with the plate by requirement 3 (F6).

VERDICT: changes required
