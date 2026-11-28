# Review: templates `buckets` and `layout`, round 1

Reviewer: independent. I did not write either file or SPEC. I read `visuals/SPEC.md` 0.11 in full, the two earlier template reviews `visuals/reviews/T1-states-timeline-checklist-round-1.md` and `T1-chart-code-round-1.md`, `visuals/spec/buckets.md`, `visuals/spec/layout.md`, and their four examples `visuals/examples/buckets-*.json` and `layout-*.json`. For comparison I looked at how `visuals/spec/states.md` and `schema.md` word segments and frames.

Step indexes start at 0, as in `steps[3]`. Times are in milliseconds. "3.8", "3.10", "section 13" and so on are parts of SPEC 0.11. "§9.1" is a section of the template file under review. e(u) is the curve `cubic-bezier(0.42, 0, 0.58, 1)` of 3.8. Values used below: e(0.5) = 0.5; e(u) = 1/3 at u = 0.401, and 2/3 at u = 0.599.

## 0. Mechanical check, both templates

I wrote a checker, `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/9f4754f5-5fcc-42bb-8a28-7a099d8344fd/scratchpad/t2check.py`. It is temporary. It follows the two files and the common rules of SPEC 0.11, and with `--actions` it prints the action list and `minMs` of every step. It checks:

- unknown fields on scenes, buckets, items, regions, steps, callouts, `ref` and `data`; which step fields each template allows;
- ids: the pattern, uniqueness over the scene and over every depth of a screen;
- buckets: `kind`, `capacity` (an integer from 1 to 16), an item in two `holds` of the definition, an item twice in one step, the contents C(b, N) and capacities K(b, N) of every step, capacity at every step, `show` and `hide` on buckets only, `camera` on items, `focus` and `pulse` on items that are not drawn, callouts on items that move, enter or leave, every rule of `via` (empty, item not drawn at N−1 or N, bucket hidden or full, a bucket twice in a row), patch keys per type, S(b), and the warnings "changes nothing" and "never drawn";
- layout: `kind` and `arrange`, `children` or `arrange` on a widget, the root (a box, not hidden, not in `show` or `hide`), stacks and modals at every step from −1, `show` under a hidden ancestor after the step's lasting fields, visibility of what `focus`, `pulse`, `callout` and `camera` name, patch keys, depth, children per region and per stack, modals in the scene, and the warning for a stack with one child;
- every limit of 3.9 and of each file's limits table, recommended and hard.

I tested it with 40 seeded faults in `t2mut.py` in the same folder: 23 for buckets (among them an unknown kind, capacity 0 and 17, an item in two buckets at −1, `hidden` on an item, `show` of an item, an item twice in one step, a bucket over capacity, a capacity lowered under the contents, `camera` on an item, a callout on a moving item, focus on an item in no bucket, four broken `via` entries, `sublabel` on an item, an unknown `holds` key) and 17 for layout (among them `children` on a button, a hidden root, a modal root, `hide` of the root, a duplicate id at two depths, two alternatives drawn, two modals drawn, `show` under a hidden ancestor, focus and a callout on hidden regions, depth 7, `arrange: "grid"`). It reports every one.

**Result: no errors and no warnings in the four examples.** The two trial scenes of A.4 and B.4 pass as well.

The checker also prints notes where the file has two readings. These are findings, not violations:

| File | Where | What |
|---|---|---|
| `buckets-email-retries.json` | `steps[4].via.m2` | `m2` passes the outbox under `m4` and reaches the mailer first: the picture shows the retried email jumping the queue (A5) |
| `buckets-email-retries.json` | `steps[4]` | `move:m3` and `move:m2` both go from slot 1 to slot 2, in opposite directions, so at one moment they cover each other completely (A3) |
| `buckets-price-cache.json` | `steps[1]`, `steps[3]`, `steps[5]` | Items that move inside or into `cache` cover each other: in `steps[1]` `p1` runs through `p2` at 321 ms and `p3` at 479 ms; in `steps[3]` and `steps[5]` the entry that arrives at slot 1 overlaps the one that leaves it downward (A3) |
| `buckets-price-cache.json` | `steps[5]` | The focus list equals that of `steps[4]`, but `p3` moves from the dimmed `evicted` into the focused `cache`: a `focus` action by 3.8, none by the reasoning of §15 (A7) |
| `buckets-price-cache.json` | `steps[5].holds.evicted` | `[]` differs from C(evicted, 4) = [p3] but equals what the bucket would hold without the entry: a warning by one reading of §14 only (A10) |
| `layout-order-export.json` | `steps[2].callout[0]` on `export-range` | The pointer runs from the margin right of the page to the dialog's input, across whatever lies between at that height (B2) |
| `T2-trial-layout.json` | `steps[3].callout[0]` on `nav-rail` | The pointer runs level with the top of the sidebar's content, which is the top of the `Profile` frame, so it lies along Profile's outline and crosses the frames of `sections` and `body` (B2) |

---

# Part A. `buckets`

## A.1 Conformance to SPEC 0.11

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes | Bucket and item: fields (§2), label, `hidden`, patch keys, item type, extra fields, roles (§3), Tab order (§3), selection (§10). An item is visible only while `holds` puts it in a drawn bucket, and `enter`, `leave` and the bucket's `appear` and `disappear` carry it in and out (§6, §9.1), as point 1 allows. The prose on which items an `appear` carries is loose (A2) |
| 2 Lines | yes | none |
| 3 Containers | yes | §4. The second sentence of point 3 (0.11) now backs it; the file should cite it (A1). Whether a part drawn at both steps moves with its new container's `appear` is open (A2) |
| 4 Step fields | yes | `holds` and `capacity` lasting, `via` momentary, their order, initial values and a jump (§5) |
| 5 Never dimmed | yes | none |
| 6 Action kinds | yes | `move`, `enter`, `leave`, `capacity`: id, source, targets, start, duration, place in the order, what each draws (§9.1) |
| 7 Movers | yes | items; their place at step −1; segments of 800 ms; waiting changes and `retime` (§9.1, §9.2) |
| 8 Numbers as text | yes | integers only (§11) |
| 9 References | yes | `camera` may not name items; `callout` may not name an item that moves (§6) |
| 10 Selection text | yes | §10 |
| 11 Limits | yes | §12 |
| 12 Validation errors | yes | §14. Gaps: two items passing one bucket (A4), the "changes nothing" warning (A10) |
| 13 Rows that open and close | **not stated** | Not needed. The table of §17 must say so (A1) |
| Last paragraph: one place for each fact on new types | yes | §13, by the frame and body patterns. Open: the slot outline during actions (A6) and the drawing order of moving items (A3) |

**Text that contradicts a common rule, or reads against it.**

| Where | Text now | Why | Change |
|---|---|---|---|
| line 3 | "under `visuals/SPEC.md` version 0.9" | stale | A1 |
| §13, row Bucket | "as on an open node (section 13)" | Section 13 now places the signs on every frame with a title | A1 |
| §9.1, paragraph after the table | "An item that gets a place at step N because its bucket appears moves with the bucket's `appear`" | Together with 3.10 point 3 ("The parts of any container move with the container's `appear` … and have none of their own"), it can be read to carry an item that was drawn elsewhere at step N−1 | A2 |
| §15, `buckets-price-cache.json` steps[4] | "The focus list is the same as at step 3, so there is no focus action." | 3.8 takes the `focus` action from the dimming, not from the list | A7 |
| §8, Slots | "a gap of at least 12 px, so that the rings of section 13 around one item never touch the next" | Not true once an item has a badge | A12 |

**The two requests of §16.**

| Request | Settled by | What to do |
|---|---|---|
| 1 Containers whose parts change | 3.10 point 3, second sentence: "Which container holds an object may change from step to step when a lasting field of the template says so; visibility and focus then use the container of the current step." | Delete; §4 cites it (A1) |
| 2 Signs on frames | Section 13: "On every frame with a title, whether an open node, a group, a lane, a table or a frame a template adds, the status glyph sits before the title, the mark glyph after it, and the badge at the right end of the title bar." | Delete; §13 cites it (A1). The kind glyph between the status glyph and the label is still "before the title" |

**Not settled by 3.10:** one point. 3.10 point 3 does not say whether a part that is drawn at step N−1 in another container, and at step N in a container that appears, moves with that `appear` or keeps its own actions. The file can settle it for itself (A2, proposed wording). If the orchestrator wants it settled for all templates, add to 3.10 point 3: "A part that is drawn at both steps keeps its own actions; only the parts whose visibility the container's action changes move with it."

## A.2 Time

**The four tables of §15 are right.** `t2check.py --actions` and my hand computation agree with them action for action, in the same order, with the same `minMs`: 1900, 2700, 1100 and 800. The remark under `steps[4]` of the price cache reasons from the list rather than from the dimming (A7), but the result is right for that step.

Four other steps, computed from §9 and 3.8:

### `buckets-email-retries.json` steps[3]

C(·, 2): `queue` [m3], `worker` [m2], `sent` [m1]. The step's `holds` gives `retry` [m2], `worker` [m3], `queue` [m4]. No `camera`, no `appear`: T0 = T1 = 0. Step 2 had no focus, step 3 has one. Named order in `holds`: m2, m3, m4.

| id | targets | start | duration |
|---|---|---|---|
| `set:m2` | m2 | 0 | 800 |
| `focus` | retry | 0 | 800 |
| `callout:0` | retry | 0 | 300 |
| `move:m2` | m2 | 0 | 800 |
| `move:m3` | m3 | 0 | 800 |
| `enter:m4` | m4 | 0 | 800 |

`minMs` = 800. No change waits: `set:m2` is on an item, and nothing on a bucket is set, marked or pulsed. `enter:m4` draws nothing until 400 and fades in at slot 1 of the outbox while `m3` leaves that slot. One answer.

### `buckets-email-retries.json` steps[6]

The camera goes from [worker, dead] to `"all"`: T0 = 800. No `appear`: T1 = 800. C(·, 5): `queue` [m4], `worker` [], `dead` [m2]. `holds` gives `worker` [m4], `queue` [m5]: `m4` moves, `m5` enters. `set:worker` waits for `move:m4`, whose only segment ends in `worker`. Step 5 had a focus, step 6 has none.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `focus` | — | 800 | 800 |
| `move:m4` | m4 | 800 | 800 |
| `enter:m5` | m5 | 800 | 800 |
| `set:worker` | worker | 1600 | 300 |

`minMs` = 1900. One answer.

### `buckets-price-cache.json` steps[5]

C(·, 4): `cache` [p2, p4, p1], `evicted` [p3]; K(cache) = 4. `holds` gives `cache` [p3, p2, p4, p1] and `evicted` []. T0 = T1 = 0. `p3` moves from `evicted` to slot 1; `p2`, `p4` and `p1` move down one slot. `set:cache` waits for the earliest segment that ends in `cache`, which ends at 800.

| id | targets | start | duration |
|---|---|---|---|
| `focus` | cache | 0 | 800 |
| `move:p3` | p3 | 0 | 800 |
| `move:p2` | p2 | 0 | 800 |
| `move:p4` | p4 | 0 | 800 |
| `move:p1` | p1 | 0 | 800 |
| `set:cache` | cache | 800 | 300 |

`minMs` = 1100. **Two action lists.** The focus list is [cache] at steps 4 and 5, but `p3` is dimmed at step 4 (in `evicted`) and bright at step 5 (in `cache`). By 3.8 the dimming changes, so there is a `focus` action. A builder who follows the remark of §15 ("the focus list is the same, so there is no focus action") leaves it out, and the brightening of `p3` has no action. `minMs` is 1100 either way (A7).

### `buckets-price-cache.json` steps[6]

C(·, 5): `cache` [p3, p2, p4, p1]. `holds` gives `cache` [p5, p3, p2, p4]. `p5` was in no bucket: `enter`. `p1` was in a named bucket and is in no list: `leave`. T0 = T1 = 0. Step 5 had a focus, step 6 has none.

| id | targets | start | duration |
|---|---|---|---|
| `focus` | — | 0 | 800 |
| `callout:0` | cache | 0 | 300 |
| `move:p3` | p3 | 0 | 800 |
| `move:p2` | p2 | 0 | 800 |
| `move:p4` | p4 | 0 | 800 |
| `enter:p5` | p5 | 0 | 800 |
| `leave:p1` | p1 | 0 | 800 |

`minMs` = 800. One answer. `leave:p1` fades out at slot 4 from 0 to 400; `p4` reaches slot 4 at 800, so the halves of §9.1 keep them apart. The story differs from steps[2] and [3], where an evicted entry goes to `evicted`: here it leaves the picture. That is the author's choice, but a viewer will notice.

**Places without a single answer:**

- `buckets-email-retries.json` steps[5], if 3.10 point 3 is read broadly: `m2` would move with `appear:dead`, there would be no `move:m2`, `set:dead` would not wait, and `minMs` would be 1600 instead of 2700 (A2).
- `buckets-price-cache.json` steps[5]: the `focus` action (A7).
- `buckets-email-retries.json` steps[4] and every LRU reorder: which of two moving items is drawn on top (A3).

### Frame facts: `buckets-email-retries.json`, `seek(4, 1200)`

- **Previous step.** The callout of steps[3], "Waits thirty seconds, then goes back", faded out from 0 to 300. The dimming of steps[3] (focus [retry]) ended with the `focus` action at 800. Nothing is dimmed.
- **Lasting values.** `queue` holds `m4` in slot 1. `worker` is `busy` since steps[1]: three dots, at the start of a cycle at 1200. `retry` is empty and marked added: a solid accent outline, the plus glyph after its label; without capacity its one reserved slot draws nothing. `sent` holds `m1` in slot 1 and `m3` in slot 2, both `ok`: `move:m3` and `set:m3` ended at 800. `dead` is hidden; its place is empty.
- **`move:m2`** is in segment 1 (800 to 1600), at u = 0.5, e = 0.5: halfway along the straight line from the centre of slot 2 of `queue`, its pass slot, to the centre of slot 1 of `worker`. It is drawn above every bucket, with the filled accent dot of `active` and the badge "try 2"; `set:m2` cross-faded them from the error cross and "try 1" between 0 and 800. At 800 it reached the pass slot, easing into it and out of it, and went straight on.
- **`pulse:worker`** has not started; it runs from 1600.
- **Not decided:** whether slot 1 of `worker` draws its empty outline now (C(worker, 4) = [m2], but `m2` has not arrived), and whether slot 2 of `queue` drew it while `m2` passed (A6).
- **Earlier in the same step:** `m3` and `m2` both go from slot 1 to slot 2, so they are at the same height at every moment. `m3` goes right and `m2` goes left, so their centres meet once during segment 0, and the two bodies, labels and signs cover each other. Which is on top is not decided (A3).

## A.3 Ambiguities

Each place where two competent builders would build different behaviour. The wording is in the finding.

| Quote | Reading 1 | Reading 2 | Finding |
|---|---|---|---|
| §9.1 "An item that gets a place at step N because its bucket appears moves with the bucket's `appear`" | only items with no place at step N−1 | also an item drawn elsewhere at N−1, such as `m2` in email-retries steps[5] | A2 |
| §9.1 "While it moves it is drawn above every bucket" | moving items in action order | in scene order, or no stated order | A3 |
| §8 "the pass slot of b at step N is the slot at position \|C(b, N)\| + 1" | two items passing b share that slot | a builder offsets the second | A4 |
| §13 "Empty slot: A slot at a position up to the capacity with no item in it" | outlines of the state of step N from 0 | outlines that follow the items at each moment, or are always drawn under them | A6 |
| §15 "The focus list is the same as at step 3, so there is no focus action" | compare the lists | compare the dimming, as 3.8 does | A7 |
| §8 "its pointer runs to the frame" (for an item) | to the frame's edge | to the item | A8 |
| §8 Regions "a bucket, its frame" | `"camera": "all"` and a camera on a bucket leave out its callout margin | they include it | A8 |
| §7 "A pulse ring on an item stays with the item" | the ring is drawn from T0, around an item that enters and is not drawn yet | the ring follows the item's fade | A9 |
| §14 "A `holds` entry that changes nothing" | compared with C(b, N−1) | compared with what the bucket would hold without the entry | A10 |

## A.4 A model writing it: `T2-trial-buckets.json`

Subject: an LRU cache of three entries in front of the product API: two hits, a miss that evicts the oldest entry and loads the new one, then an invalidation that empties the cache. The scene has 6 steps and passes the checker. I had to guess at these points:

1. **Where the API goes.** No kind is a service or a source. I made the API a bucket of kind `worker` with capacity 1. Leaving it out, so that the new entry just enters the cache, would fit the file as well.
2. **A miss takes two steps.** `via` needs the item drawn at step N−1, and `enter` fades the item in at its slot. So the loaded entry cannot come out of the API in the step where it first appears. I split the miss: steps[3] puts the mixer into the API (`enter`), steps[4] moves it into the cache. Whether a product being loaded is "held" by the API is a stretch.
3. **A hit has nothing to show the request.** I put a badge "hit" on the entry and cleared it by hand in the next step, because a badge lasts.
4. **The second hit swaps two neighbours.** In steps[1] the toaster goes from slot 2 to slot 1 and the kettle from 1 to 2, on one vertical line. At 400 ms both are at slot 1.5 and cover each other fully. In steps[2] the blender goes from slot 3 to slot 1 through both others (A3).
5. **A pulse on the cache in a hit step** would wait 800 ms, because moves inside a bucket count (§9.2). A hit is instant, so I left the pulse out. The file does not say whether that wait is wanted for a reorder.
6. **Invalidation.** `"holds": { "cache": [] }` makes the entries `leave`, fading out in place. I was unsure whether they should go to `evicted` instead; they are dropped, not evicted. I also emptied `evicted`, since nothing tells whether that list should outlast the cache.
7. **Status or badge for "invalidated".** No status fits: `off` means disabled, and the cache keeps working. I used the badge "invalidated" (11 characters, under the recommended 12).
8. **Labels.** Product names or cache keys such as `product:42`? I used names.
9. **Callout margins.** Callouts on `evicted` (steps[4]) and `cache` (steps[5]) give both buckets a margin at every step, so the row is much wider than the three buckets need (A8).

## A.5 Fit and look

**Fit.** The template is good for its subject. Items that slide from bucket to bucket, a slot that frees up, a full bucket that cannot take one more: a viewer follows that while the narrator talks, and each step reads as one sentence. The LRU reorder, the retry loop and the dead-letter list in the examples read naturally. `holds` as a list per bucket is easy for a model to write and to check.

What is missing for common cases:

- **Which bucket feeds which.** Nothing draws the direction of the work, so the viewer learns it only from the first move. One optional, faint arrow in the gap between neighbours would help a narrator ("from the outbox to the mailer"). It is not needed for a first version.
- **Arrival and departure.** An item that enters fades in at its slot, and one that leaves fades out in place. A request that "comes in" or a job that "is done" has no motion. The file's advice (a `list` bucket for the done ones) covers most cases.
- **Passing a bucket that holds items** misleads (A5).

What could be cut:

- The typical reading of `active` on a bucket, "the bucket the story is about now" (§3), says what `focus` says. Drop that sentence, so models do not spend the accent on it.
- Nothing else. `capacity` as a step field is used by the price cache, and `via` is worth keeping (A5).

**Are the states told apart in the look of section 13?**

| Pair | Told apart? |
|---|---|
| Bucket mark, status, badge, kind on the title bar | Yes: frame rules of section 13 |
| Item mark, status, badge | Yes: body rules |
| Empty slot outline and an item marked removed | Yes: a thin solid middle-tone outline without label, against a dashed middle-tone outline with a struck label |
| Item idle and item `off` | Only by the slash and the middle-tone label: "without fill" and the paper fill look the same on a bucket's paper. The same holds for every body |
| An `error` item in an `error` bucket | Barely: a hatched body on a hatched ground, told apart by its ink outline and the two glyphs |
| Two items crossing during a move | **No**: they cover each other, and the drawing order is not given (A3) |
| An item passing a bucket's pass slot | It reads as "joined the tail", which is wrong when the bucket holds items (A5) |
| `stack` and `list` kind glyphs | **No**: both are three short strokes (A11) |

The accent stays rare in both examples: the added outlines of `retry` and, from steps[5], `dead`, and the dot of an `active` item.

## A.6 The author's doubts

- **`via` makes one move of segments through a pass slot under the bucket's last item, so that bucket needs a free slot.** Recommendation: **keep it as designed.** One narrated sentence ("it goes back through the outbox to the mailer") should be one step, and 3.10 point 7 now makes such a move one action of segments. The pass slot under the last item is the honest place: it is where the item would join, and a full bucket cannot take one more item, so the free-slot rule says something true. Three things must change: two items passing one bucket need their own slots (A4); passing a bucket that holds items shows the item overtaking them, so the file must say when not to use `via`, warn about it, and the example must not do it (A5); and items moving inside one bucket need a path that does not run through the others (A3).
- **An item exists in the picture only while `holds` puts it in a drawn bucket; it has no `hidden`, `appear` or `disappear`.** Recommendation: **keep it.** There is one source of truth for where an item is, a model cannot leave an item hidden in a bucket by mistake, and validation stays simple. `enter` and `leave` with their halves cover arrival and departure. Two small gaps remain: the rings of an item that enters (A9), and the exact statement that an item drawn at both steps is never carried by its bucket's `appear` (A2).
- **Callouts sit in a margin right of their bucket.** Recommendation: **keep the margin for buckets.** The bubble never covers an item, and its pointer is short and crosses only the frame's padding. Two fixes: the region of a bucket must include its margin, or a camera on the bucket cuts the bubble, and the pointer of an item's callout must end at the item (A8). The cost is width at every step, so the file should advise few buckets with callouts.

## A.7 Findings

Totals: 0 BLOCKING, 8 SHOULD, 5 NIT.

### A1. SHOULD: the file is written against 0.9 and still asks for what 0.11 settles (line 3, §4, §13, §16, §17)

Proposed changes.

- Line 3: replace "Contract of one template under `visuals/SPEC.md` version 0.9." with "Contract of one template under `visuals/SPEC.md` version 0.11."
- §4, Containers: replace "A bucket holds the items it holds at the step (3.10 point 3). What a bucket holds changes from step to step, so for 3.4 and 3.5 the container of an item at step N is its bucket at step N." with:

  > A bucket holds the items of C(b, N) at step N. The lasting field `holds` changes which bucket holds an item (3.10 point 3, second sentence), so visibility (section 6) and focus (section 7) use B(i, N), the bucket of the current step.

- §13, row Bucket: replace "as on an open node (section 13)" with "as section 13 places them on every frame with a title".
- Delete §16.
- §17, row 3: "A bucket holds its items of the step; `holds` changes an item's container (3.10 point 3), section 4". Add the row:

  > | 13 Rows that open and close | None. Buckets and slots never move; only items move, as movers |

- §17, last paragraph: "The look of every fact on the two types is in section 13: a bucket as a frame with a title (SPEC section 13), an item as a body."

### A2. SHOULD: which items an `appear` or `disappear` carries is loose, and 3.10 point 3 can be read against the table (§9.1, §4)

Where: §9.1, "An item that gets a place at step N because its bucket appears moves with the bucket's `appear`; an item that loses its place because its bucket of step N−1 disappears moves with that bucket's `disappear`"; 3.10 point 3, "The parts of any container move with the container's `appear` or `disappear` and have none of their own".

What:

- In `buckets-email-retries.json` steps[5], `m2` is drawn at steps 4 and 5, and `dead`, its bucket at step 5, appears. The table of §9.1 gives `move:m2` (1600 to 2400), `set:dead` waits for it, and `minMs` = 2700.
- "Because its bucket appears", and the letter of 3.10 point 3 ("the parts of any container"), can be read to carry `m2` with `appear:dead`. Then `move:m2` does not exist, `set:dead` starts at 800, and `minMs` = 1600. A common engine that suppresses the actions of the parts of an appearing container builds the second.

Proposed wording. Replace the paragraph after the table of §9.1 with:

> An item with no place at step N−1 whose bucket at step N appears at step N comes in with that bucket's `appear`. An item with no place at step N whose bucket at step N−1 disappears at step N leaves with that bucket's `disappear` (section 4). Neither has an action of its own. An item that has a place at both steps is never carried by an `appear` or a `disappear`: it is drawn at full opacity throughout and has a `move` when its place changes, also when its bucket of step N appears or its bucket of step N−1 disappears at step N (`buckets-email-retries.json` steps[5]).

The SPEC sentence for 3.10 point 3 is in A.1, if the orchestrator wants this settled for all templates.

### A3. SHOULD: items that move in one step run through each other, and nothing says which is on top (§9.1)

Where: §9.1, "During segment j it goes along the straight line from the centre of the segment's first slot to the centre of its last"; "While it moves it is drawn above every bucket, with all its signs".

What:

- **Inside one bucket.** In an LRU reorder, the template's main case, the item that goes to the top runs on the same vertical line as the items that move down. In `buckets-price-cache.json` steps[1], `p1` (slot 3 to 1) covers `p2` (2 to 3) fully at e = 1/3, at 321 ms, and `p3` (1 to 2) at e = 2/3, at 479 ms. In the trial, steps[1] swaps two neighbours, which cover each other fully at 400 ms.
- **Between buckets.** In `buckets-email-retries.json` steps[4], `m3` and `m2` both go from slot 1 to slot 2, one to the right and one to the left, so they are at the same height throughout and their centres meet once in segment 0.
- Section 13 says "Text is never cut, never overlaps". And without a drawing order, two builds draw different frames.

Proposed wording. Add to §9.1, "What each action draws", after the bullet `move:i`:

> - **Paths.** A segment between two buckets, and a segment inside one bucket by one slot, is the straight line from the centre of its first slot to the centre of its last. A segment inside one bucket takes an arc instead when it moves the item up by more than one slot, or up by one slot into the slot of an item that moves down by one at the same step. The arc is half an ellipse whose ends are the two slot centres and whose farthest point lies 1.25 item widths right of them, so the item passes beside the items between. At time t the item is at the fraction e(u) of the length of its path.
> - **Drawing order.** Items that move are drawn above every bucket and every item at rest. Among them, an item whose action comes later in the step's list of actions is drawn above one that comes earlier.

With this, the LRU hit goes round the column, a queue that moves up by one slot stays straight, and the crossing in email-retries steps[4] has a defined top item (`m2`). A short overlap there remains and is acceptable.

### A4. SHOULD: two items that pass one bucket in one step share its pass slot (§5, §8, §14)

Where: §8, "the pass slot of b at step N is the slot at position |C(b, N)| + 1"; §5, "holds fewer items than that at step N, so that its pass slot is free".

What: `"via": { "m2": ["worker"], "m5": ["worker"] }` is valid. Both segments 0 end at T1 + 800 in the same slot, so the two items arrive on top of each other. S(b) counts one pass slot, and the capacity check counts one.

Proposed wording.

- §8, replace the bullet **Pass slot** with:

  > - **Pass slots.** At step N, the items whose `via` names bucket b get pass slots of b in the order of the step's `via` map: the k-th such item passes b at the slot at position |C(b, N)| + k. An item whose route names b twice uses the same pass slot both times.

- §5, replace "when it has a capacity, holds fewer items than that at step N, so that its pass slot is free" with "when it has a capacity, holds at step N fewer items than that by at least the number of items whose `via` names it, so that every pass slot is free".
- §8, Slots: replace "the position of its pass slot at that step" with "the position of its last pass slot at that step".
- §14, replace the example message of the row "A `via` bucket that is hidden or full" with `"m2" and "m5" pass "worker" at step 4, but "worker" has room for one.`, and the hint with `Take an item out of "worker" in this step, raise its capacity, or send one of them straight.`

### A5. SHOULD: passing a bucket that holds items draws the item overtaking them (§1, §5, §14; `buckets-email-retries.json` steps[4])

Where: §1, Common cases, last sentence; `buckets-email-retries.json` steps[3] (`"queue": ["m4"]`) and steps[4] (`"via": { "m2": ["queue"] }`).

What: at steps[4] the outbox holds `m4`. `m2` dips into the slot under `m4` and then goes to the mailer before it. The narration says the email "goes back through the outbox", which in a queue means it waits behind `m4`. The picture tells a viewer who knows queues that the retry jumped the line.

Proposed wording.

- §1, replace the last sentence of Common cases with:

  > An item that passes a bucket within one step, such as a worker that hands it on at once or an empty buffer, names that bucket in `via` (section 5). It passes under the bucket's last item, so passing a bucket that holds other items shows it overtaking them. When those items go first, put the item into the bucket at one step and take it out at a later one.

- §14, add a warning: `"m2" passes "queue" at step 4 under "m4", so it is drawn overtaking it.`
- Example: in steps[3], remove `"queue": ["m4"]` from `holds` and ", while a new order comes in" from `say`. In steps[5], add `"queue": ["m4"]` to `holds`. In steps[6], replace `say` with "A new order came in meanwhile, and the queue keeps moving. One bad address no longer blocks the emails behind it." Then the outbox is empty at steps[4] and its pass slot is slot 1.
- §15, steps[4]: replace "which holds [m4], so its pass slot is slot 2" with "which holds nothing at step 4, so its pass slot is slot 1". The times do not change. Steps[5] gains `enter:m4` from 1600 to 2400, and its `minMs` stays 2700. Steps[3] loses `enter:m4`, and its `minMs` stays 800.

### A6. SHOULD: when a slot's outline is drawn during a step is not given (§13, §9.1)

Where: §13, row Empty slot, "A slot at a position up to the capacity with no item in it: a thin solid outline in the middle tone".

What: three readings give three frames during every move into or out of a bucket with capacity. (a) Outlines of the state of step N from 0: the slot an item is heading for loses its outline at once, and the slot it leaves shows one under it. (b) Outlines that follow the items at each moment, with no rule for a half-covered slot. (c) Outlines always drawn, under the items. In `seek(4, 1200)` of the email example, slot 1 of `worker` is empty on screen while C(worker, 4) = [m2].

Proposed wording. Replace the row Empty slot with:

> | Slot outline | Every slot at a position up to the bucket's capacity has a thin solid outline in the middle tone, the size of an item, without fill. It is drawn at every moment, under the items: an item at rest covers it, and the slot shows it whenever no item is over it. Slots beyond the capacity, and the slots of a bucket without capacity, draw nothing. The `capacity` action fades in the outlines of the positions it adds and fades out those it removes. A pass slot draws nothing of its own |

In §6, replace "drawn as its frame with its empty slots" with "drawn as its frame with its slot outlines".

### A7. SHOULD: a `focus` action when items change bucket under the same focus list (§7, §15; `buckets-price-cache.json` steps[5])

Where: §15, steps[4] of the price cache, "The focus list is the same as at step 3, so there is no focus action."; §7, "its dimming changes with the `focus` action like that of every other object"; 3.8, `focus` comes from "The dimming changes between step N−1 and N".

What: `buckets-price-cache.json` steps[5] keeps the list [cache], but `p3` moves from `evicted`, where it was dimmed, into `cache`, where it is bright. By 3.8 that step has a `focus` action from 0 to 800 with targets [cache]. A builder who follows the remark of §15 compares lists, leaves the action out, and has no way to brighten `p3`.

Proposed wording.

- §15, steps[4]: "The focus list is the same as at step 3 and every item stays in its bucket, so the dimming does not change and there is no `focus` action."
- §7, add: "So a step whose focus list equals that of step N−1 still has a `focus` action when an item moves between a bucket that is bright and one that is not (3.8), as `p3` does in `buckets-price-cache.json` steps[5]."
- §15: add price-cache steps[5] as a worked step, with the table of A.2.

### A8. SHOULD: a camera on a bucket cuts its callout, and an item's pointer ends at the frame (§8)

Where: §8, Callout margin, "its pointer runs to the frame"; §8, Regions, "a bucket, its frame".

What:

- `camera: ["worker"]` at a step that pins a callout to `worker`, or to an item in it, fits the frame only, and the bubble in the margin right of it ends outside the picture. `"camera": "all"` has the same problem for the last bucket. Section 13: "The camera directs attention. Camera moves are smooth and never end with a named object cut by the edge of the picture." The bubble is not the named object, but a step whose callout is out of view has lost its point.
- For an item, the pointer ends at the frame's edge, beside the slot, not at the item. After "Callouts of one step that would overlap in one margin move down by whole slots", it is no longer level with its item.
- The margin is reserved at every step, so each bucket with a callout at some step widens the row for the whole scene. The trial has two.

Proposed wording.

- §8, Regions: "a bucket, its frame together with its callout margin when it has one; an item, its body at its place at that moment." The region does not depend on the step, so the camera never changes without its value changing.
- §8, Callout margin, replace "its pointer runs to the frame" with "its pointer runs from the bubble to the right edge of the frame for a bucket, and to the right edge of the item's body for an item".
- §1, Common cases, add: "Pin callouts to as few buckets as you can: each bucket with a callout at any step keeps a margin beside it at every step."

### A9. NIT: the rings of an item that enters or leaves (§7, §9.1)

Where: §7, "A pulse ring on an item stays with the item, also while it moves"; §9.1, `enter:i`.

What: `pulse` may name an item that enters at the step, since it is drawn once the lasting fields are applied. The pulse starts at T0 and its ring is drawn until the step ends, while `enter` draws the item only from T1 + 400. A ring beats around an empty slot for at least 400 ms. The selection, keyboard and pointing rings have the same gap.

Proposed wording. Add to §9.1, after the bullets `enter:i` and `leave:i`: "The item's signs and rings, a pulse ring included, are drawn with the item's opacity: not at all before its fade-in starts, and fading with it."

### A10. NIT: "A `holds` entry that changes nothing" has two readings (§14; `buckets-price-cache.json` steps[5])

What: in steps[5], `"evicted": []` differs from C(evicted, 4) = [p3], but without the entry rule 2 of §5 gives [] as well, because `p3` is named in `cache`.

Proposed wording. Replace the warning with: | A `holds` entry that gives a bucket the list it would hold without the entry | `"holds" at step 5 gives "evicted" the list it would hold anyway: "p3" is named in "cache".` |. Then remove `"evicted": []` from the example.

### A11. NIT: the kind glyphs of `stack` and `list` look alike (§13)

Where: §13, "`stack`: three stacked bars. … `list`: three short lines".

What: at glyph size both are three horizontal strokes.

Proposed wording: "`stack`: three bars stacked as a pile, each one shorter than the one under it. … `list`: three short lines, each with a dot before it."

### A12. NIT: the slot gap leaves no room for an item's badge (§8)

Where: §8, Slots, "a gap of at least 12 px, so that the rings of section 13 around one item never touch the next".

What: a badge on an item's top-right corner reaches about half its height, 8 to 9 px, into the gap above. With the selection ring of the item above (4 px out), the two meet inside 12 px. The pointing halo reaches further than 8 px. Slot 1 under the header has the same problem against the bucket's own badge at the right end of the title bar.

Proposed wording: "Slots are separated by a gap of at least 16 px, and slot 1 starts at least 16 px under the title bar, so that an item's badge and the rings of section 13 around one item never touch the next item or the title bar."

### A13. NIT: the sentence for an item that came from a hidden bucket (§10)

Where: §10, Text, "which is how the relation `came-from` is written, also when that bucket is hidden"; §10, Relations, "Only objects that are drawn are listed".

Proposed wording: replace "which is how the relation `came-from` is written, also when that bucket is hidden" with "This sentence comes from `previous` and is written whether or not that bucket is drawn; the relation `came-from` is listed only when it is drawn, and is then written by this sentence."

VERDICT: accept

---

# Part B. `layout`

## B.1 Conformance to SPEC 0.11

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes | the region: fields, kinds, label, `hidden` except the root, patch keys, Tab order, item type, extra fields, roles (§2, §3, §10) |
| 2 Lines | yes | none |
| 3 Containers | yes | §4. A clause about widgets holding parts is meaningless (B1) |
| 4 Step fields | yes | none; a jump (§5) |
| 5 Never dimmed | yes | none. One thing should be added: the paper under a modal (B4) |
| 6 Action kinds | yes | none; `appear` and `disappear` fade as 3.8 says (§9) |
| 7 Movers | yes | none |
| 8 Numbers as text | yes | none computed |
| 9 References | yes | no narrowing; the root not in `show` or `hide` |
| 10 Selection text | yes | §10 |
| 11 Limits | yes | §12 |
| 12 Validation errors | yes | §14. A warning is missing for callouts under a camera (B2) |
| 13 Rows that open and close | **not stated** | Not used: every region keeps its place. The table of §17 must say so (B1) |
| Last paragraph: one place for each fact on new types | yes, but | §13, by the frame and body patterns. The input's label tone takes the place of `off` (B7); the callout has no place that keeps text clear (B2) |

**Text that contradicts a common rule, or reads against it.**

| Where | Text now | Against | Finding |
|---|---|---|---|
| line 3 | "version 0.9" | stale | B1 |
| §13, row Frame | "as on an open node (section 13)" | section 13 now has the rule for every frame with a title | B1 |
| §13, row Modal | "so that they do not show through it" | section 13, "focus dims a whole object, signs included, to 35 % opacity": a dimmed modal shows the page through it | B4 |
| §8, Callout margin | "its pointer runs to the region's right edge" | section 13, "Text is never cut, never overlaps": the pointer crosses the regions between | B2 |
| §6, Stacks | "A step that shows one alternative hides the one that was drawn." | read as an effect of `show`, it changes the meaning of a common field (3.10, last paragraph) | B6 |
| §13, row Input | "its label in the middle tone like a placeholder" | section 13, "Off draws the body without fill and its label in the middle tone": one place, two facts | B7 |

**The request of §16.** Request 1, signs on frames, is settled by section 13: "On every frame with a title, whether an open node, a group, a lane, a table or a frame a template adds, the status glyph sits before the title, the mark glyph after it, and the badge at the right end of the title bar." Delete §16, cite section 13 in §13 (B1), and agree the place of the sublabel with "after it" (B8).

**Not settled by 3.10:** none. Everything this review proposes for layout is allowed by 3.10: a region field (point 1), a thing that focus never dims (point 5), and the places of facts on the template's own types (last paragraph).

## B.2 Time

**The four tables of §15 are right**, action for action, in the same order, with `minMs` 800, 1600, 800 and 1600. The template has only common actions, so every step has one answer.

### `layout-order-export.json` steps[2]

`show` names `export-dialog`, hidden until now: one `appear`, which carries its three children. No `camera`: T0 = 0. Step 1 had focus [toolbar]; step 2 has [export-dialog]. The title and the pulse ring of step 1 fade out from 0 to 300.

| id | targets | start | duration |
|---|---|---|---|
| `appear:export-dialog` | export-dialog | 0 | 800 |
| `set:export-button` | export-button | 0 | 800 |
| `focus` | export-dialog | 0 | 800 |
| `callout:0` | export-range | 0 | 300 |

`minMs` = 800.

### `layout-order-export.json` steps[4]

`hide` names `export-dialog`: one `disappear`, which carries its children. `set` names `export-button`, `export-go` and `export-dialog`; the last two are going out of sight, which 3.6 allows. Focus ends.

| id | targets | start | duration |
|---|---|---|---|
| `disappear:export-dialog` | export-dialog | 0 | 800 |
| `set:export-button` | export-button | 0 | 800 |
| `set:export-go` | export-go | 0 | 800 |
| `set:export-dialog` | export-dialog | 0 | 800 |
| `focus` | — | 0 | 800 |

`minMs` = 800.

### `layout-checkout-mobile.json` steps[3]

No `camera`, nothing shown or hidden: T0 = 0. The callout of step 2 fades out from 0 to 300.

| id | targets | start | duration |
|---|---|---|---|
| `set:pay` | pay | 0 | 800 |
| `focus` | pay, address | 0 | 800 |
| `callout:0` | pay | 0 | 300 |

`minMs` = 800.

### `layout-checkout-mobile.json` steps[5]

The camera goes from [error-banner, pay] to `"all"`: T0 = 800. The title of step 4 fades out from 0 to 300.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `disappear:error-banner` | error-banner | 800 | 800 |
| `set:pay` | pay | 800 | 800 |
| `focus` | — | 800 | 800 |

`minMs` = 1600.

**Places without a single answer.** None in time. Two gaps belong to SPEC, not to this file, as the T1 reviews found: 3.8 does not say how a `set` draws over its 800 ms (I assume a linear cross-fade), nor how an object that appears or disappears combines that fade with a change of its dimming.

### Frame facts: `layout-checkout-mobile.json`, `seek(2, 400)`

- **Previous step.** Steps[1] had no title, callout or pulse. Its dimming (focus [promo-old, promo-new]) is half-way into the dimming of steps[2] (focus [payment]): the `focus` action runs from 0 to 800, and fades are linear.
- **Dimming at u = 0.5.**
  - `promo-old` and `promo-new`: bright at step 1, dimmed at step 2, so at 35 % + 0.5 × 65 % = 67.5 %.
  - `summary`: a container with a bright part at step 1, so its frame and label were bright; dimmed at step 2: frame and label at 67.5 %. `item-count` and `total` stay at 35 %.
  - `payment`: dimmed at step 1, bright at step 2: 67.5 %.
  - `top-bar`, `back`, `screen-title`, `address` and its three inputs, `footer`, `pay`: 35 % throughout.
  - The root `checkout`: a container with a bright part at both steps, so its frame and label are at 100 %.
- **The swap.** `appear:wallet-buttons` and `disappear:card-form` are at u = 0.5, in the one place of the stack `payment`. `wallet-buttons`, `wallet-pay` and `use-card` are at 50 % of their fade-in, with the solid accent outline of `wallet-buttons` (added). `card-form` and its two inputs are at 50 % of their fade-out. **Not decided, in SPEC:** how a fade combines with dimming. `card-form` was dimmed to 35 % and its fade-out is at 50 %; whether it is drawn at 17.5 % or at 50 % has no answer.
- **Callout** "Shown only when the phone has a wallet": fully in since 300, in the margin right of the root frame, level with the top of `wallet-buttons`, which is the top of `payment`'s content area. Its pointer runs to the right edge of `wallet-buttons`, which is the right edge of that content area. It crosses only the paddings of `payment` and the root, because `payment` is a full-width child of the root column.
- **Marks.** `promo-old` removed (dashed middle-tone outline, struck label, minus glyph) since steps[1]; `promo-new` added (solid accent outline, plus); `pay` changed (dashed accent outline, tilde) from step −1.

## B.3 Ambiguities

| Quote | Reading 1 | Reading 2 | Finding |
|---|---|---|---|
| §6 "A step that shows one alternative hides the one that was drawn." | `show` hides the drawn alternative by itself | the author must hide it, or validation fails (§14) | B6 |
| §8 rule 4 "it is at least as wide and as tall as that modal plus 2 g each way" | the frame | the content area, where the modal is centred | B5 |
| §8 rule 4 "that modal" with several modal children | the first | the largest | B5 |
| §8 Regions "a frame, its outline" | `"camera": "all"` leaves out the callout margin right of the root | it includes it | B2 |
| §13 Modal "so that they do not show through it" | the modal's paper stays opaque when dimmed | the whole modal goes to 35 %, as section 13 says | B4 |
| §13 Frame "the sublabel after the label …, then the mark glyph" | label, sublabel, mark glyph | label, mark glyph, sublabel, as section 13's "the mark glyph after [the title]" and the other templates do | B8 |
| §8 "A frame that receives a larger size …" (no rule for widgets) | glyph and label at the top-left of a widget larger than its natural size | centred | B9 |
| §8 rule 1 "as wide as its kind glyph, its longest label and its longest sublabel … need" | glyph + label + sublabel side by side | glyph + the wider of label and sublabel, since the sublabel is under the label | B10 |

## B.4 A model writing it: `T2-trial-layout.json`

Subject: the settings page got a new Notifications section between Profile and Billing, the sidebar became collapsible, and the save bar now stays at the bottom of the screen. The scene has 7 steps and 23 regions and passes the checker. I had to guess at these points:

1. **A sidebar that folds.** Sizes never change, so the folded rail is a stack alternative of the open sidebar, drawn exactly as wide. The picture cannot show the sections getting the room. I added a callout, "Much narrower on the real page".
2. **"Stays at the bottom of the screen"** is a behaviour, not a structure: the save bar is at the bottom of the root column before and after. I marked it `changed`, gave it the badge "sticky" and a callout. A sublabel such as `position: sticky` would fit the file as well.
3. **Sidebar links: `button` or `text`?** The file says a button is "a button or a link", so I used buttons. A column of pills reads as a column of buttons, not as a list of links.
4. **The hidden section leaves a gap.** At steps[0] there is an empty place between Profile and Billing, and one in the sidebar, before anything explains them. That follows from 3.7, but a model is not told to expect it.
5. **One toggle or two.** The control is "Collapse" in the open sidebar and "Expand" in the rail: two regions for one button. A `set` of its label would also work if the button were outside the stack.
6. **Where the mark goes.** I marked the stack `sidebar` `changed` and the rail `added`, so the sidebar shows two accent outlines, one inside the other.
7. **Proportions.** The body row puts the sidebar (title "Section links", the button "Notifications") beside the sections (title "Notifications NotificationPrefs"). Both are sized by their labels, so the sidebar comes out at about 40 % of the width, against about 20 % on a real page. Nothing lets me say that the sections take the rest (B3).
8. **Wrappers.** The root is a column, so the sidebar and the sections need a row, `body`, which draws its own frame and the title "Body". The real page shows no such thing.
9. **The callout on the rail** (steps[3]) runs from the margin right of the page along the top outline of the Profile frame, across two other frames (B2).
10. **The root.** Is it the page or the viewport? "The bottom of the screen" suggests the viewport, but the template's `screen` is the page.

## B.5 Fit and look

**Does it stay a schematic next to the live page?** Yes. It draws boxes, names and signs on the paper, never the page's text, colours or images, and the rule "name each region by what it is" keeps the labels short. A viewer can match "Toolbar" and "Export CSV" to the live page at a glance. The one risk to the schematic is the callout pointer, which draws lines across the page (B2).

**Can a model produce a believable structure of a real screen?** Mostly. Rows, columns, a stack for alternatives and a modal cover most pages and components, and both examples read as real screens. Three things make the result less believable than it needs to be:

- **Proportions.** Not the sizes from labels themselves, but the rule that shares the left-over width of a row in proportion to natural widths. In `layout-order-export.json` the header row is stretched to the width of the body row, so the Logo and the Account button grow by about as much as the navigation. A real header keeps the logo and the button at their size and lets the navigation take the room (B3).
- **Behaviour.** Sticky and fixed bars, scrolling areas, folding sidebars, menus and toasts are among the most common frontend changes. The template can only mark them and say them (B11).
- **Wrappers.** A box that only arranges its children still draws a frame and a title ("Body", "Main"). Keep such wrappers few; a frameless box would be a later addition.

What could be cut: nothing. The template is small.

**Are the states told apart in the look of section 13?**

| Pair | Told apart? |
|---|---|
| Frame and widget | Yes: a title bar against a body |
| Box and modal | Yes, by the window glyph and by being drawn over the page. Without focus, a modal reads as one more box that hides part of the page; §7 already says to focus it |
| A dimmed modal and the page under it | **No**: at 35 % the page shows through, labels over labels (B4) |
| An idle input and an `off` input | **No**: both have a middle-tone label on paper; only the slash differs (B7) |
| A removed region and an `off` region | Yes: dashed outline and struck label, against a slash and a plain middle-tone label |
| A button and a badge | Yes: both are pills, but they differ in size and place |
| A `text` widget and a `list` bucket kind | Same glyph, three short lines, in two templates; acceptable across templates |
| An error frame | Yes: the hatch shows behind its children, in the padding and the gaps |

The accent stays on marks and `active`. In `layout-checkout-mobile.json` steps[2] three accent outlines show at once (`promo-new`, `wallet-buttons`, and the dashed `pay`), which is still readable.

## B.6 The author's doubts

- **Sizes come only from labels, so a sidebar and a main area get proportions that may not resemble the real page.** Recommendation: **keep sizes from labels**, as SPEC section 1 requires (the author never writes sizes), and say in §1 that the picture keeps the structure, not the proportions. The body row is usually the widest child of the page, so nothing could make the main area wider than its natural size without sizes from the author, and that is acceptable for a schematic. **Change the share of left-over width**, which causes most of the strange proportions: children of a row keep their natural width, and a new optional flag `grow` names the part that takes the room (B3).
- **Callouts: the margin sits right of the main element, and in `layout` a pointer can cross other objects.** Recommendation: **keep the one margin right of the root**, because it never covers the page, and **drop the pointer**. A straight pointer crosses every region to the right of its target at that height, and in a row that is the whole rest of the page. Link the bubble and the region with a small numbered disc on both, a usual sign in annotated wireframes, and make `"camera": "all"` fit the margin (B2).

## B.7 Findings

Totals: 0 BLOCKING, 7 SHOULD, 4 NIT.

### B1. SHOULD: the file is written against 0.9 and still asks for what 0.11 settles (line 3, §4, §13, §16, §17)

Proposed changes.

- Line 3: "Contract of one template under `visuals/SPEC.md` version 0.11."
- §13, row Frame: replace "as on an open node (section 13)" with "as section 13 places them on every frame with a title". The order on the title bar is in B8.
- Delete §16.
- §17: add the row

  > | 13 Rows that open and close | None. Every region keeps its place and size at every step; a region that is not drawn leaves its place empty (section 8) |

  and replace the last paragraph with "The look of every fact on a region is in section 13: a frame as a frame with a title (SPEC section 13), a widget as a body."
- §4: delete ", and for a widget its whole body". A widget holds nothing, so it is never a container with a bright part.

### B2. SHOULD: callout pointers cross other regions, and the margin falls outside the camera (§8, §13, §14)

Where: §8, Callout margin, "A callout sits in the margin, level with the top of its region; its text wraps inside the margin and its pointer runs to the region's right edge"; §8, Regions, "a frame, its outline".

What:

- The pointer runs straight from the margin, right of the root, to the region's right edge. It crosses every drawn region to the right of the target at that height. In a row, siblings are as tall as the row, so a callout on anything but the rightmost column crosses the whole rest of the page, labels included. In the trial, steps[3], the pointer to the rail lies along the top outline of the `Profile` frame and crosses the frames of `sections` and `body`; a callout on a sidebar link lower down would run through the Profile or Billing fields and their labels. In `layout-order-export.json` steps[2] it runs from the dialog's first input across whatever part of the page lies right of the dialog at that height. Section 13: "Text is never cut, never overlaps".
- The camera fits regions only. By the letter, `"camera": "all"` fits the root's outline, and the margin right of it is outside the picture. A camera list other than `"all"` always leaves the margin out.

Proposed wording.

- §8, replace the bullet **Callout margin** with:

  > - **Callouts.** When some step has a callout, a margin 28 characters of the UI font wide is reserved right of the root frame. A callout sits in the margin, level with the top of its region, and its text wraps inside the margin. The callout starts with its number n, its position in the step's `callout` counted from 1, in a small ink disc with the digit in the paper tone. The region shows the same disc on its bottom-right corner, a place no other fact of a region uses. No pointer is drawn. The disc on the region belongs to the callout: it fades in and out with it and is never dimmed. Callouts of one step that would overlap move down, in the order of the step's `callout`, each to just below the one before it.

- §8, Regions: "a frame, its outline; a widget, its body; the root, its outline together with the callout margin, so that `"camera": "all"` fits every callout."
- §13: add a row | Callout marker | A small ink disc with the callout's number in the paper tone, on the bottom-right corner of the region, and the same disc at the start of the callout's text |.
- §14, Warnings: add `Step 4 has a callout, but its camera fits only "error-banner" and "pay". Callouts sit right of the screen and may be outside the picture.` Put the hint in the message: `Use "camera": "all" at a step with a callout, or say it in "say".`

### B3. SHOULD: the share of left-over width stretches buttons and logos, and no part can take the room (§2, §8)

Where: §8, Final size, "`row`: every child other than a modal gets the full height of the content area. Width left over is shared among the children in proportion to their natural widths."

What:

- In `layout-order-export.json` the root column gives the header row the width of the body row. The left-over width is shared in proportion to natural widths, so Logo, Navigation and Account all grow by similar amounts. The page has a small logo, a wide navigation and a small button at the right end.
- The same rule makes a toolbar's button as stretchy as its search field, and a button in a row as tall as its tallest sibling.
- A model knows which part of a real row takes the room: the main area, the search field, the navigation. It has no way to say so.

Proposed wording.

- §2, Region fields, add the row:

  > | `grow` | no | `true`: in a row, this child takes the width left over. Give it to the part that fills the room on the real page: a main area, a search field, a navigation bar. Default `false` |

- §8, replace the bullet `row` with:

  > - `row`: every child other than a modal gets its natural width. A frame gets the full height of the content area; a widget keeps its natural height, centred in that height. Width left over goes to the children with `"grow": true`, in equal shares, or stays empty at the end of the row when no child has it.

- §14, add the row | `grow` on a region whose parent is not a row | `"search" has "grow", but "toolbar" does not place its children in a row.` | `"grow" works only on a child of a region with "arrange": "row". Remove it.` |
- §1, add after the first paragraph: "The picture keeps the structure of the screen, not its proportions: sizes come from the labels, so a sidebar may come out nearly as wide as the main area."
- Examples: `"grow": true` on `nav` and `search` in `layout-order-export.json`, and on `screen-title` in `layout-checkout-mobile.json`.

### B4. SHOULD: a dimmed modal lets the page show through (§7, §13; SPEC section 13)

Where: §13, row Modal, "A frame drawn over its parent's other children, so that they do not show through it"; section 13, "focus dims a whole object, signs included, to 35 % opacity".

What: when a step focuses something outside an open modal, for example the button that opened it, the modal goes to 35 % opacity. The page under it shows through, labels over labels. The file's own rule and the SPEC rule cannot both hold.

Proposed wording. Add to §7:

> **Never dimmed** (3.10 point 5): the paper under a drawn modal. A modal is drawn on a paper layer of its own size, at full opacity, that fades in and out only with the modal's `appear` and `disappear`. Focus dims the modal above that layer, so the regions under a modal never show through it, also when the modal is dimmed.

§17, row 5: "The paper under a drawn modal, section 7."

### B5. SHOULD: a modal can be taller than the content area it is centred in (§8, rule 4)

Where: §8, Natural size, rule 4, "When it has a modal child, it is at least as wide and as tall as that modal plus 2 g each way."; Final size, "A modal keeps its natural size and is centred in its parent's content area".

What: the rule sizes the frame, but the modal is centred in the content area, which is the frame minus the padding and the title bar. With p = g = 16 px, a frame of exactly the modal's height plus 2 g has a content area shorter than the modal by the title bar and 16 px. The modal then covers the parent's title and reaches its outline. This happens whenever the modal is the largest part of its parent, for example a card with a confirm dialog. With several modal children, "that modal" does not say which.

Proposed wording. Replace the sentence with: "When it has modal children, its content area is at least as wide as the widest of them plus 2 g and at least as tall as the tallest of them plus 2 g."

### B6. SHOULD: "A step that shows one alternative hides the one that was drawn" reads as an automatic hide (§6)

Where: §6, Stacks.

What: one builder makes `show` of an alternative hide the drawn sibling by itself. The scene that only shows `wallet-buttons` is then valid, and the state at step N comes from no field. Another builder follows the error of §14 and its hint ("Hide `card-form` in the step that shows `wallet-buttons`"). The first reading changes the meaning of `show`, which 3.10 does not allow, but the sentence invites it.

Proposed wording: "A step that shows one alternative must hide, in the same step, the one that was drawn (section 14). `show` never hides anything by itself."

### B7. SHOULD: an input's label in the middle tone is the look of `off` (§13)

Where: §13, row Input, "its label in the middle tone like a placeholder"; section 13, "Off draws the body without fill and its label in the middle tone".

What: on the paper, a body without fill looks the same as one with the paper fill. So an idle input and a disabled input differ only by the slash on the top-left corner. `off` is the status a model gives a disabled field, as `layout-checkout-mobile.json` does for its pay button.

Proposed wording. Replace the row Input with: | Input | A rectangle, its label in ink after a kind glyph of a short upright caret. The caret is the sign of an input. Its label is in the middle tone only when the input is `off` or removed, as for every body |

### B8. NIT: the place of the mark glyph and the sublabel on the title bar (§8 rule 2, §13)

Where: §13, row Frame, "the kind glyph before the label, the sublabel after the label in the middle tone and the monospace font, then the mark glyph"; section 13, "the mark glyph after it" (the title).

What: `buckets` and `schema` put the mark glyph right after the label, with the sublabel on a second line. Here the sublabel sits between them, so the mark glyph moves with the length of the sublabel, and "after the title" has two readings. One family of templates should have one place.

Proposed wording, in §13 and in the same order in §8 rule 2: "On the title bar: the status glyph, the kind glyph, the label, the mark glyph, then the sublabel in the middle tone and the monospace font, and the badge at the right end."

### B9. NIT: a widget larger than its natural size, and a widget's sublabel font (§8, §13)

Proposed wording. Add to §8, after "A frame that receives a larger size …": "In a widget larger than its natural size, the kind glyph and the label sit at its top-left, inside the padding, and a button's label stays centred." In §13, row Widget, replace "the sublabel under the label in the middle tone" with "the sublabel under the label in the middle tone and the monospace font, as on a frame".

### B10. NIT: rule 1 of the natural size (§8)

Where: §8, Natural size, rule 1, "A widget is as wide as its kind glyph, its longest label and its longest sublabel over all steps (3.7) need, plus 2 p".

Proposed wording: "A widget is as wide as its kind glyph, a gap, and the wider of its longest label and its longest sublabel over all steps (3.7), plus 2 p."

### B11. NIT: common cases the boxes cannot draw (§1)

Proposed wording. Add to §1, Common cases:

> A behaviour that boxes cannot show, such as a bar that stays in view, an area that scrolls or a sidebar that folds, is a badge on the region (`sticky`, `scrolls`, `folds`) and a sentence in `say`. Sizes never change, so a folded sidebar is a stack alternative of the same size. A menu, a popover or a toast that opens over the page is a `modal` of the smallest region it covers. A link is a `text`; a `button` is drawn as a pill. A hidden region keeps its place, so the place of a new part is empty until the step that shows it. A box that only arranges its children still draws a frame and a title, so keep such wrappers few.

VERDICT: accept
