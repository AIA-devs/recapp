# Template `chart`

Template file for `visuals/SPEC.md` version 0.19, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 1", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/chart-api-latency.json`, `visuals/examples/chart-ci-duration.json`, `visuals/examples/chart-ci-stages.json`.

## 1. What it is for

Numbers before and after: speed, size, cost, coverage. A scene has big-number tiles, one plot, or both. The plot draws bars (side by side, stacked, horizontal) or lines over a set of categories, with threshold lines for targets and budgets. Before and after are shown either as two series side by side, or as numbers that change at a step, in which case the old value stays visible during that step.

Another template fits better when:

- the numbers are rows of data with several columns to read: `table`;
- the point is when things happen and how long each takes: `timeline`;
- the point is one count moving through stages: `pipeline`.

### Common cases

- **Tiles or a plot.** A tile holds one headline number with its own unit, such as "p95 over the whole API" or "memory used". A plot compares one kind of number, in one unit, across categories. Numbers in different units go into tiles, not into one plot. A tile may sum up what the plot shows in parts.
- **Before and after.** When both were measured and should stay in view, use two series with the roles `before` and `after`, and set `delta` on the plot to label each category's change. When one number changes during the story ("a day later it was 260"), change it with `values`: the old value stays visible for that step.
- **Nothing before.** When there was no number before the work, such as the hit rate of a new cache, leave `before` out. Do not write 0.
- **`better`** says which direction of the number is good in general, not whether the work meant it: a cost accepted on purpose still shows as a regression. Say why in `say` or a callout.
- **Marks on tiles.** A tile's change pill already shows that its number changed. Give a tile `change` only for a measure that is new (`added`) or now measured differently (`changed`).
- **Vertical or horizontal.** Use `horizontal` when category labels are long, more than about 12 characters, or when there are more than 6 categories; vertical bars otherwise. Lines suit an order in time, such as builds or days.
- **Stacked** shows how a total splits into parts, such as the stages of a pipeline. Its series are shown from the bottom up. If the share of each cause is not known, show only the total.
- **A stacked before and after** is two categories, as in `chart-ci-stages.json`, and a tile with `before` gives the change of the total. `delta` is only for bars side by side.
- **Three series with both roles.** Put the series without a role first, so that the light `before` stands between the dark and the accent.
- **Hidden tiles keep their row.** While every tile is hidden, keep the camera on the plot (`"camera": ["<plot id>"]`), and return to `"all"` at the step that shows them.

## 2. Scene content

```jsonc
{
  "template": "chart",
  "tiles": [
    { "id": "p95", "label": "p95 latency", "value": 210, "unit": "ms", "before": 820, "better": "lower" }
  ],
  "plot": {
    "id": "latency",
    "label": "p95 by endpoint",
    "kind": "bar",
    "horizontal": true,
    "delta": true,
    "unit": "ms",
    "categories": [
      { "id": "list", "label": "GET /orders" },
      { "id": "item", "label": "GET /orders/:id" }
    ],
    "series": [
      { "id": "old", "label": "Before", "role": "before", "values": { "list": 820, "item": 340 } },
      { "id": "new", "label": "After", "role": "after", "values": { "list": 210, "item": 190 } }
    ],
    "thresholds": [ { "id": "slo", "label": "SLO 300 ms", "value": 300 } ]
  }
}
```

**Scene fields** added to SPEC section 4: `tiles` (array, default `[]`) and `plot` (object, optional). A scene needs at least one tile or a plot.

**Tile**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `value` | yes | The number shown big. Finite |
| `unit` | no | Text drawn after the number, with one space between: `210 ms`, `82 %` |
| `sublabel` | no | Small line under the label |
| `before` | no | The number it is compared with. Draws the line "from …" and the change pill |
| `better` | no | `"lower"` or `"higher"`: which direction of the change is an improvement. Allowed only with `before` |

**Plot**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `kind` | yes | `"bar"` or `"line"` |
| `stacked` | no | Bars only. `true`: the series of a category are stacked into one bar. Default `false`: they stand side by side |
| `horizontal` | no | Bars only. `true`: categories run down the left side and bars grow to the right. Default `false`. May be used together with `stacked` |
| `delta` | no | Bars side by side only, with one series of role `before` and one of role `after`. `true`: each category where both values are drawn shows the change from before to after, written as a tile's change (section 10), in a middle-tone outlined pill beyond the after bar's label. Default `false` |
| `unit` | no | Unit of every value, drawn after the last tick of the value axis |
| `categories` | yes | At least one. The groups of bars, or the points along the line, in order |
| `series` | yes | One to three |
| `thresholds` | no | Lines across the plot at a fixed value. Default `[]` |

**Category**: the common fields of 3.2.

**Series**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `role` | no | `"before"` or `"after"`. Gives the series the look of section 12, the words "before" and "after" in the selection text, and the pills of `delta`. At most one series per role |
| `values` | yes | Map from category id to a finite number or `null`. A category left out, or `null`, has no value in this series |

**Threshold**: the common fields of 3.2 plus `value` (required, finite number).

**Values.** Every pair of a series and a category is a derived object, a **value**: a bar or a segment of a stacked bar on a bar plot, a point on a line plot. Its id is `"<series id>.<category id>"`, for example `"new.list"`. Author ids never contain a dot, so a value id never equals an author id. A value has no fields of its own, like a table cell. It exists at every step; it is drawn only while it has a number (section 6).

**Ids.** Tiles, the plot, categories, series and thresholds have author ids, unique in the scene.

**Order of the scene** (for 3.8 and the selection): tiles in `tiles` order, the plot, its series, its categories, the values series by series in `series` order and within a series in `categories` order, then the thresholds.

## 3. Object types (SPEC 3.10 point 1)

| | tile | plot | series | category | value | threshold |
|---|---|---|---|---|---|---|
| Fields | 3.2 plus `value`, `unit`, `sublabel`, `before`, `better` | 3.2 plus `kind`, `stacked`, `horizontal`, `delta`, `unit`, `categories`, `series`, `thresholds` | 3.2 plus `role`, `values` | 3.2 | none of its own | 3.2 plus `value` |
| `id` | required | required | required | required | derived | required |
| `label` | required | required | required | required | none; the selection label is `"<series label>, <category label>"` | required |
| `hidden`, and named in `show` and `hide` | yes | yes | yes | yes | no: drawn while it has a number (section 6) | yes |
| `set` patch keys | `status`, `badge`, `label`, `sublabel` | `badge`, `label` | `label` | `label` | `status` with only `idle`, `ok`, `error`, `off` | `label` |
| `mark` | yes | yes | yes | yes | yes, at any step, like `set` (3.6) | yes |
| `focus`, `pulse`, `camera` | yes | yes | yes | yes | yes, while it is drawn | yes |
| Callout place | beside the body | beside its header | at its legend entry | at its label | beyond its value label and, with `delta`, its pill, away from the axis; on a segment, beyond the sum label of its bar, with its pointer running along the side of the bar to the middle of the segment; on a point, above what sits above it | at its label |
| Tab order | first, in `tiles` order | after the tiles | after the plot | after the series | not a Tab stop, like a cell | last |
| Item `type` | `tile` | `plot` | `series` | `category` | `value` | `threshold` |

Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed, marks (SPEC 3.10 points 2, 3, 5)

- **Lines.** None. A threshold is drawn like a line but has no ends, and is not a line in the sense of 3.10 point 2.
- **Containers.** The plot holds its series, categories and thresholds; a series and a category each hold their values. By focus rule 2 (3.4, at any depth), a listed plot keeps its values bright, a listed series keeps all its values bright, and a listed category keeps the bars of that category bright. The parts of the plot, a series or a category move with its `appear` or `disappear` (3.10 point 3).
- **Never dimmed** (3.10 point 5): the axis lines, the tick marks, the tick labels and the plot's unit. A category's label is part of the category, and a series' legend entry is part of the series; they dim with them. Ghosts and struck old numbers dim with their value or tile. A `delta` pill dims with the value of the `after` series beside it. The sum label of a stacked bar is bright when at least one drawn segment of the bar is bright. A line segment between two drawn points is bright when both points are bright, as focus rule 4 of 3.4 says for an edge, and dims otherwise.
- **Which mark a value is drawn with.** A value of a series or a category whose mark is `removed` is drawn `removed`. Any other value is drawn with its own mark only. The marks `added` and `changed` of a series or a category are drawn on its label, not on its values. In the selection payload a value's `state.mark` is the mark it is drawn with.

## 5. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `values` | lasting | map id → number \| `null` | Change the number of a value (`"<series>.<category>"`) or of a tile | The numbers of the definition |

`values` is applied first in the step; then the common `show`, `hide`, `set`, `mark`, `camera`. A number must be finite. `null` returns the value to its number in the definition, which for a value may be no number at all, and for a tile is its `value`. A tile's `before` never changes.

**Changed numbers.** A value or a tile that is drawn at step N−1 and at step N, with a different number at each, is *changed* at step N. During step N it shows its old number struck through next to the new one, and a value also shows a ghost of its old place (section 12). This is a look of one step (3.10 point 4), found by comparing step N with step N−1; it leaves as section 8.4 says. A value that gets a number at step N, or loses it, or whose series or category appears or disappears at step N, is not changed.

A segment of a stacked bar has no label of its own. When it is changed and the text of the sum changes (section 10), the sum label of its bar shows the old sum struck through before the new one, and the ghost marks the old sum (section 12). When the text of the sum stays the same, the bar shows neither.

**A jump to step N** shows the numbers of step N with the ghosts and struck numbers of step N.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 points 1 and 9)

- Tiles and the plot are drawn when they are not hidden.
- A series, a category or a threshold is drawn when it is not hidden and the plot is drawn.
- A value is drawn when its series and its category are drawn and it has a number at that step. By 3.10 point 1 it is visible only while the definition or `values` gives it a number: the `value` action carries it in and out (section 8.2), and it has no `appear` or `disappear` of its own.
- **Stacked plots are shown from the bottom up.** At every step, every series after a hidden series in `series` order must be hidden too. A hidden series keeps its place in the stack (3.7), so nothing moves when it is shown. A drawn series above a hidden one is a validation error.

References follow 3.6 unchanged. `values` may name values and tiles that are not visible, like `set`; a value that has no number counts as existing. `focus`, `pulse`, `callout` and `camera` may name a value only where it is drawn.

## 7. Layout (SPEC 3.7)

- **Tiles** come first, in a row along the top, in `tiles` order, at most three in a row, or four when the container is wider than tall (3.7); more wrap to the next row. All tiles have the same size, set by the largest content any of them has at any step: label, sublabel, number with its unit and struck old number, the "from" line and the change pill. Hidden tiles keep their places.
- **The plot** sits under the tiles: a frame with its label on a header line, the legend under the header, then the plot area: at least 30 label sizes tall for vertical bars and lines, and at least 50 wide for horizontal bars. It is larger only to fill the container (3.7).
- **Legend.** One entry per series, in `series` order: a swatch of the series' look and its label.
- **Axes.** Vertical bars and lines: categories along the bottom, evenly spaced in `categories` order, value axis on the left. Horizontal bars: categories down the left side, value axis along the bottom.
- **Value range.** Let Lo be the smallest and Hi the largest of: 0, every number that the definition or a `values` entry gives a value (not a tile), every threshold `value`, and on a stacked plot every sum of a category's numbers at every step, rounded as section 10 rounds the sum of a stacked bar. The tick step d is the smallest number of the form m × 10^k, with m one of 1, 2, 5 and k an integer, such that d ≥ (Hi − Lo) / 8. The axis runs from ⌊Lo / d⌋ × d to ⌈Hi / d⌉ × d, with a tick at every multiple of d. Hi − Lo must be greater than 0. The range never changes between steps.
- **Bars, side by side.** Each category has one slot per series, in `series` order. A hidden series keeps its slot; a value without a number leaves its slot empty.
- **Bars, stacked.** Each category has one bar; the values of its series stack from the baseline in `series` order. A value without a number takes no height. Values must be at least 0 at every step.
- **Lines.** Each series is a line through its values in `categories` order. A value with no number, or of a hidden category, breaks the line.
- **Value labels.** Side-by-side bars show their number beyond the end of the bar: above it, or to the right on a horizontal plot; below or to the left for a negative number. A stacked bar shows the sum of its drawn values beyond its end; its segments have no label. A point has a label only at a step where it is changed. With `delta`, the pill sits beyond the label of the after bar. Space is reserved for what stands beyond each value at any step: its glyph places (section 12), its label with the struck old number, its pill, and its callout when it has one at some step. So every value label, pill and callout stays inside the plot frame.
- **Thresholds** are lines across the plot area at their value, with the label beside the line at its far end.
- **Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: a character 0.55; a glyph 1.1; a text line 1.3; padding and gaps 1.2; the plot area 30 tall for vertical bars and lines, 50 wide for horizontal bars; a callout margin 16.6. The picture of the budget is wider than tall, so tiles count four in a row.
  - A tile is as wide as the widest of: 0.55 × the characters of its label; 0.55 × those of its sublabel; 1.1 × the characters of its big text, which is its longest number over all steps (twice when it changes at some step) with a space and the unit; and, with `before`, 0.55 × the characters of `from <before> <unit>` + 5.05 for the pill; plus 2.4. It is 1.3 + 1.3 with a sublabel + 2.6 + 1.3 with `before` + 2.4 tall. All tiles take the size of the largest. A row holds up to four tiles, 1.2 apart, and every row counts the tile height + 1.2.
  - For the plot, V is the characters of the longest number of any value, or on a stacked plot of any sum, over all steps, doubled and one added when some value changes at some step; g is 1.1 for the status glyph place when a value has a status at some step, and 1.1 more for the mark place when a value has a mark at some step; p is 4.5 with `delta`, else 0; c is 16.6 when a step pins a callout to a value, else 0. The header and the legend of the plot take 3 × 1.3 + 2.4 of height.
  - Horizontal bars: the width is 0.55 × the characters of the longest category label + 1.2 + 50 + 0.55 × V + g + p + c + 2.4; the height is, for every category, the number of its slots (one on a stacked plot) × 1.6 + 1.2, plus 1.3 for the tick labels, 1.3 more with thresholds, and the header.
  - Vertical bars: every category takes the wider of 0.55 × the characters of the longest category label + 1.2 and its slots × the wider of 1.6 and 0.55 × V + g + p; the width is 4.5 for the tick labels + the categories + 0.55 × the characters of the longest threshold label + 1.2 + 2.4; the height is 30 + 1.3 + the header, plus 2.6 when c is not 0.
  - Lines: every category takes the wider of 0.55 × the characters of the longest category label + 1.2 and 3; the width and the height are as for vertical bars, including the 2.6.
  - The plot is at least as wide as its header, 0.55 × the characters of its label + 1.1 + its badge, 0.55 × the characters of the badge + 1.2 when it has one, and its legend, the sum over the series of 1.1 + 0.55 × the characters of the series' label + 1.2. Labels and badges count at their longest over all steps.
  - The width of the picture is the wider of the tile rows and the plot, + 2.4; its height is the tile rows + the plot + 2.4.

  Within the recommended limits of section 11 the tiles take one row and the plot area keeps its size, so a scene stays readable as long as its category labels and numbers are short; long ones, and many changing values side by side on vertical bars, are what the estimate catches.
- **Regions.** These are the regions that `camera`, `fit`, `point` and the selection rectangle use: a tile, its body; the plot, its frame; a series, its legend entry and its drawn values with their labels; a category, its label and its band across the plot area, value labels included; a value, its bar or point with its label; a threshold, its line across the plot area and its label.
- **Reserved from step −1.** Every tile, slot, legend entry, category label and threshold, hidden ones included (3.7).
- **What never moves.** Tiles, the frame, the legend, the axes, the slots and the category places. Bars, segments and points change only through `values`.

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 Movers

None.

### 8.2 Action kinds

In the order of actions with the same start this kind comes between `token` and the table kinds.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `value` | `value:new.list`, `value:p95` | Each entry of the step's `values`, in the order of the map | The value or the tile | At T0 | 800 ms |

Within the kind, actions are listed in the order of the entries of `values`, which is the order the step names their targets (3.8).

**What each action draws.**

- `value:x` on a value drawn at steps N−1 and N: the end of its bar, or its point, moves from its place at N−1 to its place at N along the curve e(u) of 3.8. The line segments at a point follow it. On a stacked plot, every segment above it in the same bar moves with it.
- `value:x` on a value drawn at only one of the two steps, because it gets or loses its number while its series and category are drawn: a bar grows from the baseline or shrinks into it along e(u) (on a stacked plot, as "Stacked bars" says). A point, and the line segments at it, fade in or out linearly at its place.
- A value that its `value` action carries in is drawn, while it grows or fades in, at the brightness it has at step N, as 3.8 says under "Appearing under focus"; so is a `delta` pill that comes with it. The `focus` action does not act on them.
- When the series, the category or the plot of a value appears or disappears at step N, the value moves with that action and its `value` action draws nothing.
- `value:x` on a tile: the new number cross-fades in, linearly, over the action; the change pill follows.
- The number label of a bar, and the sum label of a stacked bar, ride with the end of the bar. Their text cross-fades linearly from the old text to the new one over the action and never shows a number between the two. The label of a changed point fades in with its struck old number over the first 300 ms of the action, and rides with the point. A `delta` pill cross-fades its text with the `value` action of either of its two values.
- When x is changed (section 5), its ghost and its struck old number fade in, linearly, over the first 300 ms of the action and stay until the step ends.
- An entry that changes nothing draws nothing, but it is still an action.
- A `delta` pill is drawn while both of its values are drawn. It fades in or out, linearly, with the action that makes the second of them drawn or the first of them not drawn: an `appear`, a `disappear` or a `value` action.

**Stacked bars.** At every moment the segments of a bar stand on each other from the baseline, in `series` order. The height of each segment runs from its height at step N−1 to its height at step N along e(u), over the action that changes it: its `value` action, or the `appear` or `disappear` of its series, its category or the plot. A segment that is not drawn has height 0. So the segments above a segment that grows, shrinks, comes or goes move with it, and the bar of a category that appears grows from the baseline as a whole.

**`appear` and `disappear` in this template** (3.10 point 6). When a series, a category or the plot becomes visible, each of its values that has a number grows from the baseline along e(u) (on a stacked plot, as "Stacked bars" says), if it is a bar, or fades in linearly, if it is a point, together with the line segments between drawn points. Labels, legend entries, frames, tiles, `delta` pills and thresholds fade in linearly. On a stacked plot the sum label of a bar rides with the end of the bar and cross-fades its text over the action, as during a `value` action. Disappearing is the reverse. Start and duration stay those of 3.8.

### 8.3 Waiting changes

None.

### 8.4 What leaves, repeats, loops, other modes

- **What leaves.** When step N+1 starts, the ghosts and struck old numbers of step N fade out from 0 over 300 ms, together with the momentary fields of 3.8. A value changed again at step N+1 gets its new ghost from its own action.
- **Repeats** and **loops**: this template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion a `value` action, and the growing of an `appear`, is a 200 ms cross-fade from the old picture to the new one.

### 8.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. Every other action of the step starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. This template has nothing that waits at T1.
3. `minMs` is the latest end, and 0 for a step with no action.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| tile | `value`, `unit`, `before`, `better` | As drawn at this step; absent fields are `null` |
| tile | `delta` | The text of the change pill, for example `"−74 %"`, or `null` without `before` |
| tile, value | `previous` | The old number at a step where it is changed (section 5), otherwise absent |
| plot | `kind`, `stacked`, `horizontal`, `delta`, `unit` | With their defaults filled in |
| series | `role` | `"before"`, `"after"` or `null` |
| series | `values` | Map from category id to number or `null` at this step |
| category | `values` | Map from series id to number or `null` at this step |
| value | `series`, `category` | Ids |
| value | `value` | Its number at this step |
| value | `delta` | On a value of the `after` series of a plot with `delta`: the text of its pill, or `null` where the pill is not drawn; absent otherwise |
| value, threshold | `unit` | The plot's `unit` or `null` |
| threshold | `value` | Its number |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| value | `value-of`, listed twice: once for its series, once for its category; `above` every threshold whose value is smaller than its number, `below` every threshold whose value is larger. On a stacked plot a value has no `above` or `below` |
| series | `series-of` the plot |
| category | `category-of` the plot |
| threshold | `inside` the plot |
| plot | `contains` its series, categories and thresholds, not its values |
| tile | none |

**Text patterns** (3.10 point 10). Type words: `Tile`, `Chart`, `Series`, `Category`, `Value`, `Threshold`. Numbers are written as section 10 says. After the type word, the label and the id (SPEC section 10), the first line goes on, before the status, badge, mark and focus sentences:

- plot: `Bar chart, horizontal, values in ms.` (`Line chart`, `Stacked bar chart`; `values in …` only with `unit`). Then a line `Contains: series Before, After; categories GET /orders, GET /orders/:id, GET /orders/search, POST /orders; thresholds target 300 ms.`
- series: `, in chart "p95 by endpoint".` Then `Role: after.` when it has one, and a line `Values: GET /orders 140 ms, GET /orders/:id 120 ms, GET /orders/search 180 ms, POST /orders 270 ms.`, with `no value` for a category without a number.
- category: `, in chart "p95 by endpoint".` Then a line `Values: Before 820 ms, After 140 ms.`
- value: `, in series "After" and category "GET /orders".` Then `140 ms.`, `Before this step: 180 ms.` when `previous` is present, and `Change from before: −83 %.` when its `delta` is not `null`.
- threshold: `, in chart "p95 by endpoint". At 300 ms.`
- tile: `210 ms, from 820 ms: −74 %, an improvement.` (`a regression` when the change goes against `better`; nothing after the change without `better`; `210 ms, from 210 ms: no change.`; `82 %.` without `before`).

Relation lines: `Above: target 300 ms.` and `Below: budget 250 kB.` The other relations are written in the first lines as shown.

## 10. Numbers as text (SPEC 3.10 point 8)

A number the author wrote is shown as 3.10 point 8 says. This template computes four kinds of number and writes them as follows. Between a number and its unit there is always one space: `210 ms`, `82 %`.

- **Tick labels.** Tick i of the value axis is i × d, computed as the integer i times m and then scaled by 10^k. The ticks are written as 3.10 point 8 says for the ticks of an axis; with d = m × 10^k and m one of 1, 2, 5, that is max(0, −k) decimals on every tick: `0.0`, `0.5`, `1.0`. A tick below 0 has the sign `−` (U+2212). The last tick is followed by a space and the plot's `unit`.
- **The sum of a stacked bar** is rounded to the largest number of decimals that any of its addends has in its shortest text, then written as 3.10 point 8 says: 0.1 + 0.2 is written `0.3`.
- **The change in percent** of a tile with `before` other than 0, and of a `delta` pill, is p = 100 × (after − before) / |before|, rounded half away from zero to a whole number. It is written with `+` or `−` (U+2212), the digits, a space and `%`: `−74 %`.
- **The change of a tile with `before` = 0**, and of a `delta` pill whose before number is 0, is after − before, rounded as the sum of a stacked bar is, and written with its sign, a space and the unit when there is one: `+12 ms`.
- **No change.** When the written change is 0, it is written `0 %` (or `0` and the unit), without a sign. The tile then counts as unchanged: no arrow, a middle-tone pill, and neither "an improvement" nor "a regression". Otherwise the arrow and the pill follow the sign of the written change.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Tiles | up to 4 | 6 |
| Series | up to 2; up to 3 on a stacked plot | 3 |
| Categories on a bar plot | up to 8 | 16 |
| Categories on a line plot | up to 12 | 24 |
| Thresholds | up to 2 | 4 |
| `unit` of a tile or the plot, characters | 6 | 12 |
| Entries in `values` in one step | up to 8 | 48 |
| Estimated size of the picture at `"all"`, section 7, in label sizes | up to 110 wide and 60 tall | — |

Three series is the hard limit. A fill never tells the series alone: on bars side by side the slot tells it too, on a stacked bar the place in the stack, on a line plot the shape of the points. A mark, a status or a ring drawn over a fill reads through its paper halo. A story that needs a fourth series is two scenes.

## 12. Visual language (SPEC section 13)

**Fills.** Each series gets one of three looks, mixed from the four colours of SPEC section 13.

| Look | Bar fill | Line and point |
|---|---|---|
| dark | ink mixed 45 % into the paper | ink line, square points |
| light | middle tone mixed 20 % into the paper | middle-tone line, round points |
| accent | accent mixed 55 % into the paper | accent line, diamond points |

A series with `role: "after"` takes the accent look, one with `role: "before"` the light look. Then, while the light look is free, the first series without a role that stands directly before or after the `after` series in `series` order takes it. The other series take, in `series` order, the first look not yet taken, from the list dark, light, accent. Lines are always solid and 2 px wide: dashes, as everywhere, mean a mark. Every stroke and glyph drawn over a fill (the mark outline, the hatch of `error`, status and mark glyphs, selection, hover, keyboard focus and pointing) has a 1.5 px halo in the paper tone, so it reads on all three fills. The hatch of `error` is drawn in ink.

| Thing | Look |
|---|---|
| Tile | A body. Inside, top to bottom: the label, the sublabel, the number large in ink with the unit after it, and with `before` the line `from 820 ms` in the middle tone and the change pill. Mark, status and badge sit on the corners as on every body |
| Change pill | The change with an arrow pointing up or down by the sign of the written change (section 10). With `better`: a change in the better direction fills the pill with the accent and writes in the paper tone; a change in the other direction is an ink outline with ink text. Without `better`, or with no change, a middle-tone outline and no arrow |
| `delta` pill | A middle-tone outlined pill with the change from before to after (section 10) and an arrow by its sign, beyond the label of the after bar |
| Plot | A frame with a title, as SPEC section 13 says for every such frame: its outline carries the mark, the mark glyph sits after the label on the header line, and the badge at the right end of the header line. A plot has no status. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the frame |
| Category, series | Drawn as their label: a category's label on the category axis, a series' legend entry. Like a table column, the mark is a bar along the outside edge of the label, away from the bars, in the mark's line style and colour, with the mark glyph in the bar. Because category places touch each other, selection, hover, keyboard focus and pointing are drawn inset, inside the label's cell |
| Bar or segment | Not a body in the sense of SPEC section 13: a bar has its own places for the facts, given here. It has the fill of its series. Its outline carries the mark, ink when there is none. Beyond the end of a bar sit, in this order, the status glyph, the mark glyph, the value label and, with `delta`, the pill. On a vertical bar they stand side by side above its end, in this order from left to right, centred on the slot. A bar keeps, from step −1 on, a place for the status glyph if its value has a status other than `idle` at some step, and a place for the mark glyph if its value is drawn with a mark at some step (section 4), so nothing moves when a glyph comes or goes. A bar keeps no place for a glyph it never shows; its label then sits directly beyond its end. Beyond a stacked bar sits only its sum label: the glyphs of its segments sit on the segments. During a `value` action the glyphs, the label and the pill ride with the end of the bar. A segment, which has no label, carries its status glyph and its mark glyph in a row, left to right, centred on the middle of the segment. On a segment lower than a glyph, the glyph keeps its size, stands over the neighbouring segments and reads through its paper halo. Error also hatches the bar. `off` keeps the fill, and draws the slash glyph and the value label in the middle tone. Selection, hover, keyboard focus and pointing are drawn inset, inside the bar, because bars stand close and segments touch. A pulse is an ink ring that grows from the bar and fades |
| Point | 8 px across, in the shape of its look, filled with its look's bar fill. Its outline carries the mark, ink when there is none. Directly above the point, centred on it, sit side by side the status glyph and then the mark glyph; a point keeps a place for each glyph as a bar does. At a step where the point is changed, its value label sits above them, centred on the point. During a `value` action the glyphs and the label ride with the point. `error` draws its cross there and hatches nothing. Selection, hover, keyboard focus and pointing are rings outside the point; a pulse is an ink ring that grows from it |
| Ghost | The old end of a changed bar: a 2 px line across the bar's slot at the old number, in the middle tone, drawn over the bar with a paper halo. When the old number was larger, the part between the new end and the old end is also filled with the middle tone mixed 12 % into the paper, without outline. On a stacked plot the ghost marks the old sum of the whole bar. On a line plot: a hollow point of the series' shape at the old place, outlined in the middle tone, and the old segments to its neighbours, 1 px, in the middle tone mixed 50 % into the paper, so that they are not read as a threshold |
| Struck old number | The old number in the middle tone, struck through, just before the new one |
| Threshold | A line across the plot area, 1 px, in the middle tone, without points, with its label at its far end. The mark colours it as SPEC section 13 says for edges. Halos run along it for selection and the rest |
| Axes | Lines and tick labels in the middle tone, never dimmed, not objects |

Fonts: numbers, tick labels and pills in the monospace font; labels in the system UI font.

## 13. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| Neither tiles nor a plot | `A chart needs at least one tile or a plot.` | `Add a "plot", or at least one tile.` |
| `stacked` or `horizontal` on a line plot | `"stacked" is only for bar plots.` | `Remove it, or use "kind": "bar".` |
| `delta` on a line plot, a stacked plot, or without both roles | `"delta" needs bars side by side and a series with each of the roles "before" and "after".` | `Give one series "role": "before" and one "role": "after", or remove "delta".` |
| A key of `values` in a series names no category | `Series "new" has a value for "lst", which is not a category.` | `Did you mean "list"? Categories: list, item.` |
| A `values` step key names no value or tile | `No value or tile with id "new.lst".` | `Value ids are "<series>.<category>", for example "new.list".` |
| A `values` step key names a series or a category | `"new" is a series. "values" takes value ids and tile ids.` | `Write "<series>.<category>", for example "new.list".` |
| Two series with the same `role` | `Series "a" and "b" both have the role "after".` | `Give the role to one series.` |
| More than three series | `A plot has at most three series.` | `Split the comparison into two scenes, or drop a series.` |
| A negative number on a stacked plot | `Value "cache.api" is −5 at step 2, but stacked bars need numbers of at least 0.` | `Use side-by-side bars for numbers below 0.` |
| A hidden series under a drawn one on a stacked plot | `Series "app" is hidden at step 0, but "db", stacked above it, is drawn.` | `On a stacked plot, series appear from the bottom up. Put "app" after "db" in "series", or show both at the same step.` |
| `better` without `before` | `Tile "p95" has "better" but no "before".` | `Add "before", or remove "better".` |
| Every number is 0 | `All values and thresholds are 0, so the axis has no range.` | `Give at least one value or threshold a number other than 0, or show the numbers as tiles.` |
| `focus`, `pulse`, `callout` or `camera` on a value without a number | `Value "new.item" has no number at step 1.` | `It is drawn from step 3, where "values" gives it one.` |
| `status` other than `idle`, `ok`, `error`, `off` on a value | `A value accepts only the statuses idle, ok, error and off.` | `Use "error" for a bad value, "ok" for a good one, "off" for one that does not count.` |

**Warnings:** a `values` entry that changes nothing; an estimated size of the picture over the recommended limit (`At "all" the picture is about 120 label sizes wide, so its labels are drawn under 11 px in a picture of 1280 by 720. Use "horizontal": true for long or many category labels, use fewer categories or tiles, shorten their labels, or pin callouts to fewer values.`).

## 14. What this file adds under SPEC 3.10

1. **Object types:** sections 2, 3, 4 and 9. Values are visible only while they have a number, carried in and out by the `value` action (section 6). Nothing is visible through an opened container.
2. **Lines:** none. A threshold is drawn like a line but has no ends, and is not a line in the sense of 3.10.
3. **Containers:** section 4. Which container holds an object never changes.
4. **Step fields:** `values`, section 5. The ghost and the struck old number are looks of one step.
5. **Never dimmed:** section 4.
6. **Action kinds:** `value`, section 8, and how bars, segments and points are drawn during `appear` and `disappear`.
7. **Movers:** none, so nothing waits for a move.
8. **Numbers as text:** section 10. The ticks follow the common rule for the ticks of an axis.
9. **References:** no narrowing. `mark` may name a value without a number, as `set` may.
10. **Selection text:** section 9.
11. **Limits:** section 11.
12. **Validation:** section 13.
13. **Rows that open and close:** none.

Places of the facts (the last paragraph of 3.10): the plot is a frame with a title and follows SPEC section 13 for such frames; bars, segments and points have their own places, given in section 12.

Nothing is left to request from the common contract.

## 15. Worked timing

Computed by hand from section 8 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

Value axes of the examples by section 7: `chart-api-latency.json` has Lo = 0, Hi = 1450, d = 200, axis 0 to 1600, ticks `0`, `200`, … `1600 ms`; `chart-ci-duration.json` has Hi = 17, d = 5, axis 0 to 20, ticks `0`, `5`, `10`, `15`, `20 min`; `chart-ci-stages.json` has Hi = 14.1 (the stacked sum of `before`), d = 2, axis 0 to 16.

### `chart-api-latency.json` steps[3] (the camera returns to all, three tiles appear)

The camera goes from [latency] to `"all"`: T0 = 800. The three tiles appear and fade in. Step 2 had a focus on [new, list], step 3 one on the tiles.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `appear:p95` | p95 | 800 | 800 | 1600 |
| `appear:timeouts` | timeouts | 800 | 800 | 1600 |
| `appear:cpu` | cpu | 800 | 800 | 1600 |
| `focus` | p95, timeouts, cpu | 800 | 800 | 1600 |

`minMs` = 1600. The pills read `−74 %` (210 against 820), `−93 %` (3 against 41, −92.68 rounded) and `−55 %` (35 against 78, −55.13), each an improvement.

### `chart-api-latency.json` steps[4] (camera, two changed numbers)

The camera goes from `"all"` to [search, slo]: T0 = 800. `new.search` goes from 180 to 260 and `p95` from 210 to 230: both are drawn at steps 3 and 4 with different numbers, so both are changed. Step 3 had a focus, step 4 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | search, slo | 0 | 800 | 800 |
| `focus` | — | 800 | 800 | 1600 |
| `callout:0` | new.search | 800 | 300 | 1100 |
| `value:new.search` | new.search | 800 | 800 | 1600 |
| `value:p95` | p95 | 800 | 800 | 1600 |

`minMs` = 1600. The ghost of `new.search` is a 2 px line at 180 across its slot, over the bar, fading in from 800 to 1100; the old number was smaller, so there is no faint fill. At t = 1200 the bar ends at 180 + 80 × e(0.5) = 220 and its label, riding with it, is half-way through its cross-fade from `180` to `260`. The `delta` pill of `search` cross-fades from `−88 %` (180 against 1450, −87.59) to `−82 %` (260 against 1450, −82.07). The pill of `p95` goes from `−74 %` to `−72 %` (−71.95).

### `chart-ci-duration.json` steps[3] (camera back to all, two tiles)

The camera goes from [runs] to `"all"`: T0 = 800. Step 2 had no focus.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `appear:median` | median | 800 | 800 | 1600 |
| `appear:reruns` | reruns | 800 | 800 | 1600 |
| `set:tests.b314` | tests.b314 | 800 | 800 | 1600 |
| `focus` | median, reruns | 800 | 800 | 1600 |

`minMs` = 1600.

### `chart-ci-duration.json` steps[4] (two points get a number, a tile changes)

T0 = 0. `total.b317` and `tests.b317` had no number: they are carried in by their `value` actions and fade in at 7.1 and 3.4, with the segments from b316. They are not changed. `median` goes from 7.5 to 7.3: changed. The focus goes from [median, reruns] to [b317, median].

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | b317, median | 0 | 800 | 800 |
| `value:total.b317` | total.b317 | 0 | 800 | 800 |
| `value:tests.b317` | tests.b317 | 0 | 800 | 800 |
| `value:median` | median | 0 | 800 | 800 |

`minMs` = 800. At t = 400 the two new points and their segments are at 50 % opacity at their own places.

### `chart-ci-duration.json` steps[5] (camera, a changed point)

The camera changes: T0 = 800. `total.b316` goes from 7.6 to 9.5: changed. Its ghost is a hollow middle-tone point at 7.6 with the old segments to b315 and b317; its label, `7.6` struck through and then `9.5`, fades in from 800 to 1100.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | b315, b316, b317, budget | 0 | 800 | 800 |
| `set:total.b316` | total.b316 | 800 | 800 | 1600 |
| `focus` | — | 800 | 800 | 1600 |
| `callout:0` | total.b316 | 800 | 300 | 1100 |
| `title` | — | 800 | 300 | 1100 |
| `value:total.b316` | total.b316 | 800 | 800 | 1600 |

`minMs` = 1600.

### `chart-ci-stages.json` steps[1] (the top series of a stack appears)

T0 = 0. `rest`, the last series, appears. By "Stacked bars" (section 8.2) its segment `rest.before` grows from height 0 to 8.3 along e(u), standing on `install.before`, so the stack is still drawn from the bottom up. The category `after` is hidden, so only the bar `before` is drawn; its sum label rides with the end of the bar and cross-fades from `5.8` to `14.1`: 5.8 + 8.3 is 14.100000000000001 in floating point and is written `14.1` (section 10). Step 0 had a focus, step 1 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:rest` | rest | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `callout:0` | install.before | 0 | 300 | 300 |

`minMs` = 800.

### `chart-ci-stages.json` steps[4] (a segment and a tile change on a stacked plot)

T0 = 0: the camera stays `"all"`. `install.after` goes from 0.9 to 2.4, so the segment `rest.after` above it moves up with it, and the sum goes from `9.2` to `10.7`. The ghost is a 2 px line at the old sum 9.2 across the bar, and the sum label shows `9.2` struck through before `10.7`. `total` goes from 9.2 to 10.7. Step 3 had a focus on [total], step 4 one on [after, total].

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | after, total | 0 | 800 | 800 |
| `callout:0` | install.after | 0 | 300 | 300 |
| `value:install.after` | install.after | 0 | 800 | 800 |
| `value:total` | total | 0 | 800 | 800 |

`minMs` = 800. The pill of `total` goes from `−35 %` (9.2 against 14.1, −34.75) to `−24 %` (10.7 against 14.1, −24.11).
