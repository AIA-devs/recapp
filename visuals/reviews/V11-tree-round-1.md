# V11: the tree template, review round 1

Reviewed: the `tree` template as merged into `figures` (`ff7cc0f` "visuals: tree template", merged in `b717f4a`), on `0af0043`. Checked against `visuals/spec/tree.md` and `visuals/SPEC.md` (3.1, 3.7 to 3.10, 10 to 13): code and picture together, one round. Date: 2026-11-30.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 3 (B1 to B3). B1 and B2 need numbers in section 8.3 first; B3 needs one decision on where callouts are placed |
| SHOULD | 4 (S1 to S4). S4 needs a sentence in the contract first; S1 and S2 follow the ruling on B3 or an amendment |
| NIT | 4 (N1 to N4) |

The three blocking faults:

1. **B1.** The size estimate of the `list` look does not count the room the layout keeps below the last row for a callout. A list of 25 rows with a step title and a 90-character callout on its last row gets no warning and is drawn at 10.67 px.
2. **B2.** The size estimate of the `tree` look counts 2.4 label sizes between depths, but the layout widens that gap until no connector crosses a callout slot, here to 19 label sizes. A tree of 17 nodes, depth 4, with three callouts on one node and a step title, is estimated 48.6 tall and drawn at 10.61 px.
3. **B3.** Several callouts on one node are not stacked as 8.1 and 8.2 say. At 1280 by 720 the second and third land 130 to 260 px away, out of order, with long leaders. At 390 by 300 one callout lies on another.

The base is sound:

- Validation covers every row of section 14, with paths and hints. The redundant `expand` and `collapse` warnings and the file-with-children warning are right.
- The state is right at every step: E(n, N), visibility through the expanded state, folded nodes, and R(n, N) by section 8.1.
- The action lists of all four worked timings of section 15 match exactly (ids, targets, starts, durations, `minMs`). The three carrying rules of 9.1 hold: a node shown while its parent expands has no `appear` of its own, and a child of a shown node moves with that node's `appear`.
- The `rows` motion matches 9.1: folding blocks slide under C's bottom edge, clipped there, and unfolding ones come down from it. The camera follows the rows with no `camera` action (SPEC 3.10 point 13).
- The chevron turns over the first 300 ms of an `expand` and the last 300 ms of a `collapse`. The expand sign fades the same way.
- The selection texts follow section 10 word for word (spot-checked with `describeElement` on both examples, at collapsed, removed-through-ancestor and container-with-bright-part nodes). `describeElement` is `null` under a collapsed ancestor.
- The width of the size estimate holds, in Chromium as well, even for 20-character labels written in capitals and digits (11.5 px at estimate 98.2).
- At the end of every step of both examples, in both themes, at 1280 by 720, 640 by 720, 390 by 700 and 390 by 300, no text lies under the step title or under a callout. Text cut at the edge happens only to nodes outside a camera list. Both themes read well.

## The builder's four deviations

| Deviation | Ruling |
|---|---|
| Callouts are placed by the shared placer, not level with the row (8.1) or top-aligned in the slot (8.2) | Not acceptable as it stands. With one callout per node the result is close to the contract: the bubble is centred on the body, not top-aligned. With several callouts per node it breaks visibly (B3). The margin and the slots stay reserved in the layout and in the estimate although no callout is drawn in them, which is the source of B1 and B2 |
| Reduced motion fades instead of cross-fading | A deviation with little visible effect, but against the words of 9.2. See S2 |
| Validation messages count steps from 0 | Accepted. SPEC 3.1 numbers steps from 0 everywhere except the selection text. Section 14's own example ("drawn from step 3 on" for `tree-refund-files.json`) counts from 0, and `chart` and `states` do the same. See N1 for the library-wide inconsistency |
| The picture can exceed the estimate when connectors cross tall callout slots | Unsafe within the recommended limits: B2 |

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes. The build changes only `dist/visuals.js`, which this review does not commit; `catalog.json` is unchanged. `eslint` and `tsc` are clean on my tests.
- **Whole suite** (`npx vitest run --maxWorkers=2`): 124 files and 3088 tests with my tests; see the end of this file.
- **My tests.** 11 tests in two files. **5 fail**, and each failure is a blocking finding:
  - `test/review-tree-budget.test.ts`: 8 tests, 3 fail: B1 (1) and B2 (2). The other five are the two "within every recommended limit" checks and three control scenes next to the failing ones, which pass.
  - `test/review-tree-callouts.test.ts`: 2 tests, both fail: B3 in the list look and in the tree look.
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts tree`: both examples, every step at 25, 50, 75 % and the end, light and dark, at 1280 by 720; 390 by 700 and 390 by 300 in light. 128 shots.
  - My own probe mounts ten scenes (both examples, and eight stress scenes built around the findings), at 1280 by 720, 640 by 720, 390 by 700 and 390 by 300, light and dark. At the end of every step it measures every drawn text for cut, under-title and under-callout, callout overlap and the effective label size.
  - The shots that matter are in `visuals/reviews/V11-tree-round-1/`.

## BLOCKING

### B1. The `list` estimate leaves out the callout reach below the last row (section 8.3; SPEC 3.9; SPEC 13 "Readable at a glance")

**Where.**
- Contract: section 8.3, `list` look, says the list is "2.0 times the largest number of rows of any step tall". Section 8.1, "Callout margin", reserves "the deepest such reach over all steps" below the last row "from step −1".
- Code: `src/templates/tree/estimate.ts:72` counts rows only. `layout.ts:129-146` (`calloutReach`) and `layout.ts:176` add the reach to the bounds, and `view.ts:389` adds it to the region at `"all"`.

**Failing case.** Every value is within the recommended limits: 25 rows (`src`, three folders of seven files), a step title of 24 characters, and one callout of exactly 90 characters on the last file.
- Section 8.3: 2.0 × 25 + 6.0 + 2.9 = **58.9 tall**, so no warning.
- The layout keeps 3 more rows for the callout's reach: 57.5 label sizes before padding.
- The label is drawn at **10.67 px** in 1280 by 720, in Chromium and with the node measure alike (`01-list-25-rows-callout-reach-10.7px-1280x720.png`).
- Controls that pass: the same callout on the first row (11.91 px), and the same scene without a title (11.26 px).

**Fix expected.** The contract first, then the code. Either:
- (a) section 8.3 adds the reach to the height: for each step, the callouts in the order of the step, each ceil(characters / 28) × 1.3 + 1.2 tall, rounded up to whole rows of 2.0, placed from their rows as 8.1 says; the list is as tall as the largest of the rows and that reach. The layout's `calloutRows` must then never exceed that number; or
- (b) the margin and its reach leave the layout and the estimate. The callouts are drawn at screen size by the HUD anyway, not in world units (see B3).

Once settled, `review-tree-budget.test.ts` "B1" passes unchanged.

### B2. The `tree` estimate counts 2.4 between depths; the layout widens the gap up to 80 × 8 px (sections 8.2 and 8.3; SPEC 3.9; SPEC 13)

**Where.**
- Contract: section 8.3, `tree` look: "with 2.4 between depths". Section 8.2: a connector "crosses no body, callout slot, badge or label".
- Code: `estimate.ts:110` adds `EST.between` per gap. `layout.ts:327-333` adds `BODY.retry` (8 px) to the gap under a depth for as long as any connector crosses a solid, up to `BODY.tries` (80) times: up to 640 px more under one depth.
- What it hits: a node's own slot. The slot is top-aligned with the body and as tall as its callout stack. The connectors to the node's children start at the bottom of the body, so those that run right of the body pass under the slot. `layout.ts:321` skips the node's own body, its parent and the child's own pill, but not the parent's slot.

**Failing case.** All within the recommended limits: `App` → `Cart` (three callouts in one step, 58, 25 and 63 characters) → five chains of three nodes. That is 17 nodes, depth 4, at most 5 per depth, plus a step title.
- Section 8.3: 39.7 + 6.0 + 2.9 = **48.6 tall**, far under the budget, so no warning.
- The gap under `Cart` grows from 31 px to 247 px, **19 label sizes**.
- The label is drawn at **10.61 px** (node measure) and **10.73 px** (Chromium) in 1280 by 720.
- In the picture, five connectors over 300 px long fan out of `Cart` to children far below (`02-tree-gap-under-tall-slot-1280x720.png`), against SPEC 13 "Lines are short".
- Worse, the slot the layout pays for stays empty: the shared placer puts the three callouts above, beside and below `Cart`, not in the slot (B3).

**Fix expected.** The contract first. Either:
- (a) the placement keeps a node's connectors out from under its own slot, for example by hanging the slot no lower than the body plus 2.4 and letting the stack grow to the right (two columns) instead; or
- (b) section 8.3 states the gap the layout may add, with a bound the estimate can compute without a DOM, and the layout never adds more; or
- (c) as in B1 (b), slots leave the layout and the estimate.

Either way, the 80 × 8 px retry needs a cap that the estimate knows. Tests: `review-tree-budget.test.ts` "B2", two of them.

### B3. The callouts of one node are not stacked, and at a phone size one covers another (sections 8.1 and 8.2; SPEC 13 "Text is never cut, never overlaps")

**Where.**
- Contract, 8.1: "A callout sits in the margin level with its node's row at step N … Callouts of one step that would overlap move down by whole rows, in the order of the step's `callout`."
- Contract, 8.2: "A callout sits in its node's box, top-aligned with the body … Several callouts of one step on one node stack in the box in the order of the step's `callout`."
- Code: `view.ts:392-396` gives the runtime only the row or the body as the anchor, and `view.ts:458-460` only the side `"right"`. `runtime/viz.ts:809-816` then places each callout on its own with the shared placer, which knows nothing of the margin, the slot or the stacking. The builder flagged this.

**Failing cases.** Three callouts in one step on one node; callouts per step are within the recommended 3.
- **List look, `refunds.ts`, 1280 by 720** (`03-list-three-callouts-spread-1280x720.png`). The first callout is level with the row. The second and third go to the top of the picture (box tops at y = 8 and 66; the row is at 272) and stand above the first, in reverse order. Their leaders run 260 px up past the `billing` row and nearly lie on each other.
- **Tree look, `loadCustomer()`, 1280 by 720** (`04-tree-three-callouts-not-stacked-1280x720.png`):
  - the first callout is beside the body, centred rather than top-aligned;
  - the second and third stand 163 and 217 px below the first, with 130 px of empty paper between the first and the second, under the empty place of the hidden `loadCustomers()`;
  - their two leaders cross each other and both start on the body's expand sign.
- **List look, 390 by 300, dark** (`05-list-callout-covers-callout-390x300-dark.png`). The third callout lies on the second, and "Each call waits for the one before it." cannot be read.
- **Tree look, 390 by 300** (`06-tree-callouts-cover-each-other-390x300.png`, the B2 scene). "Shows a spinner while the prices load" lies on "Reads the totals from the cart store", which is half hidden.

**Fix expected.** One decision by the orchestrator, which also settles B1 and B2:
- (a) The core lets a template place its callouts. For example, a view method that returns the box of callout i of step N, and the core draws the bubble there at the camera's scale, as a node is drawn. The tree then stacks them as 8.1 and 8.2 say. The margin and the slots keep their sizes in the layout and the estimate, and the 9.1 clipping (S1) follows naturally.
- (b) Sections 8.1 and 8.2 say that callouts are placed as SPEC 13 says, and that several callouts on one node stand one under the other beside it, in order. The placer must then honour that order, and the margin, the slots and their reach leave the layout and the estimate (B1 (b), B2 (c)).

I prefer (a): the contract's stacking is what keeps several callouts of one node readable at 390 px. Tests: `review-tree-callouts.test.ts`, both.

## SHOULD

### S1. During `rows` a callout fades with the visible share of its row instead of being clipped with it (9.1, section 15)

**Where.** `frame.ts:72-76` (`clipShare`) and `frame.ts:96` multiply the callout's opacity by the visible fraction of its node's row. No clip is applied to the callout or its pointer.

**Failing case.** `tree-refund-files` step 3 at t = 400. Section 15 says "Its callout follows its row and is clipped with it, so its lower half shows too". Instead "Runs once, on deploy" is drawn whole at 50 % opacity, beside a row whose upper half is clipped away (`07-callout-faded-not-clipped-rows-t400.png`). The builder's test "a callout follows the row of its node, and is clipped with it" (`tree-actions.test.ts:196`) checks the opacity, not a clip.

**Fix expected.** This follows from B3 (a): once the template places its callouts, clip each one at the same edge as its row. Under B3 (b), section 9.1 should say the callout fades with the share of its row instead.

### S2. With reduced motion, moved rows fade out and back in rather than cross-fade (9.2)

**Where.** `places.ts:39-43`: a row whose R changes is drawn at its old place with opacity 1 − 2p, then at its new place with 2p − 1. At t = 100 ms of the 200 ms fade, every moved row is invisible. 9.2 says "`rows` is a cross-fade over 200 ms at its start from the rows of step N−1 to those of step N". The builder flagged this, and `tree-actions.test.ts:210` pins the fade out and in.

**Failing case.** `tree-refund-files` step 5 with reduced motion: at 100 ms the rows from `api` to `refunds.test.ts` all blink out together.

**Fix expected.** Either draw a moved row twice during the fade, at the old place with 1 − u and at the new place with u, as the runtime's camera cross-fade clones the content (`runtime/viz.ts:769-779`); or the orchestrator amends 9.2 to the fade out and in. I prefer the first, since a blink of the whole lower list is the kind of motion reduced motion is meant to avoid.

### S3. A connector runs under its own child's badge (8.2, "Connectors … cross no body, callout slot, badge or label")

**Where.**
- `layout.ts:321` skips `${box.id}:pill`, the child's own badge, in the clash check.
- `layout.ts:201-209` (`attachX`) moves the attach point aside only when the body's centre lies under the pill. That does not stop a shallow line coming in from the side.

**Failing case.** `tree-orders-call-tree`, every step from 0 on. The connectors to `listOrders()` (pill "40 ms") and `loadCustomer()` (pill "×50") pass under their own pills: 2 of the 5 connectors with a badge, computed from the layout (`08-connector-under-own-badge-4x.png`). They come in at a slope of 31 px over 300 to 500 px. In the same picture the line to `listOrders()` passes just above the busy dots of `loadCustomer()`.

**Fix expected.** Count the child's own pill in the clash check, and attach the connector left of the pill whenever the line would otherwise meet it. A contract sentence would help, because the gap between depths is only 2.4. It could say that a connector reaches the child's top edge no flatter than some slope, which would also shorten the 500 px near-horizontal fans of this example (N4).

### S4. In a narrow container the text is far too small to read (SPEC 13, "The picture is often shown in less room than 1280 by 720")

**Where.**
- The layout ignores the container's shape (`layout.ts:342-344`).
- The `list` look keeps its 28-character margin, 200 world px, which is 28 % of the width of `tree-refund-files`. The HUD draws the bubble at screen size outside the margin anyway.

**Failing cases** (smallest label at the end of a step, Chromium):

| Example | 1280 by 720 | 640 by 720 | 390 by 700 | 390 by 300 |
|---|---|---|---|---|
| `tree-refund-files` | 17.6 px | 10.1 px | **5.7 px** | **5.7 px** |
| `tree-orders-call-tree` | 13.4 px | 6.3 px | **3.5 px** | **3.5 px** |

(`09-list-5.7px-390x700.png`, `10-tree-3.5px-390x700.png`.)

**Fix expected.** A contract sentence first, as for the chart's S4 in V5. In a container taller than wide:
- the `list` look drops the world margin, since the bubble is drawn at screen size anyway;
- the `tree` look may stack the children of a node with more than about three children in two rows.

The size budget itself stays at 1280 by 720.

## NIT

- **N1. Step numbers in validation messages differ across the library.**
  - `tree`, `chart` and `states` count from 0, as SPEC 3.1 does. `graph-walk` (`check.ts:22`) and `anatomy` (`check.ts:265`) count from 1.
  - The tree is right by 3.1 and by its own section 14. SPEC 3.1 could say in one sentence that issue messages count from 0 too.
- **N2. Two sentences of section 8.3 are false.**
  - "Within the recommended 30 nodes the list is at most 60 tall": with SPEC 3.9's 6.0 of padding, 28 rows give 62.0, and with a step title 26 rows give 60.9. A list of 28 to 30 nodes within every recommended limit, none of them folded, always gets the size warning.
  - "Within the recommended limits … the widest depth stays under 110": five 20-character nodes of one depth with three of them carrying a slot are estimated 122.6 wide.
  - The builder's test "the list is at most 60 tall within the recommended 30 nodes" (`tree-layout.test.ts:105`) checks a scene of 9 nodes.
  - Both sentences should state their real bounds: 27 rows, or 25 with a step title; and 5 nodes of one depth with at most one slot.
- **N3. The world margin of the `list` look is not where the callout is drawn.**
  - `layout.ts:171` keeps `28 × 0.55 × 13 = 200` world px. The HUD's bubble is 205 to 239 screen px wide whatever the zoom: 1.0 to 1.2 times the margin at 1280 by 720, and 2.7 times at 390 by 700.
  - This is part of B3's decision; listed so that it is not lost if B3 takes (a).
- **N4. The call-tree example draws connectors 500 px long and 31 px high.**
  - The hidden `loadCustomers()` subtree, and the slots for steps 1, 2 and 5, keep their places from step −1, as 8.3 says, so `toJSON()` stands 530 px right of its parent.
  - Contract-conform, but against SPEC 13 "Lines are short".
  - In the example, one callout fewer or a sublabel on `toJSON()` would not change it; the slope rule of S3 would.

## Whole suite with the review tests

`npx vitest run --maxWorkers=2`: 124 files and 3088 tests.

- **Second run:** 5 fail, all of them my findings above (B1 1, B2 2, B3 2). Every test of the builder passes.
- **First run:** 6 failed, with one unhandled `[vitest-worker]: Timeout calling "onTaskUpdate"` under load. The sixth failure did not come back in the second run, so it is not a fault of this delivery.
