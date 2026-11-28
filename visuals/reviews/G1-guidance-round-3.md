# Review: guidance of the nine new templates, round 3 (G1)

Reviewed: `visuals/spec/guidance/<template>.md` for the nine templates and the fourteen `trial-*.json` beside them, against the contracts `visuals/spec/<template>.md`, `visuals/SPEC.md` 3.4, 3.9 and 3.10, `visuals/gen/guidance/general.md`, and the second review `visuals/reviews/G1-guidance-round-2.md`. For the choice test, `flow`, `sequence` and `table` are as worded in round 1 section 2, `pipeline` as worded in round 2 section 4.3.

Written for this review: `visuals/reviews/G3-trial-buckets.json`. I wrote it from `spec/guidance/buckets.md` before I opened any of the authors' buckets trials.

Checker: `~/.cache/recapp-visuals-reviews/guidance-r2-check.py`. Where it disagreed with the author's checker, I settled the question from the contract (section 2.1). It agrees with the contract on every point this round touched.

## Verdicts

| Template | BLOCKING | SHOULD | NIT | Verdict |
|---|---|---|---|---|
| states | 0 | 0 | 1 | accept |
| timeline | 0 | 0 | 0 | accept |
| chart | 0 | 0 | 0 | accept |
| code | 0 | 0 | 0 | accept |
| checklist | 0 | 0 | 1 | accept |
| schema | 0 | 0 | 0 | accept |
| tree | 0 | 0 | 0 | accept |
| buckets | 0 | 1 | 2 | changes required |
| layout | 0 | 0 | 0 | accept, with one summary change (section 5) |

All 18 findings of round 2 are applied. I checked the meaning as well as the wording. Seventeen are now true to the contracts. One is not: BK2. It is applied word for word, but those words came from round 2 and lead every model that follows them into a limit warning (BK5). So is the summary text of 4.3 for the five of the nine it touched, and so are section 6 points 1 and 2 in all nine files. All five trial mismatches of round 2 section 5 are fixed. All fourteen trials have 0 errors. One trial has a warning, and the contract confirms it.

## 1. Round 2: what is not clean

| Finding | Now | Remainder |
|---|---|---|
| ST1 | applied, true (states 1, Common cases, narrowed as allowed) | The second good example still has a `Waiting` state without saying the code keeps one (ST2) |
| BK1 | applied, true to buckets 3: `error` only for a bucket that refuses, `busy` when what comes waits, nothing for a flush or an eviction | The rule sits inside the sentence on limits above 16, so it reads as if it held only there. BK5 makes it its own sentence |
| BK2 | applied word for word | The threshold of 16 and the example's old limit of 10 lead into the slots warning (BK5) |
| BK3 | applied | "say so in `say`" leads into narration about the drawing (BK7) |

All other findings are applied and true: TL1, CH1 to CH4, CD1, SC1 to SC3, TR1, BK4, LY1 to LY3. The round 2 trial mismatches are fixed too. The timeline title now says "35 s, not 127". The chart-2 step 3 now says "the database ten dollars less". The buckets-2 step 5 now says "a minute later the window has room again". The layout step 6 and its title are fixed. The layout-2 `empty` part is now marked `added` and named in the summary.

## 2. buckets

### 2.1 `trial-buckets-3.json`: who is right on "slots of pool 12 > 8"

The round 2 checker is right, and the author's checker misses the rule. The buckets contract defines S(b) in section 8, Slots. It is the largest, over all steps from −1, of the bucket's capacity, the number of items it holds and the position of its last pass slot. The limits table, buckets 12, gives "Slots S(b) of one bucket: up to 8 recommended, 16 hard". SPEC 3.9 says "Going over a recommended value gives a warning", and SPEC 3.10 point 11 brings the template's limits table under that rule. In the trial the pool has capacity 10 at step 0 and holds 12 jobs at step 4, so S(pool) = 12 and the warning is due. The generator records such warnings as limit breaches (`gen/src/stages.ts`, `limitIssues`).

The guidance leads a model into this in two places:

- It allows `capacity` "from 1 to 16" and treats only limits above 16 as large. It never says that 9 to 16 slots give a warning.
- BK2's example sets the old limit to `10`, which is a warning by itself. The trial copies exactly that.

Other faults in the trial, beside the warning:

- **False number.** Step 0 says "the batch holds 497 events", and step 1 says "one more event arrives, and the batch is full", but 498 is not 500. Fix: start at `499 events`.
- **Narration about the drawing.** Step 0 says "the few drawn here stand for them". `general.md` forbids this: "Never … describe the drawing", "Do not explain the picture's signs". BK3's "say so" invites it (BK7).
- **A stale fact.** The pool's `data` is `{ "workers": 10 }`, and `data` does not change with the steps, so a click on the pool in "After" still says 10. Give `"workers before": 10, "workers now": 40`.

The statuses are right by BK1: the full pool is `busy`, and the full batch has no status.

Worth showing once fixed. Under BK5 the pool would have no `capacity`, its sublabel would change from `10 at a time` to `40 at a time`, it would draw four jobs with the badge `10 busy`, then `12 busy`, and it would stay within 8 slots.

### 2.2 My trial, `G3-trial-buckets.json`

The work: a geocoding proxy keeps a rate window of 100 requests a minute per key, which refuses with 429, and an LRU cache of 1000 addresses, which evicts when full. The work raises the upstream queue's limit from 8 to 64; before, a full queue refused with 503. The scene has five buckets and 15 items. Step 0 sets `"capacity": { "queue": 8 }`. Step 5 sets `"capacity": { "queue": null }` and the sublabel `64 lookups`, with the mark `changed`.

Result: 0 errors and 1 warning, "slots of queue 9 > 8", with a size of 68.8 × 37.1 and 8 steps. I kept the warning to show what the guidance produces, as round 2 kept its false step. Where the guidance made me guess:

- **The limit raised from 8 (BK5).** I followed BK2: the old limit in slots, `null` at the raise. To show what the raise is for, the lookup that was refused must now wait as the ninth, so the queue holds 9 and the warning follows. With an old limit of 8, the warning is unavoidable unless the queue draws only a few of its items and gives the count in a badge. The guidance gives that rule only for limits above 16.
- **Status of a full bucket with slots.** The queue has capacity 8. When it is full and refuses, BK1 says `error`, but only in the sentence about limits above 16, so I assumed the rule holds for every bucket. The contract supports that (buckets 3).
- **A long queue that drains (BK6).** When the provider answers the first lookup, every lookup under it moves up a slot. With eight waiting, that is 8 moves or more in one step, over the recommended 6 (buckets 12). A mutation confirms it: `step 7: 12 items move > 6`. Nothing in the guidance warns of this. I avoided it by telling the eviction while the queue held only three lookups.
- **"Say so in `say`" (BK7).** I gave the real counts ("this key has used them all", "a cache of a thousand") instead of saying that the drawn items stand for others, which `general.md` forbids.
- **Replaying the moment after the raise.** I moved the refused lookup from `Refused` back into the queue, and the narration says "the same ninth lookup now waits". The guidance does not say how to replay a moment on the same buckets. A new item would avoid looking like a retry. A small guess, so no finding.
- **`data` of a changed limit.** BK1 says to write the limit "in the sublabel and in `data`". A model writes the old limit, as `trial-buckets-3` did. I wrote both.

### 2.3 Findings

**BK5. SHOULD: the guidance's limits lead into the slots warning.**

Where: Objects, the bucket bullet: "`capacity`: … from 1 to 16 … When the code's limit is larger than 16, the slots cannot show it: …". Marks: "When the new limit is larger than 16, … `"capacity": { "<bucket>": 10 }` in step 0 …".

Why: a bucket's slots S(b) count its largest capacity and the most items it holds at any step. More than 8 gives a warning, and more than 16 is an error (buckets 8, 12; SPEC 3.9). So a capacity of 9 to 16 warns, and so does a bucket that holds more than 8 items at any step. BK2's own example warns by itself.

Failure: `trial-buckets-3.json` has the old limit 10 and then 12 jobs in the pool, and warns. My trial has the old limit 8 and then 9 lookups, and warns.

Proposed, for the capacity part of the bucket bullet, from "`capacity`:" to "as designed.":

> `capacity`: the limit the code sets (queue size, concurrency, rate limit, cache size), when it is 8 or less; leave it out when there is none. A bucket is drawn as tall as the most slots it needs at any step, for its capacity or for the items it holds: over 8 the validator warns, over 16 it refuses, so a bucket holds at most 8 items at every step. When the code's limit is larger than 8, the slots cannot show it: leave `capacity` out, write the real limit in the sublabel (`100 a minute`) and in `data`, and show the moment it is full with a badge such as `full`. A full bucket, with slots or without, gets `"status": "error"` only when it refuses what comes, as a rate window does; `busy` when what comes waits, as for a pool; and no status when it flushes or evicts as designed.

Proposed, for the Marks sentence from "When the new limit is larger than 16" to its end:

> When the work raises a limit past 8, leave `capacity` out of the definition. When the old limit is 7 or less, set it with `"capacity": { "<bucket>": 4 }` in step 0, and in the step that raises it write `"capacity": { "<bucket>": null }`, which takes the slots away, with the new limit in the sublabel: the item the old limit refused then still fits in 8 slots. When the old limit is 8 or more, give it in the sublabel from the start, and change the sublabel with `set` in that step. Either way mark the bucket `changed` in that step, draw a few of its items with the count as a badge (`12 running`), and name both limits in `data` (`limit before`, `limit now`), since `data` does not change with the steps.

**BK6. NIT: a long queue that drains moves more than six items in one step.**

Where: Steps, "How to cut", "a worker takes a job".

Why: a queue lists the next item first, so when it leaves, every item under it moves up a slot. Those moves count against the recommended 6 items that move, enter or leave in one step (buckets 12). Proposed, after "Then one event per step: …":

> Keep a queue or a cache to about five drawn items: when its first item leaves, every item under it moves up a slot, and more than six items that move, enter or leave in one step give a warning. Show a long queue as a few items and a badge with the count.

**BK7. NIT: "say so in `say`" invites narration about the drawing.**

Where: Objects, "The items drawn are a few of them: say so in `say`, and give the count as a badge (`500 events`) when it matters."

Why: `general.md` says "Never … describe the drawing" and "Do not explain the picture's signs". `trial-buckets-3` step 0 follows the guidance with "the few drawn here stand for them". Proposed:

> The items drawn are a few of them: give the real count in `say` ("497 events wait in the batch") and, when it matters, in a badge (`497 events`). Never say that the drawn items stand for others: that describes the drawing.

VERDICT: changes required (BK5).

## 3. The three changes beyond the findings

- **`states.md`: "any callout in the scene widens the picture by a column about 28 characters wide".** True. The states contract gives "When a step pins a callout, the width is 16.6 more" (states 7.4). That is one column whatever the number of callouts, and it is the bubble of 7.1 with its text wrapped at 28 characters: 28 × 0.55 + 1.2 = 16.6.
- **`checklist.md`: "a callout on an ask and one on a work item each add a margin about 28 characters wide".** True as far as it goes, but it leaves out the risks (CL1).
- **`trial-chart-2.json`.**
  - The title "cut the bill by over a quarter" is true: 4820 to 3510 is 1310 less, or 27.2 %. Step 4's "about a quarter" agrees with it, and so does every other number in the scene: Before 2100 + 1300 + 1420 = 4820, After 2100 + 1290 + 120 = 3510, and logs are the second-largest part.
  - `"change": "added"` on the hidden `After` category is true to the contract. A category takes the common fields of 3.2 (chart 2), its `added` mark is drawn on its label (chart 4), `chart-ci-stages.json` does the same, and CH1 now asks for it.

## 4. Other findings

**ST2. NIT: the second good example still makes a wait a state without saying that the code keeps one.**

Where: states, Good and bad, "Good: a sync client now retries a failed upload three times. A state `Waiting` with `retry` back to `Uploading` …".

Why: since ST1, a wait is a state only "when the code keeps one". A model that copies this example for a loop that only sleeps adds a state the code does not have. Proposed:

> Good: a sync client now retries a failed upload three times, and its `SyncStatus` enum has a `waiting` value for the pause between tries. A state `Waiting` with `retry` back to `Uploading` …

**CL1. NIT: callouts on risks are left out of the size line.**

Where: checklist, Objects, Size, "a callout on an ask and one on a work item each add a margin about 28 characters wide".

Why: with the risks beside the work, a callout on a risk adds a third margin of 16.6. With the risks below, it shares the margin of the work items (checklist 7, Size). Proposed:

> … a callout on an ask, one on a work item and, with the risks in a column of their own, one on a risk each add a margin about 28 characters wide.

## 5. Choosing a template

I redid rows 5, 7, 12, 15, 23, 25 and 26 of round 2 section 4.2 with the final summaries. All seven now lead to the right template:

| Row | Template now | Why |
|---|---|---|
| 5 | states | buckets sends one item with a stored status to `states` |
| 7 | buckets | it names the retry queue and the dead-letter list |
| 12 | table | schema sends "which rows a delete takes along or refuses" to it |
| 15 | layout | "a panel folded or dismissed" |
| 23 | pipeline | "a retry that repeats one stage is a status and a badge" |
| 25 | flow | tree sends "a helper that three handlers now call" to flow |
| 26 | flow | tree sends "a class split in two whose parts different callers now use" to flow |

I also reran ten right rows close to an edge: round 2 rows 3, 4, 10, 14, 16 and 24, and round 1 rows 3, 4, 6 and 29. All ten still hold.

Of five new descriptions, four hold:

- a rollout that rolls back when the health check fails: states;
- `utils.ts` split into three files with 40 imports updated: tree;
- a soft delete with `deleted_at`: table;
- an export job limited to two at a time per account, with a wait that cancels after 10 minutes: buckets.

One goes wrong:

| # | Area | Work | Between | From the summaries | After the contracts | Result |
|---|---|---|---|---|---|---|
| N1 | frontend | The sidebar now remembers whether it was collapsed, in local storage, and restores it before first paint | layout, states, flow | layout ("a panel folded or dismissed"), states ("a mode of a screen") or flow (storage, the component that reads it) | flow: where the choice is stored and who reads it back, as for the theme in round 1 row 14. Layout cannot draw storage, and the live page shows the fold itself | **split** |

The cause is round 2's addition to the layout summary, which now matches any folded panel. Proposed, at the end of the layout summary:

> …, and `states` when the order of a screen's modes and the events between them are the point, as in a wizard or a player; and `flow` when where the screen keeps a choice and what reads it back are the point, such as a folded sidebar remembered across reloads.

Does the fix break a right row? Round 2 row 15, the onboarding panel dismissed for good, stays layout: the panel is new and its looks are the point, not where the dismissal is stored. Round 1 row 14, the theme, stays flow. Row 16 does not change: the reconnecting banner keeps states, by "the events between them".

## 6. Counts

- Findings: BLOCKING 0. SHOULD 1 (BK5). NIT 4 (BK6, BK7, ST2, CL1).
- Verdicts: changes required for buckets. Accept for the other eight, with one summary change proposed for layout.
- Round 2: all 18 findings, the five summary changes of 4.3 that belong to the nine, and section 6 points 1 and 2 are applied. BK2 is not true to the contract's limits (BK5). BK1, BK3 and ST1 leave the small remainders of section 1.
- Trials: the authors' fourteen have 0 errors. `trial-buckets-3` warns on S(pool) = 12 > 8, and by buckets 12 and SPEC 3.9 that warning is right. That trial also has one false count, 497 + 1 presented as 500. My trial has 0 errors and 1 warning, the same slots warning, which BK2 as written produces.
- Choice: 7 of the 7 rows that went wrong in round 2 now hold; 10 of the 10 rerun right rows still hold; 1 of the 5 new descriptions splits (N1).
