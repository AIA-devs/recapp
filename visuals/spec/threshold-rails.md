# Template `threshold-rails`

Template file for `visuals/SPEC.md` version 0.31, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file; "chart section 10" is a section of `visuals/spec/chart.md`. Examples: `visuals/examples/threshold-rails-price-source.json`, `visuals/examples/threshold-rails-canary-rollout.json`. Asked for by the figure request `threshold-rails` (`docs/tasks/figures.md` on the branch `figures`, Appendix A.4).

## 1. What it is for

One value per iteration judged against one or two horizontal rails, with hysteresis: a thing qualifies when its value reaches the **enter** rail, and once qualified it stays so while its value holds the looser **stay** rail. Iterations are passes, runs, checks, waves, minutes. Each iteration is plotted in turn; the rail that applies to it is highlighted, and a band under the plot shows the **standing** after each iteration, qualified or not. An iteration whose measurement failed is a gap with its error, and the rule says what the gap does to the standing: it resets it, or the standing carries over. The same iterations can be replayed under the other rule on the same layout, and the consequences that did not happen are shown as ghosts.

The library computes the standing from the values, the rails and the rule, so the picture is always true to the rule it shows.

Another template fits better when:

- the numbers are measurements before and after the work, without a rule that judges them: `chart`;
- the point is the quantity along a continuous range: `range`;
- the thing moves between named statuses for reasons other than one measured value: `states`;
- the iterations matter for when they run and how long they take: `timeline`.

### Why this is not an extension of `chart`

A line plot of `chart` with two thresholds looks close. What this template is about would all be new to it:

1. **A rule over the iterations.** The standing after an iteration depends on the standing before it, the rail it chooses and the value; a chart draws numbers and judges nothing.
2. **The applied rail differs per iteration.** A chart threshold is one line for every category; here each iteration highlights the rail it was judged against.
3. **A failed iteration is an object with an error**, and the rule says what it does to the standing. In a chart a missing value only breaks the line.
4. **Replay under another rule on the same layout.** A step changes the rule; the library re-judges every iteration. A chart has no step field that changes how its values are read.
5. **A cursor that plots iterations in turn** is a mover (SPEC 3.10 point 7); a chart has none, and its accepted contract and planned build would have to be reopened.

The parts that are the same are taken from `chart` by reference: the value axis and its ticks (chart section 7, "Value range", and section 10), the look of points and lines (chart section 12), and the look of a threshold for a rail (chart section 12).

### Common cases

- **Hysteresis.** Two rails, `enter` and `stay`, the stay rail the looser of the two. With one rail there is no hysteresis: every iteration is judged against `enter`.
- **Lower is better.** For an error rate or a latency, set `"better": "lower"`: a value meets a rail when it is at or below it, and the stay rail lies above the enter rail.
- **Before and after a fix of the rule.** A chapter "Before" that plots the iterations under one value of `carry`, then a chapter "After" that sets the other value, moves the cursor back with `"upto"` and plots them again. Only the difference changes.
- **A consequence.** What happened because of a standing is a badge on the iteration (`unpriced`). What would have happened under the other rule is a ghost on that iteration, shown while the narration says it.
- **Units.** Choose the unit in which the values are short numbers: `k$` for thousands of dollars, `%` for rates.

## 2. Scene content

```jsonc
{
  "template": "threshold-rails",
  "x": { "label": "pass" },
  "y": { "label": "known-side liquidity", "unit": "k$" },
  "better": "higher",
  "rails": [
    { "id": "enter", "role": "enter", "label": "enter", "value": 100 },
    { "id": "stay", "role": "stay", "label": "stay", "value": 50 }
  ],
  "standing": { "in": "source", "out": "not a source", "start": "out" },
  "carry": false,
  "iterations": [
    { "id": "n0", "label": "N", "value": 130 },
    { "id": "n1", "label": "N+1", "failed": "read failed" },
    { "id": "n2", "label": "N+2", "value": 72 }
  ],
  "ghosts": [ { "id": "lost", "of": "n2", "label": "token unpriced", "sublabel": "its pools written down", "hidden": true } ],
  "illustrative": true
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `iterations` | yes | Two to sixteen iterations, in the order they ran |
| `y` | yes | `{ "label", "unit"? }`: what is measured. The unit follows the last tick and every rail's value |
| `x` | no | `{ "label" }`: what one iteration is, written under the axis: `pass`, `wave` |
| `rails` | yes | One or two rails |
| `better` | no | `"higher"` (default): a value meets a rail when it is at or above it; `"lower"`: at or below it |
| `standing` | no | `{ "in", "out", "start" }`: the words for qualified and not qualified, at most 16 characters each, defaults `in` and `out`; and the standing before the first iteration, `"in"` or `"out"` (default `"out"`) |
| `carry` | no | What a failed iteration does to the standing at step −1: `false` (default), it resets it to out; `true`, the standing carries over unchanged |
| `ghosts` | no | Section 3 |
| `illustrative` | no | Section 3 |

**Iteration**: the common fields of 3.2 except `hidden`, plus exactly one of:

| Field | Meaning |
|---|---|
| `value` | The measured value, a finite number |
| `failed` | The measurement failed: the error, 1 to 40 characters, such as `read failed` |

An iteration may not have the id `start` or `end`.

**Rail**: the common fields of 3.2 plus `role`, `"enter"` or `"stay"`, and `value`, a finite number. One rail has the role `enter`; a second, if any, has `stay`. The stay rail may not be stricter than the enter rail: with `"higher"` its value is at most the enter rail's, with `"lower"` at least. The enter rail cannot be hidden; the stay rail can (section 6).

**Ids.** Iterations, rails and ghosts have author ids, unique in the scene. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): rails, iterations, ghosts, each in array order.

**The standing.** At step N, with the value of `carry` at step N and the rails drawn at step N, every iteration i, in order and whether the cursor has reached it or not, gets:

- for a failed iteration: no applied rail, no verdict, and the standing **kept**, the standing before it, when `carry` is `true`, or **reset**, out, when it is `false`;
- otherwise: the **applied rail**, the stay rail when the standing before it is in and the stay rail is drawn, the enter rail in every other case; the **verdict**, whether its value meets the applied rail; and the standing in when it meets it, out when it does not.

The standing before the first iteration is `standing.start`; before any other, the standing of the iteration before it.

## 3. Illustrative scenes and ghosts

These rules are written in the same words in `visuals/spec/anatomy.md`, `range.md` and `threshold-rails.md`; `formula.md` takes the first of them only. A change to one is made to all of them (request R1, section 16).

**`illustrative`** (scene field, boolean, default `false`). `true` says that the data of the scene were made up to show how something works, not taken from the work being explained: an example graph, example amounts, example iterations. Real names may still label real things. A scene with `illustrative: true`:

- draws a chip with the word `example` at the top-right corner of the picture, in the band where the step title is drawn: a pill outlined in the middle tone, its text in the middle tone, at the size of a badge (SPEC section 13). The chip belongs to the frame of the picture, as the step title does: the camera neither moves nor scales it, focus never dims it, and it is drawn at every step, step −1 included, without an action. It is not an object: it cannot be selected or pointed at and is not a Tab stop. The step title ends at least one label size left of the chip, and wraps where it must, so neither covers the other;
- adds the item field `illustrative: true` to every item of the selection payload; in a scene without it the field is absent;
- adds one sentence to `text`, right after its first line: `This picture is marked as an example: its names and numbers show how it works and were not measured.`;
- for the size budget, counts the step title term T as at least 2.9, and the picture as at least 0.55 × the characters of the longest step `title` + 6.25 + 6.2 wide: the chip is 0.55 × 7 + 1.2 = 5.05 wide and stands 1.2 from the title.

`illustrative` is a field of the whole scene. Where this template is a panel of a composition or the inside of a node, the panel or the inside does not take it: the scene's own template draws the one chip for the whole picture (request R1).

**Ghosts** (scene field `ghosts`, array, default `[]`). A ghost is what would have happened otherwise: the outcome without the rule, before the fix, or had a reading gone the other way. A step shows it next to the real outcome while the narration says it, and a later step clears it.

A ghost has the common fields of 3.2 except `change` and `ref`, plus:

| Field | Required | Meaning |
|---|---|---|
| `of` | yes | The id of the object the ghost stands beside: in this template an iteration |
| `sublabel` | no | The consequence, one short line: `drops out of routing` |
| `hidden` | yes, and `true` | A ghost is drawn only from the step that names it in `show` until a step names it in `hide` |

- **Object type** `ghost`. `label` required. It may be named in `show` and `hide`. `set` accepts `label` and `sublabel`. `focus`, `pulse`, `callout` and `camera` accept it. `mark` does not: a ghost is not something the work did (3.10 point 9). Tab order: last, in `ghosts` order. Item type `ghost`, extra field `of`; relation `beside` its `of` object. Text: `Ghost "written as $0" (id zero), "drops out of routing", beside <type word> "<label>": what would have happened otherwise, not what happened.`
- **Look.** A ghost is not a body of SPEC section 13 and has its own places: an outline of long dashes in the middle tone mixed 50 % into the paper, no fill, the word `otherwise` small in the middle tone above its label, then its label and sublabel in italics in the middle tone. It never takes the accent. It has no status, badge or mark, so its dashes are never read as a mark: a body marked removed has a dashed outline but an upright label struck through, and never the word `otherwise`. Selection, hover, keyboard focus and pointing are drawn outside its outline, as for a body; a pulse grows from its outline.
- **Place.** Beside its `of` object, on the side section 8 gives, reserved from step −1 (3.7). One ghost per object: two ghosts with the same `of` are refused.
- **Time.** A ghost comes and goes with the common `appear` and `disappear` of 3.8: a linear fade of 800 ms at T0.

In this template a ghost is drawn only while its iteration is plotted (section 7).

## 4. Object types (SPEC 3.10 point 1)

| | iteration | rail | ghost |
|---|---|---|---|
| Fields | 3.2 except `hidden`, plus `value` or `failed` | 3.2 plus `role`, `value` | Section 3 |
| `label` | required | required | required |
| `hidden`, and named in `show` and `hide` | no: the cursor plots it (section 6) | the stay rail only | yes, and must start hidden |
| `set` patch keys | `badge`, `label`; no `status`: its verdict and standing are derived | `badge`, `label` | `label`, `sublabel` |
| `mark` | yes | yes | no |
| `focus`, `pulse`, `callout`, `camera` | yes, while plotted | yes | yes |
| Callout place | above its column, clear of its value label | at its label, right of the plot | below the ghost |
| Tab order | after the rails, plotted ones only | first | last |
| Item `type` | `iteration` | `rail` | `ghost` |

Extra item fields and relations are in section 10.

## 5. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Lines.** None. A rail is drawn across the plot but has no ends, like a threshold of `chart`, and is not a line in the sense of 3.10 point 2.
- **Containers.** None. An iteration is drawn as one column: its point or gap, its value label, the segment of its applied rail, its cell of the standing band and its axis label are all part of it and dim with it.
- **Never dimmed** (3.10 point 5): the axes, their ticks and labels, the cursor, the word `standing` before the band, and the `example` chip. The line between two neighbouring points is bright when both points are, as focus rule 4 says for an edge, and dimmed otherwise. A rail is dimmed with its own focus; the segment of it that an iteration highlights dims with that iteration.

## 6. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `carry` | lasting | `true` \| `false` \| `null` | The rule for a failed iteration from this step on: `true` the standing carries over, `false` it resets. `null` returns to the scene's `carry` | The scene's `carry` |
| `upto` | lasting | iteration id \| `"start"` \| `"end"` | A cursor. Iterations up to and including the named one are plotted, later ones are not. `"start"`: none; `"end"`: all | `"start"` |

The fields are applied first in the step, in this order: `carry`, then `upto`; then the common `show`, `hide`, `set`, `mark`, `camera`.

- **The rule is re-applied to every iteration** at every step, with the `carry` and the rails of that step (section 2, "The standing"). A step that changes `carry`, or shows or hides the stay rail, re-judges the iterations already plotted; on the same layout only what the rule changes moves.
- **The cursor** may move forward or back. Iterations it passes moving forward are plotted one after another (section 9). Iterations behind a cursor that moves back are no longer plotted.
- **A jump to step N** shows the iterations up to the cursor of step N, judged with the rule and the rails of step N, every waiting change of section 9.3 applied.

## 7. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- An iteration is **plotted**, and drawn, when the cursor has reached it. It is not visible otherwise, as a message after the cursor of a sequence is not (3.6).
- A rail is drawn when it is not hidden. A ghost is drawn when it is not hidden; at every step where it is drawn, its iteration must be plotted (section 14).

References follow 3.6. `set` and `mark` may name an iteration that is not plotted, to prepare it. `focus`, `pulse`, `callout` and `camera` may name only plotted ones.

## 8. Layout and size (SPEC 3.7, 3.9)

- **Top to bottom:** the lines of ghosts, when there is a ghost; the badge row, when an iteration has a badge at some step; the plot area, with the value axis on its left, under the y label, and the rail labels on its right; the standing band; the axis labels of the iterations; the cursor row; the x label.
- **Columns.** Every iteration has a column of the same width, in order, from step −1 on, plotted or not (3.7).
- **The value axis** follows chart section 7, "Value range": Lo and Hi are the smallest and the largest of 0, every `value` of an iteration and every rail's `value`. Hi − Lo must be greater than 0. The plot area is at least 24 label sizes tall.
- **A plotted iteration with a value**: a point at its value in the middle of its column, its value label above it, and the segment of its applied rail across its column. A line joins its point to the point of the iteration before it when that one has a value too.
- **A plotted failed iteration**: no point. In the middle of its column, the error glyph, a cross on an ink disc; under it the `failed` text, wrapped within the column; under that, `standing kept` or `standing reset`. The line between points breaks there.
- **The standing band** has one cell under each plotted iteration, holding the word of its standing. The word `standing` sits before the band, under the value axis.
- **Rails** run across the plot area at their value. A rail's label, right of the plot, reads its `label`, then `≥` (`≤` with `"lower"`), its value and the unit: `enter ≥ 100 k$`.
- **The cursor** is a small accent triangle in the cursor row, under the axis label of the last plotted iteration; at `"start"` it stands left of the first column.
- **Badges** of iterations sit in the badge row, at the top of their column.
- **Ghosts** stand above the plot area, each centred on its iteration's column, on lines assigned as timeline section 7 assigns text lines ("Text lines never overlap"), ghost by ghost in `ghosts` order.
- **Reserved from step −1:** every column, its value label, its error text, its badge, every rail and its label, every ghost line and the cursor row (3.7).
- **Regions** for `camera`, `fit`, `point` and the selection rectangle: an iteration, its whole column from the badge row to its axis label; a rail, its line across the plot area and its label; a ghost, its outline.
- **What never moves.** Columns, rails, labels and lines. Only the cursor moves.

**Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: a character of the UI font 0.55, of the monospace font 0.6; a glyph 1.1; a text line 1.3; padding and gaps 1.2; the plot area 24 tall and at least 40 wide; the standing band 2.4; a callout margin 16.6. Labels, badges and texts count at their longest over all steps.

- **C**, the width of a column, is the widest of: 4; 0.6 × the characters of the longest value as section 11 writes it + 1.2; 0.55 × the characters of the longest iteration label + 1.2; 0.55 × the characters of the longest badge of an iteration + 1.2; 0.55 × the characters of the longer standing word + 1.2; and, when an iteration fails, 0.55 × 14 + 1.2 for `standing reset`. A `failed` text wraps within C.
- **The plot area** is the wider of n × C, n the number of iterations, and 40.
- **The value tick column** is the widest of 0.6 × the characters of the longest tick label, with the unit after the last, + 1.2, and 0.55 × 8 + 1.2 for the word `standing`.
- **The rail column** is 1.2 + 0.55 × the characters of the longest rail text, `<label> ≥ <value> <unit>`, + 1.2.
- **Ghost lines** are those that the rule of timeline section 7 gives with every ghost 2.4 + 0.55 × the characters of the longest of its label, its sublabel and `otherwise` wide, centred on its column. Each line is 1.3 × 3 + 2.4 tall when a ghost has a sublabel, 1.3 × 2 + 2.4 otherwise, + 1.2.
- **The width** is 1.2 + the value tick column + the plot area + the rail column + 1.2 + 16.6 when a step has a callout + 6.2.
- **The height** is 1.2 + 1.3 for the y label + the ghost lines + 1.6 for the badge row when there is one + 24 + 1.2 + 2.4 + 1.3 for the axis labels + 1.1 for the cursor row + 1.3 when there is an x label + 1.2 + 6.0 + T, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and at least 2.9 with `illustrative`. A failed text that wraps into more lines than the plot area holds at 1.3 a line adds the difference. The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720.

Within the recommended limits of section 12, eight iterations with short labels keep the plot area near its 40 and the picture near 60 by 40; sixteen iterations with long labels or long errors are what the estimate catches.

## 9. Time (SPEC 3.10 points 6 and 7)

### 9.1 The mover

The cursor is a mover (3.10 point 7). At step −1 it stands at `"start"`, left of the first column. Moving forward over k iterations it is one action of k segments, one per iteration, each 600 ms and each following the curve e(u) of 3.8 on its own, from the cursor place of one column to that of the next. Moving back it does not travel: it fades out at its old place during the first half of its action and fades in at the new one during the second half, as the pipeline token does.

### 9.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `judge`, `cursor`, `plot`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `judge` | `judge` | At least one iteration plotted at step N−1 and at step N has another applied rail, verdict, standing, or kept or reset, at step N | Those iterations, in order | At T0 | 800 ms |
| `cursor` | `cursor` | `upto` differs from step N−1 | The iteration at the cursor of step N; nothing at `"start"` | As a mover: at T1 | 600 ms × k moving forward over k iterations; 800 ms moving back |
| `plot` | `plot:n2` | Each iteration the cursor reaches moving forward at step N | The iteration | When the segment that ends at it ends | 300 ms |

**What each action draws.**

- `judge`: the looks that the rule changed cross-fade linearly: points between filled and hollow, the highlighted segment from one rail to the other, band cells between the two standings, and `standing kept` and `standing reset`.
- `cursor`: the triangle moves as section 9.1 says.
- `plot:i`: the column's point or gap, its value label or error text, the segment of its applied rail, its band cell and the line from the point before fade in, linearly. An iteration not plotted any more, behind a cursor that moved back, vanishes at 0 without an action, as a message behind the cursor of a sequence does.

### 9.3 Waiting changes

`plot` waits for its segment (3.10 point 7: a change that a template's own step field makes to the object where a segment ends). A `set`, `mark` or `pulse` on an iteration where a segment of the step ends waits the same way: it starts when that segment ends and lasts 300 ms. `retime` treats all of them as waiting changes. A `callout` does not wait: section 14 warns about a callout on an iteration that the step plots.

### 9.4 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `judge`, `cursor` and `plot` are 200 ms fades at their start, and `plot`, like every waiting change, starts at T0.

### 9.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action and `judge` start at T0 and last 800 ms, or 300 ms for `callout`, `pulse` and `title`, except the waiting changes.
4. Moving forward over k iterations, `cursor` runs from T1 to T1 + 600 k; the j-th segment ends at T1 + 600 j, and `plot` of its iteration, with every waiting change on it, runs from there for 300 ms. Moving back, `cursor` runs from T1 for 800 ms.
5. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| iteration | `value` | Its value, or `null` when it failed |
| iteration | `failed` | Its error, or `null` |
| iteration | `unit` | The unit of `y`, or `null` |
| iteration | `applied` | The id of its applied rail at this step, or `null` when it failed |
| iteration | `meets` | `true` or `false`, or `null` when it failed |
| iteration | `standing` | `"in"` or `"out"` after it, at this step |
| iteration | `carried` | `"kept"` or `"reset"` for a failed iteration, `null` otherwise |
| rail | `role`, `value`, `unit` | As written; `unit` is the unit of `y` or `null` |
| rail | `appliesAt` | The ids of the plotted iterations whose applied rail it is at this step |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| iteration | `after` the iteration before it, `before` the iteration after it, when plotted; `judged-against` its applied rail |
| rail | `applies-at` each plotted iteration whose applied rail it is |
| ghost | `beside` its iteration |

**Text patterns** (3.10 point 10). Type words: `Iteration`, `Rail`, `Ghost`. Every selection adds one sentence after its first line, and after the sentence of `illustrative` when the scene has it: `Rule at this step: a value must be ≥ the enter rail (100 k$) to qualify and ≥ the stay rail (50 k$) to stay qualified; a failed iteration resets the standing.` With one rail drawn the part about the stay rail is left out; with `carry` the end reads `keeps the standing`; with `"lower"` the signs are `≤`. After the type word, the label and the id (SPEC section 10), the first line goes on:

- iteration with a value: `: 72 k$, judged against rail "stay" (≥ 50 k$): meets it. Standing after it: source.` (`does not meet it`);
- failed iteration: `: failed, "read failed". The standing was reset: not a source.` or `The standing was kept: source.`;
- rail: `, the stay rail: ≥ 50 k$. Applied at this step to: N+2, N+3.` or `Not applied to any plotted iteration at this step.`

## 11. Numbers as text (SPEC 3.10 point 8)

A number the author gave, a value or a rail's value, is written in its shortest form, followed by a space and the unit where a unit is written. The ticks of the value axis follow chart section 10, every tick with the same number of decimals and the last followed by a space and the unit. The verdict compares the numbers as written in the scene, never their rounded text: a value equal to a rail meets it.

## 12. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Iterations | 3 to 8 | 2 to 16 |
| Rails | 2 | 1 to 2 |
| Ghosts | up to 2 | 4 |
| Iteration `label`, characters | 8 | 16 |
| `failed` text, characters | 24 | 40 |
| Standing words, characters | 10 | 16 |
| `unit` of `y`, characters | 6 | 12 |
| Estimated size of the picture at `"all"`, section 8, in label sizes | up to 110 wide and 60 tall | — |

## 13. Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| Point | 9 px across, round. Meets its applied rail: filled with ink. Does not: filled with the paper, outlined in ink, 1.5 px. Its value label above it in the monospace font. It has no status; its mark is an outline around it in the mark's line style and colour, with the mark glyph beside it |
| Line between points | 1 px, solid, in the middle tone |
| Rail | A line across the plot area, 1 px, in the middle tone, as a threshold of `chart`, with its label at its right end. The mark colours it as SPEC section 13 says for edges |
| Applied segment | Over the rail, across one column: 3 px, solid, in the accent, with a 1.5 px paper halo where it crosses the line between points |
| Failed iteration | The cross on an ink disc of the status `error`, the error text in ink under it, `standing kept` or `standing reset` in the middle tone under that |
| Standing band | Cells that touch. In: the dark fill of chart section 12, ink mixed 45 % into the paper, with the word in the paper tone. Out: the paper, a middle-tone outline, the word in the middle tone. The two differ by fill, never by hue |
| Iteration | A column. Like a category of `chart`, its mark is a bar along the outside edge of its axis label, away from the plot, in the mark's line style and colour, with the mark glyph in the bar; its badge sits in the badge row. Because columns touch, selection, hover, keyboard focus and pointing are drawn inset, inside the column; a pulse is an ink ring around its point or its error glyph |
| Cursor | A small solid accent triangle pointing up |
| Axes | Lines and tick labels in the middle tone, never dimmed; numbers in the monospace font |
| Ghost, `example` chip | Section 3 |

## 14. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| Fewer than two or more than sixteen iterations | `A threshold-rails scene has 2 to 16 iterations; this one has 1.` | `Plot at least the iteration before and the one after the change.` |
| An iteration with both `value` and `failed`, or neither | `Iteration "n1" has both "value" and "failed".` | `A failed iteration has no value: keep "failed" and remove "value".` |
| A non-finite value, or an empty `failed` | `Iteration "n2" has no finite value.` | `Write the measured number, or "failed" with the error.` |
| An iteration with the id `start` or `end` | `An iteration cannot have the id "end".` | `"start" and "end" are values of "upto". Rename it, such as "n-end".` |
| No rail, more than two, or roles that are not one `enter` and at most one `stay` | `Rails "a" and "b" both have the role "enter".` | `One rail enters, the other, if any, stays: "role": "stay".` |
| The stay rail stricter than the enter rail | `With "better": "higher", the stay rail (120) must not be above the enter rail (100).` | `The stay rail is the looser one: below the enter rail when higher is better, above it when lower is better.` |
| `hidden`, `show` or `hide` on the enter rail | `The enter rail cannot be hidden.` | `Hide the stay rail to judge every iteration against the enter rail.` |
| `hidden` on an iteration, or an iteration in `show` or `hide` | `Iterations cannot be hidden.` | `Use "upto" to plot iterations up to one of them.` |
| `upto` names no iteration | `No iteration with id "n9".` | `Did you mean "n2"? Iterations: n0, n1, n2, n3.` |
| `carry` that is not `true`, `false` or `null` | `"carry" must be true, false or null.` | `true: a failed iteration keeps the standing; false: it resets it.` |
| An unknown `better` or `standing.start` | `Unknown "better" "up".` | `Use "higher" or "lower".` |
| Every value and rail 0 | `Every value and rail is 0, so the axis has no range.` | `Give at least one value or rail a number other than 0.` |
| `status` in a `set` of an iteration | `An iteration takes no "status".` | `Its verdict and standing come from the rule. Use a badge for a consequence, such as "unpriced".` |
| `focus`, `pulse`, `callout` or `camera` on an iteration that is not plotted | `Iteration "n3" is not plotted at step 2.` | `It is plotted from step 3, where "upto" reaches it.` |
| A ghost drawn while its iteration is not plotted | `Ghost "lost" is drawn at step 4, but "n2" is not plotted there.` | `Show the ghost at a step where "upto" has reached "n2", and hide it before the cursor goes back.` |
| A ghost without `"hidden": true` | `Ghost "lost" is not hidden.` | `Add "hidden": true, "show" it at the step that says what would have happened, and "hide" it at the next.` |
| A ghost whose `of` is not an iteration | `Ghost "lost" stands beside "enter".` | `In threshold-rails, a ghost stands beside an iteration.` |
| Two ghosts of one iteration | `Ghosts "lost" and "down" both stand beside "n2".` | `Keep one; say the other in "say".` |
| `mark` on a ghost | `A ghost takes no mark.` | `Mark the real object; the ghost is what did not happen.` |

**Warnings:** no step moves `upto` (`No step sets "upto", so no iteration is ever plotted.`); a `callout` on an iteration that the step plots (`Step 3 pins a callout to "n2" at once, before its point is plotted. Pin it in the next step, or on a rail.`); a `carry` entry that changes nothing; a scene with no failed iteration that sets `carry` (`"carry" changes nothing: no iteration failed.`); an estimated size over the recommended limit (`At "all" the picture is about 118 label sizes wide: 16 columns of 7. Plot fewer iterations, or shorten their labels and values.`).

## 15. Held by another template

Not in this version. The cursor is a mover, and `visuals/spec/composition.md` section 19 leaves templates with a mover or a cursor out of panels and insides; `upto` and `carry` do not say by an id which instance they act on.

## 16. Delivery and requests

**Catalog summary** for `visuals/catalog.json`, once the template is built:

> One value per iteration, such as a pass, a run or a rollout wave, judged against an enter rail and a looser stay rail, with the rail that applies at each iteration highlighted, the standing after each in a band, failed iterations as gaps that reset or keep the standing, a replay of the same iterations under the other rule, and the consequences that did not happen as ghosts. Not for measured numbers without a rule that judges them (chart), a quantity along a continuous range (range), or named statuses that change for other reasons (states).

**Requests.**

- **R1, to `visuals/SPEC.md`.** Take `illustrative` into section 4 as a common scene field, with its chip in section 13, its item field and sentence in section 10, and its size term in 3.9, worded as section 3 here; and the ghost of section 3 into section 13 as a named pattern beside "Dashes on a body always mean a mark", with the `of` side left to each template. Until then the four files state them in the same words.

## 17. What this file adds under SPEC 3.10

1. **Object types:** sections 2, 3, 4 and 10. Iterations are visible only while the cursor has reached them; the `cursor` and `plot` actions carry them in, and they vanish at 0 when it goes back (3.10 point 1). Nothing is visible through an opened container.
2. **Lines** (3.10 point 2): none.
3. **Containers:** none.
4. **Step fields:** `carry` and `upto`, section 6. Scene fields: section 2. The standing is derived at every step from the rule of that step.
5. **Never dimmed:** section 5.
6. **Action kinds:** `judge`, `cursor`, `plot`, section 9.
7. **Movers:** the cursor, section 9.1, made of segments. `plot` and the `set`, `mark` and `pulse` on an iteration where a segment ends wait for it.
8. **Numbers as text:** section 11. The ticks follow the common rule for the ticks of an axis.
9. **References:** only plotted iterations in `focus`, `pulse`, `callout` and `camera`, as for messages after a cursor; `mark` may not name a ghost.
10. **Selection text:** section 10, with the sentence of the rule and that of `illustrative`.
11. **Limits and size:** sections 8 and 12.
12. **Validation:** section 14.
13. **Rows that open and close:** none.

Places of the facts (the last paragraph of 3.10): an iteration takes the mark bar of a chart category and the place of a badge in its own row; a point takes the places of chart's points; a rail those of chart's thresholds; the applied segment, the band, the cursor, the ghost and the chip have places of their own, sections 3 and 13.

## 18. Worked timing

Computed by hand from section 9 and SPEC 3.8. Times in milliseconds.

Value axes of the examples by chart section 7: `threshold-rails-price-source.json` has Lo = 0, Hi = 130, d = 20, axis 0 to 140, ticks `0` to `140 k$`; `threshold-rails-canary-rollout.json` has Hi = 2.6, d = 0.5, axis 0 to 3, ticks `0.0` to `3.0 %`.

Standings of `threshold-rails-price-source.json` (start out): with `carry` false, `n0` enter, 130 meets, in; `n1` failed, reset, out; `n2` enter, 72 does not meet, out; `n3` enter, 81 does not meet, out. With `carry` true: `n0` in; `n1` kept, in; `n2` stay, 72 meets, in; `n3` stay, 81 meets, in.

### `threshold-rails-price-source.json` steps[3] (one segment, a badge waits for it)

No camera and nothing appears: T0 = T1 = 0. The cursor goes from `n1` to `n2`: one segment. The badge on `n2` waits for it.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `cursor` | n2 | 0 | 600 | 600 |
| `set:n2` | n2 | 600 | 300 | 900 |
| `plot:n2` | n2 | 600 | 300 | 900 |

`minMs` = 900. `n2` is plotted judged against `enter`, its point hollow, its band cell `not a source`.

### `threshold-rails-price-source.json` steps[4] (the rule changes and the cursor goes back)

T0 = T1 = 0. `carry` becomes `true` and the cursor goes back from `n2` to `n0`. `n0` is plotted at steps 3 and 4 and keeps its looks under the new rule, so there is no `judge` action. `n1` and `n2` vanish at 0. The badge of `n2` is removed while `n2` is not plotted; no segment ends at it, so the `set` does not wait and draws nothing.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:n2` | n2 | 0 | 800 | 800 |
| `cursor` | n0 | 0 | 800 | 800 |

`minMs` = 800.

### `threshold-rails-price-source.json` steps[5] (two segments under the new rule)

T0 = T1 = 0. The cursor goes from `n0` to `n2` in two segments.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `cursor` | n2 | 0 | 1200 | 1200 |
| `plot:n1` | n1 | 600 | 300 | 900 |
| `plot:n2` | n2 | 1200 | 300 | 1500 |

`minMs` = 1500. `n1` comes in with `standing kept` and the cell `source`; `n2` with the segment highlighted on `stay`, a filled point and the cell `source`.

### `threshold-rails-canary-rollout.json` steps[5] (the rule changes, the cursor goes back over a failed wave)

T0 = T1 = 0. `carry` becomes `false` and the cursor goes back from `w5` to `w2`. `w1` and `w2` are plotted at steps 4 and 5 and keep their looks; `w3` to `w5` vanish at 0. No `judge` action. The focus of step 4 was none, and so is that of step 5.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `cursor` | w2 | 0 | 800 | 800 |

`minMs` = 800.
