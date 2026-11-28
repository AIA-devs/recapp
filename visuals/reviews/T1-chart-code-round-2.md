# Review: templates `chart` and `code`, round 2

Reviewer: independent. I wrote neither the files nor the first review. I read `visuals/SPEC.md` 0.12 in full, `visuals/reviews/T1-chart-code-round-1.md`, `visuals/spec/chart.md`, `visuals/spec/code.md`, the five examples `visuals/examples/chart-*.json` and `code-*.json`, and the trial scenes `visuals/reviews/T1-trial-chart.json` and `T1-trial-code.json`.

Step indexes start at 0, as in `steps[3]`. "3.8", "section 13" and so on mean sections of SPEC 0.12. "§5" means a section of the template file under review. Times are in milliseconds.

Tool, temporary, in the session scratchpad: `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/d629ef94-a877-4f56-ac4c-c758dc2048dc/scratchpad/r2check.py`. It checks a chart or code scene against SPEC 0.12 and the template file. With `--actions` it prints the action list and `minMs` of every step. With `--numbers` it prints the gutter numbers of every line at every step, and its `fileLine`. `mut.py` in the same folder runs 26 seeded faults against it.

---

# Part A: `chart`

## A.1 Findings of round 1

| Finding | Status | Reason, where not fully resolved |
|---|---|---|
| A1 Numbers as text | resolved | |
| A2 What a `value` action draws | resolved | |
| A3 Series looks against marks and rings | resolved | |
| A4 What holds a value; which mark it is drawn with | resolved | Deliberate difference accepted: focus rule 2 of 3.4 now reaches through containers at any depth, so a listed plot keeps its values bright |
| A5 Ghost behind the bar | resolved | |
| A6 Gap in a stacked bar | resolved | |
| A7 Value labels while bars move | resolved | |
| A8 Regions | resolved | |
| A9 Header, requests, 3.10 statement | partly resolved | Line 3 names SPEC 0.9, not 0.12, and §14 has no entry for 3.10 point 13 (A9 below) |
| A10 Text patterns | resolved | |
| A11 Focus sentence | resolved | |
| A12 Hints, a missing error, unclear sentences | resolved | |
| A13 Examples | resolved | Deliberate difference accepted: the stacked example has two series |
| A14 `delta` | resolved | |

## A.2 Conformance to SPEC 0.12

| 3.10 point | Where chart.md states it | Result |
|---|---|---|
| 1 Object types | §2, §3, §6, §9 | Conforms. Values are visible only while they have a number, carried by the `value` action. §3 narrows `mark` on a value; see point 9 |
| 2 Lines | §4 | Conforms: none |
| 3 Containers | §4 | Conforms |
| 4 Step fields | §5 | Conforms. `values` is applied first; the ghost and the struck old number leave as momentary fields do |
| 5 Never dimmed | §4 | Conforms |
| 6 Action kinds | §8.2 | Conforms. How a stacked bar moves is left open (A2) |
| 7 Movers | §8.1 | Conforms: none |
| 8 Numbers as text | §10 | Conforms. The tick rule gives the same text as the common rule for every axis (doubt 1, A9) |
| 9 References | §6 and §14: "no narrowing" | Contradicted by §3, which allows `mark` on a value only "while it is drawn" (A6) |
| 10 Selection text | §9 | Conforms |
| 11 Limits | §11 | Conforms |
| 12 Validation errors | §13 | Conforms. Every row has a hint |
| 13 Rows that open and close | not stated | Not used. §14 should say so (A9) |
| Last paragraph | §12 | **The plot's mark glyph** sits on the bottom-left corner. Section 13 puts it after the title on every frame with a title, including frames a template adds (A1). Bars, segments and points get places of their own, which the paragraph allows |

These are all the places where the file contradicts a common rule or goes beyond 3.10:

- §12, row "Plot": "its outline carries the mark with the glyph on the bottom-left corner". This contradicts section 13 (A1).
- §3, row "`mark`, `focus`, `pulse`, `camera`", column value: "yes, while it is drawn". This contradicts §6 and §14 (A6).
- Line 3: "version 0.9" (A9).

## A.3 Time

I worked out two steps of each example that §15 does not cover, by hand from §8 and 3.8, and checked them with `r2check.py --actions`. In every action below the targets are given before the times.

**`chart-api-latency.json` steps[1].** The camera stays on `[latency]`, so T0 = 0. The focus goes from `[old]` to none.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `set:old.list` | old.list | 0 | 800 |
| `set:old.search` | old.search | 0 | 800 |
| `focus` | — | 0 | 800 |
| `pulse:slo` | slo | 0 | 300 |
| `callout:0` | old.search | 0 | 300 |

`minMs` = 800. **No single answer** for the frame: the cross of `error` comes between the end of the bar and its label "820" (and "1450"). Either the label moves, or space for it was kept from step −1. The file says neither (A3).

**`chart-api-latency.json` steps[5].** The camera goes from `[search, slo]` to `"all"`: T0 = 800. `new.search` goes from 260 back to 180 and `p95` from 230 back to 210. Both are drawn at steps 4 and 5, so both are changed. Neither step has a focus.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `set:new.search` | new.search | 800 | 800 |
| `value:new.search` | new.search | 800 | 800 |
| `value:p95` | p95 | 800 | 800 |

`minMs` = 1600. The ghost is a 2 px line at 260 with the faint fill from 180 to 260. The struck "260" stands before "180". The pill cross-fades from `−82 %` to `−88 %`; the tile from `230` to `210`, and its pill from `−72 %` to `−74 %`. **No single answer:** whether the new tick of `ok` and the `delta` pill ride with the shrinking end of the bar (A3, A7).

**`chart-ci-duration.json` steps[1].** T0 = 0.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `focus` | tests | 0 | 800 |
| `callout:0` | tests.b312 | 0 | 300 |

`minMs` = 800. Single answer.

**`chart-ci-duration.json` steps[2].** T0 = 0. The focus goes from `[tests]` to none.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `set:tests.b314` | tests.b314 | 0 | 800 |
| `focus` | — | 0 | 800 |
| `pulse:b314` | b314 | 0 | 300 |
| `callout:0` | b314 | 0 | 300 |

`minMs` = 800. **No single answer:** where the tick of `ok` sits on the point `tests.b314`. A point is "a body" with its status glyph on the top-left corner, but it has no size (A5).

**`chart-ci-stages.json` steps[2].** T0 = 0. The category `after` appears, and its two segments move with that action.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `appear:after` | after | 0 | 800 |
| `focus` | after | 0 | 800 |
| `title` | — | 0 | 300 |

`minMs` = 800. **No single answer:** at t = 400, `install.after` reaches 0.45. `rest.after` either grows from its own base, 0.9 to 5.05, which leaves a gap, or stands on `install`, 0.45 to 4.6. The sum label is at 5.05 or at 4.6 (A2).

**`chart-ci-stages.json` steps[3].** The camera goes from `[stages]` to `"all"`: T0 = 800.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `appear:total` | total | 800 | 800 |
| `focus` | total | 800 | 800 |

`minMs` = 1600. Single answer.

**§15, "Worked timing".** All seven tables agree with my script, action for action and in order: api-latency steps[3] and [4], ci-duration steps[3], [4] and [5], and ci-stages steps[1] and [4]. So do the axes (0 to 1600 with d = 200, 0 to 20 with d = 5, 0 to 16 with d = 2), the pills, and the bar end of 220 at t = 1200. One sentence is missing. For ci-stages steps[4], §15 does not say what the sum label shows while `install.after` is changed: a struck `9.2` before `10.7`, or a struck `0.9` somewhere (A2).

## A.4 Mechanical check

`r2check.py` checks the following:

- unknown fields;
- id patterns and unique ids, derived value ids included;
- every limit of 3.9 and §11;
- `better` without `before`;
- `stacked` and `horizontal` on a line plot;
- `delta` without side-by-side bars and both roles;
- series value keys that name no category, and two series with one role;
- `values` keys that name a series, a category or nothing, and numbers that are not finite;
- the warning for an entry that changes nothing;
- `show` and `hide` by type, an id in both, `show` of an object that is not hidden, and `show` while the plot is hidden;
- patch keys by type, and the statuses a value accepts;
- the visibility of what `focus`, `pulse`, `callout` and `camera` name, a value without a number included;
- negative numbers and a drawn series above a hidden one on a stacked plot;
- the value range and the tick texts;
- the action list and `minMs` of every step.

It catches all 13 seeded chart faults. One of them, `mark` on a value that is not drawn, can only be a warning, because the file contradicts itself there (A6).

**Result: no violations and no warnings** in `chart-api-latency.json`, `chart-ci-duration.json`, `chart-ci-stages.json` and `T1-trial-chart.json`.

Not mechanical:

- `T1-trial-chart.json`, `tiles[1]`: `memory` has `change: "changed"`. §1 now asks for a tile mark only for a new measure or one measured differently. This is guidance, not a rule.
- `T1-trial-chart.json`: the trial predates `delta`. Under §1 it would now set `"delta": true`.

## A.5 Read-through: the three fills in both themes

Section 13 fixes no tone values, so I took sample tones. Light theme: paper `#ffffff`, middle `#8a8a8a`, ink `#1c1c1c`, accent `#e5197e`. Dark theme: paper `#141414`, middle `#8a8a8a`, ink `#ececec`, accent `#ff5aa8`. The figures are contrast ratios, light / dark.

| Drawn over the fill | Its tone | dark fill (ink 45 %) | light fill (middle 30 %) | accent fill (accent 35 %) |
|---|---|---|---|---|
| Unmarked outline, keyboard focus, error hatch, tick, cross on its disc | ink | 5.97 / 3.89 | 12.42 / 10.02 | 9.69 / 8.76 |
| `removed` outline, hover ring, ghost line, slash of `off` on a segment | middle | **1.21 / 1.33** | 2.52 / 3.43 | 1.96 / 3.00 |
| `added` and `changed` outline, mark glyph, selection, pointing | accent | **1.54 / 1.59** | 3.21 / 4.10 | 2.50 / 3.59 |
| The halo; the inside of a hollow ghost point | paper | 2.85 / 4.01 | 1.37 / 1.56 | 1.76 / 1.78 |

| Fill against fill | Light / dark |
|---|---|
| dark against light | 2.08 / 2.58 |
| dark against accent | 1.62 / 2.25 |
| **light (`before`) against accent (`after`)** | **1.28 / 1.14** |
| **a dimmed dark bar against a bright light bar** | **1.01 / 1.02** |

What this shows:

- **The halo carries the weak strokes.** On the dark fill, middle-tone and accent strokes read only through their 1.5 px paper halo, as a pale line with a faint core. The line style still shows. I accept that.
- **Before and after differ in hue only.** These are the two looks of the most common chart, and their lightness is nearly the same.
- **Dimming makes two looks one.** A dimmed bar of the dark look has the fill of a bright bar of the light look. Only the outline tells them apart.
- **On a line plot, three things are drawn as middle-tone lines:** a threshold (1 px), the old segments of a ghost (1 px) and the light series (2 px).
- **No choice of mix fixes it.** I searched every combination of the three mix values from 10 % to 95 % in steps of 5, in both themes.
  - Counting every stroke over every fill and every pair of fills, the best set (ink 80 %, middle 10 %, accent 35 %) just reaches 1.5, and only with a nearly black dark fill, on which ink strokes read at 1.53.
  - Once a dimmed bar must also differ from a bright bar of another look, no set gets past 1.20.

  So the fill cannot carry the series on its own, and the claim at the end of §11 is not met (A4).

Other things the read-through found are findings A2, A3, A5, A6, A7 and A10.

## A.6 The author's doubts

- **Doubt 1, fixed decimals on ticks.** `chart.md` agrees with 3.10 point 8. With m one of 1, 2, 5, giving every tick max(0, −k) decimals is exactly "the fewest that tell them apart". With one decimal fewer, 0 and d, or d and 2d, round to the same text. So both rules give the same text on every axis. The file restates the rule as its own formula, though, and should cite the common rule instead (A9).
- **Doubt 2, three stacked parts always warn.** Yes: make the recommended limit 3 on stacked plots only. Keep it at 2 for bars side by side and for lines (A8).
- **Doubt 5, `delta` only for side-by-side bars with roles.** Keep it that way. A stacked before and after compares two totals, and a tile with `before` already says that with the same pill. Category roles would be a second way to say one thing. Add one line of guidance (A10).

## A.7 Findings

Totals: 1 BLOCKING, 7 SHOULD, 2 NIT.

### A1. BLOCKING: the plot's mark glyph is on the bottom-left corner; section 13 puts it after the title (§12, row "Plot")

Where: §12, row "Plot": "A frame drawn like a table: its outline carries the mark with the glyph on the bottom-left corner, the badge sits at the right end of its header line".

What:

- **The common rule.** Since 0.11, section 13 says: "On every frame with a title, whether an open node, a group, a lane, a table or a frame a template adds, the status glyph sits before the title, the mark glyph after it, and the badge at the right end of the title bar."
- **The plot is such a frame.** §7 calls it "a frame with its label on a header line".
- **3.10 forbids the change.** Its last paragraph forbids changing the place of a fact on the object types of section 13.
- **The row contradicts itself.** "Drawn like a table" now means the glyph after the title.

A builder who follows this row puts the glyph where section 13 forbids it.

Proposed wording. Replace the row with:

> | Plot | A frame with a title, as SPEC section 13 says for every such frame: its outline carries the mark, the mark glyph sits after the label on the header line, and the badge at the right end of the header line. A plot has no status. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the frame |

### A2. SHOULD: how a stacked bar moves, and where a changed segment shows its old number (§8.2, §5; `chart-ci-stages.json` steps[2] and steps[4])

Where: §8.2, the second bullet of "What each action draws" and the paragraph on `appear` and `disappear`. §5, "Changed numbers".

What:

- **"From the baseline".** §8.2 says a value that gets a number "grows from the baseline", and that each value of a series or category that appears "grows from the baseline". A segment stands on the segment below it. §15 reads this for steps[1] as "grow from the top of `install`", which is not what §8.2 says.
- **The segments above.** Only the first bullet moves the segments above a segment, and only for a value drawn at both steps. Nothing moves them when a middle segment gets or loses its number.
- **Two builds.** In steps[2], at t = 400, one build draws `rest.after` from 0.9 to 5.05 above a gap. Another draws it from 0.45 to 4.6 (A.3).
- **The old number of a segment.** By §5 a changed value "shows its old number struck through next to the new one", but by §7 a segment has no label. In steps[4], `install.after` is changed, and it is open whether a struck "0.9" appears somewhere or the sum label shows a struck "9.2".

Proposed wording. Add after the bullets of "What each action draws" in §8.2:

> **Stacked bars.** At every moment the segments of a bar stand on each other from the baseline, in `series` order. The height of each segment runs from its height at step N−1 to its height at step N along e(u), over the action that changes it: its `value` action, or the `appear` or `disappear` of its series, its category or the plot. A segment that is not drawn has height 0. So the segments above a segment that grows, shrinks, comes or goes move with it, and the bar of a category that appears grows from the baseline as a whole.

In the second bullet and in the paragraph on `appear`, after "grows from the baseline", add "(on a stacked plot, as "Stacked bars" says)".

Add to §5, after the paragraph "Changed numbers":

> A segment of a stacked bar has no label of its own. When it is changed, the sum label of its bar shows the old sum struck through before the new one, if the two differ, and the ghost marks the old sum (section 12).

In §15, steps[4] of `chart-ci-stages.json`, add: "The sum label shows `9.2` struck through before `10.7`."

### A3. SHOULD: the glyphs beyond a bar have no reserved place, so the label moves (§7, §12; `chart-api-latency.json` steps[1] and steps[5])

Where: §12, row "Bar or segment": "Beyond the end of a bar sit, in this order, the status glyph, the mark glyph and the value label". §7, "Value labels": "Space for the longest label of every value over all steps, struck old number and pill included, is reserved".

What:

- **Steps[1].** `set` gives `old.list` and `old.search` the status `error`, so a cross comes between the end of each bar and its label. The space reserved in §7 does not include the glyphs. Either the label and the pill jump by the width of a glyph, which "What never moves" forbids, or a gap is kept beyond every bar, which nothing asks for.
- **Steps[5].** The bar shrinks from 260 to 180 while a tick comes in. §8.2 lets the label ride with the end of the bar, but not the glyphs or the pill.

Proposed wording. In §12, replace the sentence quoted above with:

> Beyond the end of a bar sit, in this order, the status glyph, the mark glyph, the value label and, with `delta`, the pill. When any value of the plot has a status other than `idle` or a mark at any step, a place for each of the two glyphs is kept beyond every bar of the plot from step −1, so nothing moves when a glyph comes or goes. During a `value` action the glyphs, the label and the pill ride with the end of the bar.

In §7, "Value labels", replace "struck old number and pill included" with "struck old number, pill and the glyph places of section 12 included".

### A4. SHOULD: the three fills do not stay apart as §11 says (§12 "Fills", §11)

Where: §12, the table "Fills". §11, last paragraph: "three fills are the most that stay apart from each other and from every outline, glyph and ring of SPEC section 13".

What: A.5 measures it.

- **Before and after** differ in hue only: 1.28 in the light theme, 1.14 in the dark.
- **A dimmed dark bar** has the fill of a bright light bar.
- **No mix of three values** keeps a dimmed bar apart from a bright bar of another look; the best gets 1.20.

The lighter "before" fill and a stronger "after" fill help the commonest pair the most. The sentence in §11 should stop promising what the fill alone cannot do.

Proposed wording. In the table "Fills", change the light look to "middle tone mixed 20 % into the paper" and the accent look to "accent mixed 55 % into the paper". With the sample tones of A.5 this gives:

- before against after: 2.00 / 2.06;
- dark against light: 2.32 / 3.06;
- dark against accent: 1.16 / 1.48.

The last pair meets only when there are three series, or an unroled series next to an `after`.

Replace the last paragraph of §11 with:

> Three series is the hard limit. A fill never tells the series alone: on bars side by side the slot tells it too, on a stacked bar the place in the stack, on a line plot the shape of the points. A mark, a status or a ring drawn over a fill reads through its paper halo. A story that needs a fourth series is two scenes.

### A5. SHOULD: a point has no size, an unclear fill, and glyphs and a ghost that collide (§12, rows "Point" and "Ghost", "Fills")

Where: §12, row "Point": "A body: its outline carries the mark, its mark glyph sits on the bottom-left of its box, its status glyph on the top-left". The table "Fills": "square points filled dark", "diamond points filled accent". Row "Ghost": "a hollow point in the middle tone at the old place, and the old segments to its neighbours, 1 px, in the same tone".

What:

- **No size.** A point has none. At the size of a point on a line, a glyph on its top-left and one on its bottom-left cover the point and the segments that meet it. `chart-ci-duration.json` steps[2] and steps[5] give points the status `ok` (A.3).
- **Error.** As a body, a point with `error` is hatched, and a hatch on a point cannot be read.
- **"Filled accent".** This reads as the full accent or as the 35 % fill. On a full accent diamond, an `added` or `changed` outline, which is accent, cannot be seen.
- **The ghost point** has no shape. In a round shape it is a light-look point with another outline.
- **The old segments** are 1 px in the middle tone, exactly like a threshold.

Proposed wording. Replace the row "Point" with:

> | Point | 8 px across, in the shape of its look, filled with its look's bar fill. Its outline carries the mark, ink when there is none. Above the point sit, from left to right, the status glyph, the mark glyph and, at a step where it is changed, its value label, as beyond the end of a bar. `error` draws its cross there and hatches nothing. Selection, hover, keyboard focus and pointing are rings outside the point; a pulse is an ink ring that grows from it |

In the table "Fills", write the column "Line and point" as "ink line, square points", "middle-tone line, round points" and "accent line, diamond points".

In the row "Ghost", replace "a hollow point in the middle tone at the old place, and the old segments to its neighbours, 1 px, in the same tone" with:

> a hollow point of the series' shape at the old place, outlined in the middle tone, and the old segments to its neighbours, 1 px, in the middle tone mixed 50 % into the paper, so that they are not read as a threshold

In §3, column value, row "Callout place", replace "on a point, above it" with "on a point, above what sits above it".

### A6. SHOULD: §3 narrows `mark` on a value; §6 and §14 say nothing is narrowed (§3, §6, §14)

Where: §3, row "`mark`, `focus`, `pulse`, `camera`", column value: "yes, while it is drawn". §6: "`focus`, `pulse`, `callout` and `camera` may name a value only where it is drawn". §14: "References (point 9): no narrowing".

What: by §3, `mark` on a value without a number is an error. By §6 and §14, it is allowed, as 3.6 allows `mark` on objects that are not visible, like `set`. One validator rejects the scene and another accepts it.

Proposed wording. In §3, split the row in two:

> | `mark` | yes | yes | yes | yes | yes, at any step, like `set` (3.6) | yes |
> | `focus`, `pulse`, `camera` | yes | yes | yes | yes | yes, while it is drawn | yes |

### A7. SHOULD: `delta` pills for a series that is hidden (§2, §8.2; `chart-api-latency.json` steps[0] and steps[1])

Where: §2, `delta`: "each category where both have a number shows the change". §8.2, `appear`: "… `delta` pills and thresholds fade in linearly".

What: in steps[0] and steps[1] the series `new` is hidden, but both values of every category have a number. By §2 the four pills are drawn from step −1, beyond bars that are not drawn. By §8.2 they fade in with `appear:new` at steps[2]. Nor does any sentence say when a pill comes or goes when one of its values gets or loses a number.

Proposed wording. In §2, replace "each category where both have a number" with "each category where both values are drawn". Add to §8.2, "What each action draws":

> - A `delta` pill is drawn while both of its values are drawn. It fades in or out, linearly, with the action that makes the second of them drawn or the first of them not drawn: an `appear`, a `disappear` or a `value` action.

### A8. SHOULD: a stack of three parts always warns (doubt 2; §11)

Where: §11, row "Series": recommended "up to 2", hard 3.

What:

- **The warning fires on the common case.** A total split into three parts (install, build and test; CPU, I/O and wait) is the usual stacked chart. Yet every such scene warns.
- **Models learn the wrong lesson.** A warning that fires on the common case teaches a model to merge parts it should keep, or to ignore warnings.
- **The reason holds only for side-by-side and line plots.** The recommendation of two fits a before and an after. A stack has no before and no after in its series.

Proposed wording. Replace the row with:

> | Series | up to 2; up to 3 on a stacked plot | 3 |

### A9. NIT: tick text restated, header version, point 13 (doubt 1; line 3, §10, §14)

Where: line 3, "version 0.9". §10, "Tick labels". §14.

What:

- **The tick rule agrees but is restated.** The rule in §10 gives the same text as 3.10 point 8 for every axis (A.6). It is written as a formula of its own, and that can drift from the common rule.
- **Negative ticks.** The sign of a tick below 0 is not given.
- **The header** names SPEC 0.9.
- **§14** has no entry for point 13.

Proposed wording. Replace the bullet "Tick labels" in §10 with:

> - **Tick labels.** Tick i of the value axis is i × d, computed as the integer i times m and then scaled by 10^k. The ticks are written as 3.10 point 8 says for the ticks of an axis; with d = m × 10^k and m one of 1, 2, 5, that is max(0, −k) decimals on every tick: `0.0`, `0.5`, `1.0`. A tick below 0 has the sign `−` (U+2212). The last tick is followed by a space and the plot's `unit`.

Line 3: "Template file for `visuals/SPEC.md` version 0.12". Add to §14: "Rows that open and close (point 13): none."

### A10. NIT: guidance for a stacked before and after, and two sentences (doubt 5; §1, §6, §9)

Proposed wording:

- §1, Common cases, add:

  > - **A stacked before and after** is two categories, as in `chart-ci-stages.json`, and a tile with `before` gives the change of the total. `delta` is only for bars side by side.

- §6: "every series after a hidden series in `series` order is hidden too" reads as a rule that hides series, and then the error below it could never occur. Write "must be hidden too".
- §9, value relations: on a stacked plot a segment's number is not its height, so `above` and `below` against a threshold mislead. Add: "On a stacked plot a value has no `above` or `below`."

VERDICT: changes required

---

# Part B: `code`

## B.1 Findings of round 1

| Finding | Status | Reason, where not fully resolved |
|---|---|---|
| B1 Derived `ref` points at the wrong line | partly resolved | `start` has a default, so a pane that "gives" it cannot be told from one that does not after normalisation, and `fileLine` is given without it (B2). The deliberate difference itself, no line in `ref` without `start`, is accepted |
| B2 A callout lands on the next pane | resolved | |
| B3 Block bar, one-row blocks, regions | resolved | |
| B4 Two panes, one label | resolved | |
| B5 Nested blocks | resolved | |
| B6 Folds | resolved | |
| B7 Header, requests, 3.10 statement | partly resolved | Line 3 names SPEC 0.9, not 0.12, and §14 has no entry for point 13 (B9) |
| B8 Text patterns | resolved | |
| B9 `off` reads as dimmed | resolved | |
| B10 Readability | resolved | Deliberate difference accepted: `lang` waits |
| B11 Wide scenes | resolved | |
| B12 One pane or two | resolved | |
| B13 Hints and errors | resolved | |
| B14 The blank line | resolved | |

## B.2 Conformance to SPEC 0.12

| 3.10 point | Where code.md states it | Result |
|---|---|---|
| 1 Object types | §2, §3, §9 | Conforms |
| 2 Lines | §4 | Conforms: none |
| 3 Containers | §4 | Conforms |
| 4 Step fields | §5 | Conforms: none |
| 5 Never dimmed | §4 | Conforms. Whether a fold row dims is not said (B8) |
| 6 Action kinds | §8.2 | Conforms |
| 7 Movers | §8.1 | Conforms: none |
| 8 Numbers as text | §10 | Conforms |
| 9 References | §2 | Conforms: a narrowing, stated |
| 10 Selection text | §9 | Conforms. A fold gives the agent nothing (B5) |
| 11 Limits | §11 | Conforms |
| 12 Validation errors | §13 | Conforms. Every row has a hint |
| 13 Rows that open and close | not stated | Not used: a fold never opens. §14 should say so (B9) |
| Last paragraph | §12 | **The pane's mark glyph** sits on the bottom-left corner, against section 13 (B1). Rows and block bars get places of their own, which the paragraph allows |

These are the places where the file contradicts a common rule or goes beyond 3.10:

- §12, row "Pane": "its outline carries the mark, with the glyph on the bottom-left corner" (B1).
- Line 3: "version 0.9" (B9).

## B.3 Time

**`code-mailer-retry.json` steps[4].** T0 = 0. No number changes.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `focus` | on-error | 0 | 800 |
| `callout:0` | give-up | 0 | 300 |

`minMs` = 800.

- By rule 2 of 3.4, `give-up` and `wait` stay bright.
- `retry` and `mailer` are containers with a bright part, so the bar and tag of `retry` and the frame and header of `mailer` stay bright.
- **No single answer:** whether the fold row `⋯ 18 lines` dims. It is neither an object nor the pane's frame or label (B8).

**`code-mailer-retry.json` steps[6].** The camera goes from `[test]` to `"all"`: T0 = 800. Neither step has a focus.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `set:t-retries` | t-retries | 800 | 800 |
| `set:t-gives-up` | t-gives-up | 800 | 800 |
| `set:test` | test | 800 | 800 |

`minMs` = 1600. Single answer. After B1, the badge "2 passed" sits at the right end of the header of `test`.

**`code-price-cache.json` steps[2].** T0 = 0. `lookup` appears, so positions 5 and 6 of `after` get 16 and 17. Positions 7, 9 and 10 go from 16, 17, 18 to 18, 19, 20.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `appear:lookup` | lookup | 0 | 800 |
| `focus` | lookup | 0 | 800 |
| `callout:0` | a-fresh | 0 | 300 |
| `numbers:after` | after | 0 | 800 |

`minMs` = 800. Single answer: the new numbers 16 and 17 fade in with the `numbers` action, together with the lines' own `appear`.

**`code-price-cache.json` steps[4].** T0 = 0. `a-store` appears at position 8 with 19. Positions 9 and 10 go from 19, 20 to 20, 21.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `appear:a-store` | a-store | 0 | 800 |
| `focus` | a-store | 0 | 800 |
| `pulse:a-store` | a-store | 0 | 300 |
| `numbers:after` | after | 0 | 800 |

`minMs` = 800. Single answer.

**§15, "Worked timing".** All four tables agree with my script: mailer steps[2] and [5], and price-cache steps[1] and [5]. So do the gutter numbers §15 gives:

- mailer at steps[1]: 1, 2, 21, 22, 23; at steps[2]: 1 to 3, 22, none, 23 to 31;
- after at steps[0] and steps[1]: 12 to 15, then 12 to 18.

The `fileLine` values agree too: `old-send` is `null`, `try-send` is 25, and `a-query` is 18 at every step.

## B.4 Mechanical check

`r2check.py` checks the following:

- unknown fields on panes and on the three kinds of entry, with the template's own errors for `ref`, `data` and `label` on a line;
- an entry with both `text` and `lines`;
- ids, derived ids included;
- `start` and `skip`;
- line breaks, and tabs expanded to four columns;
- the depth of blocks, and a fold in a block;
- a hidden line without an id;
- a step that names a derived id or an unknown id, in every field;
- `show` and `hide`, `show` while the pane or a holding block is hidden, and patch keys by type;
- the visibility of what `focus`, `pulse`, `callout` and `camera` name;
- every limit of 3.9 and §11;
- the four warnings of §13;
- gutter numbers at every step, `fileLine`, the `numbers` actions, and the action list and `minMs` of every step.

It catches all 13 seeded code faults.

**Result: no violations and no warnings** in `code-mailer-retry.json`, `code-price-cache.json` and `T1-trial-code.json`.

Not mechanical:

| File | Where | What |
|---|---|---|
| `T1-trial-code.json` | steps[1] | The camera fits `before`, whose region is its frame. The callout on `b-send` sits in the margin outside that frame (B4) |
| `T1-trial-code.json` | both panes | No `start`, yet every line gets a `fileLine` from 1, and each pane reports `start: 1` (B2) |
| `code-mailer-retry.json` | pane `test` | A new file shown from its first line, without `start`, so the agent gets no line numbers for it (B2) |
| `code-mailer-retry.json`, changed | steps[2], with `old-send` hidden instead of marked removed | The gutter at steps[6] shows 22, —, 23 … 31. `fileLine` gives 22, 23, 24 … 32: every line below is one off, and nothing warns (B3) |

## B.5 Read-through: folds, nested blocks and `fileLine` together

The example is `code-mailer-retry.json`, pane `mailer`: a fold of 18 after position 3, and `on-error` nested in `retry`.

- **The gutter.** At steps[0] and [1] it shows 1, 2, then 21, 22, 23: the fold stands for lines 3 to 20 of the old file. From steps[2] on it shows 1, 2, 3, 22, then nothing for `old-send`, then 23 to 31: the fold stands for lines 4 to 21. The fold row itself has no number. This matches §5.
- **Nested blocks.** Two bars, `retry` in the outer place and `on-error` in the inner one. Both tags share no row, so the tag margin holds one tag per row. The `lines` field of `retry` lists its eight lines, those of `on-error` included. This matches §7, §9 and §12.
- **What the agent gets.**
  - `give-up` has `number` 27 and `fileLine` 27, with `Code: worker/src/mailer.ts:27.` This is right.
  - A click on the fold row hits no object of its own, so it selects the pane. The pane's payload has `start`, `lineCount` 14 and `lines 1–31 at this step`. Nothing says that lines 4 to 21 are not shown.
  - A selection rectangle over the fold row returns `mailer.3` with `fileLine` 3 and `mailer.4` with 22, and nothing between them (B5).
- **A pane without `start`.** The `test` pane: §1 says the agent gets no line numbers, but `fileLine` and `number` are both 1 to 13, and the pane reports `start: 1` (B2).

## B.6 The author's doubts

- **Doubt 3, the callout margin widens a pane even where the camera fits only that pane.** Keep the margin at every step: 3.7 keeps it in place. The camera cannot follow it step by step, because 3.8 has a `camera` action only when the camera's value changes. What must change is the region, not the margin: today the margin lies outside the pane's region, so a callout can be cut where the camera fits that pane (B4).
- **Doubt 4, a line hidden at the last step still counts in `fileLine`.** Change the rule. `fileLine` becomes the gutter number at the last step, counted as if the pane were drawn there. Add a warning for a line that is drawn earlier and hidden at the end (B3).

## B.7 Findings

Totals: 1 BLOCKING, 4 SHOULD, 4 NIT.

### B1. BLOCKING: the pane's mark glyph is on the bottom-left corner; section 13 puts it after the title (§12, row "Pane")

Where: §12, row "Pane": "A frame, drawn like a table: its outline carries the mark, with the glyph on the bottom-left corner; the badge sits at the right end of the header".

What: a pane is a frame with a title (§7: "a frame with a header line"). Section 13 puts the mark glyph of every such frame after the title, and 3.10 forbids moving it, as in A1. `mailer` (`changed`) and `test` (`added`) in `code-mailer-retry.json` both carry the glyph.

Proposed wording. Replace the row with:

> | Pane | A frame with a title, as SPEC section 13 says for every such frame: its outline carries the mark; the header line holds the label in the monospace font, then the sublabel, then the mark glyph, and the badge at its right end. A pane has no status. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the frame |

### B2. SHOULD: `start` has a default, so whether a pane gives it is lost, and `fileLine` is given without it (§1, §2, §9)

Where:

- §2: `start` "Default 1, and then the selection gives no line numbers in `ref`";
- §9: pane `start` "With its default filled in";
- §9: line `fileLine`, counted "from `start`";
- §9: line `ref`, "when the pane has a `ref` and a `start`";
- SPEC section 11: the `value` is normalised and "defaults are filled in".

What:

- **The normalised value always has a `start`.** A builder who builds the payload from it writes `worker/src/mailer.test.ts:5` for a pane without `start`. A builder who keeps the original writes no line.
- **The payload contradicts itself.** Either way the item carries `fileLine: 5` and the pane `start: 1`: line numbers in the file that §1 says the agent does not get.
- **Where it happens.** The `test` pane of `code-mailer-retry.json` and both panes of the trial.

Proposed wording. Replace the row `start` of §2 with:

> | `start` | no | Integer of at least 1: the number in the file of the pane's first line, folded or not. No default: without it the gutter counts from 1 and the selection gives no place in the file (section 9). Normalisation does not fill it in |

In §9:

- the row pane `start`: "| pane | `start` | As written, or `null` |";
- the row line `fileLine`: append "`null` for every line of a pane without `start`";
- the row line `ref`: replace "when the pane has a `ref` and a `start`; without `line` when `fileLine` is `null` or the pane has no `start`" with "when the pane has a `ref`; without `line` when `fileLine` is `null`".

In §1, "**`start`.**": replace "the agent gets no line numbers in `ref`" with "the agent gets no line numbers in the file".

In `code-mailer-retry.json`, pane `test`, a new file shown from its first line: add `"start": 1`.

### B3. SHOULD: a line hidden at the last step still counts in `fileLine` (doubt 4; §9, §13)

Where: §9, line `fileLine`: "every line of the pane whose mark at the last step … is not `removed`, hidden lines included".

What:

- **A model hides a line to mean "deleted".** It hides `old-send` at steps[2] instead of marking it `removed`.
- **The gutter and `fileLine` part.** The gutter at the last step shows the file without that line. `fileLine` still counts it, so every `ref` below is one line off: 32 for the closing brace that the gutter numbers 31 (B.4).
- **Nothing warns.**
- **The common rule backs the gutter.** In 3.5, hidden means "not drawn", not "not in the file". The gutter already reads it that way. So at the last step, `fileLine` should be what the gutter shows.

Proposed wording. Replace the row line `fileLine` of §9 with:

> | line | `fileLine` | The line's number in the file as the pane shows it at the last step of the scene, the same at every step: its gutter number at the last step, counted as if the pane were drawn there. `null` for a line that has no number there, because it is drawn `removed` or is hidden, and for every line of a pane without `start` |

Add to the warnings of §13:

> | A line drawn at an earlier step and hidden at the last step, not drawn `removed` there | `Line 5 of pane "mailer" is hidden at the last step, so it has no number in the file. If this work removed it, mark it "removed" instead of hiding it.` |

In §15, mailer steps[2], replace "equals its number at step 2 here, because step 2 already draws the file as it is after the work" with "equals its number at the last step, steps[6], which here is already its number at step 2".

### B4. SHOULD: the callout margin is outside its pane's region, so a callout can be cut (doubt 3; §7)

Where: §7, "Regions": "a pane, its frame; a block, its rows from the block bar to the end of the code column, with its tag; a line, its row from the mark bar to the end of the code column".

What:

- **The trial.** At `T1-trial-code.json` steps[1] the camera fits `before`. The callout on `b-send` stands in the margin right of the frame, outside the fitted region. In a 16:9 picture the frame of `before` fills the width, so the bubble is cut. Section 13 says "Text is never cut".
- **Lines and blocks** have the same gap: a `camera` on a line with a callout leaves the callout outside.
- **The region must stay fixed.** 3.8 has a `camera` action only when the camera's value changes. So the region of a pane cannot grow at the steps that have a callout.

Proposed wording. Replace the bullet "Regions" of §7 with:

> - **Regions** for `camera`, `fit`, `point` and the selection rectangle: a pane, its frame and its callout margin; a block, its rows from the block bar to the end of the code column, with its tag; a line, its row from the mark bar to the end of the code column. When the pane has a callout margin, the region of a block or a line runs on to the right edge of the margin. A pane with a margin is fitted with it at every step, so its code is drawn a little smaller.

### B5. SHOULD: a fold gives the agent nothing (§2, §9)

Where: §2, row "Fold": "A fold has no id, is not an object, cannot be named or selected". §9, pane fields and text.

What (B.5):

- **A click on a fold row** hits only the pane, so it selects the pane.
- **The pane's payload** says `lines 1–31 at this step`, a range that includes 18 lines the viewer cannot see. Nothing names them.
- **A rectangle around the fold** returns two lines with `fileLine` 3 and 22, and nothing says why they are not next to each other.

An agent then assumes it has seen, or can quote, lines 4 to 21.

Proposed wording. Add to §2, row "Fold": "A click on a fold row selects its pane."

Add to §9, extra item fields:

> | pane | `folds` | One entry per fold, in order: `{ "count": 18, "from": 4, "to": 21 }`. `from` and `to` are the lines of the file it leaves out, counted as for `fileLine`: from the number the count has reached at the fold, over its `skip` lines. Both are `null` in a pane without `start` |

Add to the pane pattern of §9, "Text patterns":

> Then, for each fold, a line `Not shown: lines 4–21 (18 lines).`, or `Not shown: 18 lines.` in a pane without `start`.

### B6. NIT: `start` before a fold at the top (§2)

Where: §2, `start`: "the number of the first numbered line in the file".

What: take `"start": 1` with `[{ "skip": 39 }, "export function …"]`. One builder numbers the first drawn line 40: line 1 is folded and the fold adds 39. Another numbers it 1: the first numbered line is 1.

Proposed wording: as in B2, "the number in the file of the pane's first line, folded or not". Add to the row "Fold": "A fold at the top adds its count to `start`."

### B7. NIT: the second slash of `off` takes the place of the mark glyph (§12, row "Block")

Where: §12, row "Block": "a block without a label draws a second slash at the bottom of its bar". The same row puts "the mark glyph at its bottom", and on a one-row block status and mark "side by side", which fills the two glyph widths of the bar place.

What: an unlabelled block that is `off` and has a mark gets two glyphs in one place. On a one-row block there are three glyphs for two places.

Proposed wording. Replace the sentence with:

> a block without a label and of three rows or more draws a second slash at the middle of its bar

### B8. NIT: small gaps a builder fills differently (§4, §9, §11, §12, §13)

- **Focus and the fold row** (`code-mailer-retry.json` steps[4], B.3). Add to §4, "Never dimmed": "A fold row and the indentation guides of a row dim with their pane and their row: a fold row is bright only when its pane is bright by rule 1 or 2 of 3.4."
- **The error hatch.** In §12, row "Block": "a hatch, mixed 12 % into the paper" does not say of which tone. Write "an ink hatch, mixed 12 % into the paper".
- **Ranges of one line, and none.**
  - §9: a block whose lines have no number has no pattern; write `Block "<label>" (id x), removed lines of "<pane name>".`
  - Where a = b, write `line 16`, not `lines 16–16`, in the derived label and in the patterns.
  - A fold of 1 reads `⋯ 1 line`.
- **The limit "Lines in a block".** In §11 write "Lines in a block, its inner blocks included".
- **A pane of folds only.** It passes "at least one entry" in §2 but has no line. Add to §13: `Pane "mailer" has no line besides its folds.`, hint `Add the lines the story shows, or remove the pane.`

### B9. NIT: header version and point 13 (line 3, §14)

Line 3: "Template file for `visuals/SPEC.md` version 0.12". Add to §14: "Rows that open and close (point 13): none; a fold never opens."

VERDICT: changes required
