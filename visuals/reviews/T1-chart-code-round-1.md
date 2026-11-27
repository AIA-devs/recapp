# Review: templates `chart` and `code`, round 1

Reviewer: independent. I did not write either file. I read `visuals/SPEC.md` 0.7 in full, `visuals/reviews/V0-round-3.md` and `V0-round-4.md`, `visuals/spec/chart.md`, `visuals/spec/code.md`, the four examples `visuals/examples/chart-*.json` and `code-*.json`, and the opening of `visuals/spec/timeline.md` for comparison.

Step indexes start at 0, as in `steps[3]`. "3.8", "section 10" and so on mean sections of SPEC 0.7. "§5" means a section of the template file under review. Times are in milliseconds.

Tools, both temporary, in the session scratchpad:

- `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/acdb49b7-fa59-4bcc-b61c-b45dd0d1895f/scratchpad/t1check.py` checks a scene and, with `--actions`, prints the action list and `minMs` of every step, computed from 3.8 and the two template files.
- `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/acdb49b7-fa59-4bcc-b61c-b45dd0d1895f/scratchpad/t1mut.py` runs 37 seeded faults against the checker.

Trial scenes: `visuals/reviews/T1-trial-chart.json` and `visuals/reviews/T1-trial-code.json`.

---

# Part A: `chart`

## A.1 Conformance to SPEC 0.7

| 3.10 point | What it requires | Where chart.md states it | Gap |
|---|---|---|---|
| 1 Object types | fields; `label` required, optional or absent, and the label of an object that has none; `hidden`, `show`, `hide`; patch keys; Tab order; item type, extra fields, relations | §2, §3, §4, §9 | Which mark a value is drawn with is not given (A4). Text patterns of plot, category and series are missing (A10) |
| 2 Lines | each type that is a line | not stated | None in this template. A threshold is drawn like a line but has no ends. Say so (A9) |
| 3 Containers | the containers | §6 | The plot does not hold the values, so `focus` on the plot dims every bar (A4) |
| 4 Step fields | kind, initial value, a jump, place in the order | §5 | Complete |
| 5 Never dimmed | list | §4, "Focus" | The sentence contradicts itself (A11) |
| 6 Action kinds | id, source, targets, duration, start, place in the order | §8.1 | Complete for the list. What the action draws is open where a value also appears, and for points (A2, A7) |
| 7 Movers | each mover and its place at step −1 | not stated | None. Say so (A9) |
| 8 Numbers as text | rounding and format of every computed number | only in §13 request 5, which 3.10 answers | Blocking (A1) |
| 9 References | any narrowing | §6 | No narrowing. Complete |
| 10 Selection text | patterns for every item type | §9, partly | A10 |
| 11 Limits | recommended and hard | §10 | Complete |
| 12 Validation errors | each with a hint | §12 | Three rows have no hint (A12) |

**Text that contradicts a common rule or asks for what 3.10 settles.**

| Where | Text now | Replace with |
|---|---|---|
| line 3 | "Contract section for `visuals/SPEC.md` version 0.5. It extends the common rules of SPEC section 3 and does not change them." | "Template file for `visuals/SPEC.md` version 0.7. It extends the common rules only in the ways SPEC 3.10 allows, and states each one." |
| §5 | "`values` is applied in the place of `apply` in the order of 3.3." | "`values` is applied where `apply` and `at` are, before `open`, `show`, `hide`, `set`, `mark` and `camera` (3.10 point 4)." |
| §11, row "Bar or segment" | "A body with the fill of its series." | "Not a body in the sense of section 13: a bar has its own places for the facts, given in this row." The row then moves the status glyph to the midpoint, which a body never does. Without this sentence a builder who reads section 13 puts it on the top-left corner |
| §13, request 5 | "This file draws numbers as JavaScript's `String(n)` writes them" | Delete. 3.10 point 8 now governs, and it differs from `String(n)` for 1e21 (`"1e+21"`) and 1e-7 (`"1e-7"`). The percent rule moves into the body (A1) |
| §13, requests 1 to 6 | the whole section | Delete, and put the 3.10 statement of A9 in its place |

**The six requests of §13.**

| Request | Settled by | What to do |
|---|---|---|
| 1 Lasting fields and their order | 3.10 point 4 | Delete; §5 cites point 4 |
| 2 Order of kinds | 3.10 point 6 | Delete; §8.1 already says it |
| 3 `appear` carries the parts of a container | 3.10 point 3 | Delete |
| 4 `set` keys closed; a template field instead | 3.10 point 4, last sentence | Delete |
| 5 Number text | 3.10 point 8 | Delete; the template's own rounding goes into the body (A1) |
| 6 Lists closed over four templates | 3.10 opening paragraph and point 1 | Delete |

**What 3.10 does not settle.** These are new requests to the visuals orchestrator. Chart needs all four. Code needs (d).

- **(a) Visibility through a template field.** A value is drawn only while it has a number (§6). In 3.5 visibility comes from `hidden`, containers, ends and the sequence cursor, and no point of 3.10 lets a template add a source of visibility. Proposed sentence for 3.10 point 1: "A template may make an object type visible only while one of its lasting fields gives the object a value. The template then says which of its actions carries the object in and out, and the object has no `appear` or `disappear`."
- **(b) Looks that last one step.** The ghost and the struck old number belong to step N only, and §8.2 makes them leave over 300 ms. 3.10 has no item for such a look. SPEC section 8 has the same look for the old value of an updated cell, and never says when it leaves. Proposed for 3.10 point 4: "A template may give an object a look that lasts one step and is found by comparing step N with step N−1, like the old value of an updated cell (section 8). Such a look leaves as the momentary fields do (3.8, What leaves)." Section 8 then needs: "The struck old value leaves as a momentary field does."
- **(c) How `appear` and `disappear` draw.** Chart grows bars from the baseline instead of fading them. 3.8 never says that `appear` is a fade, but every other template reads it so. Proposed for 3.10 point 6: "A template may say how its objects are drawn during their `appear` and `disappear`. Their start and duration stay those of 3.8."
- **(d) Places of facts on new object types.** The last paragraph of 3.10 forbids changing "the place each fact has on an object". Yet a bar, a segment, a code row and a block bar must get places, and chart puts the status glyph of a bar at its midpoint. Proposed replacement of the end of that paragraph: "…not the four colours, and not the place each fact has on the object types of section 13. For each object type it adds, a template gives one place for each fact."

Also found, in SPEC and not in this file: focus rule 2 does not chain. So `focus: ["orders"]` on a table keeps its rows and columns bright and dims every cell, because the container of a cell is its row and its column, not the table. Chart has the same problem with the plot (A4).

## A.2 Time

I computed every step of both examples by hand from 3.8 and §8, and again with `t1check.py --actions`. The four steps that §14 works out agree with it, action for action and in the same order:

| Step | Actions (id, targets, start, duration) | `minMs` |
|---|---|---|
| `chart-api-latency.json` steps[2] | `appear:new` (new, 0, 800); `set:old.list` (old.list, 0, 800); `set:old.search` (old.search, 0, 800); `focus` (new, list, 0, 800); `title` (—, 0, 300) | 800 |
| `chart-api-latency.json` steps[4] | `camera` (search, slo, 0, 800); `focus` (—, 800, 800); `callout:0` (new.search, 800, 300); `value:new.search` (new.search, 800, 800); `value:p95` (p95, 800, 800) | 1600 |
| `chart-ci-duration.json` steps[4] | `focus` (b317, median, 0, 800); `value:total.b317` (0, 800); `value:tests.b317` (0, 800); `value:median` (0, 800) | 800 |
| `chart-ci-duration.json` steps[5] | `camera` (b315, b316, b317, budget, 0, 800); `set:total.b316` (800, 800); `focus` (—, 800, 800); `callout:0` (total.b316, 800, 300); `title` (800, 300); `value:total.b316` (800, 800) | 1600 |

**Differences from §14: none.** The axes of §14 are right as well: 0 to 1600 with d = 200, and 0 to 20 with d = 5.

**Places without a single answer:**

- `chart-api-latency.json` steps[4]: the 260 bar is drawn over the ghost of 180, so the ghost cannot be seen (A5). Whether the label "260" rides with the end of the bar is open (A7), and so is what the camera fits for `search` (A8).
- `chart-ci-duration.json` steps[4]: how the points `total.b317` and `tests.b317` come in. They may climb from the baseline or fade in at 7.1 and 3.4 (A2).
- `chart-ci-duration.json` steps[5]: the ghost is "the old line of every series with a changed value", and the spec does not say whether that includes the points of the series that did not change.

**Frame facts: `chart-api-latency.json`, `seek(4, 1200)`.**

- Previous step. The focus of steps[3] on the three tiles is ending. The `focus` action runs from 800 to 1600 and is at u = 0.5. Fades are linear, so everything that was dimmed is at 35 % + 0.5 × 65 % = 67.5 %: the plot frame and label, the four category labels, both legend entries, all eight bars and the threshold. The three tiles are at 100 %. Axis lines and tick labels are at 100 % throughout.
- Camera. It finished at 800 and fits `search` and `slo`. **Not decided:** whether the region of `search` includes the bar `old.search` at 1450 (A8).
- Callout. "Cold cache after a deploy" faded in from 800 to 1100 and is fully drawn at the end of `new.search`.
- `value:new.search`. It is at u = 0.5 and e(0.5) = 0.5, so the bar end is at 180 + 0.5 × 80 = 220 ms on the axis from 0 to 1600. The ghost of 180 and the struck "180" faded in from 800 to 1100. By the letter the ghost sits behind the bar and is fully covered (A5). **Not decided:** whether the label shows "260" at 220 ms, "260" at 260 ms, or a cross-fade (A7).
- `value:p95`. The tile's number is half-way through its cross-fade from "210" to "230". The struck "210" is fully drawn. The change pill is half-way through its cross-fade from "−74 %" to "−72 %", since 100 × (230 − 820) / 820 = −71.95. The rounding comes from §13 request 5 (A1).

## A.3 Mechanical check

`t1check.py` checks the following:

- unknown and missing fields on scenes, tiles, the plot, categories, series, thresholds, steps, callouts and `ref` entries;
- the id pattern, unique ids, and derived value ids;
- `better` only with `before`; `stacked` and `horizontal` only on bar plots; series value keys that name no category; one series per role;
- the template's step fields: `values` keys that name only values and tiles, finite numbers or `null`, and a warning for an entry that changes nothing;
- the lasting fields in the order 3.3 and 3.10 point 4 give: `values`, then `show`, `hide`, `set`, `mark`, `camera`;
- the targets of `show` and `hide` by type, the same id in both, `show` of an object that is not hidden, and `show` while the container is hidden;
- patch keys by type and the statuses a value accepts;
- the visibility of what `focus`, `pulse`, `callout` and `camera` name, after the lasting fields, by §6, including a value without a number;
- numbers below 0 on a stacked plot, and the stacked-gap warning;
- every hard and recommended limit of 3.9 and §10.

I tested it with 18 seeded chart faults. It catches each one. Among them: an unknown tile field, four series, two series with one role, `stacked` on a line plot, a `values` key with no value, focus on a value without a number, `busy` on a value, a badge on a category, `show` on a value, a negative number on a stacked plot, a callout on a hidden series, `show` while the plot is hidden, a unit of 13 characters, and the stacked-gap warning.

**Result: no violations and no warnings in `chart-api-latency.json`, `chart-ci-duration.json` or `T1-trial-chart.json`.**

The checker does not see these, which are findings about the files:

| File | Where | What |
|---|---|---|
| `chart-api-latency.json` | steps[0] to steps[2] | All three tiles are hidden, and `"all"` fits hidden objects (3.4). So for half the scene there is an empty row of tile places above the plot (A13) |
| `chart-api-latency.json` | `plot.series[1]`, `change: "added"` | Either the four bars of `new` are outlined in accent or only the legend entry is (A4) |
| `chart-api-latency.json` | steps[4] | The ghost cannot be seen (A5) |
| `chart-ci-duration.json` | steps[0] to steps[2] | The same empty tile row (A13) |
| `chart-ci-duration.json` | steps[4] | Points that get a number (A2) |

## A.4 Trial: a model writing a chart scene

I wrote `T1-trial-chart.json` using only SPEC.md and chart.md. It passes the checker. These are the moments where I had to guess:

1. **Tiles, plot or both.** p50 and p95 can be tiles with `before`, two series of a plot, or both. The example puts p95 in both, and nothing says whether one fact in two places is wanted. I chose the plot for latency, and tiles for the hit rate and memory, because one plot has one unit.
2. **The hit rate has no "before".** There was no cache before the change. I left `before` out. Whether "0 %" would be the expected `before` is not said.
3. **Number and unit.** Is it "82 %" or "82%", "40 ms" or "40ms"? The text pattern shows "210 ms", but §11 says only "with the unit after it" (A1).
4. **The empty tile row.** The tiles are hidden until steps[4], so I put `camera: ["latency"]` on steps[0] to keep the empty tile row out of view. What the camera fits for the plot is not given (A8).
5. **`better: "lower"` on memory** makes the pill say "a regression". That is the point of the story, but I could not tell whether the template means `better` for a cost the work accepted on purpose.
6. **A mark and a pill on one tile.** I gave memory `change: "changed"` and was unsure. Its pill already shows the change, so the tile then shows the fact twice.
7. **Two series or `values`.** The file offers both ways to show before and after and says nothing on which to choose. I chose two series, so that "before" stays as bars.
8. **Two causes, one picture.** The subject names two causes, an index and a cache. The template cannot show the share of each without numbers I do not have, so the scene shows only their sum.
9. **Callouts on bars.** A callout on `before.p95` sits "at the end of its bar", where the value label "900" also sits. I could not tell whether they collide.
10. **Vertical or horizontal.** The file gives no guidance. I chose vertical bars for the two short labels.

## A.5 Fit

**What the template does well.** A before and after of a few numbers is very clear as tiles with a "from" line and a change pill. A per-endpoint comparison works well as grouped bars, and a trend over builds as a line. The `values` field with a ghost and a struck old number fits "a day later it was 260" and lets a narrator talk over one picture.

**What is missing for common cases:**

- **The change between the before and the after bar of a category.** The narrator says "fell by 78 %", and the plot leaves the viewer to compare two bar lengths. Tiles give the pill for one number only (A14).
- **Several units.** Latency in ms and memory in MB cannot share a plot. Tiles cover that, which is acceptable.
- **A stacked example.** No example and no test line uses `stacked`, so the gap rule (A6), the sum label (A1) and segment marks are untested.

**What could be cut:**

- **The faint old line of every series.** It is enough to draw the old place and old segments of the changed point (A5).
- **`stacked`.** If the bottom-up rule of A6 is not taken, cut it. Bars side by side cover the before and after stories this product tells.

**States told apart in the defined look:**

| Pair | Told apart? |
|---|---|
| Series fill (which series) and `off` (body without fill) | **No.** Off removes the only sign of the series (A3) |
| Dark fill (ink 65 %) and the ink outline, ink status glyphs and error hatch drawn on it | **No.** Too little contrast (A3) |
| Accent fill and the accent outline of added or changed, the inset selection, the pointing | **Barely.** Accent on accent (A3) |
| Ghost of a value that grew, and the bar | **No.** The ghost is behind the bar (A5) |
| Dimmed dark bar and light bar | Only by the slot. 35 % of a dark fill comes close to the light fill |
| Threshold and a flat series of the dark look on a line plot | Only by the points. Both are solid ink lines (A3) |
| Struck old number and the struck label of a removed value | Yes: the new number stands next to the struck old one |
| Change pill, improvement or regression | Yes: an accent fill against an ink outline, plus the arrow |
| Tile mark, status, badge, focus, selection | Yes: they follow the body rules of section 13 |
| Category or series mark against its selection | Yes: a bar outside the label against an inset ring |

## A.6 The author's doubts

- **A hidden series leaves a gap in a stacked bar.** Recommendation: **do not allow the gap.** A floating segment reads as a range bar. The sum label stands above an empty space, and the height of the bar no longer matches its number. Show the series of a stacked plot from the bottom up, and make a hidden series under a drawn one a validation error. That keeps 3.7, because nothing moves (A6).
- **At most three series, because of four colours.** Recommendation: **keep 3 hard and 2 recommended.** Give a different reason, though: three fills are the most that stay apart from each other and from every outline, glyph and ring. The fills as now specified do not even manage three (A3). A before-and-after story almost never needs a fourth series; split it into two scenes.

## A.7 Findings

Totals: 1 BLOCKING, 9 SHOULD, 4 NIT.

### A1. BLOCKING: the numbers this template computes have no rule in the body (3.10 point 8; §7, §9, §11, §13)

Where: §7 "Tick labels have as many decimals as d needs"; §7 "A stacked bar shows the sum of its drawn values"; §9 `delta` and the tile sentence; §11 "Change pill"; §13 request 5.

What:

- **Three of the four rules have no home.** 3.10 point 8 requires the template to give the rounding and format of every number it computes. Chart computes four: tick labels, stacked sums, the change in percent, and the change when `before` is 0. The percent rule and the rule for `before` = 0 exist only in §13 request 5. 3.10 has answered that request, and the author will delete it. The stacked sum has no rule at all.
- **Stacked sums.** In JavaScript, 0.1 + 0.2 is 0.30000000000000004 and 1.1 + 2.2 is 3.3000000000000003. A builder who follows 3.10 point 8 writes those texts.
- **Tick labels.** Ticks computed as i × d give 3 × 0.1 = 0.30000000000000004. "As many decimals as d needs" reads two ways: fixed decimals on every tick (`0.0, 0.5, 1.0`) or the shortest text per tick (`0, 0.5, 1`).
- **A change that rounds to 0.** 100.4 against 100 gives 0.4 %, which rounds to 0. The text could be "+0 %", "−0 %" or "0 %". The arrow points up by the sign of value − before. §11 then fills the pill as a regression, while the text says no change.
- **The space before the unit.** "35 %" or "35%"?

Proposed wording. Add to §7, after "Tick labels":

> **Numbers as text.** A number the author wrote is shown as 3.10 point 8 says. This template computes four kinds of number and writes them as follows. Between a number and its unit there is always one space: `210 ms`, `82 %`.
>
> - **Tick labels.** Tick i of the value axis is i × d, computed as the integer i times m and then scaled by 10^k. With d = m × 10^k, every tick is written with max(0, −k) decimals: `0.0`, `0.5`, `1.0`. The last tick is followed by a space and the plot's `unit`.
> - **The sum of a stacked bar** is rounded to the largest number of decimals that any of its addends has in its text, then written as 3.10 point 8 says: 0.1 + 0.2 is written `0.3`.
> - **The change in percent** of a tile with `before` other than 0 is p = 100 × (value − before) / |before|, rounded half away from zero to a whole number. It is written with `+` or `−` (U+2212), the digits, a space and `%`: `−74 %`.
> - **The change of a tile with `before` = 0** is value − before, rounded as the sum of a stacked bar is, and written with its sign, a space and the unit when there is one: `+12 ms`.
> - **No change.** When the written change is 0, it is written `0 %` (or `0` and the unit), without a sign. The tile then counts as unchanged: no arrow, a middle-tone pill, and neither "an improvement" nor "a regression". Otherwise the arrow and the pill follow the sign of the written change.

In §11, row "Change pill", replace "by the sign of `value − before`" with "by the sign of the written change (section 7)".

### A2. SHOULD: what a `value` action draws when its value also appears, and for points (§5, §8.1)

Where: §5 "Changed numbers"; §8.1 "What each action draws" and "`appear` and `disappear` in this template".

What:

- **Appear and `values` in one step.** A step shows the series `new` and also has `values: {"new.list": 300}`. The `appear` grows `new.list` from the baseline. The `value` action moves its end "from its place at step N−1", where it was not drawn. By §5 the value has a number at both steps (140 and 300), so it is changed. It then draws a ghost of 140 and a struck "140" while it grows from 0. One build does that, another does not.
- **Points.** §8.1 says that "a bar that gets a number grows from the baseline". For a point it says only that the point "moves to its new height". `chart-ci-duration.json` steps[4] gives `total.b317` and `tests.b317` their first number. At `seek(4, 400)`, the point `total.b317` is either at 3.55 and climbing, with the segment from b316 dragged along, or at 7.1 and half faded in.
- **A line series that appears.** "Its values grow from the baseline … a line series draws itself from its first point to its last". Both at once, or only the drawing? A category that appears on a line plot is not covered either.
- **The plot.** "A tile, the plot and a threshold fade", but the values move with the plot's action. Do they fade with it or grow?

Proposed wording. In §5, replace the first sentence of "Changed numbers" with:

> A value or a tile that is drawn at step N−1 and at step N, with a different number at each, is *changed* at step N.

In §8.1, replace the first two bullets and the paragraph on `appear` with:

> - `value:x` on a value drawn at steps N−1 and N: the end of its bar, or its point, moves from its place at N−1 to its place at N along e(u). The line segments at a point follow it. On a stacked plot, every segment above it in the same bar moves with it.
> - `value:x` on a value drawn at only one of the two steps, because it gets or loses its number while its series and category are drawn: a bar grows from the baseline or shrinks into it along e(u). A point, and the line segments at it, fade in or out linearly at its place.
> - When the series, the category or the plot of a value appears or disappears at step N, the value moves with that action and its `value` action draws nothing.
>
> **`appear` and `disappear` in this template.** When a series, a category or the plot becomes visible, each of its values that has a number grows from the baseline along e(u), if it is a bar, or fades in linearly, if it is a point, together with the line segments between drawn points. Labels, legend entries, frames, tiles and thresholds fade in linearly. Disappearing is the reverse. Values have no `appear` of their own (3.10 point 3).

### A3. SHOULD: the three series looks collide with marks, glyphs and rings (§11)

Where: §11 "Fills", rows "Bar or segment", "Point" and "Threshold".

What:

- **The dark fill.** "Ink mixed 65 % into the paper" is too dark for an ink outline (no mark), for the ink tick and the "cross on an ink disc", and for the error hatch, whose tone is not given. So the claim "light enough for every outline of section 13" fails for the dark look.
- **The accent fill.** The accent outline of `added` and `changed`, the inset accent selection and the pointing halo all sit on an accent fill.
- **Off.** It draws the bar "without fill", but the fill is the only sign of which series a bar belongs to. Two facts share one place.
- **The status glyph** sits "on the bar at its midpoint". A bar of 1 on an axis to 20 is 5 % of the plot, and the glyph does not fit on it.
- **Thresholds.** A threshold is drawn by the edge rules, a solid ink line. On a line plot that looks like a flat series of the dark look.

Proposed wording. Replace the Fills table with:

> | Look | Bar fill | Line and point |
> |---|---|---|
> | dark | ink mixed 45 % into the paper | ink line, square points filled dark |
> | light | middle tone mixed 30 % into the paper | middle-tone line, round points filled light |
> | accent | accent mixed 35 % into the paper | accent line, diamond points filled accent |
>
> Every stroke and glyph drawn over a fill (the mark outline, the hatch of `error`, status and mark glyphs, selection, hover, keyboard focus and pointing) has a 1.5 px halo in the paper tone, so it reads on all three fills. The hatch of `error` is drawn in ink.

In the row "Bar or segment", replace "the status glyph sits on the bar at its midpoint" and "off draws it without fill and its label in the middle tone" with:

> the status glyph sits just beyond the end of the bar, before the value label; on a segment, at its centre. `off` keeps the fill, and draws the slash glyph and the value label in the middle tone

Replace the row "Threshold" with:

> A line across the plot area, 1 px, in the middle tone, without points, with its label at its far end. The mark colours it as section 13 says for edges. Halos run along it for selection and the rest.

Keep the limit of three series (A6 gives the reason).

### A4. SHOULD: what holds a value, and which mark it is drawn with (§6, §4, §11)

Where: §6 "Containers"; §4 "Focus"; §11 "Bar or segment".

What:

- **Focus on the plot.** In §6 the plot holds categories, series and thresholds, and a value is held only by its series and its category. Focus rule 2 does not chain (3.4). So `focus: ["latency"]` keeps the frame, the legend, the category labels and the threshold bright, and dims every bar.
- **Marks.** In `chart-api-latency.json` the series `new` has `change: "added"` and the category `search` has `change: "changed"`. §11 says that a bar's outline "carries the mark", but not whether a value takes the mark of its series or its category, as a cell does in SPEC 8. One build outlines the four bars of `new` in solid accent; another marks only the legend entry. `state.mark` of a value is not given either.

Proposed wording. In §6, replace the first sentence with:

> **Containers:** the plot holds its categories, series, thresholds and values; a category and a series each hold their values.

Add to §4:

> **Which mark a value is drawn with.** A value of a series or a category whose mark is `removed` is drawn `removed`. Any other value is drawn with its own mark only. The marks `added` and `changed` of a series or a category are drawn on its label, not on its values. In the selection payload, a value's `state.mark` is the mark it is drawn with.

### A5. SHOULD: the ghost of a bar that grew is hidden behind the bar (§11; `chart-api-latency.json` steps[4])

Where: §11, row "Ghost".

What: the ghost is "the old size of a changed bar, drawn behind it". When the number grows, as `new.search` does from 180 to 260 in steps[4], the new bar covers the old size completely. The look then shows nothing. The faint old line of every series on a line plot is a lot of drawing for one changed point.

Proposed wording. Replace the row "Ghost" with:

> | Ghost | The old end of a changed bar: a 2 px line across the bar's slot at the old number, in the middle tone, drawn over the bar with a paper halo. When the old number was larger, the part between the new end and the old end is also filled with the middle tone mixed 12 % into the paper, without outline. On a stacked plot the ghost marks the old sum of the whole bar. On a line plot: a hollow point in the middle tone at the old place, and the old segments to its neighbours, 1 px, in the same tone |

### A6. SHOULD: a hidden series in a stacked plot leaves a floating gap (§7, §12)

Where: §7 "Bars, stacked"; §12 "Warnings".

What: a segment that floats above an empty gap reads as a range bar. The sum label stands above the gap, and the height of the bar no longer matches its number. The template allows this with only a warning.

Proposed wording. In §7 "Bars, stacked", replace "A value of a hidden series keeps its place in the stack (3.7), so a gap shows until the series is shown." with:

> The series of a stacked plot are shown from the bottom up: at every step, every series after a hidden series in `series` order is hidden too. A hidden series keeps its place in the stack (3.7), so nothing moves when it is shown.

Move the warning into the error table:

> | A hidden series under a drawn one on a stacked plot | `Series "app" is hidden at step 0, but "db", stacked above it, is drawn.` | `On a stacked plot, series appear from the bottom up. Put "app" after "db" in "series", or show both at the same step.` |

### A7. SHOULD: value labels while the bars move (§7, §8.1)

Where: §7 "Value labels"; §8.1 "What each action draws".

What: a bar's number stands "beyond the end of the bar", and the end moves along e(u). But §8.1 cross-fades the number only on a tile. For `value:new.search` from 800 to 1600 in `chart-api-latency.json` steps[4], the label can ride with the end of the bar or wait at the final place. Its text can show "260" from 800, cross-fade from "180", or count up. The same holds for the sum label of a stacked bar, and for the label of a point, which exists only at a changed step.

Proposed wording. Add to §8.1, "What each action draws":

> - The number label of a bar, and the sum label of a stacked bar, ride with the end of the bar. Their text cross-fades linearly from the old text to the new one over the action and never shows a number between the two. The label of a changed point fades in with its struck old number over the first 300 ms of the action, at the point's place at step N.

### A8. SHOULD: what the camera fits for each object type (§4, §7)

Where: §4, the bullet that lets `camera` name every object; §7.

What: `chart-api-latency.json` steps[4] fits `search` and `slo`, and `chart-ci-duration.json` steps[5] fits three categories and `budget`. The region of a category can be its label alone, or its band across the plot area including `old.search` at 1450. The region of a series can be its legend entry or all its values. Section 13 asks that a camera move "never ends with a named object cut by the edge of the picture", so the region must be defined.

Proposed wording. Add to §7:

> **Regions.** These are the regions `camera`, `fit`, `point` and the selection rectangle use: a tile, its body; the plot, its frame; a category, its label and its band across the plot area, value labels included; a series, its legend entry and its drawn values with their labels; a value, its bar or point with its label; a threshold, its line across the plot area and its label.

### A9. SHOULD: header, requests and the 3.10 items without an entry (line 3, §13)

Where: line 3; §13; §8.2.

What: the file names SPEC 0.5 and asks for six things 3.10 now settles (A.1). It does not say that the template has no lines and no movers, and it relies on four things 3.10 does not settle (A.1 (a) to (d)).

Proposed wording. Line 3 as in A.1. Replace §13 with:

> ## 13. What this file adds under SPEC 3.10
>
> Object types (point 1): sections 2, 3, 4 and 9. Lines (point 2): none. A threshold is drawn like a line but has no ends, and is not a line in the sense of 3.10. Containers (point 3): section 6. Step fields (point 4): `values`, section 5. Never dimmed (point 5): section 4. Action kinds (point 6): `value`, section 8. Movers (point 7): none. Numbers as text (point 8): section 7. References (point 9): no narrowing. Selection text (point 10): section 9. Limits (point 11): section 10. Validation (point 12): section 12.
>
> This file relies on four things that 3.10 does not settle yet, requested from the visuals orchestrator: a value is visible only while it has a number (section 6); the ghost and the struck old number are looks of one step, and leave as momentary fields do (section 8.2); bars grow during `appear` instead of fading (section 8.1); bars, segments and points have their own places for the facts (section 11).

### A10. SHOULD: no text patterns for the plot, a category or a series, and none for relations (§9)

Where: §9 "Text".

What: 3.10 point 10 asks for a pattern for every item type. §9 gives the type words and sentences for a tile, a value and a threshold only. It says nothing about how `value-of`, `series-of`, `category-of`, `inside` and `contains` are written, so two builds produce different `text`.

Proposed wording. Replace the bullets of "Text" with:

> After the type word, the label and the id (section 10), the first line goes on:
>
> - plot: `Bar chart, horizontal, values in ms.` (`Line chart`, `Stacked bar chart`; `values in …` only with `unit`). Then a line `Contains: series Before, After; categories GET /orders, GET /orders/:id, GET /orders/search, POST /orders; thresholds target 300 ms.`
> - series: `, in chart "p95 by endpoint".` Then `Role: after.` when it has one, and a line `Values: GET /orders 140 ms, GET /orders/:id 120 ms, GET /orders/search 180 ms, POST /orders 270 ms.`, with `no value` for a category without a number.
> - category: `, in chart "p95 by endpoint".` Then a line `Values: Before 820 ms, After 140 ms.`
> - value: `, in series "After" and category "GET /orders".` Then `210 ms.`, and `Before this step: 640 ms.` when `previous` is present.
> - threshold: `, in chart "p95 by endpoint". At 300 ms.`
> - tile: `210 ms, from 820 ms: −74 %, an improvement.` (`a regression` when the change goes against `better`; nothing after the change without `better`; `210 ms, from 210 ms: no change.`)
>
> Relation lines: `Above: target 300 ms.` and `Below: budget 250 kB.` The other relations are written in the first line as shown.

### A11. NIT: the focus sentence contradicts itself, and nothing says how ghosts dim (§4)

Where: §4, "Focus": "The axes, ticks and legend swatches are part of their objects; tick labels and the axis lines are never dimmed."

Proposed wording:

> A category's label is part of the category, and a series' legend entry is part of the series; they dim with them. Ghosts and struck old numbers dim with their value or tile. Never dimmed (3.10 point 5): the axis lines, the tick marks, the tick labels and the plot's unit.

### A12. NIT: hints, a missing error, and two unclear sentences (§12, §2, §7)

- Rows without a hint, as 3.10 point 12 requires one: "Neither tiles nor a plot", hint `Add a "plot", or at least one tile.`; "Every number is 0", hint `Give at least one value or threshold a number other than 0, or show the numbers as tiles.`; "status other than …", hint `Use "error" for a bad value, "ok" for a good one, "off" for one that does not count.`
- Missing error. A `values` key that names a series or a category, such as `"new": 200`, should say `"new" is a series. "values" takes value ids and tile ids.` with the hint `Write "<series>.<category>", for example "new.list".`
- §7 "Value range": "every number of every value in the definition and in every `values` entry" can be read as including tile entries. Proposed: "every number that the definition or a `values` entry gives a value (not a tile)".
- §2 "Order of the scene" puts categories before series, and §9 "Tab order" puts series before categories. Use one order in both; series first matches the legend, which comes before the axis.
- Say whether `stacked` and `horizontal` may be used together. I read them as allowed.

### A13. NIT: the examples show an empty tile row for half the scene, and skip several features (examples)

Where: `chart-api-latency.json` and `chart-ci-duration.json`, steps[0] to steps[2].

What: both examples hide every tile until steps[3]. `"all"` fits hidden objects, so the first three steps show the reserved, empty tile row above the plot.

No example uses `stacked`, a hidden category, an empty slot from a value without a number in a side-by-side plot, a tile without `before`, a regression pill, a negative number, or `values: null` on a value that has no number in the definition.

Proposed:

- `chart-api-latency.json`: steps[0] add `"camera": ["latency"]`, and steps[3] add `"camera": "all"`.
- `chart-ci-duration.json`: steps[0] add `"camera": ["runs"]`, and steps[3] add `"camera": "all"`.
- §14 then also works out steps[3] of each example, where T0 = 800.
- Add a stacked example, for example CI time split into install, build and test, with series shown from the bottom up.

### A14. NIT: no change label between the before and the after bar (§2, §7, fit)

What: the most common sentence over this picture is "p95 fell by 77 %". The plot gives the change only through tiles. Proposed optional plot field:

> | `delta` | no | Bars only, side by side, and only with a series of role `before` and one of role `after`. `true`: each category where both have a number shows the change from before to after, written as a tile's change (section 7), in a middle-tone outlined pill beyond the after bar's label |

VERDICT: changes required

---

# Part B: `code`

## B.1 Conformance to SPEC 0.7

| 3.10 point | Where code.md states it | Gap |
|---|---|---|
| 1 Object types | §2, §3, §4, §9 | The label of a line repeats across panes with one label (B4). Text patterns are partial (B8) |
| 2 Lines | not stated | None. A code line is not a line in the sense of 3.10 point 2, and not one of the "lines" of section 13. Say so: the word is the same (B7) |
| 3 Containers | §6 | Complete |
| 4 Step fields | §5 "None" | Complete |
| 5 Never dimmed | not stated | None. Say so (B7) |
| 6 Action kinds | §8.1 `numbers` | The order within the kind needs one sentence (B7) |
| 7 Movers | not stated | None. Say so (B7) |
| 8 Numbers as text | not stated | Line numbers are integers, written in digits. Say so (B7) |
| 9 References | §2 "Steps name only author ids" | Complete. Cite point 9 |
| 10 Selection text | §9, partly | B8 |
| 11 Limits | §10 | Complete |
| 12 Validation errors | §12 | Two rows have no hint (B13) |

**Text that contradicts a common rule or asks for what 3.10 settles.**

| Where | Text now | Replace with |
|---|---|---|
| line 3 | "Contract section for `visuals/SPEC.md` version 0.5. It extends the common rules of SPEC section 3 and does not change them." | "Template file for `visuals/SPEC.md` version 0.7. It extends the common rules only in the ways SPEC 3.10 allows, and states each one." |
| §8.1 | "Within the kind, actions are listed in `panes` order." | "For 3.8 a step never names the target of a `numbers` action, so these actions follow in the order of the scene, which is `panes` order." In 3.8, a target the step names comes first. A builder who counts a pane named in `focus` or `camera` as "named" would put that pane first, against this sentence |
| §2, Ids | "**Steps name only author ids.**" | Add "(3.10 point 9)" |
| §13, requests 1 to 5 | the whole section | Delete, and put the statement of B7 in its place |

**The five requests of §13.**

| Request | Settled by |
|---|---|
| 1 Derived ids reserved for the selection | 3.10 point 9 |
| 2 Order of kinds | 3.10 point 6 |
| 3 `appear` carries the lines of a pane or a block | 3.10 point 3 |
| 4 Objects with no `label` | 3.10 point 1 |
| 5 Lists closed over four templates | 3.10 opening paragraph and point 1 |

**What 3.10 does not settle:** request (d) of A.1, places of facts on new object types. Code puts the status of a block at the upper end of its bar and the mark of a line on a bar beside the row.

## B.2 Time

Computed by hand and with `t1check.py --actions`. The four steps of §14 agree, action for action and in order:

| Step | Actions (id, targets, start, duration) | `minMs` |
|---|---|---|
| `code-mailer-retry.json` steps[2] | `appear:retry` (retry, 0, 800); `appear:import-timing` (import-timing, 0, 800); `mark:old-send` (old-send, 0, 800); `focus` (retry, old-send, 0, 800); `title` (—, 0, 300); `numbers:mailer` (mailer, 0, 800) | 800 |
| `code-mailer-retry.json` steps[5] | `camera` (test, 0, 800); `appear:test` (test, 800, 800); `focus` (—, 800, 800) | 1600 |
| `code-price-cache.json` steps[1] | `camera` (—, 0, 800); `appear:a-map` (800, 800); `appear:a-ttl` (800, 800); `focus` (a-map, a-ttl, 800, 800); `numbers:after` (after, 800, 800) | 1600 |
| `code-price-cache.json` steps[5] | `set:lookup` (0, 800); `set:after` (0, 800); `focus` (—, 0, 800); `pulse:lookup` (0, 300); `title` (0, 300) | 800 |

**Differences from §14: none.** The gutter numbers that §14 gives agree with my computation:

- `mailer` at steps[1]: positions 1, 3, 4, 5 and 14 carry 1 to 5. At steps[2]: positions 1 to 4 carry 1 to 4, position 5 has none, and positions 6 to 14 carry 5 to 13.
- `after` at steps[0]: positions 3, 4, 7, 9 and 10 carry 12 to 16. At steps[1]: positions 1 to 4, 7, 9 and 10 carry 12 to 18.

Each step has one answer. Two gaps belong to SPEC, not to this file. 3.8 does not say how a `set` or a `mark` action draws over its 800 ms; I assumed a linear cross-fade from the old look to the new one. 3.8 also does not say how an object that appears and is dimmed in the same step combines the two opacities.

**Frame facts: `code-mailer-retry.json`, `seek(2, 400)`.**

- Previous step. The callout "One try. If it throws, the email is lost" and the pulse ring on `old-send` faded out from 0 to 300 and are gone. Step 1 had no focus.
- `appear:retry` is at u = 0.5. The bar of the block, its tag "retry loop" and its eight lines are at 50 %, fading linearly. `appear:import-timing` is at 50 % too.
- `mark:old-send` is half-way into the removed look: a dashed middle-tone bar, the text struck through and in the middle tone. This assumes the cross-fade mentioned above.
- `focus` (retry, old-send). Lines 1 to 4 and 14 are dimming and are at 100 % − 0.5 × 65 % = 67.5 %. The pane frame and label stay bright, because the pane has bright parts. `import-timing` is appearing and dimming at once. **Not decided, in SPEC:** whether that is 50 % × 67.5 % or something else.
- The title "One call becomes a loop" faded in from 0 to 300 and is fully drawn.
- `numbers:mailer` is at u = 0.5:
  - The number "4" of `old-send` is half faded out.
  - "2" at position 2 is half faded in.
  - Positions 3 and 4 are half-way from "2" to "3" and from "3" to "4".
  - Position 14 is half-way from "5" to "13".
  - Positions 6 to 13 are half faded in at "5" to "12".

## B.3 Mechanical check

`t1check.py` checks the following:

- unknown and missing fields on scenes, panes, the three kinds of entry, steps, callouts and `ref` entries, and an entry that has both `text` and `lines`;
- the id pattern; unique ids, derived ids included;
- `start`; line breaks; tabs expanded to four columns; nested blocks; a hidden line without an id;
- steps that name a derived id, in every field;
- the targets of `show` and `hide` by type, the same id in both, `show` of an object that is not hidden, and `show` while the pane or block is hidden;
- patch keys by type;
- visibility for `focus`, `pulse`, `callout` and `camera` after the lasting fields, by §6;
- line numbers at every step by §5, and the `numbers` actions;
- every limit of 3.9 and §10;
- the warning for `changed` directly after `removed`.

I tested it with 19 seeded code faults, and it catches each one. Among them: a derived id in `focus`, a derived id in `show`, a hidden line without an id, a nested block, a line break, `start: 0`, `sublabel` on a line, `status` on a pane, showing a line in a hidden block, focus on a hidden line, `ref` on a line, four panes, a line of 121 characters, tabs that expand past 120, an unknown id, a callout in a hidden pane, a `values` field in a code step, and a bad mark value.

**Result: no violations and no warnings in `code-mailer-retry.json`, `code-price-cache.json` or `T1-trial-code.json`.**

The checker does not see these, which are findings about the files:

| File | Where | What |
|---|---|---|
| `code-price-cache.json` | steps[1] to steps[3], pane `after` | A line's derived `ref` points at a different line of the file (B1) |
| `code-price-cache.json` | `panes[0].label`, `panes[1].label` | Both are "catalog/src/prices.ts", so lines in different panes get the same label (B4) |
| `code-price-cache.json` | `panes[1].lines[2]` (the blank line) | It is drawn from steps[0]. So at steps[0] the same old function starts at 12 in `before` and at 13 in `after` (B14) |
| `code-mailer-retry.json` | steps[1], steps[3], steps[4] | Callouts pinned to `mailer` sit "right of the pane", on the place of `test` (B2) |

## B.4 Trial: a model writing a code scene

I wrote `T1-trial-code.json` using only SPEC.md and code.md. It passes the checker. These are the moments where I had to guess:

1. **One pane or two.** §2 says "a diff is written in one pane" and "a before and after comparison is written as two panes", but not which story wants which. Every line of this function changed, so I chose two panes (B12).
2. **Hide the new lines or not.** Hiding the new lines of the after pane and showing them step by step would leave a pane of empty rows. I showed everything and let `focus` do the walking. Nothing told me which is meant (B12).
3. **Blocks do not nest.** The retry loop sits inside the batch loop. I made `batching` only the two header lines. The batch loop's closing brace is in no block, and the picture cannot say "the retry runs inside each batch" (B5).
4. **`failed.push`** sits inside the retry block. It can only be a line with an id, not a block with a label.
5. **`start`.** I do not know the real line numbers, so I left the default of 1. The selection will still give the agent `ref` lines "in the file" (B1).
6. **Marks in a two-pane comparison.** Should the new lines of the after pane be marked `added` when a before pane already shows the old code? I marked the new blocks and lines `added` and the signature `changed`. That puts accent bars beside most of the pane.
7. **Two panes with one label.** Both panes are `mailer/src/send-all.ts`. I relied on the sublabels "before" and "after", but the labels of lines do not use them (B4).
8. **A callout in the left pane.** The callout on `b-send` at steps[1] sits "right of the pane". That is either outside the camera, which fits `before`, or on top of the after pane once the camera fits both (B2).
9. **Block status.** Nothing in the subject is a test. I did not use `error` to mean "this block handles failures", because §4 ties status to how the code "fared".

## B.5 Fit

**Is code without colour readable in this look?** Yes. Ink monospace on the paper reads like a printed listing, and keeping the accent for what changed is right: a syntax palette would fight the marks. What the look loses is the quick scan of structure and comments. The fixes need no new colour:

- indentation guides, a thin line in a faint mix of the middle tone at every fourth column of leading spaces;
- comments in italic ink, not in the middle tone, which already means `off` and `removed`;
- a floor on the size of code text when the camera fits the whole scene;
- no bold keywords: weight would be noise next to the facts.

See B10.

**What is missing for common cases:**

- **Nested regions.** A loop in a loop and a try in a loop are the common shapes, and blocks cannot follow them (B5).
- **Folded lines.** There is no way to show two distant parts of one file in one pane, or to skip the boring middle of a long function (B6).
- **Pointing at part of a line.** "This `TTL_MS`" is the most frequent gesture when explaining code. A callout points at the whole row. Not needed for the first version.

**What could be cut:**

- The hard limit of three panes could become two. Three panes of 80 characters cannot be read in one picture (B11).
- Nothing else. The template is small.

**States told apart in the defined look:**

| Pair | Told apart? |
|---|---|
| `off` (middle-tone code) and dimmed (ink at 35 %) | **Barely**, row by row. Only the slash at the top of the block bar tells them apart (B9) |
| `off` and `removed` | Yes: removed is struck through and has its dashed bar |
| A hidden line's empty row and a blank line of code | Yes: the blank line has a number, unless it is removed, and then it has its dashed bar |
| A line's mark and its block's mark | Yes: they are two bars in two columns |
| A one-row block's status glyph and mark glyph | **No.** Both ends of the bar are on one row (B3) |
| A callout and the code of the next pane | **No.** The callout covers it (B2) |
| `error` hatch, selection, hover, keyboard focus, pulse | Yes |
| Pane mark and pane selection | Yes: the outline against a ring outside it |

## B.6 The author's doubts

- **No before/after view switch: a diff is one pane, and hidden lines keep empty rows.** Recommendation: **keep it.** A switch that drops or collapses rows moves what is below them, which 3.7 forbids. Showing two contents in one place is what two panes already do, side by side. What is missing is guidance on when to use which form (B12).
- **Steps may name only lines that have an author id.** Recommendation: **keep it.** A model never has to count lines. The hint quotes the position and text of the line it meant. The viewer and the agent can still select any line through derived ids.
- **Line numbers recount at each step.** Recommendation: **keep recounting in the gutter.** That is what makes a one-pane diff read as the old file at its first steps and as the new file at its last. But do not give the recounted number to the agent as a place in the file, because at the steps in between it is not one (B1).

## B.7 Findings

Totals: 1 BLOCKING, 7 SHOULD, 6 NIT.

### B1. BLOCKING: the derived `ref` of a line points at the wrong line of the file (§9, §5)

Where: §9, row line `ref`: "Its `line` is the gutter number, which is the number in the file when `start` is right"; §5 "Line numbers".

What:

- **The gutter recounts what is drawn**, so it equals the numbering of a real file only at a step where exactly one version's lines are drawn.
- **`code-price-cache.json`, pane `after`.**
  - At steps[2] and steps[3], `return row.price` has the number 19. In the file after the change it is line 20, and line 19 is `cache.set(sku, …)`.
  - At steps[1], `a-query` has the number 16. In the new file it is line 18, and in the old file line 13.
- **What the agent gets.** It receives `Code: catalog/src/prices.ts:19.` for the wrong line, and quotes or opens the wrong code. That defeats the point of handing the selection to the agent.
- **Labels are fine.** "line 19" describes what is drawn, which is correct for a label.

Proposed wording. In §9, replace the row line `ref` with two rows:

> | line | `fileLine` | The line's number in the file after the work, the same at every step: counting from `start`, top to bottom, every line of the pane whose mark at the last step of the scene, by "Which mark a line is drawn with", is not `removed`, hidden lines included. `null` for a line whose mark at the last step is `removed` |
> | line | `ref` | Derived: `[{ "file": <file of the pane's first ref>, "line": <fileLine> }]` when the pane has a `ref`; without `line` when `fileLine` is `null`; `[]` when the pane has no `ref` |

Add to §5, after "Line numbers":

> The gutter shows the code as drawn at this step. Where a line is in the file is `fileLine` in the selection (section 9), which never changes.

### B2. SHOULD: a callout in the left pane lands on the next pane (§4, §7)

Where: §4, "A callout on a line or a block sits right of the pane, level with the line … and points at it"; §7 "Columns of a pane".

What: `code-mailer-retry.json` steps[1], steps[3] and steps[4] pin callouts to lines of `mailer`, the left pane. Right of it is the place of `test`, reserved from step −1 (3.7). At those steps `test` is still hidden, but a scene that has both panes drawn gets its callout on top of the right pane's code. The trial hit this at steps[1]. §7 reserves no room for callouts, so one builder overlaps and another pushes the next pane away.

Proposed wording. Add to §7, after "Columns of a pane":

> - **Callout margin.** Right of a pane whose pane, blocks or lines have a callout at some step, there is a callout margin, 28 characters of the UI font wide, and the next pane starts after it. A callout's text wraps inside the margin. Its pointer runs from the margin to the end of the code column, level with the line or with the block's first row. Callouts of one step that would overlap in the margin move down by whole rows, in the order of the step's `callout`.

### B3. SHOULD: the block bar over hidden rows, on one-row blocks, and the regions of rows (§7, §11)

Where: §11, row "Block"; §7.

What:

- "A bar in the block column spanning its rows" does not say whether the bar spans the rows of hidden lines in a drawn block, or breaks at them.
- A one-row block puts its status glyph ("upper end") and its mark glyph ("lower end") on the same row.
- The width of the block column is not given, and a glyph is wider than a bar.
- The tag sits "level with the block's first line", which may be a hidden line.
- What `camera`, `fit` and `point` fit for a line or a block is not given: the code text only, or the whole row from the mark bar to the tag margin.

Proposed wording. Replace the first two sentences of the row "Block" with:

> A bar in the block column spanning every row of the block, from its first line to its last, hidden lines included; it is drawn when the block is drawn. The block column is as wide as two glyphs. The status glyph sits at the top of the bar and the mark glyph at its bottom; on a block of one row they sit side by side, status first.

Replace "level with the block's first line" with "level with the block's first row".

Add to §7:

> **Regions** for `camera`, `fit`, `point` and the selection rectangle: a pane, its frame; a block, its rows from the block bar to the end of the code column, with its tag; a line, its row from the mark bar to the end of the code column.

### B4. SHOULD: two panes with one label give different lines the same label (§9)

Where: §9, "Labels of objects that have none".

What: in `code-price-cache.json` both panes are labelled "catalog/src/prices.ts".

- `b-query` in `before` and `a-ttl` in `after` (from steps[1]) are both labelled "catalog/src/prices.ts line 13".
- The label is what `onSelect` hands to the core, what relations show, and what opens the item in `text`.
- Blocks can collide the same way.
- The trial hit it as well, since a before and after of one file is the common case.

Proposed wording. Replace the two bullets with:

> The pane name is `<label> (<sublabel>)` when the pane has a sublabel at this step, otherwise its `label`.
>
> - a line with a number: `"<pane name> line <number>"`, for example `"catalog/src/prices.ts (after) line 13"`; a line drawn `removed`: `"<pane name>, removed line"`;
> - a block without `label`: `"<pane name> lines <a>–<b>"`, where a and b are the first and last gutter numbers of its lines at this step; `"<pane name>, removed lines"` when none of them has a number.

Add a warning to §12: "Two panes with the same label and sublabel."

### B5. SHOULD: blocks cannot nest, but nested code is the common case (§2, fit)

Where: §2 "Blocks do not nest".

What: a loop inside a loop, a try inside a loop, and a guard inside a function are what code explanations show. In the trial the retry loop sits inside the batch loop. One of the two cannot be a block, so it gets no bar, no tag, no status, and cannot be focused as one.

Proposed wording. Replace "blocks do not nest" with:

> A block may hold one level of blocks; deeper nesting is a validation error. The block column then has two bars side by side, the outer one on the left. A line in an inner block is held by the pane, the outer block and the inner block (section 6).

Then:

- In "Which mark a line is drawn with", replace "otherwise with its block's mark" with "otherwise with the mark of its innermost block that has one; a line in any block marked `removed` is drawn `removed`".
- In §10, add the limit "Depth of blocks: recommended 1, hard 2".
- Replace the error "Blocks do not nest" with "Blocks nest at most two deep", hint `Make the innermost block a run of lines with ids.`

### B6. SHOULD: no way to fold lines (§2, §5, fit)

Where: §2 "Entries of `lines`"; §5.

What: code that is explained usually comes as an excerpt, for example the top of a function and its end, or a handler and the helper 40 lines below. Today a model either writes everything, past the 30-line recommendation, or uses two panes for one file.

Proposed wording. Add a fourth row to the table "Entries of `lines`":

> | Fold | `{ "skip": integer of at least 1 }` | Lines of the file that are not shown. Drawn as one row with `⋯ 34 lines` in the middle tone and no number; it adds its count to the numbering of the lines after it, in the gutter and in `fileLine`. A fold has no id, is not an object, and cannot be named or selected |

Add to §10: "Folds in a pane: recommended 2, hard 6". Add to §12: "A fold inside a block", hint `Close the block before the fold, or start a second block after it.`

### B7. SHOULD: header, requests, and the 3.10 items without an entry (line 3, §8.1, §13)

Where: line 3; §8.1; §13.

What: the file names SPEC 0.5 and asks for five things 3.10 settles (B.1). It does not state the items it has none of. Because the object type is called "line", a builder may apply the line rules of 3.10 point 2 and of section 13 to code lines.

Proposed wording. Line 3 and §8.1 as in B.1. Replace §13 with:

> ## 13. What this file adds under SPEC 3.10
>
> Object types (point 1): sections 2, 3, 4 and 9. Lines (point 2): none. A code line has no ends and is not a line in the sense of 3.10 or of the "Edges and messages" rules of section 13. Containers (point 3): section 6. Step fields (point 4): none. Never dimmed (point 5): nothing beyond the common list. Action kinds (point 6): `numbers`, section 8. Movers (point 7): none. Numbers as text (point 8): gutter numbers and `fileLine` are integers written in decimal digits. References (point 9): steps name only author ids, section 2. Selection text (point 10): section 9. Limits (point 11): section 10. Validation (point 12): section 12.
>
> This file relies on one thing that 3.10 does not settle yet, requested from the visuals orchestrator: rows and block bars have their own places for the facts (section 11).

### B8. SHOULD: text patterns are incomplete, and the example quotes no line that exists (§9)

Where: §9 "Text".

What:

- There is no pattern for the first line of a pane, a block or a line, and none for the relations `line-of`, `inside` and `contains`.
- The example `Text: "await provider.send(order.email)".` matches no line of the examples. The nearest is `  await provider.send(order.email, body(order))`. So it is unclear whether leading spaces are dropped.
- Quotes inside code, as in `"./provider"`, are not escaped.

Proposed wording. Replace "Text" with:

> Type words: `Pane`, `Block`, `Line`. First lines, then the status, badge, mark and focus sentences of section 10:
>
> - pane: `Pane "<pane name>" (id after), lines 12–21 at this step.` Then a line `Blocks: cache lookup (lines 16–17).` when it has blocks.
> - block: `Block "<label or derived label>" (id lookup), lines 16–17 of "<pane name>".` Then each drawn line of the block on its own line, indented four spaces: its number, or `-` when it has none, two spaces, and the text as drawn, leading spaces kept.
> - line: `Line 17 of "<pane name>" (id a-fresh), in block "cache lookup".` (`Removed line of "<pane name>"` when it has no number). Then the text as drawn on the next line, indented four spaces, leading spaces kept, without quotes.
>
> The relations are written in these first lines. There are no other relation lines.

### B9. NIT: `off` reads as dimmed (§11)

Where: §11, row "Block": "off draws the block's code in the middle tone".

What: middle-tone code and ink at 35 % look much alike, and focus is in almost every step. Only the slash at the top of the bar tells them apart.

Proposed wording. Add: "and repeats the slash glyph before the tag; a block without a label draws a second slash at the bottom of its bar."

### B10. NIT: readability without colour (§11)

Where: §11, first paragraph.

What: the code is readable as it is, but the eye has nothing to follow the nesting with, and comments look like code. A size floor for the text would need a change to the camera, which 3.10 does not allow, so the width warning of B11 does that job instead.

Proposed wording. Add:

> Indentation guides: a 1 px line in the middle tone mixed 30 % into the paper, at every fourth column of leading spaces, in drawn rows. Row height is 1.5 times the font size.

An optional pane field `lang` (`ts`, `js`, `py`, `go`, `rust`, `java`, `sql`, `sh`, `yaml`, `other`) could set comments in italic ink. Leave it for later.

### B11. NIT: wide scenes (§10)

What: three panes of up to 120 characters side by side cannot be read in one picture.

Proposed: add a warning to §12, "The widest lines of all panes add up to more than 160 characters, so the code is small when the camera fits the scene." Or lower the hard limit of panes to 2. I prefer the warning.

### B12. NIT: no guidance on one pane or two, or on hiding lines (§1)

Proposed wording. Add to §1:

> Choose the form by the size of the change. A change of a few lines is one pane: old lines are marked `removed` at the step that replaces them, and new lines are hidden until a step shows them. A rewrite, where most lines change, is two panes, `before` and `after`, both shown in full, with `focus` walking through them. Do not hide most of a pane: every hidden line keeps an empty row.

### B13. NIT: hints and errors (§12)

- Rows without a hint: "A block without `id` or with no lines", hint `Give the block an "id" and put at least one line in its "lines".`; "`start` is not an integer of at least 1", hint `Write the number of the first line in the file, for example "start": 40, or leave "start" out.`
- Missing errors with hints for `ref`, `data` or `label` on a line. These are now plain unknown-field errors:
  - `A line takes no "ref". Put it on the pane or on a block.`
  - `A line has no "label". Put the line in a block with a "label".`
- Missing error: an entry with both `text` and `lines`, with the hint `A line has "text"; a block has "lines". Use one.`

### B14. NIT: a blank line in `code-price-cache.json` (examples)

Where: `code-price-cache.json`, `panes[1].lines[2]`, the empty string.

What: it belongs to the new lines (`a-map`, `a-ttl` and the blank line after them) but is drawn from step −1. So at steps[0] the old function starts at 12 in `before` and at 13 in `after`: one function, two numberings.

Proposed: replace `""` with `{ "id": "a-gap", "text": "", "hidden": true }`. Add `"a-gap"` to `show` of steps[1], after `"a-ttl"`. §14 then lists `appear:a-gap` after `appear:a-ttl` in steps[1], and `minMs` stays 1600.

VERDICT: changes required
