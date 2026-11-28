# Review: templates `buckets` and `layout`, round 2

Reviewer: independent. I wrote neither contract nor the first review.

What I read:
- `visuals/SPEC.md` 0.16 in full. 0.16 differs from 0.15 only in the version line and the new second paragraph of 3.7 (`git diff ebeb992 94376fb -- visuals/SPEC.md`).
- `visuals/spec/buckets.md` and `visuals/spec/layout.md` as they stand. Both still name SPEC 0.15.
- The first review, `visuals/reviews/T2-buckets-layout-round-1.md`.
- The four examples `visuals/examples/buckets-*.json` and `layout-*.json`, and the trial scenes `visuals/reviews/T2-trial-buckets.json` and `T2-trial-layout.json`.

**Yardstick.** SPEC 0.16, 3.7, as the orchestrator set it during this review.
- Where objects are placed and how lines are routed is the builder's choice, unless a contract fixes it. This covers the exact curve of a move in `buckets` and the exact place of a callout's text in `layout`. For these I do not count "two builders would draw it a little differently" as a finding. I check four things instead: that the file states the requirements a picture must meet; that each can be checked on a screenshot; that none contradicts another; and, where the file fixes more geometry than 3.7 asks for, whether that exact rule holds up on my cases.
- Everything else gets the strict yardstick: the slots of a bucket and which slot an item rests in, the pass slots and the free-slot check, the sizes of `layout` regions including `grow`, time, state, the selection payload, and the place of every fact on an object.

**Conventions.**
- Step indexes start at 0, as in `steps[3]`. Times are in milliseconds.
- e(u) is the curve `cubic-bezier(0.42, 0, 0.58, 1)` of 3.8. e(u) = 1/4 at 277 ms of an 800 ms segment, 1/3 at 321 ms, 1/2 at 400 ms and 2/3 at 479 ms.
- "§9.1" is a section of the template file under review. "3.8" and "section 13" are parts of SPEC.
- A dimmed object is at 35 %, so the linear `focus` fade at progress p puts a brightening object at 35 + 65 p %.
- Where I need sizes, I take a plausible build:
  - an item 120 × 32 px, with a centred label box of 70 × 14;
  - a slot gap of 16 px, so slot centres are 48 px apart;
  - 16 px of padding and a 16 px gap between buckets;
  - a callout margin of 196 px (28 characters at 7 px);
  - a title-bar line of 16 px.

  No finding depends on these values beyond what it says.

## 0. Mechanical check

My checker is temporary. It lives in this session's scratchpad, together with my seeded cases and a small geometry script:

- `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/a97f5385-7fd9-4229-b55e-31f3b37d545e/scratchpad/r2/t2r2check.py`
- `cases.py` and `lmut.py`, the seeded cases
- `geom.py`, the geometry script

All three are in the same folder. The checker follows the two files to the letter, together with the common rules of SPEC 0.16. With `--actions` it prints the action list and `minMs` of every step.

- **Common checks:**
  - unknown fields on the scene, objects, steps, callouts, `ref` and `data`;
  - the id pattern and uniqueness;
  - `show` and `hide` naming one id twice, and `show` of an object that is not hidden;
  - patch keys per type, status and mark values;
  - visibility of what `focus`, `pulse`, `callout` and `camera` name, after the step's lasting fields;
  - every limit of 3.9 and of each file's table.
- **`buckets`:**
  - `kind` and `capacity`;
  - an item in two `holds` of the definition, or twice in one step;
  - C(b, N), K(b, N), visibility and capacity at every step from −1;
  - every rule of `via`, including the new count of pass slots in the free-slot check;
  - S(b) with the last pass slot;
  - `camera` on items, and callouts on items that move, enter or leave;
  - the warnings "gives the list it would hold anyway", "passes … under" and "never drawn";
  - the `focus` action from the dimming of objects drawn at both steps, waiting changes from the end of the earliest segment, and the order of actions of 3.8 and §9.1.
- **`layout`:**
  - `kind` and `arrange`, and `children` or `arrange` on a widget;
  - `grow` outside a row, on a modal or on the root;
  - the root;
  - stacks and modals at every step from −1, and `show` under a hidden ancestor;
  - depth, children, stack children and modals;
  - the warnings for a stack with one child and for a callout under a camera list;
  - which `appear` or `disappear` carries a region.
- **Seeded cases.**
  - Five `buckets` scenes in `cases.py`: two items that pass two buckets in opposite directions; the same with the second bucket full; a bucket of capacity 3 that is full while one item passes it; a bucket that appears in the step of a move into it; three moves inside one bucket. The two full buckets are reported as errors. The other three pass, and their action lists are the ones in A.2.
  - Eight seeded faults on `layout-checkout-mobile.json` in `lmut.py`: `grow` in a column, `"grow": false` in a column, `grow` on the root, a callout inside the hidden alternative `card-form`, two alternatives drawn, a camera list with a callout, `show` of the root, `arrange` on a widget. **All eight are reported.**

**Result: no errors and no warnings** in `buckets-email-retries.json`, `buckets-price-cache.json`, `T2-trial-buckets.json`, `layout-order-export.json`, `layout-checkout-mobile.json` and `T2-trial-layout.json`. All nine worked steps of the two §15 sections match the checker action for action, in the same order, with the same `minMs`. That includes the two steps that the changes touched, `buckets-email-retries.json` steps[5] (2700) and `buckets-price-cache.json` steps[5] (1100). S(b) is 5, 1, 1, 2, 1 in the email scene and 4, 1 in the price cache.

---

# Part A. `buckets`

## A.1 The findings of round 1

| Finding | Status | Reason where not fully resolved |
|---|---|---|
| A1 version, §4, §13, §16, §17 | resolved | |
| A2 which items an `appear` carries | resolved | |
| A3 items run through each other | partly resolved | The rule is in, but a round robin and a swap of non-neighbours still run items through each other, and the exact arc covers the next bucket's items (BU1) |
| A4 two items share a pass slot | resolved | |
| A5 passing a bucket that holds items | resolved | |
| A6 slot outlines during a step | resolved | |
| A7 `focus` from the dimming | resolved | |
| A8 camera cuts the callout; pointer of an item | partly resolved | The region now includes the margin, but the margin has no height, so a bubble that moves down below the frame is still cut (BU4) |
| A9 rings of an item that enters | resolved | |
| A10 the "changes nothing" warning | resolved | |
| A11 `stack` and `list` glyphs | resolved | |
| A12 slot gap and badges | resolved | |
| A13 the `came-from` sentence | resolved | |

## A.2 The design changes, case by case

Each case is worked by the letter of §5, §8 and §9.1.

### Three items that move inside one bucket in one step, two of them swapping

`q` has capacity 4 and holds [a, c, b]. The step gives `"holds": { "q": ["c", "a", "n", "b"] }`.
- c goes up one slot into the slot of a, which moves down by one, so c takes the arc.
- a and b go down one slot each, on straight paths. n enters at slot 3.
- The actions are `move:c`, `move:a`, `move:b` and `enter:n`, all from 0 to 800, and `minMs` is 800. b is drawn on top, then a, then c.
- With my constants the bodies of c and a touch at one corner (112 px² at 315 ms), and no label is covered. n fades in at slot 3 from 400, when b is half a slot below it.
- **One picture.** At the end, c, a, n and b are in slots 1 to 4, which is the jump to that step.

The cases the rule does not name break it:

| Case | What the letter draws | Frame |
|---|---|---|
| Round robin `[a, b, c]` → `[b, c, a]`, a job requeued to the tail of its own queue | a goes down two slots, straight. b goes up one slot into a's slot, but a moves down by two, not by one, so b is straight too, and so is c. All three run on one vertical line | a's centre meets b's at 321 ms and c's at 479 ms. a is named last in `holds`, so it is on top, and each time it hides the other label completely |
| Swap of non-neighbours `[a, b, c]` → `[c, b, a]` | c takes the arc. a goes straight down through b, which rests in slot 2 | At 400 ms a covers b exactly |
| LRU hit `[a, b, c]` → `[c, a, b]` in a cache with no callout margin, next to a bucket holding an item in slot 2 | The arc's farthest point is fixed at 1.25 item widths, so the body spans 90 to 210 px right of the column. The next bucket's item spans 108 to 228 px | At 400 ms the body covers 85 % of that item's body and all of its label |

With a margin, as in both examples and the trial, the arc runs inside the margin, where a callout of the same step may stand. The file does not say whether the callout or the moving item is on top.

### An item that passes two buckets while another passes the same two the other way

Buckets A, B, C, D in that order:
- A has capacity 2 and holds [x]. B has capacity 2 and holds nothing. C has capacity 3 and holds [c1]. D holds [y].
- The step: `"holds": { "A": ["y"], "D": ["x"] }, "via": { "x": ["B", "C"], "y": ["C", "B"] }`.

By the letter:
- **Pass slots, in map order.** In B, x gets slot 0 + 1 = 1 and y gets slot 2. In C, x gets slot 1 + 1 = 2 and y gets slot 3.
- **Free-slot check.** B has 2 − 0 ≥ 2 free slots and C has 3 − 1 ≥ 2, so both pass.
- **S(b).** S(B) = 2 and S(C) = 3, both reserved from step −1.
- **Warnings.** Both items get the warning for C, which holds c1.
- **Actions.** `move:y` and `move:x` each run from 0 to 2400 in three segments, and `minMs` is 2400.
- **The crossing.** In segment 1 (800 to 1600), x runs from B1 to C2 and y from C3 to B2. Map order gives y the lower pass slot in every bucket the two share, so where they pass each other at 1200 they are one slot pitch apart, and the bodies do not touch.

The design holds: one picture, and nothing covers text.

### A bucket of capacity 3 that is full while an item passes it

C(c, N) has three items, K(c, N) = 3, and x names c in `via`. Since 3 − 3 < 1, this is a validation error by §5, the row "A `via` bucket that is hidden, or has no free slot" of §14; its message form gives "… has room for none" here. Two variants hold up:
- **The capacity is raised to 4 in the same step.** `capacity` is applied after `holds`, so the check uses K(c, N) = 4 and passes. The pass slot is slot 4, whose outline the `capacity` action fades in from T0. One picture.
- **c is full at step N−1, and its last item leaves at step N.** The pass slot is that item's old slot. The leaving item has gone by T1 + 400 (`leave`) or T1 + 800 (`move`). The passing item reaches the slot at T1 + 800 at the earliest, so nothing overlaps.

### An item whose bucket appears in the same step as its move

This is `buckets-email-retries.json` steps[5]. By §9.1, m2 has a place at steps 4 and 5, so it has `move:m2`, from T1 = 1600 to 2400. It leaves `worker` after `appear:dead` has ended at 1600. `set:dead` waits until 2400.

The checker gives exactly the table of §15. `seek(5, 2400)` and a jump to step 5 both draw m2 in slot 1 of `dead`.

A `via` through a bucket that appears at step N reaches its pass slot at T1 + 800 or later, also after the `appear`.

One wording leaves a reading open: "it is drawn at full opacity throughout" can be read against dimming (BU2).

**Not one picture on the way:**
- At about 2125 ms the straight segment from slot 1 of `worker` to slot 1 of `dead` crosses `sent`, where `m1` rests in slot 1.
- `dead` has a sublabel, so its slot 1 is one title-bar line lower than that of `worker`. m2's body is therefore 12 px below m1's centre, and it hides about four fifths of the label "Order 1041".
- §15 does not mention it (BU1).

### The order in which overlapping moving items are drawn at the middle of the step

The drawing order is well defined. Items are ordered by the list of actions, and moves all start at T1, so the order is the named order of `holds` and then `items` order.
- `buckets-email-retries.json` steps[4]:
  - m3 runs from `worker` slot 1 to `sent` slot 2, and m2 runs from `retry` slot 1 to the pass slot 1 of `queue`. Their centres meet at e = 1/4, at 277 ms.
  - `retry` and `queue` have a sublabel, so their slot 1 is one title-bar line (16 px) lower than that of `worker` and `sent`. At 277 ms m2 is only 4 px below m3, and it hides m3's label.
  - §15 states this ("m2 … is drawn above m3"), so the file accepts the overlap.
- One reading is open. "Items that move are drawn above every … item at rest" does not say whether an item whose single segment ended at 800 still counts as moving while another item's later segment passes over it (BU1, proposed wording).

## A.3 Time

Two steps that neither §15 nor round 1 worked.

### `buckets-email-retries.json` steps[1]

C(·, 0) = C(·, −1): `queue` holds [m1, m2, m3]. `holds` gives `worker` [m1], so `queue` keeps [m2, m3]. No camera and no `appear`: T0 = T1 = 0.
- **Moves.** m1 goes from `queue` slot 1 to `worker` slot 1. m2 and m3 go up one slot each, straight: neither moves into the slot of an item that moves down by one.
- **Waiting.** `set:worker` (busy) waits for `move:m1`, the only segment that ends in `worker`.
- **Focus.** Step 0 has no focus. Step 1 has [queue, worker], so `retry` and `sent` dim: a `focus` action.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | queue, worker | 0 | 800 | 800 |
| `move:m1` | m1 | 0 | 800 | 800 |
| `move:m2` | m2 | 0 | 800 | 800 |
| `move:m3` | m3 | 0 | 800 | 800 |
| `set:worker` | worker | 800 | 300 | 1100 |

`minMs` = 1100. The checker agrees. One answer.

### `buckets-price-cache.json` steps[3]

C(·, 2): `cache` holds [p4, p1, p3] and `evicted` holds [p2]. `holds` gives `cache` [p2, p4, p1] and `evicted` [p3]. T0 = T1 = 0.
- **Moves.** p2 goes from `evicted` slot 1 to `cache` slot 1. p4 and p1 go down one slot each. p3 goes from `cache` slot 3 to `evicted` slot 1. The named order is p2, p4, p1, p3.
- **Waiting.** `set:cache` waits for the earliest segment that ends in `cache`, at 800.
- **Focus.** The focus goes from [cache, evicted] to [cache], so `evicted` and p3 dim: a `focus` action.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | cache | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `move:p2` | p2 | 0 | 800 | 800 |
| `move:p4` | p4 | 0 | 800 | 800 |
| `move:p1` | p1 | 0 | 800 | 800 |
| `move:p3` | p3 | 0 | 800 | 800 |
| `set:cache` | cache | 800 | 300 | 1100 |

`minMs` = 1100. The checker agrees. p3 is drawn on top. Its diagonal path out of `cache` and p1's straight one down overlap from about 190 to 315 ms, and p3's body covers a corner of p1's label, at most 9 % of it. BU1 allows this overlap, because p3's segment runs between two buckets.

### The worked timing of §15 for the changed steps

- **`buckets-email-retries.json` steps[5], the dead-letter step.** Right, action for action, with `minMs` 2700. The text is right too: m2 keeps its own `move` (3.10 point 3, last sentence), `enter:m4` comes from the change of A5, and `set:worker` does not wait.
- **`buckets-price-cache.json` steps[5].** Right, with `minMs` 1100. The `focus` action exists because p3 goes from dimmed to bright while the focus list stays [cache], as §7 now says.
- **The other three worked steps** (email steps[4], price cache steps[2] and steps[4]) are unchanged and right.

## A.4 Conformance to SPEC 0.16: only what is wrong

- **Line 3** names SPEC 0.15 (BU5).
- **§9.1, Paths.** The rule fixes the exact curve and distance of each path, more than 3.7 of 0.16 asks for. It also fails on cases the file must handle (BU1).
- **§9.1, the paragraph after the table.** "At full opacity throughout" reads against the dimming of 3.4 (BU2).

The thirteen points of 3.10 and its last paragraph are otherwise met.

## A.5 Findings

Totals: 0 BLOCKING, 1 SHOULD, 4 NIT.

### BU1. SHOULD: the exact paths of §9.1 run items over each other; state requirements instead (§9.1 Paths and Drawing order; §15 steps[5]; SPEC 3.7 of 0.16)

Where: §9.1. "A segment between two buckets, and a segment inside one bucket by one slot, is the straight line … A segment inside one bucket takes an arc instead when it moves the item up by more than one slot, or up by one slot into the slot of an item that moves down by one at the same step. The arc is half an ellipse … 1.25 item widths right of them". And: "Items that move are drawn above every bucket and every item at rest".

What (A.2):
- **The round robin.** It puts three items on one vertical line, and the last one named hides the other two in turn, at 321 and 479 ms.
- **The swap of non-neighbours.** The item going down covers the item at rest between them exactly, at 400 ms.
- **The fixed distance of 1.25 item widths.** It puts the arc over the next bucket's items when the bucket has no callout margin: a resting label is covered completely at 400 ms. With a margin, a callout of the step may stand where the arc runs, and no layer order is given.
- **`buckets-email-retries.json` steps[5].** m2 hides most of m1's label at about 2125 ms. §15 does not say so.
- **The cases the rule names work.** A neighbour swap and an LRU hit keep the labels apart. Their bodies touch at one corner, at most 220 px².
- **"Items that move".** It does not say whether an item whose move has ended still counts as moving.

Under 3.7 of 0.16 the path is the builder's. The file should fix only what a frame must show. The present rule fixes more than that and still misses the requirement it was written for.

Proposed wording. Replace the bullets **Paths** and **Drawing order** of §9.1 with:

> - **Paths.** The builder draws the path of each segment (SPEC 3.7), from the centre of its first slot to the centre of its last; the item follows it as the bullet `move:i` says. Every frame shows these:
>   1. A segment inside one bucket never overlaps an item that rests in that bucket, nor another item whose segment at that moment is also inside that bucket. Where one of them is in its way, as when the item moves by more than one slot or trades places with a neighbour, the path leaves the column of slots on the right and comes back to it.
>   2. No path runs over a title bar.
>   3. A callout of the step is drawn above every item, moving or not.
>   4. Every other overlap involves a segment between two buckets, or the part of a path of point 1 that runs beside the column. There the moving item may pass over an item of another bucket, or cross another moving item, and the drawing order below decides which item is on top. A frame shows no other overlap.
> - **Drawing order.** An item is moving while its `move` action runs. Moving items are drawn above every bucket and every item that is not moving, with all their signs. Among them, an item whose action comes later in the step's list of actions is drawn above one that comes earlier.

Each point can be checked on one frame, and they do not contradict each other:
- Point 1 can always be met. Point 4 lets the detour pass over other buckets, and several items that leave the column at once can do so at different distances.
- Point 2 holds on any path that stays at the heights of slots.
- Point 3 settles an arc that runs through a margin with a callout in it.

On the cases of A.2, the round robin and the swap of non-neighbours need a detour, and the dead-letter step, `buckets-email-retries.json` steps[4] and `buckets-price-cache.json` steps[3] show allowed overlaps.

In §15, `buckets-email-retries.json` steps[5], add: "On its way m2 passes over m1, which rests in `sent`; it is drawn above it (section 9.1, Paths, point 4)." In §16, row 7, replace "paths and drawing order" with "the requirements on paths (SPEC 3.7) and the drawing order".

### BU2. NIT: "at full opacity throughout" reads against dimming (§9.1, paragraph after the table)

Where: "An item that has a place at both steps is drawn at both, so it keeps its own actions (3.10 point 3): it is drawn at full opacity throughout and has a `move` …".

What: by the letter, an item in a dimmed bucket would be drawn at 100 % during its move. The meaning is that the item does not fade with its bucket's `appear` or `disappear`.

Proposed wording: replace "it is drawn at full opacity throughout" with "it does not fade with that `appear` or `disappear`; only its dimming (section 7) changes its opacity".

### BU3. NIT: the brightness of an item that enters or leaves under a change of focus (§9.1 `enter:i`, `leave:i`; SPEC 3.8)

What:
- SPEC 3.8 gives "the brightness it has at step N" to an object that appears. For everything else, "the dimming changes with the `focus` action". `enter` and `leave` are this template's own kinds, and the file says neither.
- Case: step N−1 has no focus, and step N focuses `worker` while an item enters `queue` (T1 = T0 = 0).
  - At 600 ms one build draws the item at 35 % × 50 % = 17.5 %.
  - Another lets the `focus` action dim it, and draws (100 − 65 × 0.75) % × 50 % ≈ 25.6 %.
- None of the examples shows it: where an item enters dimmed, T1 is at least T0 + 800.

Proposed wording. Add after the bullets `enter:i` and `leave:i`: "An item that enters fades in at the brightness it has at step N, and the `focus` action does not act on it, as 3.8 says of an object that appears. An item that leaves fades out while the `focus` action changes its dimming, as every object does (3.8)."

### BU4. NIT: the callout margin has a width but no height (§8 Callout margin and Regions)

Where: "Callouts of one step that would overlap in one margin move down by whole slots"; "a bucket, its frame together with its callout margin".

What:
- A bubble that moves down by whole slots can go below the frame's last slot.
- So can one long text. A callout of 160 characters wraps to about six lines, about 110 px. A worker bucket with S(b) = 1 is about 100 px tall.
- The region ends with the frame, so `"camera": ["worker"]` cuts the bubble.

Proposed wording. Add to §8, Callout margin: "The margin reaches down as far as the frame, or as far as the lowest callout of any step reaches, whichever is lower. That height is reserved from step −1 and belongs to the bucket's region."

### BU5. NIT: the version line (line 3)

Replace "version 0.15" with "version 0.16".

VERDICT: accept

---

# Part B. `layout`

## B.1 The findings of round 1

| Finding | Status | Reason where not fully resolved |
|---|---|---|
| B1 version, §4, §13, §16, §17 | resolved | |
| B2 callout pointers, margin outside the camera | partly resolved | Pointers are gone and `"all"` fits the margin's width. But the margin has no height, and a disc has no layer under a modal (LA3, LA4) |
| B3 share of left-over width; `grow` | resolved | |
| B4 a dimmed modal shows the page | resolved | |
| B5 modal larger than its content area | resolved | |
| B6 `show` that hides by itself | resolved | |
| B7 input label in the middle tone | resolved | |
| B8 mark glyph and sublabel on the title bar | resolved | |
| B9 widget larger than its natural size; sublabel font | resolved | |
| B10 natural width of a widget | resolved | |
| B11 common cases | resolved | |

## B.2 The design changes, case by case

The sizes below follow §8 by the letter: natural size from the leaves up, then final size from the root down. The numbers are content widths in pixels, with g = 16.

### A row where no child has `grow`

Example: the trial's `save-bar`, with `unsaved` (text) and `save` (button). The root column gives the row the full width.
- Both children get their natural width, from the left, g apart.
- The rest stays empty at the right end. So Save sits just after the text, while on the real page it sits at the right end.
- §1 now says to give `grow` to the part that takes the room, here `unsaved`.

One picture, deterministic, nothing over text.

### A row where two children have `grow` and one has a long label

The content width is 600. The children are A (`grow`, natural width 100), B (`grow`, 300, a long label) and C (80).
- The natural widths sum to 480, plus 2 g, which is 512. So 88 px are left over, 44 for each child with `grow`.
- A gets 144, B gets 344 and C gets 80.
- The long label is never cut, because a child never gets less than its natural width.
- In a row of widgets of different heights, each widget keeps its natural height, centred.

One picture.

### `grow` on a child of a column

This is a validation error with the hint of §14, and so is `grow` on the root or on a modal. By the letter, `"grow": false` written out in a column is the same error (LA5).

### A nested row inside a growing child

`layout-order-export.json`:
- If the root's content area is wider than `body`'s natural width, `body` gets the full width, and `main` (`grow`) gets the rest.
- `main` is a column, so it gives `toolbar` its full content width.
- `toolbar` is a row, so its left-over width goes to `search` (`grow`), and `export-button` keeps its natural width at the right of it.

Every level applies the same rule ("A frame that receives a larger size than its natural one places its own children … by the same rules"). One picture.

### A modal over a region that has a callout

In `layout-order-export.json` steps[2], pin the callout to `results` instead of `export-range`.
- 3.6 allows it, because `results` is drawn.
- The dialog is centred in the page's content area, over the body. Whether `results`' bottom-right corner lies under it depends on text measurement, so validation in Node cannot tell.
- The file gives the disc no layer. One builder draws the disc with its region, under the modal's paper: the margin shows "1 …" and the picture shows no disc 1. Another draws discs above everything: disc 1 lands on the dialog, maybe on one of its labels.

**Two pictures** (LA3).

### Six callouts on small neighbouring regions

**Discs.**
- Six buttons in one toolbar row: each disc sits on a bottom-right corner, in the 16 px gap before the next button. With a disc 16 px across and a mark glyph 12 px across, each centred on its corner, it leaves about 2 px to the mark glyph on that button's bottom-left corner. One picture, nothing covered.
- Six inputs in one form column: every child has the same right edge.
  - The disc on one input's bottom-right corner reaches 8 px down. A badge on the next input's top-right corner, such as "required", reaches about 9 px up. Both stand on one vertical line, g = 16 px apart, so they touch.
  - No requirement says what a disc may not cover (LA2).
- Two callouts on one region put two discs on one corner, and one digit is hidden (LA2).

**Texts.**
- In the row, all six callouts start level with the same top, and each moves below the one before it. At two lines each, they need about 260 px.
- A screen that is a small component, about 110 px tall, ends long before that. The margin's height is not given, so `"camera": "all"` may cut the last four (LA4).
- In the column, "each to just below the one before it" has two readings when the callout in the way is not the one just before (LA4).

### A callout on a region inside a hidden alternative

`callout` on `card-number` at `layout-checkout-mobile.json` steps[3] is a validation error by 3.6, with the hint that gives the step at which it becomes visible. The checker reports it.

A callout on a region inside the alternative that appears at that step is allowed, as in `layout-checkout-mobile.json` steps[2] on `wallet-buttons`:
- The disc fades in with its callout from 0 to 300 and is never dimmed.
- The region fades in from 0 to 800.
- One picture.

## B.3 Time

Two steps that neither §15 nor round 1 worked. `grow` changes sizes only, never times.

### `layout-order-export.json` steps[6]

The camera goes from [results] to `"all"`, so T0 = 800. The `camera` action targets nothing, since there is no open node. Step 5 has a focus and step 6 has none: a `focus` action with no targets.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `focus` | — | 800 | 800 | 1600 |
| `pulse:export-button` | export-button | 800 | 300 | 1100 |
| `pulse:empty` | empty | 800 | 300 | 1100 |
| `title` | — | 800 | 300 | 1100 |

`minMs` = 1600. The checker agrees.

### `layout-checkout-mobile.json` steps[1]

No camera: T0 = 0. `show` names `promo-new`, whose parent `summary` is drawn: one `appear`. The `mark` of `promo-old` gives one action. Step 0 has no focus and step 1 has one.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:promo-new` | promo-new | 0 | 800 | 800 |
| `mark:promo-old` | promo-old | 0 | 800 | 800 |
| `focus` | promo-old, promo-new | 0 | 800 | 800 |

`minMs` = 800. The checker agrees.

**`layout-order-export.json` steps[3]** also matches: `set:export-go`, `set:export-dialog` and `focus` (export-go), each from 0 to 800, so `minMs` is 800.

**The four worked steps of §15** are right.

**A frame of a worked step that the file gets wrong.** In `layout-checkout-mobile.json` steps[2], at `seek(2, 400)`:
- `card-form` and its inputs are dimmed at step 1, and bright as parts of `payment` at step 2.
- §9 draws them at 100 % × 50 % = 50 %.
- SPEC 3.8 draws them at 67.5 % × 50 % = 33.75 % (LA1).

## B.4 Conformance to SPEC 0.16: only what is wrong

- **Line 3** names SPEC 0.15 (LA5).
- **§9.** It gives a region that disappears the brightness of step N. SPEC 3.8 gives that only to an object that appears, which is a change to time that 3.10 does not allow (LA1).
- **3.10, last paragraph, one place for each fact.** Two callouts on one region put two discs, two facts, in one place (LA2).
- **§13, Drawing order.** It does not place the callout disc relative to a modal (LA3).

The thirteen points of 3.10 are otherwise met.

## B.5 Findings

Totals: 0 BLOCKING, 3 SHOULD, 2 NIT.

### LA1. SHOULD: a region that disappears is given the brightness of step N (§9; SPEC 3.8)

Where: §9, "Regions fade in and out as 3.8 says, at the brightness they have at step N (3.8, Appearing under focus)". SPEC 3.8 gives the brightness of step N only to an object that appears. For the rest, "The dimming changes with the `focus` action".

What: in `layout-checkout-mobile.json` steps[2], a worked step of §15, `card-form` is drawn at 50 % by §9 and at 33.75 % by SPEC at 400 ms (B.3). This is the same defect as tree TR1 and schema SC3 of their round 2.

Proposed wording. Replace the sentence with:

> Regions that appear fade in at the brightness they have at step N, and the `focus` action does not act on them (3.8, Appearing under focus). Regions that disappear fade out while the `focus` action changes their dimming, as every object does (3.8). This template draws nothing else during `appear` and `disappear`.

### LA2. SHOULD: two callouts on one region share one disc place, and nothing says what a disc may not cover (§8 Callouts; §13 Callout marker; SPEC 3.10 last paragraph)

Where: §8, "The region shows the same disc on its bottom-right corner, a place no other fact of a region uses."

What:
- **Two callouts on one region.** `"callout": [{ "at": "pay", … }, { "at": "pay", … }]` is valid. Both discs go on `pay`'s bottom-right corner, and one digit hides the other.
- **A disc and the next child's badge.** In a column, a disc on one child and a badge on the next one stand on one vertical line, 16 px apart, and touch (B.2).
- **No requirement.** The file states none that a screenshot could check, such as "a disc covers no text".

Proposed wording. In §8, after "a place no other fact of a region uses.", add:

> When several callouts of one step name one region, their discs stand side by side along its bottom edge, leftwards from the corner, in the order of the step's `callout`. A disc covers no text, glyph or badge of any region. The library chooses p, g and the size of the disc so that this holds also for a disc on one child of a column and a badge on the next one.

In §13, row Callout marker, add: "Several discs on one region stand side by side along its bottom edge (section 8)."

### LA3. SHOULD: a disc on a region under a drawn modal has no layer (§8 Callouts; §13 Drawing order)

Where:
- §13, "Drawing order: a region is drawn above its parent, and a drawn modal, on its paper layer, above its parent's other children".
- §7, the disc "belongs to the callout" and is never dimmed.

What (B.2): pin a callout to `results` while `export-dialog` is drawn. Depending on the build, disc 1 is hidden under the dialog or drawn on the dialog. Text measurement decides whether the region lies under the modal, so validation cannot rule the case out.

Proposed wording.
- §8, Callouts, add: "A disc is drawn in the layer of its region: a drawn modal that does not hold the region covers the disc as it covers the region."
- §14, Warnings, add:

  > `Step 2 pins a callout to "results" while the modal "export-dialog" is drawn over "page"; "results" may lie under it. Pin the callout to the modal or one of its parts, or at a step without the modal.`

  The warning fires when the region is a descendant of a drawn modal's parent and is neither that modal nor inside it.

### LA4. NIT: the callout margin has no height, and "just below the one before it" has two readings (§8 Callouts and Regions)

Where:
- §8, "Callouts of one step that would overlap move down, in the order of the step's `callout`, each to just below the one before it."
- §8, Regions: "the root, its outline together with the callout margin".

What:
- **The margin's height.** Stacked callouts, or one long callout on the last child of the screen, reach below the root. `"all"` may then cut them (B.2).
- **The two readings.** Say callout 1 stands at 100 to 300, and callout 2 at its region's top, 400 to 440. Callout 3, whose region's top is at 150, overlaps only callout 1.
  - "Just below the one before it" puts it at 440, below callout 2.
  - The other reading puts it at 300, just below callout 1, which is also clear of callout 2.

  Under 3.7 of 0.16 the exact place may be the builder's, but then the file should state the requirement, not a rule with two readings.

Proposed wording. Replace the last sentence of the bullet Callouts with:

> The callouts of one step never overlap one another. Each sits level with the top of its region, or lower by as little as the callouts before it in the step's `callout` require. The margin reaches down as far as the lowest callout of any step; that height is reserved from step −1 and belongs to the region of the root.

### LA5. NIT: the version line, and `"grow": false` in a column (line 3; §14)

- Line 3: replace "version 0.15" with "version 0.16".
- §14: by the letter, "`grow` on a region whose parent is not a row, or on a modal" also rejects `"grow": false` written out on a child of a column. A model that writes the default would hit it. The root, which has no parent, is covered only by implication. Replace the Problem cell with "`"grow": true` on the root, on a modal, or on a region whose parent is not a row".

VERDICT: accept
