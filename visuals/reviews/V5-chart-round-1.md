# V5: the chart template, review round 1

Reviewed: commit `7f5f58e` ("visuals: chart template"), on `f746d8d`. Checked against `visuals/spec/chart.md` and `visuals/SPEC.md` (3, 3.9, 3.10, 10 to 13), as `visuals/PLAN.md` section 3 rule 3 asks: one round, code and picture together. Date: 2026-11-30.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 4 (B1 to B4) |
| SHOULD | 4 (S1 to S4). S2 and S4 need a sentence in the contract first |
| NIT | 5 (N1 to N5) |

The four blocking faults:

1. **B1.** The size estimate is not a safe bound. A scene within the recommended limits that gets no warning is drawn at 9.5 px in 1280 by 720.
2. **B2.** A camera on parts of a vertical plot cuts the tick labels at the left edge. In `chart-ci-duration` step 5, the top of the axis reads "0 min" instead of "20 min".
3. **B3.** The step title lies over the tiles when the camera names parts of the plot. In `chart-ci-duration` step 5 it is drawn on the tile labels at 640, 390 by 700 and 390 by 300.
4. **B4.** The ghost of a bar that shrinks runs through that bar's own label row. In the last step of `chart-api-latency`, the line crosses the struck "260".

The base is sound:

- Validation covers every row of section 13, with paths and hints.
- The state is right at every step.
- Actions and `minMs` follow section 15.
- Frames are continuous from step to step (my test below).
- The selection texts follow section 9 word for word.
- The six edge visuals I built all pass `validateVisual`, and mount and play without an error.

## What was run

- **Build.** `npm ci` and `npm run build`: `tsc` is clean and the build passes. The build changes `catalog.json` (N2) and `dist/visuals.js`, neither of which the commit carries. `eslint` and `tsc` are clean on my tests too.
- **Whole suite** (`npx vitest run --maxWorkers=2`):
  - before my tests: 70 files, 2150 tests, all pass;
  - with them: see the end of this file.
- **My tests.** 54 tests in three files. **20 fail**, and each failure is a finding:
  - `test/review-chart-budget.test.ts`: 14 tests, 8 fail, all B1.
  - `test/review-chart-picture.test.ts`: 15 tests, 12 fail: B2 (2), B3 (4), B4 (2) and S1 (4).
  - `test/review-chart-logic.test.ts`: 25 tests, all pass. They cover the continuity of frames across every step of the three examples, six edge scenes mounted and played in both motions with no error, and the brightness of the sum label.
- **Screenshots.** Chromium, headless, with DejaVu fonts.
  - `npx tsx scripts/shots.ts chart`: the three examples, every step at 25, 50, 75 % and the end, light and dark, at 1280 by 720; 390 by 700 and 390 by 300 in light. 182 shots.
  - My own shots: dark at 390 by 700, crops at 2 to 3× of the ghost, the axis, the leader and selection rings, and cameras on single values at three sizes.
  - A probe that measures every drawn text: the overlap with the title, text cut by the edge, and the effective size.
  - The shots that matter are in `visuals/reviews/V5-chart-round-1/`.

## BLOCKING

### B1. The size estimate is not a safe bound (SPEC 3.9, SPEC 13 "Readable at a glance")

**Where.**
- `src/templates/chart/budget.ts:159-173` (`chartSizeInLabels`) and `:195` (`estimateChartSize`): no padding of the runtime and no step title.
- `budget.ts:148` (vertical category) against `layout.ts:281` and `layout.ts:360`. The layout adds `BOX.gap` twice per slot: once between the label and the pill, and once after the row. Its measured pill (`layout.ts:74`) is wider than the 4.5 that section 7 counts.

**Failing cases.** Each scene gets no size warning. I computed the drawn size as the runtime fits the picture (bounds, 36 px each side, title inset, 1.35 cap), and Chromium agrees.

| Scene | Section 7 estimate | Drawn label |
|---|---|---|
| Vertical bars, 7 categories, before and after with `delta`, 3-digit numbers | 103.8 wide | **9.4 px** (Chromium: values 9.47 px, category labels 9.87 px) |
| The same with 6 categories | under 110 | 10.2 px |
| Horizontal bars, 8 categories side by side, a row of four tiles (sublabel, `before`) | 56.6 tall | 10.6 px; **10.1 px** with a step title (Chromium: 10.08) |
| The same with 7 categories and a step title | under 60 | 10.9 px |

Two separate faults:

- **Padding and title (the builder's flag).** By the orchestrator's ruling, SPEC 3.9 wins. The estimate must add 6.2 in width, and in height 6.0 plus the step title: 0, 2.9 or 4.5, as `code.md` section 7 counts them. The horizontal case is this fault alone: its layout is 731 px tall, which matches the 56.6 of section 7.
- **The layout is wider than section 7 says for vertical bars side by side.** The 7-category scene is 103.8 by section 7 but 1550 px = 119 label sizes as laid out. Section 7 counts each slot as 0.55 × V + g + p = 6.15. The layout gives it the label, the pill (62 px, 4.8 L) and two gaps of 6 px, about 7.4 L. The layout and the estimate must agree: either the estimate counts the two gaps and the pill's padding, with constants written into section 7, or the layout drops them.

**What the recommended limits must become** under the ruling, using section 7's own constants plus 6.2, 6.0 and 2.9. These are for a tile row with sublabels and `before`, and a step title; worked out in the comments of `review-chart-budget.test.ts`.

- **Horizontal bars, two series side by side.** The height is 30.3 + 4.4 × n, so n ≤ 6 categories. Without a title, 7; without tiles, 9. With three series side by side, 4. Stacked bars and a single series keep 8.
- **Vertical bars and lines.**
  - The height is 59.0, and 61.6 with a callout on a value. A tile row, a value callout and a step title therefore never fit, whatever the plot holds.
  - The plot area's minimum must drop from 30 to 27 label sizes tall, which gives 58.6. The alternative is to say that these three do not go together.
- **Vertical bars, before and after with `delta`.**
  - 7 categories by section 7's slot. With the layout's real slot, 5 or 6.
  - The guidance's "horizontal when more than 6 categories" should then read "more than 5 with `delta`".
- **The closing sentence of section 7** ("Within the recommended limits … the plot area keeps its size") holds only after these changes. Otherwise it must go.

**Fix expected.** Add the padding and the title in `estimateChartSize`. Make the layout's vertical slot equal to the estimate's. Once the orchestrator has settled the contract numbers, `review-chart-budget.test.ts` passes unchanged.

### B2. A camera on parts of a vertical plot cuts the tick labels at the edge, and the axis lies (SPEC 13 "The camera directs attention"; the axis is never dimmed, section 4)

**Where.**
- `src/templates/chart/view.ts:213-250` (`regionOf`): a category is its band and label cell, a threshold its line and label, a value its bar and row. None of them reaches the tick column left of `plot.area.x`.
- `view.ts:259-269` (`bounds`) adds only `CAMERA_ROOM` = 8 (`view.ts:18`).

**Failing case.** `chart-ci-duration` step 5, `camera: ["b315", "b316", "b317", "budget"]`.
- In 1280 by 720, the top tick "20 min" is cut at x = −9 and reads **"0 min"** (`03-tick-reads-0-min-1280x720.png`).
- The plot's title is cut too ("eline runs on main"), and so are the legend and the tiles.
- In 640 by 720 the same tick is cut.

A tick is not a named object, but a cut tick that reads as another number makes the picture false.

**Fix expected.** On a plot, a region that covers any part of the plot area also covers the value axis's labels: the tick column on the left of vertical bars and lines, the tick row under horizontal bars. Then no tick is ever half in view. Test: `review-chart-picture.test.ts`, "B2".

### B3. The step title lies over the tiles (SPEC 13 "Text is never cut, never overlaps": "The step title lies on clear ground: at the end of every step, in a container of any size, no text of the picture is under it")

**Where.**
- `view.ts:259-269`: a camera list fits only the named plot parts, and the tile row above them stays in view.
- `src/runtime/viz.ts:638-644`: the runtime keeps a top inset for the title band but does not keep the picture out of it.

The builder flagged this.

**Failing case.** `chart-ci-duration` step 5 ("A slow run, still in budget"), the example's last step:
- **390 by 700:** the title is drawn over "Median pipeline" and "Flaky reruns per day" (`04-title-over-tiles-390x700-dark.png`).
- **390 by 300:** it is over the same tile labels.
- **640 by 720:** it is over "from 16.2 min", "−55 %" and "from 6".
- **1280 by 720:** it runs along the tiles' bottom edge, through their bodies. With the node measure, it lies over the plot's title.

**Fix expected.** The orchestrator decides where:
- either the runtime keeps every picture out of the title band at a step with a title, for example by clipping the world below the inset;
- or the chart's `bounds` widens an ids region upward to take in the whole tile row whenever part of a tile would otherwise be in view.

The example should not depend on the fix to look right. Test: `review-chart-picture.test.ts`, "B3", at four sizes.

### B4. The ghost of a shrinking bar runs through the bar's own label row (section 12 "Ghost", "Struck old number"; SPEC 13 "Text is never cut, never overlaps")

**Where.**
- `src/templates/chart/values.ts:94-111` (`GhostView.bar`) draws the 2 px line across the slot at the old number, and fills the old part faintly.
- `values.ts:304-324` (`rowOf`) puts the row (glyphs, struck old number, label, pill) beyond the *new* end, in the same band: on the slot's centre line for horizontal bars, just above the end for vertical ones.

So whenever a bar shrinks by less than the length of its row, the ghost line crosses the row.

**Failing cases.**
- **`chart-api-latency` step 5**, the example's last step and the state a viewer stays on. `new.search` goes from 260 to 180.
  - The ghost line at 260 (x = 282) crosses the struck "260", between the "2" and the "6", in both themes (`01-…light.png`, `02-…dark.png`).
  - The ✓ glyph and the struck number sit on the ghost's faint fill.
  - The row runs from x = 255.6 to 393.4.
- **Vertical bars.** A bar that goes from 120 to 100 puts the ghost line at y = 546.4, inside its row (529.8 to 547.8).

**Fix expected.** This needs a sentence in the contract first, because section 8.2 makes the label ride with the end. Either:
- (a) while a value shows the ghost of a larger old number, its row stands beyond the ghost: it rides with the end only while the bar grows, and stays beyond the old end when it shrinks; or
- (b) the ghost line stops short of the row, and the row's texts get the paper halo that section 12 gives every glyph over a fill.

I prefer (a): the struck old number then stands next to the ghost that marks it. Test: `review-chart-picture.test.ts`, "B4".

## SHOULD

### S1. The geometry the view gives the runtime leaves out the step's struck numbers and the labels of changed points

**Where.**
- `view.ts:165-173` (`settled`) uses `settledChartFrame(…, momentary = false)`.
- There, `frame.ts:404` sets `amount = 0`, so `struckOf` returns nothing, and `frame.ts:440` sets the label of a changed point to opacity 0.
- `bounds` (`view.ts:261`), `obstacles` (`:307`), the fallbacks of `anchor` (`:291-292`) and `shapes` (`:436`) therefore all see step N without its own changed looks, though they stay drawn until the step ends (section 5).

**Failing cases.**
- **`chart-api-latency` step 4:**
  - no obstacle covers the row "180̶ 260 −82 %" of `new.search`, so a callout or note can be placed over the struck number;
  - a camera on `["new.search"]` fits a row about 28 px shorter than the drawn one: the width of the struck "180" and its gap.
- **`chart-ci-duration` step 5:**
  - a camera on `["total.b316"]` leaves out the label "7.6̶ 9.5" above the point;
  - no obstacle covers that label.

The 1.35 zoom cap and the 36 px padding hide the camera part in the examples. At 390 by 300 the pill of `new.search` ends 9 px from the edge.

**Fix expected.** `settled(step)` for step ≥ 0 is the frame at the end of the run, or a settled frame that keeps the current step's pieces at full opacity and drops only the leaving ones. Test: `review-chart-picture.test.ts`, "S1".

### S2. Callouts are not where section 3 puts them, and on a segment the leader can cross the sum label

**Where.**
- `view.ts:289-293`: `anchor` gives the runtime a rect: the bar with its row, or a segment's own rect.
- `runtime/viz.ts:807-811` places the bubble from that rect and the obstacles alone.
- The layout keeps 16.6 label sizes beyond the rows for callouts (`layout.ts:335`, `:356`; `budget.ts:137`), but nothing makes the runtime use that room.

**Failing cases.**
- **`chart-api-latency` step 1.** The callout on `old.search` stands above the middle of the 1450 bar, not beyond its label (`08-callout-above-bar-1280x720.png`).
- **`chart-ci-stages` step 4.** The callout on the segment `install.after` stands left of the bar, with a horizontal pointer. Section 3 wants it beyond the sum label, with the pointer along the side of the bar. The builder flagged this.
- **The same step at 390 by 300.** The leader runs straight down through the sum label "9.2̶ 10.7" and the upper segment (`05-segment-leader-through-sum-390x300.png`). SPEC 13 says leaders cross no text.

**Fix expected.** A contract decision first. Either:
- the core takes a preferred side, or an anchor point and a leader route, from a template, and the chart passes them as section 3 says; or
- chart.md section 3 says callouts are placed as SPEC 13 says, and the reserved margin leaves the layout and the estimate.

At the least, the anchor of a segment should be a rect that the leader can reach without crossing the sum label: the side of the bar from the segment up to the sum.

### S3. Selection, hover, keyboard focus and pointing inside a bar have no paper halo (section 12: "Every stroke and glyph drawn over a fill (…, selection, hover, keyboard focus and pointing) has a 1.5 px halo in the paper tone")

**Where.** `view.ts:439` gives bars and segments the core's `inset` form, which draws rings without a halo. The builder flagged this.

**Failing case.**
- **Dark theme:** the accent brackets inside the accent bar `new.list` are a light violet on a dark violet fill, with poor contrast (`06-selection-in-accent-bar-dark.png`).
- **Light theme:** they read, but only just.

**Fix expected.** A halo for the inset form when it is drawn over a fill: an option of the core's sign drawing, or the chart's own halo path under the core's ring.

### S4. In a narrow container the text is far too small to read

**Where.**
- `layout.ts:336-339`: horizontal bars keep the 50-label plot area whatever the container's shape.
- `layout.ts:422`: three tiles in a row in a portrait container. Vertical plots keep their minimum category width.

The builder flagged this.

**Failing cases** (smallest text of the picture at `"all"`):

| Example | 390 by 700 | 390 by 300 | 640 by 720 |
|---|---|---|---|
| `chart-api-latency` | 3.1 px | 3.1 px | 5.5 px |
| `chart-ci-duration` | 6.2 px | 3.4 px | 10.8 px |
| `chart-ci-stages` | 8.7 px | 3.4 px | 10.8 px |

The player's 390-px width is a real target (SPEC 13: "The picture is often shown in less room than 1280 by 720").

**Fix expected.** A contract sentence first: in a container taller than wide, the plot area of horizontal bars may be narrower, down to about 24 label sizes, and grow in height instead, with the tiles two in a row. Then the layout follows. The size budget itself stays at 1280 by 720.

## NIT

- **N1. Numbers slide sideways with no change at their step** (SPEC 13 "Calm by default").
  - Where: `parts.ts:93-97` (`StruckRow.width` multiplies by opacity), used at `parts.ts:305-307` for the tile and at `values.ts:290` and `:310` for bars and points.
  - Failing case: `chart-ci-duration` step 5, with the camera held still to isolate it. The tile's "7.3" moves 51 px left over the first 300 ms, as the struck "7.5" of step 4 leaves, though step 5 does not touch the tile. A bar's row does the same.
  - Some motion is inherent, since the struck number stands before the new one. A contract sentence could keep the new number's place for the step and let only the struck number fade.
- **N2. `catalog.json` is not in the commit.** A fresh build adds the chart entry; the table template committed its entry (`8ac61f5`).
- **N3. The tile's change pill draws an arrow without `better`.**
  - Where: `parts.ts:163-165`.
  - Section 12 ("Without `better`, or with no change, a middle-tone outline and no arrow") and section 10 ("Otherwise the arrow and the pill follow the sign") disagree. The code follows section 10 and the `delta` pill.
  - The orchestrator should settle one reading.
- **N4. Negative values have two minus signs.**
  - Bar labels, struck numbers and selection text use `numberText`, which writes "-5" with a hyphen (`frame.ts:221`, `select.ts:93`). Ticks and pills write "−5" with U+2212 (section 10).
  - One picture then shows both. Either is allowed by 3.10 point 8, but section 10 could say U+2212 for every negative number the template draws.
- **N5. The range error has the wrong reason when no value has a number.**
  - Where: `check.ts:169-172`.
  - A plot whose values are all `null` and that has no thresholds gets "All values and thresholds are 0, so the axis has no range." There are no numbers at all.
  - Fix: a second message, such as "No value or threshold has a number, so the axis has no range."

## The `lead` field in `src/core/selection.ts` (asked)

Sound, and kept.

- **What it does.** It adds sentences to the first line of an item, after the headline and before the status, badge, mark and focus sentences (`selection.ts:77`, `:324`). Section 9 asks for exactly this ("the first line goes on, before the status …").
- **Why the existing fields don't do it.**
  - `where` would join the numbers into the headline with commas.
  - `sentences` and `after` start indented lines.
- **Effect on other templates.** It is optional and defaults to nothing, so none of them changes: the whole suite passes without change.
- **One remark.** It should be listed with the other core changes of this delivery in `STATUS.md` when the stage is accepted.

## Whole suite with the review tests

`npx vitest run --maxWorkers=2`: 73 files and 2204 tests; 21 fail.

- **20 are my findings above.**
- **The 21st is a timeout under load.** `test/review-table-picture.test.ts` ("limits-stacked") ran past its 5000 ms. It passed in the run before my tests, and passes again alone (10 of 10). It is not a fault of this delivery.

Every test of the builder passes.
