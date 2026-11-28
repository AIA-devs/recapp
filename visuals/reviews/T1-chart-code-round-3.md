# Review: templates `chart` and `code`, round 3

Reviewer: independent. I wrote neither the files nor the earlier reviews. I read `visuals/SPEC.md` 0.15 in full, `visuals/reviews/T1-chart-code-round-1.md` and `-round-2.md`, `visuals/spec/chart.md`, `visuals/spec/code.md`, the five examples `visuals/examples/chart-*.json` and `code-*.json`, and the trial scenes `visuals/reviews/T1-trial-chart.json` and `T1-trial-code.json`.

Step indexes start at 0, as in `steps[3]`. "3.8", "section 13" and so on mean sections of SPEC 0.15. "§5" means a section of the template file under review. Times are in milliseconds.

Tools, temporary, in the session scratchpad `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/9116b60e-6659-42c7-8bbd-e303103a7833/scratchpad/`:

- `r3check.py` checks a chart or code scene against SPEC 0.15 and the template file. With `--actions` it prints the action list and `minMs` of every step. With `--chart-info` it prints the value range, the ticks, the pills and the sums of stacked bars. With `--numbers` it prints the gutter numbers of every line at every step, its `fileLine` and the `folds` of each pane.
- `mut.py` runs 22 seeded faults against it. All 22 are caught.
- `fills.py` computes the contrast and the colour distance of the three fills, also as a viewer with deuteranopia sees them.

## SPEC 0.14 and 0.15: do they touch the two files?

| Change | chart | code |
|---|---|---|
| 3.8 "Appearing under focus" | Touches it, contradicts nothing. In every chart example and in the trial, what appears is bright at its step, so no frame changes. One gap: a value that the `value` action carries in does not "appear" in the sense of the action list, so a builder may not apply the rule to it (C8) | Touches it, contradicts nothing, and decides two frames. In `code-mailer-retry.json` steps[2], `import-timing` appears outside the focus [retry, old-send], so it fades in to 35 %, with its gutter number. The same holds for `a-gap` in `code-price-cache.json` steps[1]. No wording is needed |
| 3.10 point 13, the camera and rows that move | Does not touch it: §14 point 13 says none | Does not touch it: §14 point 13 says none, and a fold never opens |
| 3.10 point 3, the new sentence on parts drawn at both steps | Touches it in form only. In neither template can a part be drawn at both steps while its container appears or disappears: which container holds an object never changes (§14 point 3 of both files), and a part of a hidden container is not drawn | Same. §4 still says "the lines of a pane or a block … move with its `appear`". That is broader than the new sentence, but no line can meet the difference (K8) |

The headers of both files still name SPEC 0.13 (C8, K8).

---

# Part A: `chart`

## A.1 Findings of round 2

| Finding | Status | Reason, where not fully resolved |
|---|---|---|
| A1 The plot's mark glyph after the title | resolved | |
| A2 How a stacked bar moves; the old number of a segment | resolved | |
| A3 Places for the glyphs beyond a bar | resolved | The rule now keeps two places beyond every bar of the plot, stacked bars included. That answers A3, but it is broader than it needs to be (doubt 1, C4) |
| A4 The three fills | resolved | The remaining weak pair is doubt 2 (C6) |
| A5 Points: size, fill, glyphs, ghost | partly resolved | Size, fill, error and ghost are settled. The row of glyphs and the label above a point has no anchor, and the label and the glyphs part during a move (C5) |
| A6 `mark` on a value | resolved | |
| A7 `delta` pills of a hidden series | resolved | Which of its two values a pill dims with is open (C3) |
| A8 Three stacked series | resolved | |
| A9 Tick text, header, point 13 | resolved | The header now names 0.13; SPEC is at 0.15 (C8) |
| A10 Guidance and two sentences | resolved | |

## A.2 The new rules, read as a builder

**The stacked-bar rule** (§8.2 "Stacked bars", §5). It gives one picture for every case I tried with `values`, `appear` and `disappear`, retimed actions included. Two gaps remain:

- **Where a segment's callout goes** (C1).
- **Where its glyphs go** (C1).

The rule "the old sum struck, if the two differ" leaves open whether the ghost follows the same "if". It also leaves open whether "differ" compares the numbers or their texts (C7).

**Places for glyphs beyond a bar** (§12). One picture, but a wide one (C4).

**Points** (§12 "Point", §8.2). There are two gaps (C5):

- where the row of glyphs and the label sits above the point;
- whether the label rides with the point.

The ghost gives one picture. "The old segments" are the segments of step N−1 that touch the point, ends at their places of step N−1.

**`delta` pills that come and go** (§8.2). One picture. The only open point is which value a pill dims with (C3).

**The plot's title bar** (§12 "Plot"). One picture. It conforms to section 13.

### Hard cases, by the letter

1. **`chart-ci-stages.json` steps[2] at t = 400.**
   - `appear:after` runs from 0 to 800 and e(0.5) = 0.5. `install.after` stands from 0 to 0.45, and `rest.after` on it from 0.45 to 4.6.
   - The sum label `9.2` rides at 4.6, at 50 % opacity.
   - The focus action dims the bar `before` from 100 % to 35 %, linearly. Its opacity at t = 400 is 67.5 %.
   - By 3.8 "Appearing under focus", the bar `after` fades in bright.
   - The legend entries of `install` and `rest` stay bright: each is a container with a bright part.
   - **Open:** whether the sum label `14.1` of the bar `before` dims (C3).
2. **`chart-ci-stages.json` steps[4] at t = 400.**
   - `install.after` stands from 0 to 1.65, and `rest.after` from 1.65 to 9.95.
   - The sum label rides at 9.95. Its text is half-way from `9.2` to `10.7`. A struck `9.2` stands before it: it faded in from 0 to 300.
   - The ghost is a 2 px line at 9.2. There is no faint fill, because the old sum was smaller.
   - **Open:** where the callout on the segment `install.after` stands. By §3 it goes "beyond its value label", and a segment has none (C1).
3. **`chart-api-latency.json` steps[1]**, horizontal bars, axis 0 to 1600.
   - `old.search` = 1450 ends at 90.6 % of the axis.
   - Beyond it stand the cross of `error`, an empty mark place (C4) and `1450`.
   - The callout "Scans every order of the shop" stands beyond that, away from the axis, which is past the right edge of the plot frame. The camera of this step fits `[latency]`, whose region is that frame (C2).
4. **`chart-ci-duration.json` steps[5] at t = 1100.**
   - `total.b316` is at 7.6 + 1.9 × e(0.375) = 8.16.
   - The tick of `ok` rides with the point: §12 "Point" says "as beyond the end of a bar", and bars carry their glyphs.
   - The label `7.6 9.5` is already fully drawn at the place of 9.5, about 1.3 axis units above the point. That is about 20 px on a 300 px plot.
   - The row "status glyph, mark glyph, label" is broken for 500 ms. Whether it is centred on the point or starts at it is not given (C5).
5. **Two segments of one bar change and the sum stays the same.** The case is `install.after` 0.9 → 2.4 together with `rest.after` 8.3 → 6.8.
   - No struck sum is drawn.
   - By the letter the ghost marks the old sum, 9.2. That is a 2 px line exactly on the end of the bar.
   - With 5.8 + 8.3 against 6.1 + 8, the two sums differ in floating point (14.100000000000001 and 14.1) and have the same text `14.1` (C7).
6. **A short segment with a status and a mark.** The glyphs sit at the centre and a quarter of the way up, which is h / 4 apart.
   - `install.after` = 0.9 on an axis of 16 is about 17 px high on a 300 px plot. That puts the glyphs about 4 px apart.
   - Each glyph is about 10 to 12 px, so the two overlap (C1).

## A.3 Time

Computed by hand from §8 and 3.8, then checked with `r3check.py --actions`.

**`chart-ci-stages.json` steps[2].** The camera stays `[stages]`: T0 = 0. The category `after` appears; its two segments move with that action. The focus goes from none to [after].

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:after` | after | 0 | 800 | 800 |
| `focus` | after | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |

`minMs` = 800. The sum of `after` is 0.9 + 8.3 = 9.200000000000001, written `9.2`.

**`chart-ci-stages.json` steps[4].** The camera stays `"all"`: T0 = 0.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | after, total | 0 | 800 | 800 |
| `callout:0` | install.after | 0 | 300 | 300 |
| `value:install.after` | install.after | 0 | 800 | 800 |
| `value:total` | total | 0 | 800 | 800 |

`minMs` = 800. The struck sum is `9.2` and the new sum `10.7` (2.4 + 8.3 = 10.700000000000001). The pill of `total` goes from `−35 %` to `−24 %`. All of this agrees with §15.

**`chart-api-latency.json` steps[2]** (four `delta` pills appear). The camera stays `[latency]`: T0 = 0.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:new` | new | 0 | 800 | 800 |
| `set:old.list` | old.list | 0 | 800 | 800 |
| `set:old.search` | old.search | 0 | 800 | 800 |
| `focus` | new, list | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |

`minMs` = 800.

- **The pills.** `appear:new` makes the second value of each category drawn, so the four pills fade in with it, from 0 to 800. They read:
  - `−83 %` for list (140 against 820, −82.93);
  - `−65 %` for item (120 against 340, −64.71);
  - `−88 %` for search (180 against 1450, −87.59);
  - `−7 %` for create (270 against 290, −6.90).
- **The crosses.** The crosses of `error` fade out from 0 to 800. Their places stay kept (C4).

**§15, "Worked timing".** All seven tables agree with my script, action for action and in order. So do:

- the axes: 0 to 1600 with d = 200, 0 to 20 with d = 5, and 0 to 16 with d = 2;
- the tick texts;
- every pill text;
- the bar end of 220 at t = 1200.

## A.4 Mechanical check

`r3check.py` checks:

- **Structure:**
  - unknown fields;
  - id patterns and unique ids, derived value ids included;
  - every limit of 3.9 and §11, the recommended 3 series on a stacked plot included.
- **The plot and its series:**
  - `better` without `before`;
  - `stacked` and `horizontal` on a line plot;
  - `delta` without side-by-side bars and both roles;
  - series value keys that name no category, and two series with one role.
- **Step fields:**
  - `values` keys that name a series, a category or nothing;
  - numbers that are not finite;
  - the warning for an entry that changes nothing;
  - `show` and `hide` by type, an id in both, `show` of an object that is not hidden, and `show` while the plot is hidden;
  - patch keys by type, and the four statuses a value accepts;
  - the visibility of what `focus`, `pulse`, `callout` and `camera` name, a value without a number included.
- **Stacked plots:** negative numbers, and a drawn series above a hidden one.
- **Derived values:**
  - the value range and the tick texts;
  - the pills and the sums of stacked bars, rounded as §10 says;
  - the action list and `minMs` of every step.

**Result: no errors and no warnings** in `chart-api-latency.json`, `chart-ci-duration.json`, `chart-ci-stages.json` and `T1-trial-chart.json`.

Not mechanical:

- **Examples on the open points.** Both callouts of `chart-ci-stages.json` are on segments (C1), and the callout of `chart-api-latency.json` steps[1] is on the longest bar (C2).
- **The trial, unchanged since round 2.** `T1-trial-chart.json` still predates `delta`, and its `memory` tile still has `"change": "changed"`. Both are guidance, not rules.

## A.5 Conformance to SPEC 0.15

Only what is wrong:

- **Line 3** names version 0.13 (C8).
- **Section 13, "each fact has its own place … any combination shows every fact".** On a short segment the status glyph and the mark glyph overlap (C1).
- **Section 13, "Text is never cut".** A callout on a long bar stands outside the plot frame, which the camera fits (C2).
- **3.8 "Appearing under focus"** is not stated for values carried in by the `value` action (C8).

Points 1 to 13 of 3.10 and its last paragraph otherwise conform.

## A.6 The author's doubts

1. **Glyph places beyond every bar.** Change it: keep a place per bar and per glyph, and none beyond a stacked bar (C4).
   - In `chart-api-latency.json`, three of the eight bars ever get a status, and none gets a mark.
   - The letter today keeps two empty glyph widths between every bar and its label at all six steps.
   - It also keeps them on stacked plots, whose glyphs sit on the segments.
   - A per-bar place still keeps everything still. It costs nothing at the far end of the axis, because that reserve is the widest run of any one bar.
2. **"Dark" next to "after".** Change the rule that gives out the looks (C6).
   - **Measured.** With the sample tones of round 2, dark against accent has a contrast of 1.16 / 1.48 (light / dark theme) and an OKLab distance of 16 / 15.
   - **For a viewer with deuteranopia** (Machado 2009, severity 1) the distance drops to 6.5 / 7.0 and the contrast to 1.26 / 1.35. Only the slot and the legend tell the two apart.
   - **The usual pair.** Light against accent stays at 1.84 / 2.27 with a distance of 18 / 20 for the same viewer.
   - **Two series.** The weak pair can be avoided: give the unroled series the light look when it stands next to `after`.
   - **Three series.** One weak neighbour pair cannot always be avoided. §11 already says that the fill never tells a series alone.
3. **A pane without `start`.** This belongs to Part B (K1).

## A.7 Findings

Totals: 0 BLOCKING, 6 SHOULD, 2 NIT.

### C1. SHOULD: a segment has no place for a callout, and its two glyphs collide on a short segment (§3, §12; `chart-ci-stages.json` steps[1] and steps[4])

Where:

- §3, column value, row "Callout place": "beyond its value label, away from the axis";
- §12, row "Bar or segment": "A segment, which has no label, carries its status glyph at its centre and its mark glyph a quarter of the way from its base".

What:

- **The callout.** A segment has no value label (§7), so its callout has no place. Both callouts of the stacked example are on segments: `install.before` at steps[1] and `install.after` at steps[4].
  - One build puts the bubble beyond the sum label, with its pointer down across `rest`.
  - Another puts it beside the segment, where on the last bar it leaves the plot frame.
- **The glyphs.** Centre and quarter are h / 4 apart, so the two glyphs overlap on every segment lower than about four glyphs.
  - In the stacked example, `install.after` at 0.9 is about 17 px high (A.2, case 6).
  - Section 13 asks for one place for each fact, so that any combination shows every fact.

Proposed wording. In §3, column value, row "Callout place", replace the cell with:

> beyond its value label and, with `delta`, its pill, away from the axis; on a segment, beyond the sum label of its bar, with its pointer running along the side of the bar to the middle of the segment; on a point, above what sits above it

In §12, row "Bar or segment", replace the sentence quoted above with:

> A segment, which has no label, carries its status glyph and its mark glyph in a row, left to right, centred on the middle of the segment. On a segment lower than a glyph, the glyph keeps its size, stands over the neighbouring segments and reads through its paper halo.

### C2. SHOULD: a callout on a long bar stands outside the plot frame (§7; `chart-api-latency.json` steps[1])

Where: §7, "Value labels": "Space for the longest label of every value over all steps, struck old number, pill and the glyph places of section 12 included, is reserved."

What:

- **What the reserve holds.** It holds what stands beyond a bar, but not its callout.
- **The example.** At steps[1] the callout on `old.search` (1450 on an axis to 1600) stands beyond its cross, its mark place and `1450`, past the right edge of the frame.
- **The camera.** It fits `[latency]`, whose region is the frame (§7, "Regions"). §1 recommends exactly that camera while tiles are hidden. Where the frame fills the width of the picture, the bubble is cut, against "Text is never cut" in section 13.
- **The camera cannot follow.** 3.8 moves it only with a `camera` action, so it cannot reach for the bubble at that one step. `code.md` met the same problem with a reserved callout margin (round 2, B4).

Proposed wording. In §7, "Value labels", replace the last sentence with:

> Space is reserved for what stands beyond each value at any step: its glyph places (section 12), its label with the struck old number, its pill, and its callout when it has one at some step. So every value label, pill and callout stays inside the plot frame.

### C3. SHOULD: what dims with what is not given for line segments, the sum label of a stacked bar, and a `delta` pill (§4; `chart-ci-duration.json` steps[4], `chart-ci-stages.json` steps[0] and steps[2], `chart-api-latency.json` steps[2])

Where: §4, "Never dimmed": "Ghosts, struck old numbers and `delta` pills dim with their value or tile."

What: none of these is an object.

- **Line segments, `chart-ci-duration.json` steps[4].** The focus is [b317, median], so `total.b317` and `tests.b317` are bright by rule 2. Whether the segments from b316 to b317 are bright is not said: one build dims them with their series, another keeps them bright with their bright point.
- **The sum label, `chart-ci-stages.json` steps[0].** The focus is [install], so the bar `before` has one bright segment. Whether its sum label `5.8` dims is not said. At steps[2], with the focus [after], the same holds for the sum `14.1` of the dimmed bar.
- **A `delta` pill, `chart-api-latency.json` steps[2].** The focus is [new, list]. The pill of `item` stands by `new.item`, which is bright, and belongs equally to `old.item`, which is dimmed. "Their value" does not say which of the two.

Proposed wording. In §4, replace the sentence quoted above with:

> Ghosts and struck old numbers dim with their value or tile. A `delta` pill dims with the value of the `after` series beside it. The sum label of a stacked bar is bright when at least one drawn segment of the bar is bright. A line segment between two drawn points is bright when both points are bright, as focus rule 4 of 3.4 says for an edge, and dims otherwise.

### C4. SHOULD (doubt 1): glyph places are kept beyond every bar of the plot, stacked bars included (§12, row "Bar or segment")

Where: §12: "When any value of the plot has a status other than `idle` or a mark at any step, a place for each of the two glyphs is kept beyond every bar of the plot from step −1".

What:

- **The example.** In `chart-api-latency.json` one tick and two crosses, on three bars, open two empty glyph widths between all eight bars and their labels, at every step. The mark place is never used at all.
- **Stacked plots.** The sentence also holds there, where the glyphs sit on the segments and only the sum label stands beyond the bar.
- **The far end of the axis.** A place per bar keeps everything just as still and widens nothing there.

Proposed wording. Replace the sentence quoted above, up to "so nothing moves when a glyph comes or goes", with:

> A bar keeps, from step −1 on, a place for the status glyph if its value has a status other than `idle` at some step, and a place for the mark glyph if its value is drawn with a mark at some step (section 4), so nothing moves when a glyph comes or goes. A bar keeps no place for a glyph it never shows; its label then sits directly beyond its end. Beyond a stacked bar sits only its sum label: the glyphs of its segments sit on the segments.

### C5. SHOULD: the glyphs and the label above a point have no anchor, and part during a move (§12 "Point", §8.2; `chart-ci-duration.json` steps[5])

Where:

- §12, row "Point": "Above the point sit, from left to right, the status glyph, the mark glyph and, at a step where it is changed, its value label, as beyond the end of a bar".
- §8.2: "The label of a changed point fades in with its struck old number over the first 300 ms of the action, at the point's place at step N".

What:

- **No anchor.** Whether the row is centred on the point or starts at it is not given.
- **The row breaks.** "As beyond the end of a bar" makes the glyphs ride with the point, while §8.2 keeps the label at the place of step N.
- **The example.** At steps[5], from 800 to 1600, the tick of `ok` rises with `total.b316` from 7.6 to 9.5. The label is already fully drawn at 9.5 from 1100. At t = 1100 the two stand about 1.3 axis units apart (A.2, case 4).

Proposed wording. In §12, row "Point", replace the sentence quoted above with:

> Directly above the point, centred on it, sit side by side the status glyph and then the mark glyph; a point keeps a place for each glyph as a bar does. At a step where the point is changed, its value label sits above them, centred on the point. During a `value` action the glyphs and the label ride with the point.

In §8.2, replace "at the point's place at step N" with "and rides with the point".

### C6. SHOULD (doubt 2): an unroled series next to the `after` series takes the dark look, the weak pair (§12 "Fills")

Where: §12: "The other series take, in `series` order, the first look not yet taken, from the list dark, light, accent."

What:

- **The pair is weak** (A.6, doubt 2). Dark against accent is the weakest pair of the three looks, nearly one tone for a viewer with deuteranopia.
- **With two series it can be avoided.** Today `[after, X]` gives accent and dark; giving X the light look gives the pair the template is tuned for.
- **With three series the order matters.** `[after, X, Y]` also gives accent next to dark, while accent, light, dark avoids it.
- **No example changes.** None of the examples or the trial has an unroled series next to `after`.

Proposed wording. Replace the two sentences that begin "A series with `role: "after"`" with:

> A series with `role: "after"` takes the accent look, one with `role: "before"` the light look. Then, while the light look is free, the first series without a role that stands directly before or after the `after` series in `series` order takes it. The other series take, in `series` order, the first look not yet taken, from the list dark, light, accent.

Add to §1, "Common cases":

> - **Three series with both roles.** Put the series without a role first, so that the light `before` stands between the dark and the accent.

### C7. NIT: the old sum and its ghost when the text of the sum does not change (§5)

Where: §5: "When it is changed, the sum label of its bar shows the old sum struck through before the new one, if the two differ, and the ghost marks the old sum (section 12)."

What: there are two readings (A.2, case 5).

- **Whether the "if" covers the ghost.** If it does not, a sum that stays 9.2 draws a ghost line exactly on the end of the bar.
- **What "differ" compares.** Two sums can differ as numbers and read the same, as 14.100000000000001 and 14.1 both read `14.1`. Then a struck `14.1` stands before `14.1`.

Proposed wording. Replace the sentence with:

> When it is changed and the text of the sum changes (section 10), the sum label of its bar shows the old sum struck through before the new one, and the ghost marks the old sum (section 12). When the text of the sum stays the same, the bar shows neither.

### C8. NIT: SPEC 0.14 and 0.15 (line 3, §8.2)

Proposed wording:

- Line 3: "Template file for `visuals/SPEC.md` version 0.15".
- §8.2, after the second bullet of "What each action draws", add:

  > - A value that its `value` action carries in is drawn, while it grows or fades in, at the brightness it has at step N, as 3.8 says under "Appearing under focus"; so is a `delta` pill that comes with it. The `focus` action does not act on them.

VERDICT: accept

---

# Part B: `code`

## B.1 Findings of round 2

| Finding | Status | Reason, where not fully resolved |
|---|---|---|
| B1 The pane's mark glyph after the title | resolved | |
| B2 `start` without a default | resolved | The selection text still writes gutter numbers of a pane without `start` as plain line numbers (doubt 3, K1) |
| B3 `fileLine` and lines hidden at the last step | resolved | |
| B4 The callout margin in the pane's region | resolved | How far down the margin reaches is open (K6) |
| B5 What a fold gives the agent | partly resolved | The fold text names lines of the file at the last step next to gutter numbers of the current step, which contradict it at earlier steps (K2). The wording of `from` has two readings (K3) |
| B6 `start` before a fold at the top | resolved | |
| B7 The second slash of `off` | resolved | |
| B8 Small gaps | resolved | |
| B9 Header and point 13 | resolved | The header now names 0.13; SPEC is at 0.15 (K8) |

## B.2 The new rules, read as a builder

- **The pane's title bar** (§12 "Pane"). One picture. It conforms to section 13. One gap: a header wider than the columns below it (K7).
- **`start` without a default** (§2, §5, §9). One payload. In the text the payload reads otherwise (K1).
  - A pane without `start` and with a fold `{ "skip": 39 }` at the top numbers its first line 40, by §5 and §2 together. That is consistent with "the gutter counts the excerpt".
- **`fileLine`** as the gutter number at the last step, counted as if the pane were drawn there. One answer in every case I tried:
  - a line hidden at the end gets `null` and the warning;
  - a line of a block hidden at the end gets `null` too;
  - a pane hidden at the end still counts.
- **`folds`** (§9). One answer once "the number the count has reached" is read as the next number (K3). Its text contradicts the gutter at steps before the last (K2).
- **The callout margin in the pane's region** (§7). One picture, except for a bubble that reaches below the pane's last row (K6).

### Hard cases, by the letter

1. **`code-mailer-retry.json` steps[0]**, selecting the pane and the line `mailer.4`.
   - The gutter shows 1, 2, the fold, then 21, 22, 23, because `import-timing` is hidden.
   - The pane text says `lines 1–23 at this step` and `Not shown: lines 4–21 (18 lines).`
   - The line text says `Line 21 of "worker/src/mailer.ts (sendConfirmation)"` with `Code: worker/src/mailer.ts:22.`
   - So line 21 is both shown and "not shown" (K2).
2. **`T1-trial-code.json` steps[1]**, selecting `b-send` in a pane without `start`.
   - The text is `Line 3 of "mailer/src/send-all.ts (before)" (id b-send).` and `Code: mailer/src/send-all.ts.`
   - The agent reads this as line 3 of the file, which §2 promises it does not get (K1).
   - The callout in `before`, fitted by the camera `[before]`, now stays inside the region.
3. **A line appended at the bottom of a pane**, the case `show: ["new-last"]`.
   - No other number changes. The new number counts as a difference by §8.2, so the step has a `numbers` action.
   - The row fades in with `appear:new-last`, and its number fades in with `numbers`. Drawn in one layer, the number reaches u² of full opacity; drawn apart, u (K4).
4. **A callout of 160 characters on the last line of a five-row pane.**
   - At 28 characters a line it wraps to about six lines.
   - The margin's height and the bubble's anchor are not given. A bubble that starts level with its row ends about five rows below the frame, outside the region (K6).
5. **`code-mailer-retry.json`, the fold of 18 lines.**
   - `folds` = `{ count 18, from 4, to 21 }`. That matches the three lines before it with `fileLine` 1, 2 and 3.
   - Read as "the count has reached 3", `from` would be 3 (K3).

## B.3 Time

**`code-mailer-retry.json` steps[1].** T0 = 0. No number changes. The focus goes from [old-send] to none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | — | 0 | 800 | 800 |
| `pulse:old-send` | old-send | 0 | 300 | 300 |
| `callout:0` | old-send | 0 | 300 | 300 |

`minMs` = 800.

**`code-mailer-retry.json` steps[3].** T0 = 0. No number changes.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | wait | 0 | 800 | 800 |
| `callout:0` | wait | 0 | 300 | 300 |

`minMs` = 800.

- **What stays bright.** `on-error`, `retry` and `mailer` are dimmed containers with a bright part, so their bars, tags, frame and header stay bright.
- **What dims.** The fold row dims (§4). The title of steps[2] fades out from 0 to 300.

**§15, "Worked timing".** All four tables agree with my script: mailer steps[2] and [5], and price-cache steps[1] and [5]. So do the gutter numbers §15 gives, at every step:

- mailer 1, 2, 21, 22, 23, then 1 to 3, 22, none, 23 to 31;
- after 12 to 15, then 12 to 18, then 16 for `a-query`, then 18.

The `fileLine` values agree too: `old-send` is `null`, `try-send` is 25, and `a-query` is 18.

## B.4 Mechanical check

`r3check.py` checks:

- **Structure:**
  - unknown fields on panes and on the three kinds of entry, with the template's own errors for `ref`, `data` and `label` on a line;
  - an entry with both `text` and `lines`;
  - ids, derived ids included;
  - `start` and `skip`;
  - line breaks, and tabs expanded to four columns;
  - the depth of blocks, and a fold in a block;
  - a hidden line without an id, and a pane of folds only.
- **Steps:**
  - a step that names a derived id or an unknown id, in every field;
  - `show` and `hide`, and `show` while the pane or a holding block is hidden;
  - patch keys by type;
  - the visibility of what `focus`, `pulse`, `callout` and `camera` name.
- **Limits:** every limit of 3.9 and §11.
- **Warnings:** the five warnings of §13.
- **Derived values:**
  - gutter numbers at every step, `fileLine` and `folds`;
  - the `numbers` actions, and the action list and `minMs` of every step.

Results:

| File | Errors | Warnings |
|---|---|---|
| `code-mailer-retry.json` | 0 | 1: `on-error` sits inside `retry`, depth 2, over the recommended depth 1 of §11 (K5) |
| `code-price-cache.json` | 0 | 0 |
| `T1-trial-code.json` | 0 | 0 |

Round 2 reported no warning for the mailer example. By 3.9, going over a recommended value gives a warning, and §11 recommends depth 1.

Not mechanical: both trial panes lack `start`, so the text problem of K1 shows in every selection of the trial.

## B.5 Conformance to SPEC 0.15

Only what is wrong:

- **Line 3** names version 0.13 (K8).
- **§4** words the parts that move with a container more broadly than the new sentence of 3.10 point 3. No case meets the difference (K8).
- **Section 13, "Text is never cut".** A bubble that reaches below the pane's frame may leave the region the camera fits (K6).

Points 1 to 13 of 3.10 and its last paragraph otherwise conform.

## B.6 The author's doubts

3. **A pane without `start` gives no place in the file, even for an excerpt that starts at line 1.** Keep it.
   - A default of 1 puts a wrong line into `ref` for every excerpt that does not start at the top, as both trial panes would.
   - The cost of no default is one field for an excerpt that does start at the top. The example's `test` pane writes it.
   - Two changes are needed (K1):
     - a sentence in §1 that tells the model when to write `"start": 1`;
     - a text that does not dress excerpt numbers up as file lines.
4. **The callout margin is part of the pane's region at every step, so the code is drawn smaller even at steps without a callout.** Keep it.
   - **The camera cannot follow.** 3.8 moves it only with a `camera` action, and 3.7 keeps the margin in place, so the region cannot grow at the steps that have a callout.
   - **The cost is real.** 28 characters of the UI font are about a third of a 60-character code column, so a camera on that pane alone draws the code at about three quarters of its size.
   - **The fix is guidance.** Tell the model what a callout costs (K6).

## B.7 Findings

Totals: 0 BLOCKING, 2 SHOULD, 6 NIT.

### K1. SHOULD (doubt 3): in a pane without `start`, the selection text writes excerpt numbers as line numbers (§9, §1; `T1-trial-code.json`)

Where: §9, "Labels of objects that have none" and "Text patterns", for example `Line 17 of "<pane name>" (id a-fresh)`. §1, "**`start`.**".

What:

- **The text.** In a pane without `start`, `number` counts the excerpt, `fileLine` is `null` and `ref` has no `line`. Yet the text says `Line 3 of "mailer/src/send-all.ts (before)" (id b-send).`, followed by `Code: mailer/src/send-all.ts.`
- **The label.** It reads `mailer/src/send-all.ts (before) line 3`, and the core receives it in `onSelect`.
- **The effect.** An agent reads both as line 3 of the file, which is the place §2 says it does not get.

Proposed wording. Add to §9, after "Text patterns":

> In a pane without `start`, every label and pattern of this section writes `excerpt line` for `line` and `excerpt lines` for `lines`, as in `Excerpt line 3 of "<pane name>" (id b-send).` and `"<pane name> excerpt lines 2–3"`, and the first line of the pane ends with `, place in the file not given.` before its period.

In §1, replace the bullet "**`start`.**" with:

> - **`start`.** Give the number of the excerpt's first line in the file when you know it; a new file, or an excerpt from the top of a file, has `"start": 1`. Without `start` the gutter counts the excerpt from 1 and the agent gets no line numbers in the file.

### K2. SHOULD: the fold text names lines of the file at the last step, next to gutter numbers of the current step (§9; `code-mailer-retry.json` steps[0] and steps[1])

Where: §9, pane pattern: "Then, for each fold, a line `Not shown: lines 4–21 (18 lines).`".

What:

- **The two numberings.** `from` and `to` are counted as for `fileLine`, at the last step. The rest of the text uses the gutter numbers of the current step.
- **The contradiction.** At steps[0] and steps[1] of the mailer, `import-timing` is hidden, so the gutter numbers `export async function …` 21. Its own text says "Line 21", while the pane says lines 4–21 are not shown (B.2, case 1).

Proposed wording. Replace the fold sentence of the pane pattern with:

> Then, for each fold, a line `Not shown: 18 lines, lines 4–21 of the file.`, or `Not shown: 18 lines.` in a pane without `start`.

### K3. NIT: `from` of a fold has two readings (§9, row pane `folds`)

Where: "from the number the count has reached at the fold, over its `skip` lines".

What: for the mailer, "the count has reached" can be 3, the last number, or 4, the next number. The example `{ "count": 18, "from": 4, "to": 21 }` shows 4 is meant.

Proposed wording. Replace the sentence "`from` and `to` are the lines … over its `skip` lines." with:

> `from` is the `fileLine` that a line in the fold's place would have: `start`, plus the lines before the fold that have a `fileLine`, plus the counts of the folds before it. `to` is `from` + `skip` − 1.

### K4. NIT: the number of a line that appears fades in twice (§8.2)

Where: §8.2, `numbers`, "Comes from" and "What it draws".

What (B.2, case 3):

- **Two fades.** The number of a line that appears is part of its row (§4, "dims with the line"), and it also "fades in" with the `numbers` action. A builder who draws the gutter in the row's layer gets u², another gets u.
- **An empty action.** When the appearing line is the only difference, the step gets a `numbers` action that has nothing of its own to draw.
- **No example changes.** Every `numbers` action in the examples also has a line drawn at both steps whose number changes, so no table changes.

Proposed wording:

- In "Comes from", replace "where the number of at least one line differs between them" with "where at least one line drawn at both steps has a different number at each".
- After "A number that appears fades in, one that goes fades out." add:

  > A line that appears or disappears brings or takes its number with its own fade; the `numbers` action does not fade it again.

### K5. NIT: the recommended depth of blocks makes the mailer example warn (§11)

Where: §11, "Depth of blocks | 1 | 2". §1: "A block may hold one level of blocks, for a loop inside a loop or a `try` inside a loop."

What: by 3.9, `on-error` inside `retry` warns. So the guidance and the example produce a warning, as the three-part stack did in round 2 (A8).

Proposed wording: "| Depth of blocks | up to 2 | 2 |".

### K6. NIT (doubt 4): how far down the callout margin reaches, and what a callout costs (§7, §1)

Where: §7, "Callout margin" and "Regions".

What (B.2, case 4):

- **No anchor and no height.** The anchor of a bubble and the height of the margin are not given.
- **The cut.** A long callout on a low row runs below the frame. The pane's region is "its frame and its callout margin", so the bubble may be cut.

Proposed wording. Add to §7, "Callout margin":

> A callout's bubble starts level with the top of the row it points at, or of the header. The margin reaches down to the bottom of the lowest bubble the pane has at any step, below the frame if need be, and the pane's region with it.

Add to §1, "Common cases":

> - **Callouts cost width.** A pane with a callout at any step keeps its callout margin at every step, and a camera on that pane fits the margin too, so its code is drawn smaller throughout. Give callouts to a pane only where the story needs them; a short point can go into `say`.

### K7. NIT: a header wider than the columns below it (§7)

Where: §7, "Columns of a pane".

What: the header holds label, sublabel, mark glyph and badge, up to 60 + 60 + 24 characters (3.9). By 3.7 the pane is sized for its longest text. Which column takes up the extra width is not said. If the code column does not take it, a line's region ends short of the frame. No example meets it.

Proposed wording. Add to the bullet:

> When the header line, at its longest over all steps, is wider than these columns, the code column grows by the difference.

### K8. NIT: SPEC 0.15 (line 3, §4)

Proposed wording:

- Line 3: "Template file for `visuals/SPEC.md` version 0.15".
- §4, "Containers", replace the last sentence with:

  > The lines and inner blocks whose visibility the `appear` or `disappear` of a pane or a block changes move with that action and have none of their own (3.10 point 3).

VERDICT: accept
