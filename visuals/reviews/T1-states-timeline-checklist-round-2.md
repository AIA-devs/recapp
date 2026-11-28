# Review: templates states, timeline, checklist, round 2

Reviewer: independent. I wrote neither the three files nor round 1. I read `visuals/SPEC.md` 0.10 in full, `visuals/reviews/T1-states-timeline-checklist-round-1.md`, `visuals/spec/states.md`, `visuals/spec/timeline.md`, `visuals/spec/checklist.md`, their six examples and the three trial scenes `visuals/reviews/T1-trial-{states,timeline,checklist}.json`.

Step indexes start at 0, as in `steps[3]`. Times are in milliseconds. "3.8", "3.10 point 7" and so on are parts of SPEC 0.10. Inside a template part, "section 7" or "8.2" is that template file's own section. e(u) is the curve of 3.8: e(0.5) = 0.5, e(0.75) = 0.8708.

## 0. Mechanical check, all three templates

I wrote a checker of my own: `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/ee4935b7-8a71-411f-8f46-85207754021d/scratchpad/check_r2.py`. It is temporary and follows the three files as they stand and SPEC 0.10. It checks:

- unknown fields on scenes, all object types, steps, callouts, `ref` entries and patches; the step fields each template allows;
- ids: pattern, uniqueness, derived ids of transitions and links, explicit ids where two transitions share their ends, `hidden` only where a file allows it (not on lanes, not on links), `change` not on asks;
- `show` and `hide`: target types, the same id in both, `show` of an object that is not hidden (warning), `show` while a container or an end is hidden;
- `set` keys and status values per type from each file's table; `mark` values; `focus`, `pulse`, `callout` and `camera` on visible objects only, after the step's lasting fields;
- states: `at` with `via`, empty `via`, `via` naming a state, `via` before the token is on the picture, the chain, visible transitions, the token's state visible, rule 2 of the route with two candidates, a jump over a hidden transition (warning), a final state with a transition leaving it (warning), a tag while the token is off (warning);
- timeline: `unit`, `clock`, lanes of a group together, `start < end`, overlap and order of spans in a lane at step −1 and at every step after `times`, the shape of `times` patches, `now`, M, d and A, spans shorter than A / 100 (warning), a `times` entry that changes nothing (warning);
- checklist: `answers` and `about` targets, an ask twice in `answers`, `check` keys and values, a `done` ask with no drawn work item (warning), a `partly` or `changed` ask without `outcome` (warning), a `check` entry that changes nothing (warning);
- every limit of 3.9 and of each file;
- the action list and `minMs` of every step, by each file's section 8 and 3.8.

I tested it with 47 seeded faults (`mut_r2.py` in the same folder): among them `at` with `via`, a broken chain, `via` naming a state, `active` on a state and on a transition, a badge on a transition, hiding the token's state, an ambiguous `at`, a tag while the token is off, overlapping spans from the definition and from `times`, `times` changing the order in a lane, an event patch with `start`, `hidden` on a lane, `clock` with `ms`, lanes of a group apart, `busy` on an event, `active` on a span, `check` on a work item, `status` on an ask, `change` on an ask, `show` on a link, an unknown result, a `partly` ask without `outcome`, a badge on a link. It reports all 47.

**Result.** No violations in any of the nine scenes. Warnings:

| File | Step | Field | What |
|---|---|---|---|
| `T1-trial-checklist.json` | steps[3], steps[4] | `asks[2]` (`progress`): result `changed`, no `outcome` | Warning of checklist section 13. The trial puts "Built as a percentage in the status line" in `details`, which is drawn from step −1. The trial was written before `outcome` existed; the new warning catches exactly what round 1 found |

Notes, not violations:

- `timeline-parallel-requests.json` steps[3] and `timeline-nightly-jobs.json` steps[5]: the now line moves while `time` actions run (doubt 2).
- `timeline-nightly-jobs.json` steps[2]: `pulse:traffic` starts at 0, and the line passes `traffic` (300) only at about 920 ms. The file allows this, because the line does not stop there.
- `T1-trial-states.json` steps[5] to [8] count the retries with a badge on `retrying`. Section 1 of states now says to use `tag`; nothing checks it.
- The derived-id collision rows of states and checklist can never fire (S-7, C-4).

All twelve "Worked timing" tables agree with the script, by the files as written.

---

# Part A. `states`

## A.1 Round 1

| Finding | State | Reason |
|---|---|---|
| S1 | resolved | |
| S2 | resolved | The author's ring at the token's own distance is a better choice than my predecessor's 8 px. The ring has gaps of its own (S-4) |
| S3 | resolved | |
| S4 | partly resolved | The adopted wording draws curves and loops through the neighbours of stacked states, in both examples (S-1) |
| S5 | resolved | |
| S6 | partly resolved | The version line says 0.9; SPEC is 0.10, and doubt 1 needs 0.10 (S-6) |
| S7 | resolved | |
| S8 | resolved | |
| S9 | resolved | |
| S10 | resolved | |
| S11 | resolved | |

## A.2 Conformance to SPEC 0.10

| 3.10 | Where | Verdict |
|---|---|---|
| 1 Object types | 2, 3, 9 | conforms |
| 2 Lines | 4 | conforms |
| 3 Containers | 4 | none |
| 4 Step fields | 5 | conforms. `at`/`via`, then `tag`, where `at` is applied; the taken look is a one-step look |
| 5 Never dimmed | 4 | conforms |
| 6 Action kinds | 8.2 | conforms. `move`, `place`, `tag` at T1, placed after `token` |
| 7 Movers | 8.1, 8.3 | conforms. Step −1, segments of 1200 ms, waiting changes per segment, `retime` |
| 8 Numbers | 10 | none computed |
| 9 References | 6 | narrows only |
| 10 Selection text | 9 | conforms |
| 11 Limits | 11 | conforms |
| 12 Validation | 13 | conforms; one row cannot fire (S-7) |

**Contradicts a common rule:** 8.4, reduced motion: a move becomes one fade per segment, while 3.8 makes every action one 200 ms fade at its start (S-5). The header names SPEC 0.9 (S-6). Nothing else.

## A.3 Time

Two steps of each example that section 14 does not work out.

**`states-order-payment.json` steps[3]**: P(2) = `pending`, Route(3) = [`old-cancel`]. T0 = T1 = 0.

| id | targets | start | duration |
|---|---|---|---|
| `set:pending` (start of the route, no segment ends there) | pending | 0 | 800 |
| `callout:0` | old-cancel | 0 | 300 |
| `move` | old-cancel | 0 | 1200 |
| `set:cancelled` (waits for segment 0) | cancelled | 1200 | 300 |

`minMs` = 1500. One answer. The plate of `created->pending` (taken at step 2) fades out 0–300 while that of `old-cancel` fills 0–300.

**`states-order-payment.json` steps[8]**: the camera goes from `"all"` to a list: T0 = 800. Nothing appears: T1 = 800. P(7) = `shipped`, `at` gives `failed`, no transition joins them: a jump. The tag goes from `null` to `"attempt 3"`.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | pending, failed, cancelled | 0 | 800 |
| `set:paid` | paid | 800 | 800 |
| `title` | — | 800 | 300 |
| `place` | failed | 800 | 800 |
| `tag` | — | 800 | 300 |

`minMs` = 1600. The times have one answer. **The drawing has none:** from 800 to 1600 two tokens are drawn, one fading out on `shipped` and one fading in on `failed`, while `tag` cross-fades from 800 to 1100. The file does not say whether the old order on `shipped` shows "attempt 3" (S-2).

**`states-live-socket.json` steps[3]**: T0 = 0. Seven objects appear, `old-drop` disappears: T1 = 800. P(2) = `closed`, `at` gives `open`, no transition from `closed` to `open`: a jump.

| id | targets | start | duration |
|---|---|---|---|
| `appear:reconnecting`, `appear:offline`, `appear:open->reconnecting`, `appear:try-again`, `appear:back`, `appear:give-up`, `appear:online` | one each | 0 | 800 |
| `disappear:old-drop` | old-drop | 0 | 800 |
| `set:closed` | closed | 0 | 800 |
| `set:open` | open | 0 | 800 |
| `focus` | reconnecting, offline | 0 | 800 |
| `title` | — | 0 | 300 |
| `place` | open | 800 | 800 |

`minMs` = 1600. One answer. The plate of `old-drop` fades out 0–300 while the line itself disappears 0–800.

**`states-live-socket.json` steps[6]**: the camera goes from `"all"` to a list: T0 = T1 = 800. P(5) = `open`, `at` gives `reconnecting`, and `open->reconnecting` is the only visible transition between them, so Route(6) = [`open->reconnecting`] by rule 2. The tag goes from `null` to `"attempt 5"`.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | open, reconnecting, offline | 0 | 800 |
| `set:open` | open | 800 | 800 |
| `title` | — | 800 | 300 |
| `move` | open->reconnecting | 800 | 1200 |
| `tag` | — | 800 | 300 |

`minMs` = 2000 by the file. The token reads "attempt 5" while it is still leaving `open`. With S-2, `tag` runs 2000–2300 and `minMs` = 2300.

**Section 14** is right by the file as written: 1600, 2400, 3600 and 3500. With S-2, steps[5] of `states-order-payment.json` becomes 2700 and steps[4] of `states-live-socket.json` 3900.

**Frames.** Until S-1 and S-4 are fixed, no frame of a move along `retry` (`states-order-payment.json` steps[5] segment 1) or along `back` or `try-again` (`states-live-socket.json` steps[4] and [5]) has a single answer.

## A.4 Author's doubt 1: the tag

**Decision: the tag changes when the token arrives.** The tag says something about the thing in its new state: "retry 1" once the order is back in Awaiting payment, "attempt 3" after the third failure. At T1 it changes while the token is still on P(N−1). In `states-live-socket.json` steps[4] the token reads "attempt 3" from 0, while it is only leaving Open, and in steps[6] it reads "attempt 5" before it leaves Open. 3.10 point 7 in 0.10 allows the wait: the tag is "a change that one of its own step fields makes … to the mover itself". The file must also say what happens during a `place`, and that the token changes width only at rest. Wording in S-2.

## A.5 Findings

Totals: 1 BLOCKING, 4 SHOULD, 2 NIT.

### S-1. BLOCKING: curves and loops on a state that is not first in its layer run through its neighbours (section 7)

Where: section 7, "A transition to an earlier layer leaves the `from` state on its top with `"right"` (its left with `"down"`) … and enters the `to` state on the same side"; "A transition to itself is a loop on the top (left) of its state"; "The token sits outside its state, below it with `"right"` and right of it with `"down"`".

What:

- With `"right"` a layer is a column. The top of every state except the first faces the state above it, and the gap between them holds the token's place of that state.
- `states-order-payment.json`: layer 2 is `paid`, `cancelled`, `failed`, top to bottom (breadth-first from `created`). `retry` leaves the top of `failed`, which faces the token's place under `cancelled`, then `cancelled` and `paid`.
- `states-live-socket.json` (`"down"`): layer 2 is `closed`, `reconnecting`, left to right. `back` leaves `reconnecting` on its left, and the loop `try-again` sits there. Both are where `closed` has its token's place.
- `T1-trial-states.json`: `retry` leaves the top of `retrying`, under `uploading` and its token.
- The file gives no way out of that gap. One builder draws the line through a state; others invent different detours. The token's path (section 7) follows the line, so the frames of every move along these transitions differ between builders.

Proposed wording. Add to section 7, after the bullet **Transitions**:

> - **Stacked states.** With `"right"` the states of a layer stand one under another, in layer order from the top; with `"down"` they stand side by side, in layer order from the left. The gap before a state, above it with `"right"` and left of it with `"down"`, holds in this order: the token's place of the state before it in the layer, then the loop of the state and the ends of the curves that leave or enter it on that side. A curve that leaves the state there runs through the gap and out of the layer on the side that faces the previous layer, and only then passes the layers between as the bullet above says. A curve that enters the state there comes into the gap from the side of the layer that faces the next layer. Each gap is wide enough for everything it holds, with nothing in it touching anything else. The first state of a layer uses the space before the layer in the same way.

### S-2. SHOULD (doubt 1): the tag changes when the token leaves instead of when it arrives, and during a `place` it has no defined text (8.2, 8.3, 8.5, 14)

Where: 8.2, row `tag` ("At T1"), bullet `tag`; 8.2, bullet `place` ("The tag goes with the token"); 8.5 point 3; section 14.

What: see A.4. In addition:

- During a `place`, two tokens are drawn at once and the tag cross-fades over both of them (`states-order-payment.json` steps[8]).
- During a `move`, a tag that changes at T1 changes the token's width while the token travels, so "without moving its centre" has no fixed centre.

Proposed wording.

- 8.2, row `tag`, column Start: "At T1. When the step has a `move`, it waits for the move (3.10 point 7) and starts when the move ends." Duration stays 300 ms.
- 8.2, replace the bullet `tag` with:

  > - `tag`: when the token stays on its state, its tag cross-fades, linearly, from the old text to the new one. When the step has a `move`, the token carries the tag of step N−1 along the whole route, and the cross-fade runs once it has arrived. When the step has a `place`, the token that fades out shows the tag of step N−1, the token that fades in shows the tag of step N, and the `tag` action draws nothing more. While the tag cross-fades, the token changes its width to fit the new text, without moving its centre (section 7).

- 8.3, add at the end: "The `tag` action of a step with a `move` waits in the same way, as a change one of this template's step fields makes to the mover (3.10 point 7): it starts when the move ends, lasts 300 ms, and follows `move` when `move` is retimed, unless it is retimed itself."
- 8.5 point 3, replace the last sentence with: "A changed tag runs from T1 to T1 + 300, or from T1 + 1200 r to T1 + 1200 r + 300 when the step has a route of r transitions."
- Section 14, `states-order-payment.json` steps[5]: the row `tag` becomes start 2400, end 2700, listed last, and `minMs` = 2700. `states-live-socket.json` steps[4]: the row `tag` becomes start 3600, end 3900, listed last, and `minMs` = 3900.

### S-3. SHOULD: the token is sized both for its longest tag and for its current text (7, 8.2, 12)

Where: section 7, Sizing ("The token is sized for `item` and its longest `tag`"); 8.2, bullet `tag` ("The token grows into its reserved width"); section 12, Token ("Without `item`, a filled accent circle, or a capsule with the tag alone").

What:

- If the token is as wide as its longest tag at every step, it never grows. A token without `item` could then not be a circle at a step without a tag in a scene that has a tag elsewhere.
- If the token fits its current text, "grows into its reserved width" is wrong when the new tag is shorter or `null`.
- In `states-live-socket.json` the tag goes from `null` to "attempt 3" and back. One builder draws a wide capsule with empty space after "Live page socket" in steps 0 to 3; another draws a capsule that grows at step 4 and shrinks at step 5.

Proposed wording.

- Section 7, Sizing: replace "The token is sized for `item` and its longest `tag`." with "The token's place is reserved as wide as the token with `item` and its longest `tag`. The token itself fits its current text: `item`, then the current tag."
- 8.2, bullet `tag`: as in S-2 ("changes its width to fit the new text, without moving its centre").

### S-4. SHOULD: the token ring is measured to an unnamed point, ignores the token's width, and "the shorter way" can tie (7)

Where: section 7, "It sits outside the pointing halo of the state"; "The token ring of a state is the outline of its body grown by the distance of the token's place"; "goes along the token ring of that state, the shorter way".

What:

- "The distance of the token's place" does not say to which point of the token it is measured. The path starts "at its place", so the ring runs through the place only if the distance is taken to the token's centre.
- The token is a capsule as wide as its text: "Live page socket" plus "attempt 3" is well over 100 px. The ring is equally far from the body on every side. Below the state that keeps the token clear, because only half the token's height counts there. On the side where a forward transition leaves, half the token's width is larger than the ring's distance, so the token covers its own state's label at the start and end of every move.
- The shorter way ties when the crossing point is opposite the place. A curve to an earlier layer leaves on the top (left), opposite the place below (right). If it leaves at the middle of that side, both ways are equally long: `retry` in `states-order-payment.json`, `online` in `states-live-socket.json`.

Proposed wording. Replace, in section 7, the second and third sentences of **The token's place** and the whole bullet **The token ring** with:

> The token's place is where the token's centre rests: under the middle of the state with `"right"`, right of its middle with `"down"`, as near as it can be with the whole token, at its reserved width, outside the pointing halo of the state, so no ring of the state (SPEC section 13) reaches it.
> - **The token ring** of a state is the path of the token's centre when the token, at its reserved width and upright, slides once round the state just outside its pointing halo. It passes through the token's place. **The token's path** along a transition starts at the place at the `from` state, goes along that state's ring to the point where the transition's line crosses it, follows the line to where it crosses the ring of the `to` state, and goes along that ring to the place there. On each ring it goes the shorter way; when both ways are equally long, it goes the way that passes the side facing the previous layer. On a transition to itself the path leaves the place along the ring, follows the loop from where it leaves the ring to where it comes back, and returns along the ring to the place.

### S-5. SHOULD: with reduced motion a move becomes several fades, which 3.8 does not allow (8.4)

Where: 8.4, "With reduced motion each segment of the move is a 200 ms cross-fade of the token … at the segment's start, and the plate fills with it"; SPEC 3.8, "With reduced motion every action is a fade of 200 ms at its start time, except that messages and waiting changes start at T0".

What:

- A route of r transitions becomes r fades at T1, T1 + 1200, and so on. The reduced run then ends at T1 + 1200 (r − 1) + 200, and an animated `setStep` resolves then. By 3.8 the action is one fade at T1.
- SPEC treats the sequence cursor the same way: with reduced motion every message starts at T0.
- By 3.8 the waiting changes start at T0 with reduced motion. With the file's fades, a pulse on `failed` would appear on a state the token reaches 1200 ms later.

Proposed wording. Replace the last sentence of 8.4 with:

> With reduced motion `move` is one 200 ms fade at its start, as SPEC 3.8 says: the token fades out at its place on P(N−1) and fades in at its place on P(N), and the plates of all transitions of the route fill during the same 200 ms. When P(N) is P(N−1), the token stays where it is and only the plates fill.

### S-6. NIT: the version line (line 3)

Proposed wording: "Contract section for `visuals/SPEC.md` version 0.10, written under SPEC 3.10." S-2 relies on the sentence that 0.10 added to 3.10 point 7.

### S-7. NIT: the derived-id collision can never happen (2, 13)

Where: section 2, "A derived id that equals the id of another object is a validation error"; section 13, row "A derived transition id equals another id".

What: author ids match `^[a-z][a-z0-9-]*$` (3.1), which has no `>`, so no author id can equal `"<from>-><to>"`. Two derived ids are equal only when two transitions share `from` and `to`, which the row before already catches. A builder writes code and a test for an error that no scene can raise.

Proposed wording: delete the sentence in section 2 and the row in section 13.

VERDICT: changes required

---

# Part B. `timeline`

## B.1 Round 1

| Finding | State | Reason |
|---|---|---|
| T1 | resolved | Option A |
| T2 | resolved | By SPEC 0.9 focus rule 2 at any depth; sections 4 and 14 say so |
| T3 | partly resolved | With `clock`, the text of the moving tab has two readings, and the worked example uses the other (T-2) |
| T4 | resolved | |
| T5 | resolved | |
| T6 | resolved | |
| T7 | resolved | The near miss is doubt 3 (T-1) |
| T8 | partly resolved | The version line says 0.9 (T-8) |
| T9 | resolved | |
| T10 | resolved | |
| T11 | resolved | |

## B.2 Conformance to SPEC 0.10

| 3.10 | Where | Verdict |
|---|---|---|
| 1 Object types | 2, 3, 9 | conforms; the item types `group` and `lane` are reused with a stated meaning |
| 2 Lines | 4 | none |
| 3 Containers | 4 | conforms; the parts of a group move with its action |
| 4 Step fields | 5 | conforms |
| 5 Never dimmed | 4 | conforms |
| 6 Action kinds | 8.2 | conforms: `time` at T0, `now` as a mover, `now-off` at T0 |
| 7 Movers | 8.1, 8.3 | conforms. A bar that `times` moves fits the definition of a mover in point 7, but the file declares it is not one, and point 6 allows `time` at T0 |
| 8 Numbers | 10 | conforms, one gap (T-2) |
| 9 References | 6 | unchanged |
| 10 Selection text | 9 | conforms |
| 11 Limits | 11 | conforms |
| 12 Validation | 13 | conforms; one warning is missing (T-1) |

**Against a common rule:** the `camera` field (3.4) relies on "their places in the layout, which never move (3.7)", and `times` moves bars and diamonds. The file says nothing about what a camera list fits then (T-3). The header names SPEC 0.9 (T-8). Nothing else.

## B.3 Time

Axes: `timeline-parallel-requests.json` M = 900, d = 200, A = 1000; `timeline-nightly-jobs.json` M = 330, d = 60, A = 360.

**`timeline-parallel-requests.json` steps[4]**: T0 = T1 = 0. `now` goes from 0 to 480, a larger number. `paint` has `time` 480 since steps[3], so `pulse:paint` waits. `budget` (500) does not.

| id | targets | start | duration |
|---|---|---|---|
| `set:budget` | budget | 0 | 800 |
| `focus` | — | 0 | 800 |
| `title` | — | 0 | 300 |
| `now` | — | 0 | 1200 |
| `pulse:paint` (waits for `now`) | paint | 1200 | 300 |

`minMs` = 1500. One answer. The callout of steps[3] fades out 0–300.

**`timeline-parallel-requests.json` steps[5]**: the camera goes from `"all"` to [`stats`, `render`]: T0 = T1 = 800. `now` stays 480, so nothing waits.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | stats, render | 0 | 800 |
| `set:stats-call` | stats-call | 800 | 800 |
| `focus` | stats-call | 800 | 800 |

`minMs` = 1600. One answer.

**`timeline-nightly-jobs.json` steps[2]**: T0 = T1 = 0. `now` goes from 60 to 330. `b-report-run` ends at 330, so `set:b-report-run` waits.

| id | targets | start | duration |
|---|---|---|---|
| `set:b-reindex-run` | b-reindex-run | 0 | 800 |
| `focus` | — | 0 | 800 |
| `pulse:traffic` | traffic | 0 | 300 |
| `now` | — | 0 | 1200 |
| `set:b-report-run` (waits for `now`) | b-report-run | 1200 | 300 |

`minMs` = 1500. One answer. The ring on `traffic` starts at 0 and the line passes 300 at about 920 ms; that is allowed, since the line does not stop at `traffic`.

**`timeline-nightly-jobs.json` steps[4]**: the camera goes from `"all"` to [`after`, `traffic`]: T0 = T1 = 800. `now` goes from `null` to 240: the line only appears, so `set:a-report-run` does not wait, although its `end` is 240.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | after, traffic | 0 | 800 |
| `set:a-report-run` | a-report-run | 800 | 800 |
| `focus` | — | 800 | 800 |
| `now` | — | 800 | 800 |

`minMs` = 1600. One answer.

**Section 14** is right: 1500, 800, 800 and 1500, with the lists in the stated order. Its frame at t = 600 of `timeline-nightly-jobs.json` steps[5] is right apart from the tab text (T-2): the line is at 247.5, and `a-report-run` ends at 240 + 15 × 0.8708 = 253.06.

## B.4 Author's doubts 2 and 3

**Doubt 2, the line sweeps while bars move: keep it.** 3.10 point 7 starts a move at T1, and T1 counts only `appear`. Within 0.10 the line cannot wait for `time`, and round 1 option B would need a SPEC sentence for little gain. The overlap is short and fully determined: the bars settle at T0 + 800, and the line arrives at T1 + 1200. In `timeline-nightly-jobs.json` steps[5] it even reads well: the report's end runs ahead of the line, and the line catches it at 1200. Two things are missing: the fill of a diamond that `times` moves past a line, and advice for the author who wants the two apart (T-4).

**Doubt 3, a near miss: keep exact equality, and warn.** 3.10 point 7 lets a change wait only on "the object where a move … ends". An event one minute away is not where the line ends. A tolerance would also need a number of its own, and would make an object at 479 and one at 480 both wait for a line at 480. The model repairs its scene from the issues alone (SPEC section 11), so a silent miss is the real defect. The fix is a warning (T-1).

## B.5 Findings

Totals: 0 BLOCKING, 3 SHOULD, 5 NIT.

### T-1. SHOULD (doubt 3): a near miss gets no wait and no warning (8.3, 13)

Where: 8.3, "on an event whose `time` at step N equals the new value of `now`, or on a span whose `end` at step N equals it".

What: a model that writes `"now": 479` and an `end` of 480 gets a pulse that beats from 0 while the line is still travelling, and no issue says why. See B.4.

Proposed wording.

- 8.3, after the first sentence: "Equal means the same number in the scene; a number near it does not count."
- Section 13, Warnings, add: "a `set`, `mark` or `pulse` at a step where the now line moves, on a span whose `end` or an event whose `time` differs from the new `now` by A / 100 or less without being equal (`"pulse" on "paint" starts at once: its time is 480, but the now line stops at 479. Write the same number in both to make the change wait for the line.`)".

### T-2. SHOULD: with `clock` the moving tab has two texts, and rounding of a half is open (10, 14)

Where: section 10, "A time of day, with `clock`, … rounded to the nearest second"; "While the line moves, the tab counts with it, rounded to the decimals of the more precise of the old and the new value"; section 14, "247.5 min, which its tab writes `05:07:30`".

What:

- 240 and 255 have no decimals, so by the last bullet the moving tab rounds 247.5 to 248 and shows `05:08`. By the time-of-day bullet it shows `05:07:30`, as section 14 does. Builders get both.
- "Rounded" does not say what happens to a half. Without `clock`, 247.5 may be shown as `247` or `248`.

Proposed wording. Replace the last bullet of section 10 with:

> - **The now line's tab** shows the line's time. Without `clock` it is the time and the unit; while the line moves, the time is rounded to the decimals of the more precise of the old and the new value, a half rounded up, and written in its shortest form. With `clock` it is the time of day, rounded to the nearest second with a half rounded up, both at rest and while the line moves: 247.5 min after 01:00 is `05:07:30`.

### T-3. SHOULD: a camera on a span or event that `times` moves fits no defined region (7; SPEC 3.4, 3.8)

Where: section 7, "Bars and diamonds move only through `times`"; SPEC 3.4, `camera`, "it uses their places in the layout, which never move (3.7)"; SPEC 3.8, a `camera` action comes only from a change of its value or of the open node.

What: had `timeline-parallel-requests.json` steps[2] written `"camera": ["orders-call"]`, steps[3] would move that bar from 120–420 to 0–300 with `times` while the camera value stays the same, so 3.8 gives no `camera` action. One builder keeps fitting 120–420 and cuts the bar; another jumps to 0–300 without a move. Neither example does this, but nothing stops a model from doing it.

Proposed wording. Add to section 7, after **What never moves**:

> - **The camera's place of a span or an event** (SPEC 3.4) is one box for the whole scene: the smallest box that holds every place it and its text take at any step. A camera list therefore fits the same region at every step, `times` never changes it, and no bar or diamond it names is cut at any step.

### T-4. NIT (doubt 2): what the fills do while both move, and advice for the author (8.2, 1)

Where: 8.2, the `now` bullet, "An event's diamond takes the light fill at the moment the line passes its time, at once, and the faint fill again if the line moves back past it"; 8.2, "It moves together with bars that move at the same step, so the split it draws follows both."

What: the rule for a diamond covers only a line that moves past a still diamond. A diamond that `times` moves past a standing or moving line has no stated moment.

Proposed wording.

- 8.2: delete the sentence "An event's diamond takes the light fill … moves back past it." In the paragraph after the bullets, replace "It moves together with bars that move at the same step, so the split it draws follows both." with: "It moves together with bars and diamonds that move at the same step. At every moment the split of a bar into done and pending parts, and the fill of a diamond, follow the places that the line and the object have at that moment, whichever of them moves. A diamond changes its fill at once when it and the line pass each other."
- Section 1, Common cases, add:

  > - **Moving spans and a sweep.** In a step with `times` and a new `now`, the bars move for 800 ms while the line travels for 1200 ms. To show the new times first and the sweep after them, move the spans in one step and the line in the next.

### T-5. NIT: a text's extent leaves out the places it passes during a move (7, "Text lines never overlap")

Where: "The extent of a text is the union, over all steps, of the place it takes at that step".

What: in `timeline-parallel-requests.json` steps[3] the text `render  120 ms` slides from about 840 to about 420. The union of its two end places leaves out the stretch between them. Another text there may get the same line, and the two cross during `time:render-call`.

Proposed wording: "The extent of a text runs from the leftmost to the rightmost place it takes over all steps, with the longest label, duration and badge it ever has."

### T-6. NIT: A in floating point (7, Range)

Where: "The axis ends at A = ⌈M / d⌉ × d."

What: M = 0.14 s gives d = 0.02. In floating point 0.14 / 0.02 = 7.000000000000001, so a direct computation gives A = 0.16 instead of 0.14. The same happens for M = 0.07 (d = 0.01) and M = 0.035 (d = 0.005).

Proposed wording. Add after that sentence: "M / d is computed on the decimal values, so a time that is a multiple of d counts as one: M = 0.14 with d = 0.02 gives A = 0.14."

### T-7. NIT: the tab's reserved width counts only resting texts (7)

Where: section 7, Reserved, "the now line's tab above the axis, as wide as its longest text".

What: with `clock` the line rests at whole minutes (`05:00`) but shows `05:07:30` while it moves, so the longest text at rest is shorter than the one in motion.

Proposed wording: "the now line's tab above the axis, as wide as the longest text it shows, at rest or while it moves".

### T-8. NIT: the version line (line 3)

Proposed wording: "Contract section for `visuals/SPEC.md` version 0.10, written under SPEC 3.10."

VERDICT: accept

---

# Part C. `checklist`

## C.1 Round 1

| Finding | State | Reason |
|---|---|---|
| C1 | resolved | |
| C2 | resolved | |
| C3 | resolved | |
| C4 | partly resolved | The text is applied, but `checklist-dark-mode.json` still gives `changed` to an ask that was not done (C-2) |
| C5 | resolved | |
| C6 | resolved | |
| C7 | partly resolved | The version line says 0.9 (C-7) |
| C8 | resolved | |
| C9 | resolved | |
| C10 | resolved | |
| C11 | resolved | |
| C12 | resolved | |

## C.2 Conformance to SPEC 0.10

| 3.10 | Where | Verdict |
|---|---|---|
| 1 Object types | 2, 3, 9 | conforms. An ask without `change` is a choice of "its fields", as for the inserted row of SPEC section 8 |
| 2 Lines | 4 | conforms |
| 3 Containers | 4 | none |
| 4 Step fields | 5 | conforms |
| 5 Never dimmed | 4 | conforms |
| 6 Action kinds | 8.2 | conforms: `check` and `tally` at T1 |
| 7 Movers | 8.1 | none |
| 8 Numbers | 10 | conforms |
| 9 References | 6 | unchanged |
| 10 Selection text | 9 | conforms |
| 11 Limits | 11 | conforms |
| 12 Validation | 13 | conforms; one row cannot fire, one is missing (C-3, C-4) |

**Contradicts a common rule:** only the header, which names SPEC 0.9 (C-7).

## C.3 Time

**`checklist-order-emails.json` steps[2]**: T0 = T1 = 0. The tally goes from `6 asked · 1 done · 5 to check` to `6 asked · 2 done · 4 to check`.

| id | targets | start | duration |
|---|---|---|---|
| `focus` | fast, queue | 0 | 800 |
| `callout:0` | fast->queue | 0 | 300 |
| `check:fast` | fast | 0 | 300 |
| `tally` | — | 0 | 300 |

`minMs` = 800. One answer.

**`checklist-order-emails.json` steps[5]**: `unit` and its link appear: T1 = 800. The tally goes to `6 asked · 3 done · 1 partly · 1 changed · 1 not done`. The outcomes of `tests` and `unsubscribe` fade in from 800 to 1100.

| id | targets | start | duration |
|---|---|---|---|
| `appear:unit` | unit | 0 | 800 |
| `appear:tests->unit` | tests->unit | 0 | 800 |
| `focus` | tests, unit, unsubscribe | 0 | 800 |
| `pulse:unsubscribe` | unsubscribe | 0 | 300 |
| `check:tests` | tests | 800 | 300 |
| `check:unsubscribe` | unsubscribe | 800 | 300 |
| `tally` | — | 800 | 300 |

`minMs` = 1100. One answer. The ring on `unsubscribe` beats for 800 ms before its result is drawn; 3.10 allows no wait here, and it reads as "look here, now the verdict".

**`checklist-dark-mode.json` steps[1]**: `media` and `storage` appear, and with them their links: T1 = 800. The tally goes from `6 asked · 2 done · 4 to check` to `6 asked · 4 done · 2 to check`.

| id | targets | start | duration |
|---|---|---|---|
| `appear:media` | media | 0 | 800 |
| `appear:storage` | storage | 0 | 800 |
| `appear:system->media` | system->media | 0 | 800 |
| `appear:remember->storage` | remember->storage | 0 | 800 |
| `focus` | system, remember, media, storage | 0 | 800 |
| `check:system` | system | 800 | 300 |
| `check:remember` | remember | 800 | 300 |
| `tally` | — | 800 | 300 |

`minMs` = 1100. One answer.

**`checklist-dark-mode.json` steps[5]**: the camera goes from `"all"` to a list, so T0 = 800. `flash` and `docs` appear at T0, so T1 = 1600. Nothing starts at T1. The header `Open risks` appears within `appear:flash`.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | flash, docs, storage | 0 | 800 |
| `appear:flash` | flash | 800 | 800 |
| `appear:docs` | docs | 800 | 800 |
| `set:chart-theme` | chart-theme | 800 | 800 |
| `focus` | flash, docs | 800 | 800 |

`minMs` = 1600. One answer.

**Section 14** is right: 1100, 1100, 1100 and 800, with the tallies as stated.

## C.4 Author's doubt 4: the reserved outcome line

**Decision: keep the reservation, but make it the same in every ask.** The reservation itself is required: SPEC 3.7 sizes every object for the longest text it has at any step, and growing the box at the `check` would move every ask below it and every link. Reserved per ask, though, the space gives the result away. In `checklist-dark-mode.json` at steps 0 and 1, the two asks that will be partly done and done differently, `charts` and `emails`, are exactly the two with an empty line under them. The reveal that round 1 C5 protected is spoiled by the empty space instead of the text. Wording in C-1.

## C.5 Findings

Totals: 0 BLOCKING, 2 SHOULD, 5 NIT.

### C-1. SHOULD (doubt 4): the reserved outcome line shows in advance which asks have an outcome (7)

Where: section 7, Items, "An ask's outcome has its line reserved from step −1 even while it is not drawn."

What: see C.4.

Proposed wording. Replace that sentence with:

> Every ask reserves the same outcome space under its details, from step −1: as many lines as the longest outcome of any ask needs at the column's width, or none when no ask has an outcome. The space stays empty while an ask's outcome is not drawn, so the column does not show before a step which asks have one.

In section 2, row `outcome`, replace "Its place is reserved from step −1" with "Its space is reserved from step −1, the same in every ask (section 7)".

### C-2. SHOULD: `checklist-dark-mode.json` gives `changed` to an ask that was not done, and the template has no result for an agreed cut (2, 12; the example)

Where: the example, ask `emails` (`"outcome": "Kept light by agreement: mail apps restyle emails"`), steps[3] (`"check": {"emails": "changed"}`, `say` "Dark emails were dropped on purpose"); section 2, `changed`: "Done, but differently from how it was asked"; section 1, "When the work does what was asked in another way".

What:

- Nothing was built for dark emails. Under the meaning `changed` has had since round 1 C4, the example teaches a model to call every agreed cut "done differently", and the tally counts it as `changed`.
- The honest result, `not-done`, is drawn in the accent, "because what is missing needs attention first". That is wrong for a cut the person agreed to.
- Cutting scope by agreement is common at the end of agent work.

Proposed wording. I recommend a fifth result:

- Section 2, the field `result`: add `"dropped"`. In the results table, after `not-done`, add: `| dropped | Not done, because the person decided or agreed that it is not needed; outcome should say why |`.
- Section 1: "each with a result: done, partly, not done, done differently, or dropped". Add to Common cases: "**Dropped by agreement.** An ask the person agreed to drop is `dropped`, neither `changed` nor `not-done`."
- Section 5, tally: the order becomes `done`, `partly`, `changed`, `dropped`, `not done`, then `to check`.
- Section 9: add `Result: dropped.`
- Section 12, Result glyph: add "`dropped`: an ink box with a slash, as in the status `off`."
- Section 13: the hint of "An unknown result" becomes `Use "done", "partly", "not-done", "changed" or "dropped".`. The `outcome` warning covers `partly`, `changed` and `dropped`.
- The example: `emails` becomes `"dropped"`, the title of steps[3] becomes `"Dropped by agreement"`, and the tally after it reads `6 asked · 4 done · 1 partly · 1 dropped`.

If the orchestrator wants no new result: the example uses `"not-done"`, and section 1 adds "An ask dropped by agreement is `not-done`; its `outcome` says that the person agreed."

### C-3. NIT: no validation row for an unknown `level` (13)

Proposed wording. Add the row: `Unknown level "critical".` | `Use "low", "medium" or "high", or leave "level" out.`

### C-4. NIT: the link-id collision can never happen (2, 13)

Where: section 2, "A derived id that equals another id is a validation error"; section 13, row "A derived link id equals another id".

What: no author id can contain `>` (3.1). Two links can share an id only if a work item lists one ask twice, which the row "An ask twice in one `answers`" already catches.

Proposed wording: delete the sentence's first half and the row; keep "an ask may appear only once in one `answers`."

### C-5. NIT: which glyphs the tally draws (12)

Where: section 12, Tally, "with the result glyph before each count".

What: `6 asked` has no result, and `to check` has no result glyph of its own.

Proposed wording: "Before the count of each result, that result's glyph, small; before the count of `to check`, the empty box; none before `asked`."

### C-6. NIT: where the detail sentences go (9)

Where: section 9, "Each detail follows as `Detail: Up to three times.`"

Proposed wording: "On an item's first line, after the sentences above, each detail follows in order as `Detail: Up to three times.`; on an ask, after the result and the outcome; on a work item, after `Not asked for.`"

### C-7. NIT: the version line (line 3)

Proposed wording: "Contract section for `visuals/SPEC.md` version 0.10, written under SPEC 3.10."

VERDICT: accept
