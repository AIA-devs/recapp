# Review: templates states, timeline, checklist, round 1

Reviewer: independent. I did not write the three files or SPEC. I read `visuals/SPEC.md` 0.7 in full, `visuals/reviews/V0-round-3.md` and `V0-round-4.md`, `visuals/spec/states.md`, `visuals/spec/timeline.md`, `visuals/spec/checklist.md`, and their six examples in `visuals/examples/`.

Step indexes start at 0, as in `steps[3]`. Times are in milliseconds. "3.8", "3.10" and so on are sections of SPEC 0.7. "The file" is the template file under review, and "8.1" inside a template part is that file's own section. e(u) is the curve `cubic-bezier(0.42, 0, 0.58, 1)` of 3.8. Some values: e(1/3) = 0.2318, e(0.5) = 0.5, e(2/3) = 0.7682.

## 0. Mechanical check, all three templates

I wrote a checker: `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/f81e3087-d303-462c-8cb2-267d26a4f7c9/scratchpad/check_t1.py`. It is temporary. It follows the three files and the common rules of SPEC 0.7. It also computes the action list of every step twice: once as the file says, and once by 3.10 read strictly, where movers start at T1. It checks:

- unknown fields on scenes, states, transitions, groups, lanes, spans, events, asks, work items, risks, steps, callouts, `times` patches and `ref` entries; for each template, which step fields it allows;
- ids: the pattern, uniqueness, the derived ids `"<from>-><to>"` and `"<ask>-><work>"` and collisions with them, explicit ids where two transitions share `from` and `to`, and `hidden` only on the types that may have it (not on lanes or links);
- the order inside a step: the template's fields, then `show`, `hide`, `set`, `mark`, `camera`;
- `show` and `hide`: the target types, the same id in both, `show` of an object that is not hidden (warning), and `show` while a container or an end is hidden;
- `set`: the patch keys per type from each file's table, the status values per type (no `active` on a state, only four values on an event), `null`, and text limits on patched labels and badges;
- `mark` values; `camera`, `focus`, `pulse` and `callout` on visible objects only, after the step's lasting fields;
- states: `at` and `via` not both; `via` needs the token on the picture, forms a chain from P(N−1), and uses only visible transitions; the token's state is visible; rule 2 of the route with two visible candidates is an error; a jump over a hidden transition is a warning; a final state with a transition leaving it is a warning;
- timeline: `unit` and `clock`, the lanes of a group listed together, `start < end`, no overlap in a lane at step −1 and at every step after `times`, the shape of `times` patches, `now` values, M > 0 and the axis M, d, A, spans shorter than A / 100 (warning), and a `times` entry that changes nothing (warning);
- checklist: `answers` and `about` targets, an ask twice in one `answers`, `check` keys and values, the tally of every step, a `done` ask with no drawn work item that answers it (warning), and a `check` entry that changes nothing (warning);
- every limit of 3.9 and of each file's limits table, recommended and hard.

I tested it with 32 seeded faults, in `mut_t1.py` in the same folder. Among them: `at` with `via`; a broken chain; a hidden transition in `via`; `active` on a state; hiding the token's state; two transitions with the same ends and no `id`; an ambiguous `at`; `via` before the token is on the picture; a badge on a transition; overlapping spans, from the definition and from `times`; an event patch with `start`; `hidden` on a lane; an unknown unit; `clock` with `ms`; lanes of a group apart; `show` on a lane; focus on a span in a hidden group; `sublabel` on a span; `busy` on an event; an unknown ask in `answers`; `check` on a work item; `status` on an ask; `show` on a link; an unknown result; an ask twice; an unknown `about`; focus on a hidden work item; a callout on a hidden link; a colliding link id. It reports every one.

**Result: no violations and no warnings in any of the six examples.** The three trial scenes of point 5 also pass.

The checker does not catch everything. These places pass it, but they are findings about the files:

| File | Where | What |
|---|---|---|
| `timeline-nightly-jobs.json` | `steps[3].focus` = `["after"]` | By 3.4 rule 2 and the containers of timeline section 6, the six bars and the event are dimmed. Only the group and its three lanes stay bright (finding T2) |
| `timeline-nightly-jobs.json` | `steps[5]` | `minMs` is 2000 by the file and 1200 by 3.10 (finding T1) |
| `states-order-payment.json` | `steps[5]` | `minMs` is 2400 by the file and 1500 by 3.10 (finding S1) |
| `states-live-socket.json` | `steps[4]`, `steps[8]` | 3600 against 1500, and 3500 against 2300 (finding S1) |
| `checklist-order-emails.json` | `steps[2].callout[0]` on `fast->queue` | A callout on a link sits at its midpoint, in the gap where "callouts never sit" (finding C2) |
| `checklist-order-emails.json`, `checklist-dark-mode.json` | `asks[].details` of `tests`, `provider`, `unsubscribe`, `emails` | The details give the result from step −1, while step 0 says "None of them is checked yet" (finding C5) |
| both checklist examples | every work item but `buttons` has `"change": "added"` | The accent is spent on the whole right column (finding C6) |

---

# Part A. `states`

## A.1 Conformance to SPEC 0.7

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes | state and transition: fields (2, 3), label (3; a transition's selection label in 9), `hidden` (3), patch keys (4), Tab order (9), item types, extra fields and relations (9) |
| 2 Lines | in part | Section 4 says "for the rules of 3.4 a transition counts as an edge". 8.1 gives it `appear` when one of its states is shown. It is never declared a line, so `disappear` when a state is hidden is not stated (S6) |
| 3 Containers | yes | none |
| 4 Step fields | in part | `at` and `via` are placed where `at` is, which is correct. The initial value appears only as P(−1). `via` is called lasting, but its route and the taken look are momentary (S3) |
| 5 Never dimmed | yes | the token. The entry arrow follows the start state |
| 6 Action kinds | **no** | `move:k` starts at T1 + 1200 k, which is none of the three starts that 3.10 allows (S1) |
| 7 Movers | in part | The token at step −1 is stated: not drawn. Its waiting changes are stated. The token is not named a mover, and several moves in one step are not allowed by 3.10 (S1) |
| 8 Numbers as text | not needed | the template computes no number |
| 9 References | yes | `at` and `via` narrow 3.6, which 3.10 allows |
| 10 Selection text | in part | no relation sentences for a transition (S11) |
| 11 Limits | yes | |
| 12 Validation errors | yes | one impossible example, a few rows missing (S8, S9) |

**Contradicts a common rule:** the `move` start (3.10 points 6 and 7, finding S1), and the version line "Contract section for `visuals/SPEC.md` version 0.5" (S6).

**Requests of section 13 against 3.10:**

| # | Request | Settled by |
|---|---|---|
| 1 | Template step fields in the 3.3 order | 3.10 point 4 |
| 2 | Place of new kinds in the order | 3.10 point 6 |
| 3 | Kinds that start at T1 | 3.10 points 6 and 7 |
| 4 | Waiting changes that follow a template's moves, and `retime` | 3.10 point 7 |
| 5 | A thing that rests between its actions | 3.10 point 7 |
| 6 | Lines count as edges; things never dimmed | 3.10 points 2 and 5 |
| 7 | Closed lists of types | the opening paragraph of 3.10 ("read the lists as open") and point 1 |

**Not settled by 3.10:** one mover making several moves one after another in one step. The file needs it for every `via` with two or more transitions (S1). It is a new request to the common contract.

## A.2 Time

I computed every step of both examples by hand and with the checker. They agree with section 14 of the file wherever the file's own rules apply.

### `states-order-payment.json` steps[4]

P(3) = `cancelled`, and `at` gives `pending`. No transition leads from `cancelled` to `pending`, so the token jumps. There is no camera change, so T0 = 0. Four objects appear, so T1 = 800. Step 3 had no focus.

| id | targets | start | duration |
|---|---|---|---|
| `appear:failed` | failed | 0 | 800 |
| `appear:pending->failed` | pending->failed | 0 | 800 |
| `appear:retry` | retry | 0 | 800 |
| `appear:give-up` | give-up | 0 | 800 |
| `set:cancelled` | cancelled | 0 | 800 |
| `mark:old-cancel` | old-cancel | 0 | 800 |
| `focus` | failed, pending->failed, retry, give-up | 0 | 800 |
| `title` | — | 0 | 300 |
| `place` | pending | 800 | 800 |

`minMs` = 1600. This is the same as the file, and there is one answer under 3.10, because `place` starts at T1.

### `states-order-payment.json` steps[5]

The route is [`pending->failed`, `retry`]. T0 = T1 = 0. Step 4 had a focus.

| id | targets | start | duration |
|---|---|---|---|
| `focus` | — | 0 | 800 |
| `callout:0` | retry | 0 | 300 |
| `move:0` | pending->failed | 0 | 1200 |
| `set:failed` (waits for `move:0`) | failed | 1200 | 300 |
| `move:1` | retry | 1200 | 1200 |

By the file `minMs` = 2400, the same as the file's table. **There is no single answer under 3.10.** Point 7 starts every move at T1, so `move:1` would run from 0 to 1200 alongside `move:0`, and `minMs` would be 1500. With the fix of S1, this becomes one `move` action (targets `pending->failed`, `retry`; 0 to 2400) and `set:failed` at 1200, so `minMs` = 2400 again.

### `states-live-socket.json` steps[4]

The route is [`open->reconnecting`, `try-again`, `try-again`]. T0 = T1 = 0.

| id | targets | start | duration |
|---|---|---|---|
| `set:open` (start of the route, not reached) | open | 0 | 800 |
| `focus` | — | 0 | 800 |
| `callout:0` | try-again | 0 | 300 |
| `move:0` | open->reconnecting | 0 | 1200 |
| `set:reconnecting` (waits for `move:0`) | reconnecting | 1200 | 300 |
| `move:1` | try-again | 1200 | 1200 |
| `move:2` | try-again | 2400 | 1200 |

By the file `minMs` = 3600, the same as the file. By 3.10 it is 1500, with the token on three transitions at once. With the fix of S1 it is one `move` from 0 to 3600, and `minMs` stays 3600.

### `states-live-socket.json` steps[8]

The camera goes from a list to `"all"`, so T0 = T1 = 800. The route is [`online`, `connecting->open`].

| id | targets | start | duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `set:offline` (start of the route) | offline | 800 | 800 |
| `move:0` | online | 800 | 1200 |
| `move:1` | connecting->open | 2000 | 1200 |
| `set:open` (waits for `move:1`) | open | 3200 | 300 |

By the file `minMs` = 3500, the same as the file. By 3.10 it is 2300, with `set:open` at 2000. With the fix of S1 it is 3500.

### Frame facts: `states-order-payment.json` `seek(5, 1800)`, by the file's schedule

- **Previous step.** Nothing momentary of steps[4] is left. Its title faded out from 0 to 300, and its dimming ended with the `focus` action at 800. Step 4 was a jump, so no plate was taken.
- **Lasting values.** `failed`, `pending->failed`, `retry` and `give-up` are drawn, all marked added. `old-cancel` is marked removed. `cancelled` is idle. `failed` shows the badge "attempt 1": the badge faded in from 1200 to 1500.
- **The token** is in `move:1` on `retry`, at u = 600 / 1200 = 0.5, so e = 0.5: halfway. `retry` goes from layer 2 back to layer 1, so it is drawn as a curve above the states. **Not decided:** halfway along what. By the letter of 8.1 it is halfway along the curve, and it jumped at 1200 from its place below `failed` to the start of the curve on top of `failed`. A builder who joins the rest place to the line puts it somewhere else (S2).
- **Plates.** `pending->failed` filled from 0 to 300, and `retry` from 1200 to 1500. Both are full.
- **Callout** "Waits 1, then 4, then 16 minutes" at the label of `retry`, fully in since 300. Nothing is dimmed.
- **By 3.10 read strictly**, 1800 is after the run (`minMs` 1500): the token is already on `pending`. The frame has two answers until S1 is fixed.

## A.3 A model writing it: `T1-trial-states.json`

Subject: an export job that is queued, running, uploading and done; it can fail while running or uploading, is retried up to three times, and is then marked failed. The scene has 9 steps and passes the checker. I had to guess at these points:

1. **A retry wait: a state or transitions?** Nothing in the file says how to draw a retry. I added a state `retrying` that both failures lead to, with `retry` back to `queued` and `give-up` to `failed`. Two transitions straight back to `queued`, with labels that count, would fit the file as well.
2. **The attempt count.** The token's label is fixed by `item`, and steps cannot change it. So, as both examples do, I put the count in a badge on `retrying` ("retry 2 of 3"). It belongs on the token (S7).
3. **The status of `running`.** `active` is forbidden on states, and `busy` means slow. I left it idle, so only the token shows that the job is running.
4. **`done` is final. Does it also get `ok`?** Final already says that the life ends there, so I was unsure whether `ok` says something more. I set `ok`.
5. **A second job.** There is one token, so I jumped it from `done` to `uploading` with `at`, and the narration says "take another job". The file allows this, but does not say it is the way to show another instance.
6. **How long a `via` should be.** A full retry cycle with a failure is three transitions, the recommended limit. The last step needs `queued->running`, `running->retrying` and `give-up`. A failure while uploading would need four.
7. **Layout of `uploading->retrying`.** Both states are in layer 2, so the drawing of this transition has no single answer (S4).
8. **`start` does not place the token**, so step 0 needs `"at": "queued"`. The file says so, but a model will miss it.
9. **Steps 6 and 7 take the same three transitions**, so the plates have two looks at 0 of step 7 (S3).
10. **Under 3.10** the badges of steps 5 to 8 wait for moves whose starts have no single answer (S1).

## A.4 Fit and look

**Fit.** The template tells the life of one thing well. The token gives the narrator a "here we are" for every sentence, and rule 2 of the route lets a model write `"at": "paid"` and still get a move. Both examples read naturally step by step.

What is missing for common cases:

- a count on the token (S7);
- guidance for retries and timeouts, the most common subject (A3 point 1). One sentence in section 1 would do: "A retry is drawn as a state for the wait, or as a transition back to an earlier state; count attempts with a badge."

What could be cut:

- `active` on transitions (S5).

**Look (section 13).**

- A state is a pill. Final is an inner ink outline, the mark is the outer outline, the status a glyph top-left, the badge top-right. All four stay apart, including final + removed and final + error.
- The taken plate (accent fill at the label) and the added mark (accent line) sit in different places, as the file says.
- Not told apart:
  - an `active` transition that is also taken: a chevron, a heavy line and a plate for one fact (S5);
  - a taken transition marked removed: the label is both "paper tone" and "struck through in the middle tone" (S10);
  - the token against the selection, keyboard and pointing rings of its state, which reach 4 to 8 px or more out, where the token sits "just outside" (S10).
- In `states-order-payment.json` steps[5], six accent things show at once: the token, two plates, two added lines and the added outline of `failed`. The accent no longer points at one place. Dropping `active` on transitions (S5) is the part the template controls.

## A.5 Findings

Totals: 1 BLOCKING, 5 SHOULD, 5 NIT.

### S1. BLOCKING: a route of several transitions has no start that 3.10 allows, and `retime` can draw the token twice (8.1, 8.2, 8.4, 14; SPEC 3.10 points 6 and 7; SPEC 11 `retime`)

Where: 8.1, row `move` ("`move:0` at T1; every next one when the one before it ends"); 8.4 point 3; 3.10 point 6 ("its start, which is one of: at T0; at T1; as a mover"); 3.10 point 7 ("A move starts at T1"); section 11, `retime` ("Every other action keeps its start from the default schedule, even when that start was computed from the moved one").

What:

- `move:1` and every later move start neither at T0 nor at T1. A builder who follows 3.10 starts every move at T1, so all moves of a route run at once. That changes `minMs`: 1500 instead of 2400 in `states-order-payment.json` steps[5], 1500 instead of 3600 and 2300 instead of 3500 in `states-live-socket.json` steps[4] and [8]. The token would also sit on several transitions at the same moment.
- Even on the file's schedule, `retime(5, { "move:0": 2000 })` on `states-order-payment.json` moves `move:0` to 2000–3200, while `move:1` keeps 1200–2400. From 1200 to 2000 the token must rest at `pending` ("Before `move:0` starts it rests at P(N−1)") and travel `retry` at the same time. That frame is undefined.
- 3.10 does not allow a template to fix this alone ("not the default schedule"), so it needs one sentence in SPEC.

Proposed wording.

- In SPEC 3.10 point 7, after "A move starts at T1 and follows the curve of 3.8.", add:

  > A move may pass several objects in a row. It is then one action made of segments, one after another, each following the curve of 3.8 on its own; the template gives the length of a segment. A template may declare that a `set`, `mark` or `pulse` on an object where a segment ends waits for the earliest such segment.

- In 8.1, replace the row `move` with:

  > | `move` | `move` | Route(N) is not empty, whether it came from `via` or from rule 2 of the route | The transitions of Route(N) in order; a transition taken twice is listed twice | As a mover (SPEC 3.10 point 7): at T1 | 1200 ms for each transition of the route |

- Replace the bullet `move:k` with:

  > - `move`: segment k runs from start + 1200 k to start + 1200 (k + 1). During segment k the token travels transition k of the route. At time t it is at the fraction e(u) of that transition's path (section 7), where u = (t − start − 1200 k) / 1200, so it eases into and out of every state it passes. The label plate of transition k fills as taken during the first 300 ms of segment k, as a linear fade. Before the move starts the token rests at P(N−1); after it ends, at P(N).

- In 8.2, replace "It starts when the earliest move whose `to` is that state ends" with "It starts when the earliest segment whose transition ends at that state ends".
- In 8.4 point 3, use: "With a route of r transitions, `move` runs from T1 to T1 + 1200 r. A waiting change on a state first reached at the end of segment k runs from T1 + 1200 (k + 1) for 300 ms."
- In section 14, put one `move` row in place of the rows `move:0`, `move:1`, … The `minMs` values stay the same.
- `retime` then moves the whole route, and the waiting changes follow it.

### S2. SHOULD: the token's path between its place and the line is not given (7, 8.1)

Where: section 7, "the token sits just outside the body of its state: below it with `"direction": "right"`"; 8.1, "At time t it is at the fraction e(u) of the length of that line".

What:

- With `"right"`, lines leave a state on its right side (forward) or on its top (curves and loops). The token rests below the state.
- At u = 0 the token is at the start of the line, so by the letter it jumps from below the state to its side or top when every move starts, and back when it ends.
- A second builder draws a path from the rest place to the line. The two give different frames at every moment of a move, for example `seek(5, 1800)` above.

Proposed wording. Add to section 7, after "The token's place":

> - **The token's path** along a transition starts at its place at the `from` state, goes round the outline of that state, 8 px outside it and the shorter way, to the point where the transition's line leaves the state, follows the line, then goes round the outline of the `to` state the same way to its place there. On a transition to itself the path leaves the token's place and returns to it.

In 8.1, replace "the length of that line" with "the length of that path (section 7)".

### S3. SHOULD: `via` is both lasting and momentary, and a transition taken at two steps in a row has two looks at 0 (5, 8.3)

Where: section 5, the table ("`via` | lasting"), and "Taken is a look of step N only"; 8.3, "the taken look of the transitions of Route(N) fades out from 0 over 300 ms … A transition that is taken again at step N+1 fills again when its move starts"; 3.10 point 4 ("lasting or momentary, its initial value").

What:

- The route, and the taken look that comes with it, belongs to its own step. That is momentary in the sense of 3.3, but the table calls the field lasting. Neither row gives an initial value.
- In `T1-trial-states.json`, steps 6 and 7 take the same three transitions, and the move of step 7 starts at 0. So the plate of `queued->running` fades out from 0 to 300 and fills from 0 to 300 at the same time.

Proposed wording. Replace the two rows of the table with:

> | `at` | lasting | state id \| `null` | Put the token on this state, or take it off the picture with `null`. Initial value: `null` |
> | `via` | lasting, with a momentary route | transition id[], at least one | Move the token along these transitions, in order. The lasting part is the token's state: the `to` of the last transition, as if `at` named it. The route, and with it the taken look, belongs to this step only |

Replace the "What leaves" bullet of 8.3 with:

> - **What leaves.** When step N+1 starts, the taken look of every transition of Route(N) that is not in Route(N+1) fades out from 0 over 300 ms, with the momentary fields of 3.8. A transition in both routes stays filled from 0, and its segment does not fill it again.

### S4. SHOULD: transitions within a layer and back to an earlier layer have more than one layout (7)

Where: section 7, "A transition to the same or an earlier layer is drawn as a curve around the states: above them with `"direction": "right"`".

What:

- With `"right"` a layer is a column, so two states of one layer are stacked.
- `give-up` in `states-order-payment.json` goes from `failed` to `cancelled`, both in layer 2 (`paid`, `cancelled`, `failed`, top to bottom). "Above them" can be read as a curve over the whole column, crossing over `paid`, or as a short arc between the two states. `uploading->retrying` in the trial is the same case.
- For `retry` (layer 2 back to layer 1), "them" does not say which states the curve must clear.

Proposed wording. Replace the bullet **Transitions** with:

> - **Transitions.** A transition to a later layer runs from the side of the `from` state that faces the next layer to the side of the `to` state that faces the layer before it. A transition to an earlier layer leaves the `from` state on its top with `"right"` (its left with `"down"`), passes above (left of) every state of the layers between, and enters the `to` state on the same side. A transition between two states of one layer is an arc from the side of the `from` state that faces the next layer to the same side of the `to` state, outside the layer. A transition to itself is a loop on the top (left) of its state. Two transitions between the same two states, in either direction, are separate curves that do not touch.

### S5. SHOULD: `active` on a transition says what the taken plate says (4, 11; SPEC 13)

Where: section 4, the patch table ("transition | only `idle`, `active`, `error`, `off`"); section 11, "Label plate"; section 13, "One place for each fact".

What:

- An author used to flow, where 3.4 says "reset `active` when the work moves on", sets `active` on the transition the token takes. One fact then gets four signs: an accent chevron, a heavier line, an accent plate, and the accent token on the line.
- The file already forbids `active` on a state for this reason ("the token already shows where the thing is").

Proposed wording.

- Patch table, row transition: "only `idle`, `error`, `off` | no | yes | no".
- Replace the sentence under the table with: "`active` is allowed on neither: the token shows where the thing is, and the taken plate shows the transition it travels."
- Add a validation row: `A transition cannot have the status "active".` | `The taken plate already shows the transition the token travels. Move the token with "via", or use "error" or "off".`

### S6. SHOULD: the file is written against 0.5 and does not use the terms of 3.10 (header, 2, 4, 8.1, 13)

Where: line 3; section 4, "Focus"; 8.1, the sentence on `appear`; section 2, "The token"; section 13.

Proposed wording.

- Line 3: "Contract section for `visuals/SPEC.md` version 0.7, written under SPEC 3.10. It extends the common rules of SPEC section 3 in the ways 3.10 allows and changes nothing else."
- Section 4, replace "For the rules of 3.4 a transition counts as an edge, with its `from` and `to` as its two ends. The token is never dimmed." with: "A transition is a line (SPEC 3.10 point 2) whose ends are its `from` and `to`. Never dimmed (SPEC 3.10 point 5): the token."
- 8.1, replace "A state or a transition that becomes visible gets the common `appear` action; a transition that becomes visible because one of its states was shown gets its own `appear`, like an edge (3.8)." with: "A transition is a line, so it gets its own `appear` or `disappear` when it becomes visible or not because one of its states did (SPEC 3.10 point 2)."
- Section 2, "The token": add "The token is a mover (SPEC 3.10 point 7). At step −1 it is not drawn."
- Section 13: "SPEC 0.7 3.10 settles requests 1 to 7 of the first draft. One request remains: a mover that makes several moves in one step (review T1 round 1, finding S1)."

### S7. NIT: steps cannot count on the token (5, 9, 10, 11)

Where: section 2, `item`; section 5.

What: in both examples and in the trial the count of attempts is a badge on a state ("attempt 3", "retry 2 of 3"), because the token's label is fixed. The count belongs to the thing, not to the state. It also has to be cleared by hand when the token leaves.

Proposed wording.

- Add a step field: "`tag` | lasting | string \| `null` | A short text drawn in the token after its label, such as `"attempt 2"`. Initial value: `null`. Applied after `at` and `via`."
- Add an action row: "`tag` | `tag` | the tag differs from step N−1 | nothing | at T1 | 300 ms, a linear cross-fade".
- Limits: "`tag`, characters | 12 | 24".
- Text: `The token "Export job" (attempt 2) is here now.`
- Section 7: the token is sized for `item` and its longest tag.

### S8. NIT: the validation example for an ambiguous `at` cannot happen (12)

Where: section 12, row "`at` between two states joined by several visible transitions", message `Two visible transitions go from "pending" to "pending"`.

What: `at` that names the token's own state changes nothing (section 5), so this message is never raised.

Proposed wording: message `Two visible transitions go from "open" to "closed": "tab-closed" and "old-drop".`, hint `Name the one the token takes with "via", for example "via": ["old-drop"].`

### S9. NIT: missing validation rows and the entry arrow of a hidden start (4, 12)

Proposed wording.

- Add rows:
  - `"via" is empty.` | `List at least one transition, or use "at".`
  - `"via[0]" names "failed", a state.` | `"via" lists transitions. To put the token on "failed", write "at": "failed".`
- In section 4, replace "The entry arrow of `start` is dimmed exactly when the start state is dimmed." with "The entry arrow of `start` is drawn exactly when the start state is drawn, appears and disappears with it, and is dimmed exactly when it is dimmed."

### S10. NIT: the token against the rings of its state, and a taken transition that is marked removed (7, 11)

Proposed wording.

- Section 7, "The token's place": replace "just outside the body of its state" with "outside the pointing halo of its state, so no ring of the state (SPEC 13) reaches it".
- Section 11, after the "Label plate" row: "A taken transition marked removed keeps the accent plate; its label is struck through, in the paper tone."

### S11. NIT: no selection sentences for a transition's relations (9)

Where: section 9, Text.

Proposed wording. Add: "A transition's relations are written `From: Awaiting payment. To: Payment failed.`"

VERDICT: changes required

---

# Part B. `timeline`

## B.1 Conformance to SPEC 0.7

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes | group, lane, span, event in sections 2, 3, 4 and 9. The item types `group` and `lane` are reused with this template's meaning, which the file says |
| 2 Lines | yes | none |
| 3 Containers | yes, but | section 6. With these containers, focus on a group dims its bars (T2) |
| 4 Step fields | yes | `times` where `apply` is, `now` where `at` is, initial values, and what a jump shows |
| 5 Never dimmed | yes | the now line, the axis and its ticks. Not yet in the terms of 3.10 (T8) |
| 6 Action kinds | **in part** | `time` is fine (T0). The start of `now` is none of the three starts allowed (T1) |
| 7 Movers | **no** | 3.10 names the now line as a mover, but the file does not declare it one, and does not say whether bars moved by `time` are movers (T1) |
| 8 Numbers as text | in part | a rule for durations exists, but trailing zeros, float noise, the tab during a move and rounding with `clock` are open (T3) |
| 9 References | yes | |
| 10 Selection text | yes | |
| 11 Limits | yes | |
| 12 Validation errors | yes | small gaps (T10) |

**Contradicts a common rule:** the start of `now` (3.10 points 6 and 7, finding T1). Request 5 and section 7 still refer to the number rule of SPEC 0.5, "exactly as the JSON writes them", which 0.7 replaced (T3, T8).

**Requests of section 13 against 3.10:**

| # | Request | Settled by |
|---|---|---|
| 1 | Template step fields in the 3.3 order | 3.10 point 4 |
| 2 | Place of new kinds | 3.10 point 6 |
| 3 | `now` that waits for appearing objects and moving bars | **in part.** T1 covers what appears. "Waits for bars that move" is not settled (T1) |
| 4 | Template map fields in place of new `set` keys | 3.10 point 4, last sentence |
| 5 | Number text | 3.10 point 8. The file must now give its own rounding and format (T3) |
| 6 | Closed lists of types | the opening paragraph of 3.10 and point 1 |

**Not settled by 3.10:** a template kind that has to wait for another template kind that starts at T0, here `now` after `time`. Either the file accepts that both move together (T1, option A) or SPEC adds a sentence (T1, option B).

## B.2 Time

The axes agree with the file: `timeline-parallel-requests.json` has M = 900, d = 200 and A = 1000; `timeline-nightly-jobs.json` has M = 330, d = 60 and A = 360.

### `timeline-parallel-requests.json` steps[2]

T0 = 0. Nothing appears and no bars move. `now` goes from 420 to 900, a larger number. Step 1 had a focus.

| id | targets | start | duration |
|---|---|---|---|
| `set:budget` | budget | 0 | 800 |
| `focus` | — | 0 | 800 |
| `pulse:paint` | paint | 0 | 300 |
| `callout:0` | paint | 0 | 300 |
| `now` | — | 0 | 1200 |

`minMs` = 1200, the same as the file, and one answer, since T1 = T0 = 0. The changes on `budget` and `paint` do not wait for the line (T7).

### `timeline-parallel-requests.json` steps[3]

T0 = 0. There are four `time` actions. `now` goes from 900 to `null`.

| id | targets | start | duration |
|---|---|---|---|
| `mark:orders-call` | orders-call | 0 | 800 |
| `mark:stats-call` | stats-call | 0 | 800 |
| `focus` | me-call, orders-call, stats-call | 0 | 800 |
| `callout:0` | stats-call | 0 | 300 |
| `time:orders-call` | orders-call | 0 | 800 |
| `time:stats-call` | stats-call | 0 | 800 |
| `time:render-call` | render-call | 0 | 800 |
| `time:paint` | paint | 0 | 800 |
| `now` | — | 0 | 800 |

`minMs` = 800, the same as the file. One answer.

### `timeline-nightly-jobs.json` steps[3]

T0 = 0. `appear:after` gives T1 = 800. `now` goes from 330 to `null`.

| id | targets | start | duration |
|---|---|---|---|
| `appear:after` | after | 0 | 800 |
| `focus` | after | 0 | 800 |
| `title` | — | 0 | 300 |
| `now` | — | 0 | 800 |

By the file `minMs` = 800, the same as the file. **Two answers under 3.10.** If the line's leaving counts as a move of the mover that 3.10 point 7 names, it starts at T1 = 800, and `minMs` = 1600. Also, by 3.4 the focus on `after` dims the three bars of the group (T2).

### `timeline-nightly-jobs.json` steps[5]

T0 = 0, since the camera list is unchanged. Three `time` actions. `now` goes from 240 to 255.

| id | targets | start by the file | start by 3.10 | duration |
|---|---|---|---|---|
| `set:a-backup-run` | a-backup-run | 0 | 0 | 800 |
| `callout:0` | a-report-run | 0 | 0 | 300 |
| `time:a-backup-run` | a-backup-run | 0 | 0 | 800 |
| `time:a-reindex-run` | a-reindex-run | 0 | 0 | 800 |
| `time:a-report-run` | a-report-run | 0 | 0 | 800 |
| `now` | — | 800 | 0 | 1200 |

**Difference:** by the file `minMs` = 2000, as its table says. By 3.10 the now line is a mover at T1 = T0 = 0, so `minMs` = 1200. The file's frame "at t = 1400 the now line is at 247.5 min" becomes t = 600 by 3.10.

### Frame facts: `timeline-nightly-jobs.json` `seek(5, 400)`

- **Previous step.** Step 4 had no title, callout, pulse or focus, so nothing leaves. The camera still fits `after` and `traffic`.
- **Bars.** The `time` actions are at u = 0.5, e = 0.5: `a-backup-run` 0 to 52.5, `a-reindex-run` 52.5 to 142.5, `a-report-run` 142.5 to 247.5.
- **Duration texts.** Only the backup's changes: "45 min" cross-fades to "60 min", each at 50 %. Reindex stays "90 min" and the report "105 min": both durations are unchanged.
- The badge "slow night" is at 50 % of its fade-in. The callout "45 minutes before the traffic" is fully in.
- **The now line.** By the file it still stands at 240 (05:00) and starts at 800. By 3.10 it is at 240 + 15 × e(1/3) = 243.48 min, that is 05:03:29. Its tab has no defined text for that value (T3).
- **Progress, with the line at 240.** `a-report-run` now ends at 247.5, after the line, so it is running: light fill up to 240, faint fill from 240 to 247.5. At 0 it was done (end 240 ≤ 240). The other two bars are done.
- `a-report-run` is `ok` from step 4. The group and the three bars carry their `changed` marks from the definition. Nothing is dimmed.

## B.3 A model writing it: `T1-trial-timeline.json`

Subject: five API calls one after another, 1.9 s in all; now three run in parallel and two are cached, 0.6 s in all. The scene has 6 steps and passes the checker. I had to guess at these points:

1. **The unit.** The subject says "1.9 s". I chose `"s"`. Then the ticks (d = 0.5) can read `0, 0.5, 1, 1.5, 2 s` or `0.0, 0.5, 1.0, 1.5, 2.0 s`, and 0.6 − 0.2 computes to 0.39999999999999997 (T3). With `"ms"` there would be no decimals; the file does not say which to prefer.
2. **Cached calls.** A span needs `start < end`, and a very short one gets a warning (under A / 100 = 0.02 s). I hid the two spans and showed two events "from cache" at time 0 in their lanes. Nothing in the file says how to draw an instant call (T11).
3. **Morph or two groups.** One example moves the same spans with `times`, the other shows "before" and "after" groups. I morphed. The file does not say when to use which.
4. **The now line does not sweep from 0** when it first appears: it fades in at its time. To show "after 0.6 s only two calls have answered" and then "ready at 1.9 s", I used `now: 0.6` and then `now: 1.9` (T11).
5. **The total.** There is no "total" mark. I used a global event "page ready" and moved it with `times`. The now line's tab also shows a time, so either could carry the total.
6. **The changes on `ready`** (`pulse`, and `set` to `ok`) start at 0, before the line reaches the event (T7).
7. **Focus on new events at the step that shows them.** It is allowed, since the events are visible after the lasting fields, but they fade in and get brighter at the same time.

## B.4 Fit and look

**Fit.** This is the right picture for sequential against parallel work and for before and after a speed fix. `times` turns one waterfall into the other in place, which a narrator can talk over, and the now line gives the "by then" moment.

What is missing for common cases:

- why the calls waited: nothing draws "this call waited for that one", so the narration has to carry the dependency;
- an instant call, such as a cache hit (B3 point 2);
- a sweep from 0 (B3 point 4);
- changes that wait for the line (T7).

What could be cut:

- `active` on spans: progress already says "running" (T11);
- the unit `d`, which no example uses. It is harmless.

**Look (section 13).**

- Groups are frames, lanes are rows with a mark bar, events are diamonds. They stay apart.
- Not told apart, or not defined:
  - the fill carries both progress (light or faint) and status (hatch for error, none for off). A pending part (faint, 12 % middle tone) and an off bar (no fill) differ only by the slash and the label tone, and an error bar's pending part is not defined (T4);
  - a global event that is marked added or changed draws an accent guide line through every lane, next to the accent now line (T5);
  - a span is called a body but takes its facts as a line does, and on a 4 px bar the status glyph and the inset selection have no room (T6).

## B.5 Findings

Totals: 1 BLOCKING, 7 SHOULD, 3 NIT.

### T1. BLOCKING: the now line starts at a time that 3.10 does not allow, and it is not declared a mover (8.1, 8.3, 14; SPEC 3.10 points 6 and 7)

Where: 8.1, row `now` ("When the new value is a number: T0 + 800 if the step has an `appear` or a `time` action, otherwise T0. When the new value is `null`: T0"); 8.1, "A now line that moves or appears waits for what appears and for bars that move"; 3.10 point 7 ("a 'now' line … A move starts at T1").

What:

- T0 + 800 because of `time` actions is none of the starts of 3.10 point 6. 3.10 names the now line as a mover, and a mover moves at T1. T1 counts only `appear`.
- `timeline-nightly-jobs.json` steps[5] is 2000 by the file and 1200 by 3.10, and the core places show beats on `minMs`.
- One kind has two starts, depending on its value. A leaving line is at T0 by the file and at T1 if it counts as a mover's move, which gives `timeline-nightly-jobs.json` steps[3] two answers: 800 and 1600.
- A bar moved by `time` "stays in the picture between its actions and moves only during them", which is 3.10's definition of a mover. Nothing says it is not one, so a builder can also start `time` at T1.

Proposed wording. Option A changes only this file, and I recommend it.

- Add to 8.1, before the table:

  > **Movers.** The now line is a mover (SPEC 3.10 point 7). At step −1 it is not drawn. Spans and events are not movers: `time` changes an object as `set` does, and starts at T0.

- Replace the row `now` with two rows:

  > | `now` | `now` | `now` is a number at step N and differs from step N−1 | nothing | As a mover: at T1 | 1200 ms when step N−1 had a smaller number, 800 ms otherwise |
  > | `now-off` | `now-off` | `now` is a number at step N−1 and `null` at step N | nothing | At T0 | 800 ms |

- List the kinds in the order `time`, `now`, `now-off`.
- Replace "A now line that moves or appears waits for what appears and for bars that move, so that it sweeps over a settled picture. A now line that leaves goes at once, before the bars move." with: "A now line that moves or appears waits for what appears. It moves together with bars that move at the same step. A now line that leaves goes at once."
- In 8.3 point 3, use: "`now` starts at T1 and lasts 1200 ms when it moves to a larger time, 800 ms otherwise. `now-off` starts at T0 and lasts 800 ms."
- In section 14, `timeline-nightly-jobs.json` steps[5] becomes `now` 0 to 1200, `minMs` 1200, and "At t = 600 the now line is at 247.5 min". `timeline-nightly-jobs.json` steps[3] uses `now-off` at 0.

Option B, if the orchestrator wants the line to sweep over bars that have settled. It needs SPEC:

- In SPEC 3.8, replace "Let T1 be T0 + 800 when the step has `appear` actions, otherwise T0." with "Let T1 be T0 + 800 when the step has `appear` actions or actions of a kind that a template declares as settling (3.10 point 6), otherwise T0."
- In 3.10 point 6, add: "A template may declare a kind that starts at T0 as settling; it then moves T1 as `appear` does."
- This file then declares `time` as settling and keeps the two rows above. Section 14 stays as it is.

### T2. SHOULD: focus on a group dims the bars of that group (6; SPEC 3.4 rule 2)

Where: section 6, "**Containers:** a group holds its lanes; a lane holds its spans and its events"; 3.4, focus rule 2 ("its container is in L"); `timeline-nightly-jobs.json` steps[3], `"focus": ["after"]`.

What:

- Rule 2 brightens only the direct parts of a container that is listed. In steps[3] the group `after` and its three lanes are bright, and the three bars that the step is about are dimmed to 35 %, together with the event.
- The worked timing already treats the spans as parts of the group for `appear`, so the containers only need to say so.

Proposed wording. Replace the containers sentence of section 6 with:

> **Containers:** a group holds its lanes and the spans and events of those lanes; a lane holds its spans and its events. A span or an event in a group thus has two containers, as a cell has (SPEC 3.5). A global event has no container.

### T3. SHOULD: computed numbers have no single text (7, 9, 11; SPEC 3.10 point 8)

Where: section 7, "Tick labels are numbers with as many decimals as d needs"; "The duration is `end − start`, written with as many decimals as the more precise of the two numbers has, at most three"; section 11, the now line "with an accent tab on the axis that shows its time"; section 9, `duration` and `clock`.

What:

- "As many decimals as" can mean a fixed number of decimals (`1.0`, `2.0 s`) or a rounding followed by the shortest form that 3.10 point 8 uses for numbers the author gave (`1`, `2 s`). In the trial: `0, 0.5, 1, 1.5, 2 s` or `0.0, 0.5, 1.0, 1.5, 2.0 s`.
- In floating point 0.6 − 0.2 = 0.39999999999999997 and 3 × 0.1 = 0.30000000000000004. The payload field `duration` and the tick values i × d have no rounding stated.
- During a move the tab shows a time such as 481.9977… (`timeline-parallel-requests.json` `seek(2, 300)`) or 243.48 min with `clock`. Its text is not given.
- With `clock`, a time that is not a whole minute (247.5 min) has no stated text in the span sentence or in the payload's `clock` field.

Proposed wording.

- Section 7, span text: "The duration is `end − start`, rounded to as many decimals as the more precise of the two numbers has, at most three, then written in its shortest form (SPEC 3.10 point 8): 0.6 − 0.2 is `0.4`, 3.5 − 1.5 is `2`."
- Section 7, tick labels: "Tick i is i × d rounded to the decimals of d and written in its shortest form; the last one is followed by a space and the unit: `0`, `0.5`, `1`, `1.5`, `2 s`."
- Section 7, `clock`: "A time of day is written `HH:MM` when it falls on a whole minute and `HH:MM:SS` otherwise, rounded to the nearest second, wrapping after 23:59:59."
- Section 11, now line: "Its tab shows the line's time with the unit, or with `clock` as a time of day. While the line moves, the tab counts with it, rounded to the decimals of the more precise of the old and the new value."
- Section 9: "`start`, `end` and `time` are the numbers of the scene at this step; `duration` is the rounded value drawn in the span text."

### T4. SHOULD: progress and status share the fill (11; SPEC 13 "One place for each fact")

Where: section 11, "Span" ("Error also fills the bar with a hatch; off draws the bar without fill"), "Pending part" ("the faint fill instead of the light one … An off span stays without fill"), "Event".

What:

- The fill already carries the status (hatch for error, none for off). Pending, done and running are put in the same place.
- A pending part (faint: 12 % middle tone in the paper) and an off bar (no fill) are told apart only by the slash and the label tone. An error bar that is pending has no stated look: hatch over faint, faint without hatch, or hatch alone.
- In `timeline-nightly-jobs.json` steps[2] the line stands at 330 while `b-report-run` is `error`, and both readings occur on other bars.

Proposed wording. Replace the row "Pending part" with:

> | Pending part | While the now line stands on the picture, the part of a bar after it has the faint fill instead of the light one. The hatch of `error` is drawn over both parts. An `off` bar has no fill on either part, so its progress shows only where the now line crosses it; its slash and middle-tone label tell it from a pending part. An event's diamond follows the same rules |

### T5. SHOULD: the now line and the guide line of a marked global event look alike (11)

Where: section 11, "Event" ("A global event's guide line … takes the colour of the event's mark"); "Now line" ("A solid accent line 2 px wide from the axis to the bottom of the last lane").

What: a global event marked added or changed draws an accent vertical line through every lane, as the now line does. The two differ only by width and the tab, and the guide's mark adds no information that the diamond does not already show.

Proposed wording. In the row "Event", replace "and takes the colour of the event's mark" with "and stays in the middle tone whatever the event's mark; the mark is on the diamond".

### T6. SHOULD: a span is called a body but takes its facts as a line does (11; SPEC 13, 3.10 last paragraph)

Where: section 11, "Span" ("The bar is a body … Its text works like the label of a line … The status glyph sits on the bar at its midpoint … Selection … drawn inset, inside the bar"); section 7, "A span narrower than 4 px … is drawn 4 px wide".

What:

- Section 13 puts the status glyph of a body on its top-left corner, the badge on the top-right and the mark glyph on the bottom-left. 3.10 forbids changing "the place each fact has on an object". Calling the bar a body and then moving every fact invites a builder to follow section 13 for some of them.
- On a bar of 4 to 12 px, the status glyph is wider than the bar, and an inset selection ring has no room.

Proposed wording. Replace the start of the row "Span" with:

> | Span | A bar with rounded ends and a light fill. A bar is neither a body nor a line of section 13; its facts sit as follows. The outline carries the mark, ink when there is none. The span text above the bar works like the label of a line: the mark glyph just before the label, the badge after the duration. The status glyph sits centred on the bar's midpoint and may overhang a short bar. Error also hatches the bar; off draws it without fill and its label in the middle tone. Selection, hover, keyboard focus and pointing are drawn inset, inside the bar; on a bar narrower than 12 px they are drawn outside it, as for a body. A pulse is an ink ring that grows from the bar and fades |

### T7. SHOULD: changes do not wait for the now line (8.1; SPEC 3.10 point 7)

Where: 8.1; `timeline-parallel-requests.json` steps[2] and steps[4]; the trial, steps[2] and [4].

What:

- In `timeline-parallel-requests.json` steps[2], `pulse:paint` and the callout "900 ms, budget 500 ms" start at 0, while the line reaches `paint` at 1200. The narrator says "the page can paint only at 900 milliseconds", and the ring is already beating.
- 3.10 point 7 lets the template declare that such changes wait for the move.

Proposed wording. Add to 8.1:

> **Waiting changes.** A `set`, `mark` or `pulse` on an event whose time equals the new value of `now`, or on a span whose `end` equals it, waits for the `now` move, as a waiting change waits for a packet (SPEC 3.10 point 7): it starts when the move ends and lasts 300 ms. A line that only appears does not move, and nothing waits for it.

With that, `timeline-parallel-requests.json` steps[2] gets `pulse:paint` at 1200, and `minMs` = 1500.

### T8. SHOULD: the file is written against 0.5 and does not use the terms of 3.10 (header, 4, 13)

Proposed wording.

- Line 3: "Contract section for `visuals/SPEC.md` version 0.7, written under SPEC 3.10."
- Section 4, "Focus": replace "The now line, the axis and its ticks are never dimmed." with "Never dimmed (SPEC 3.10 point 5): the now line, the axis and its ticks."
- Section 13: "SPEC 0.7 3.10 settles requests 1, 2, 4 and 6 of the first draft. Request 5 is answered by 3.10 point 8 and by section 7 of this file. Request 3 is settled only in part (review T1 round 1, finding T1)."

### T9. NIT: when an event's fill changes during a move of the line (8.1, 11)

Proposed wording. Add to the `now` bullet of 8.1: "An event's diamond takes the light fill at the moment the line passes its time, at once, and the faint fill again if the line moves back past it."

### T10. NIT: gaps in validation (12)

Proposed wording. Add rows:

- `Lane "me" has "hidden".` | `Lanes cannot be hidden. Put the lane in a group and hide the group.`
- `"times" moves span "a" past span "b" in lane "worker" at step 3.` | `Spans of one lane keep their order. Put one of them in another lane.`

And add to section 2: "Spans of one lane keep their order at every step, so that no two bars pass through each other while `time` runs."

### T11. NIT: what a model needs for the common cases, and `active` on spans (1, 4)

Where: section 1; section 4, the patch table, "span | yes".

Proposed wording.

- Add to section 1:

  > **Common cases.** Before and after the same change: move the spans with `times`; use two groups only when the two runs have different steps. A call answered at once, from a cache, is an event in its lane, not a span. To sweep the now line from the start, put `"now": 0` in the step before it moves. The moment the work is done is a global event, which `times` can move.

- Patch table, row span: "every value except `active`", and below it: "`active` is not allowed on a span: the now line already shows which spans are running."

VERDICT: changes required

---

# Part C. `checklist`

## C.1 Conformance to SPEC 0.7

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes | ask, work, risk, link in sections 2, 3, 4 and 9, including the selection label of a link |
| 2 Lines | in part | Section 4 says a link "counts as an edge" for focus, and 8.1 gives it `appear`. It is never declared a line, so `disappear` when an end is hidden is not stated (C7) |
| 3 Containers | yes | none |
| 4 Step fields | yes | `check` where `apply` is, its initial value, and what a jump shows |
| 5 Never dimmed | yes | the tally and the headers |
| 6 Action kinds | yes | `check` and `tally` at T1, in a stated order |
| 7 Movers | yes | none |
| 8 Numbers as text | yes | counts only |
| 9 References | yes | |
| 10 Selection text | yes | the tally line is a sentence that point 10 allows |
| 11 Limits | yes | |
| 12 Validation errors | yes | |

**Contradicts a common rule:** `change` on an ask gets a meaning of its own (C1). 3.10 says a template may not change "the meaning of the common fields". The version line still says 0.5 (C7).

**Requests of section 13 against 3.10:** all eight are settled. Request 1 by point 4. Requests 2 and 3 by point 6. Request 4 by point 2. Request 5 by points 2 and 5. Request 6 by point 4, last sentence. Request 7 by the opening paragraph and point 1. Request 8 by point 10. **Not settled:** none.

## C.2 Time

All four steps agree with the file. Each has one answer under 3.10.

| Step | Actions as id (targets) start–end | `minMs` |
|---|---|---|
| `checklist-order-emails.json` steps[1] | `appear:queue` 0–800, `appear:worker` 0–800, `appear:fast->queue` 0–800, `appear:email->queue` 0–800, `appear:email->worker` 0–800, `appear:retry->worker` 0–800, `focus` (email, queue, worker) 0–800, `check:email` 800–1100, `tally` 800–1100 | 1100 |
| `checklist-order-emails.json` steps[4] | `appear:iface` 0–800, `appear:provider->iface` 0–800, `set:provider` 0–800, `focus` (provider, iface) 0–800, `title` 0–300, `check:provider` 800–1100, `tally` 800–1100 | 1100 |
| `checklist-dark-mode.json` steps[2] | `appear:chart-theme` 0–800, `appear:charts->chart-theme` 0–800, `set:chart-theme` 0–800, `focus` (charts, chart-theme) 0–800, `check:charts` 800–1100, `tally` 800–1100 | 1100 |
| `checklist-dark-mode.json` steps[3] | `focus` (emails) 0–800, `callout:0` 0–300, `title` 0–300, `check:emails` 0–300, `tally` 0–300 | 800 |

The tallies agree: `6 asked · 6 to check` → `6 asked · 1 done · 5 to check`; `6 asked · 3 done · 3 to check` → `6 asked · 3 done · 1 changed · 2 to check`; `6 asked · 4 done · 2 to check` → `6 asked · 4 done · 1 partly · 1 to check` → `6 asked · 4 done · 1 partly · 1 changed`.

### Frame facts: `checklist-order-emails.json` `seek(1, 950)`

The template has no mover, so this is the middle of its own changes.

- **Previous step.** Step 0 had nothing momentary.
- **Appear.** `queue`, `worker` and their four links appeared from 0 to 800 and are fully drawn.
- **Dimming**, complete at 800. Bright: `email`, `queue`, `worker`, and by rule 4 `email->queue` and `email->worker`. At 35 %: `fast`, `retry`, `provider`, `tests`, `unsubscribe`, `fast->queue`, `retry->worker`. The risks are hidden.
- **`check:email`** is at 50 %: the empty box in the middle tone and the ink box with a tick, each at half opacity, in the place of the kind glyph.
- **`tally`** is at 50 %: `6 asked · 6 to check` and `6 asked · 1 done · 5 to check`, each at half opacity. **Not decided:** how the two texts are aligned to each other (C10).
- **Headers.** **Not decided:** whether `Open risks` is drawn over the two hidden risks, and whether `Done` was drawn over the empty column at step 0 (C3).

## C.3 A model writing it: `T1-trial-checklist.json`

Subject: CSV export with filters, a progress bar and an email when it is done; export and filters were built, the progress bar was built differently than asked, and the email was not done. The scene has 5 steps and passes the checker. I had to guess at these points:

1. **"Differently than asked."** `changed` is defined as done differently "because the plan changed on the way, by the person's decision or with their agreement". The subject says nothing about agreement. `partly` is wrong too. I used `changed`, which by its definition claims an agreement nobody gave (C4).
2. **Where to say what was built instead.** Only `details` exists, and it is drawn from step −1. So the picture says "Built as a percentage in the status line" before the step that reveals the result (C5).
3. **`change` on the work items.** Both examples mark nearly every work item `added`. I left the mark out, because in a checklist all work is new (C6).
4. **The email has no work item.** That fits: nothing links to it. I was unsure whether an unanswered ask should also get a risk. The subject names none, so I added none.
5. **One result per step or several.** I chose one per step. `checklist-order-emails.json` steps[5] ticks two at once. The file gives no advice.
6. **The header `Done`** over the work column reads as "these are done", next to an ask that is not done (C9).

## C.4 Fit and look

**Fit.** Good for the end of a piece of agent work. The asks are walked one by one, each result is ticked as the narrator names it, the lines show which work answers what, and the tally keeps the total in sight. Nothing in it is hard to say aloud.

What is missing:

- a result for "done differently, without agreement", which is the case a person most needs to see (C4);
- a line that explains a result and appears with it (C5);
- a sign for work nobody asked for, which now shows only as a box with no lines (C11).

What could be cut:

- `change` on asks (C1);
- the `change` marks on new work items in the examples (C6).

**Look (section 13).**

- The five result glyphs are told apart by shape: an empty box, a tick, a half fill, an accent box with a cross, a bent arrow. The status of a work item is top-left, the risk sign takes the kind glyph place, and links carry the line rules. All of this stays apart.
- Not told apart:
  - an ask with the result `changed` and the mark `changed`: a bent arrow and a tilde with a dashed accent outline, two "changed" on one box (C1);
  - `not-done` as the one accent result, against an accent outline on every work item in both examples (C6);
  - a callout on a link, which by the text both sits at the link's midpoint and never sits in the gap (C2).

## C.5 Findings

Totals: 0 BLOCKING, 7 SHOULD, 5 NIT.

### C1. SHOULD: `change` on an ask gets a new meaning and shows a second "changed" (3; SPEC 3.2, 3.10 last paragraph)

Where: section 3, "The common `change` keeps its meaning, what the work did to the object. On an ask it says that the ask itself was added, changed or dropped during the conversation".

What:

- The two sentences contradict each other. The second gives `change` a meaning that 3.2 does not have, which 3.10 forbids.
- On the picture, an ask with the mark `changed` and the result `changed` shows a tilde and a bent arrow. The viewer cannot tell which change is which.

Proposed wording. Replace the paragraph with:

> An ask has no `change` field: what the work did is its result. A `mark` on an ask is allowed by SPEC 3.4 and draws as on any body; use it only for what the work did to the ask, which is rare.

In the table of section 3, row `note`, `ref`, `data`, `change`, column ask: "`note`, `ref`, `data` only". Add a validation row: `Ask "email" has "change".` | `An ask's result says what the work did. Remove "change", and use "check" for the result.`

### C2. SHOULD: a callout on a link contradicts "callouts never sit in the gap" (4)

Where: section 4, "on a link, at its midpoint. Callouts never sit in the gap between the columns, where the links run."

What: a link's midpoint is in the gap. `checklist-order-emails.json` steps[2] puts a callout on `fast->queue`, and two builders will place it in two places.

Proposed wording. Replace the two sentences with:

> A callout on a link sits at its midpoint, as on any line (SPEC 13); it is the only callout drawn in the gap between the columns. Callouts on asks, work items and risks never sit in that gap.

### C3. SHOULD: headers over items that are all hidden (7)

Where: section 7, "Headers are drawn only for parts that exist"; "Reserved from step −1".

What:

- In `checklist-order-emails.json` the four work items are hidden at step 0, and the two risks until step 6.
- If "exist" means "in the scene", `Done` stands over an empty column at step 0, and `Open risks` over an empty band for six steps. That tells the viewer there are no risks.
- If it means "drawn", nothing says how a header appears.

Proposed wording. Replace the sentence with:

> A header is drawn exactly when at least one item under it is drawn. It appears and disappears together with the first item under it that appears or the last that disappears, within that item's `appear` or `disappear`, and has no action of its own. Its place is reserved from step −1.

### C4. SHOULD: no result for "done differently without agreement" (2)

Where: section 2, the results table, `changed`: "Done differently from how it was asked, because the plan changed on the way, by the person's decision or with their agreement".

What: when the agent deviates on its own, as in the trial, there is no result for it. That is the case the person most needs to notice. A model will use `changed`, which then claims an agreement that never happened, or `partly`, which says something else.

Proposed wording.

- Replace the row `changed` with: "| `changed` | Done, but differently from how it was asked. `details` should say what was done instead and whether the person agreed |".
- In section 9, replace `Result: changed on the way.` with `Result: done differently.`
- In section 1, replace "or changed on the way" with "or done differently".

### C5. SHOULD: the details show the result before the step that reveals it (2, 7, 9)

Where: section 2, `details` ("drawn under the label"), and the meanings of `partly` and `changed` ("`details` should say which part is missing", "what was done instead"); both examples.

What:

- Details are drawn from step −1. In `checklist-order-emails.json`, step 0 says "None of them is checked yet" while `tests` already reads "Unit tests added, no end-to-end test" and `provider` reads "Built as a provider interface". The same holds for `emails` in `checklist-dark-mode.json` and for the trial.
- Steps cannot change details (the patch keys are `badge` and `label`), so the reveal the file promises ("reveal their results one at a time") is spoiled.

Proposed wording. Add to the ask table:

> | `outcome` | no | One short line on how the work answered the ask. Drawn under the details, in the middle tone, only while the ask has a result, and fades in with the `check` action that gives it one. Its place is reserved from step −1 |

Then:

- In the meanings of `partly` and `changed`, replace "`details` should say" with "`outcome` should say".
- Add the selection field `outcome` (string or `null`) and the sentence `Outcome: Unit tests added, no end-to-end test.`
- Add the limits "`outcome`, characters | 60 | 100".
- Move those lines from `details` to `outcome` in the two examples.

### C6. SHOULD: the examples spend the accent on every work item (2; the examples)

Where: section 2, "Work item"; every work item of both examples except `buttons`.

What: every new work item is marked `added`, so the whole right column has accent outlines and plus signs. `not-done` is meant to be "the one result drawn in the accent, because what is missing needs attention first", and it no longer stands out. In a checklist all work is new, so the mark says nothing.

Proposed wording. Add to the paragraph "Work item":

> Leave `change` out on a work item that is simply new: all work in a checklist is. Use it only for work that changed or removed something that existed before, such as `buttons` in `checklist-dark-mode.json`.

Remove `"change": "added"` from the other work items in both examples.

### C7. SHOULD: the file is written against 0.5 and does not use the terms of 3.10 (header, 4, 8.1, 13)

Proposed wording.

- Line 3: "Contract section for `visuals/SPEC.md` version 0.7, written under SPEC 3.10."
- Section 4, "Focus": replace "For the rules of 3.4 a link counts as an edge, with its ask and its work item as its two ends." with "A link is a line (SPEC 3.10 point 2) whose ends are its ask and its work item." Replace "The tally and the column headers are never dimmed." with "Never dimmed (SPEC 3.10 point 5): the tally and the headers."
- 8.1: replace "A link that becomes visible because its work item or its ask was shown gets its own `appear`, like an edge (3.8)." with "A link is a line, so it gets its own `appear` or `disappear` when it becomes visible or not because its ask or its work item did."
- Section 13: "SPEC 0.7 3.10 settles all eight requests of the first draft."

### C8. NIT: the layout of the risks is open (7)

Where: section 7, "the header `Open risks` and the risks, across the width of both columns".

What: the risks can be stacked, each as wide as both columns, or set side by side across that width.

Proposed wording: "the risks one under another, each as wide as both columns and the gap together."

### C9. NIT: the header `Done` reads as a result (7, 11)

Where: section 7; section 11, "Headers".

Proposed wording: name the right column `Work` in both places. `Asked`, `Work` and `Open risks` say what each part holds and do not repeat a result word.

### C10. NIT: the place of the tally and its cross-fade (7, 8.1)

Proposed wording. Add to section 7, "Top to bottom": "The tally is left-aligned with the left edge of the ask column. During its cross-fade the old and the new text share that left edge."

### C11. NIT: work nobody asked for has no sign (2, 9, 11)

Where: section 2, "A work item that answers nothing is work nobody asked for; it is drawn without lines."

What: in `checklist-dark-mode.json` steps[4], only the narration and a pulse say that `buttons` was not asked for. The selection text says nothing.

Proposed wording.

- Section 11, row "Work item": add "A work item that answers no ask shows `not asked` in the middle tone after its label".
- Section 9: add the sentence `Not asked for.` after the focus sentence of such a work item.

### C12. NIT: no room for callouts left of the asks and right of the work items (4, 7)

Where: section 4, "A callout on an ask sits left of its body, on a work item right of its body".

What: the ask column is the left edge of the layout, and the work column the right edge. Nothing reserves room for those callouts, so the camera's fit, which counts objects only, can cut them.

Proposed wording. Add to section 7, "Reserved from step −1": "and, left of the ask column and right of the work column and the risks, the width of the widest callout that any step pins there."

VERDICT: accept
